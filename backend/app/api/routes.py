from typing import Any, Dict, List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.database import check_db_health, list_tender_records
from app.core.redis_client import cache_get_json, cache_set_json, check_redis_health
from app.core.security import (
    UploadValidationError,
    build_storage_name,
    is_valid_profile_id,
    sanitize_filename,
    validate_upload,
)
from app.models.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    AuditReport,
    AuditRequest,
    ComplianceRow,
    MatrixExportRequest,
    TenderSummary,
    UploadHSMTResponse,
)
from app.services.docx_exporter import export_compliance_matrix_docx
from app.services.hsmt_parser import (
    get_or_default_hsmt,
    get_tender_job_status,
    list_company_profiles,
    load_company_profile,
    parse_and_store_hsmt,
)
from app.services.matrix_builder import build_compliance_matrix
from app.services.preflight_audit import run_preflight_audit
from app.services.scorer import evaluate_go_nogo

router = APIRouter()


def _validate_profile_or_400(profile_id: str) -> str:
    if not is_valid_profile_id(profile_id):
        raise HTTPException(
            status_code=400,
            detail="Mã hồ sơ nhà thầu (profile_id) không hợp lệ. Chỉ cho phép chữ cái, số, dấu gạch dưới và gạch ngang.",
        )
    return profile_id


async def _read_upload_bounded(file: UploadFile, max_bytes: int) -> bytes:
    """Read uploaded file in chunks and abort immediately with HTTP 413 if it exceeds max_bytes."""
    chunks: List[bytes] = []
    total = 0
    chunk_size = 1024 * 1024  # 1 MB
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Kích thước tệp vượt quá giới hạn cho phép ({settings.MAX_UPLOAD_MB} MB).",
            )
        chunks.append(chunk)
    return b"".join(chunks)


@router.get("/health")
def health_check() -> Dict[str, Any]:
    db_ok = check_db_health()
    redis_ok = check_redis_health()
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "sovereign_mode": "Xử lý nội địa - VNPT AI / Local Docker",
        "use_mock_llm": settings.USE_MOCK_LLM,
        "postgres_connected": db_ok,
        "redis_connected": redis_ok,
    }


@router.get("/api/profiles")
def get_profiles() -> Dict[str, List[Dict[str, Any]]]:
    return {"profiles": list_company_profiles()}


@router.get("/api/tenders")
def get_tenders() -> Dict[str, List[Dict[str, Any]]]:
    return {"tenders": list_tender_records()}


@router.get("/api/tenders/{tender_id}/job")
def get_tender_job(tender_id: int) -> Dict[str, Any]:
    job = get_tender_job_status(tender_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy trạng thái xử lý cho gói thầu #{tender_id}")
    return job


@router.post("/api/upload-hsmt", response_model=UploadHSMTResponse)
async def upload_hsmt(
    file: Optional[UploadFile] = File(default=None),
    use_sample: bool = Form(default=False),
) -> UploadHSMTResponse:
    if file is not None and file.filename:
        display_name = sanitize_filename(file.filename)
        raw_bytes = await _read_upload_bounded(file, settings.max_upload_bytes)
        try:
            validate_upload(display_name, raw_bytes)
        except UploadValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        storage_name = build_storage_name(display_name)
    elif use_sample:
        raw_bytes = b""
        display_name = "E-HSMT_IB2600489125_NenTangDuLieu_AI_CongVu.pdf"
        storage_name = None
    else:
        raise HTTPException(
            status_code=400,
            detail="Vui lòng tải lên tệp E-HSMT (.pdf hoặc .docx) hoặc bật chế độ dùng bộ mẫu (use_sample=true).",
        )

    parsed = parse_and_store_hsmt(
        filename=display_name,
        raw_bytes=raw_bytes,
        storage_filename=storage_name,
    )
    summary = TenderSummary(**parsed["summary"])
    return UploadHSMTResponse(
        message="Đã trích xuất văn bản & bảng biểu HSMT bằng pdfplumber, lưu metadata vào PostgreSQL và trạng thái vào Redis.",
        page_count=summary.page_count,
        character_count=summary.character_count,
        preview_snippet=summary.preview_snippet,
        tender=summary,
    )


@router.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_tender(req: AnalyzeRequest) -> AnalyzeResponse:
    _validate_profile_or_400(req.profile_id)
    try:
        profile = load_company_profile(
            profile_id=req.profile_id,
            override=req.company_profile_override,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    hsmt_bundle = get_or_default_hsmt(tender_id=req.tender_id)
    structured = hsmt_bundle["structured"]
    summary = TenderSummary(**hsmt_bundle["summary"])

    go_nogo = evaluate_go_nogo(hsmt_data=structured, profile=profile)
    matrix_rows = build_compliance_matrix(hsmt_data=structured, profile=profile)
    audit = run_preflight_audit(
        hsmt_data=structured,
        profile=profile,
        tender_id=summary.tender_id,
    )

    result = AnalyzeResponse(
        tender=summary,
        profile_id=profile.get("profile_id", req.profile_id),
        company_name=profile.get("company_info", {}).get("company_name", "Nhà thầu"),
        go_nogo=go_nogo,
        compliance_matrix=matrix_rows,
        preflight_audit=audit,
    )

    cache_set_json(f"analysis:tender:{summary.tender_id}:latest", result.model_dump())
    cache_set_json(f"analysis:tender:{summary.tender_id}:{result.profile_id}", result.model_dump())
    return result


@router.get("/api/matrix/export/{tender_id}")
def export_matrix_by_tender(
    tender_id: int,
    profile_id: Optional[str] = Query(default=None, description="ID hồ sơ năng lực nhà thầu"),
) -> FileResponse:
    """Generate and download formatted .docx Compliance Matrix for a given tender_id."""
    if profile_id is not None:
        _validate_profile_or_400(profile_id)

    cached = None
    if profile_id:
        cached = cache_get_json(f"analysis:tender:{tender_id}:{profile_id}")
    else:
        cached = cache_get_json(f"analysis:tender:{tender_id}:latest")

    if cached:
        rows = [ComplianceRow(**r) for r in cached["compliance_matrix"]]
        package_name = cached["tender"]["package_name"]
        company_name = cached["company_name"]
        resolved_profile_id = cached["profile_id"]
        score = cached["go_nogo"]["score"]
        decision = cached["go_nogo"]["decision"]
    else:
        resolved_profile_id = profile_id or "profile_valid"
        try:
            profile = load_company_profile(profile_id=resolved_profile_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        hsmt_bundle = get_or_default_hsmt(tender_id=tender_id)
        structured = hsmt_bundle["structured"]
        rows = build_compliance_matrix(hsmt_data=structured, profile=profile)
        go_nogo = evaluate_go_nogo(hsmt_data=structured, profile=profile)
        package_name = structured.get("package_name", f"Gói thầu #{tender_id}")
        company_name = profile.get("company_info", {}).get("company_name", "Nhà thầu")
        score = go_nogo.score
        decision = go_nogo.decision

    docx_path = export_compliance_matrix_docx(
        rows=rows,
        package_name=package_name,
        company_name=company_name,
        tender_id=tender_id,
        profile_id=resolved_profile_id,
        go_nogo_score=score,
        go_nogo_decision=decision,
    )
    return FileResponse(
        path=str(docx_path),
        filename=docx_path.name,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.post("/api/matrix/export")
def export_matrix_post(req: MatrixExportRequest) -> FileResponse:
    _validate_profile_or_400(req.profile_id)
    rows = req.rows
    package_name = req.package_name
    company_name = req.company_name
    score = req.go_nogo_score
    decision: Optional[str] = None

    if not rows:
        try:
            profile = load_company_profile(profile_id=req.profile_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        hsmt_bundle = get_or_default_hsmt(tender_id=req.tender_id)
        structured = hsmt_bundle["structured"]
        rows = build_compliance_matrix(hsmt_data=structured, profile=profile)
        package_name = structured.get("package_name", package_name)
        company_name = profile.get("company_info", {}).get("company_name", company_name)
        gn = evaluate_go_nogo(hsmt_data=structured, profile=profile)
        if score is None:
            score = gn.score
        decision = gn.decision

    docx_path = export_compliance_matrix_docx(
        rows=rows,
        package_name=package_name,
        company_name=company_name,
        tender_id=req.tender_id,
        profile_id=req.profile_id,
        go_nogo_score=score,
        go_nogo_decision=decision,
    )
    return FileResponse(
        path=str(docx_path),
        filename=docx_path.name,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.post("/api/audit", response_model=AuditReport)
def audit_submission(req: AuditRequest) -> AuditReport:
    _validate_profile_or_400(req.profile_id)
    try:
        profile = load_company_profile(
            profile_id=req.profile_id,
            override=req.company_profile_override,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    hsmt_bundle = get_or_default_hsmt(tender_id=req.tender_id)
    structured = hsmt_bundle["structured"]
    actual_tid = req.tender_id or hsmt_bundle["summary"]["tender_id"]

    return run_preflight_audit(
        hsmt_data=structured,
        profile=profile,
        tender_id=actual_tid,
        reference_date_str=req.reference_date,
    )
