from datetime import datetime, timezone
import io
import json
import logging
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

from docx import Document
from pypdf import PdfReader

try:
    import pdfplumber
except ImportError:  # pragma: no cover - optional fallback outside Docker
    pdfplumber = None  # type: ignore

from app.core.config import settings
from app.core.database import (
    create_tender_record,
    get_tender_record,
    save_tender_chunks,
    update_tender_status,
)
from app.core.redis_client import cache_get_json, cache_set_json
from app.core.security import build_storage_name, is_valid_profile_id, sanitize_filename
from app.models.schemas import TenderSummary
from app.services.vnpt_client import MOCK_HSMT_STRUCTURED, vnpt_client

logger = logging.getLogger(__name__)


def _format_table_rows(table: List[List[Optional[str]]]) -> str:
    formatted_lines: List[str] = []
    for row in table:
        if not row:
            continue
        cells = [re.sub(r"\s+", " ", (cell or "").strip()) for cell in row]
        if any(cells):
            formatted_lines.append(" | ".join(c for c in cells if c))
    return "\n".join(formatted_lines)


def extract_pdf_with_pdfplumber(raw_bytes: bytes) -> Tuple[str, int, int]:
    """
    Extract real Vietnamese text and structured tables from PDF bytes using pdfplumber.
    Returns (extracted_text, page_count, table_count).
    """
    if not raw_bytes:
        return "", 0, 0

    if pdfplumber is not None:
        try:
            page_blocks: List[str] = []
            total_tables = 0
            with pdfplumber.open(io.BytesIO(raw_bytes)) as pdf:
                page_count = len(pdf.pages)
                for idx, page in enumerate(pdf.pages, start=1):
                    page_text = (page.extract_text(x_tolerance=2, y_tolerance=3) or "").strip()
                    tables = page.extract_tables() or []
                    table_texts: List[str] = []
                    for tbl in tables:
                        rendered = _format_table_rows(tbl)
                        if rendered:
                            total_tables += 1
                            table_texts.append(f"[Bảng biểu Trang {idx}]\n{rendered}")

                    combined_page = "\n\n".join(
                        part for part in [f"--- Trang {idx} ---", page_text, *table_texts] if part.strip()
                    )
                    if page_text or table_texts:
                        page_blocks.append(combined_page)

            return "\n\n".join(page_blocks).strip(), page_count, total_tables
        except Exception as exc:
            logger.warning("pdfplumber extraction failed (%s); falling back to pypdf.", exc)

    # Fallback to pypdf if pdfplumber is unavailable or encounters malformed stream
    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = [f"--- Trang {i + 1} ---\n{(p.extract_text() or '').strip()}" for i, p in enumerate(reader.pages)]
        return "\n\n".join(pages).strip(), len(reader.pages), 0
    except Exception as exc:
        logger.warning("pypdf fallback failed: %s", exc)
        return "", 0, 0


def _extract_document_content(filename: str, raw_bytes: bytes) -> Tuple[str, int, int]:
    """Return (extracted_text, page_count, table_count) for PDF, DOCX, or TXT files."""
    lower_name = filename.lower()
    if not raw_bytes:
        return "", 0, 0

    if lower_name.endswith(".pdf"):
        return extract_pdf_with_pdfplumber(raw_bytes)

    if lower_name.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(raw_bytes))
            paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
            table_blocks: List[str] = []
            for t_idx, tbl in enumerate(doc.tables, start=1):
                rows_data = [[c.text.strip() for c in row.cells] for row in tbl.rows]
                rendered = _format_table_rows(rows_data)
                if rendered:
                    table_blocks.append(f"[Bảng {t_idx}]\n{rendered}")
            full_text = "\n\n".join([*paragraphs, *table_blocks]).strip()
            est_pages = max(1, (len(full_text) // 2200) + 1)
            return full_text, est_pages, len(table_blocks)
        except Exception as exc:
            logger.warning("DOCX extraction failed for %s: %s", filename, exc)

    if lower_name.endswith((".txt", ".md", ".json")):
        decoded = raw_bytes.decode("utf-8", errors="ignore").strip()
        est_pages = max(1, (len(decoded) // 2500) + 1)
        return decoded, est_pages, 0

    return "", 0, 0


def split_text_into_chunks(text: str, max_chars: int = 1000, overlap_chars: int = 150) -> List[str]:
    """Split extracted Vietnamese HSMT text into clean semantic chunks preserving paragraph boundaries."""
    cleaned = re.sub(r"\n{3,}", "\n\n", text.strip())
    if not cleaned:
        return []

    paragraphs = [p.strip() for p in cleaned.split("\n\n") if p.strip()]
    chunks: List[str] = []
    current = ""

    for para in paragraphs:
        if len(para) > max_chars:
            if current:
                chunks.append(current.strip())
                current = ""
            start = 0
            while start < len(para):
                end = min(len(para), start + max_chars)
                chunks.append(para[start:end].strip())
                if end >= len(para):
                    break
                start = max(start + 1, end - overlap_chars)
        elif not current:
            current = para
        elif len(current) + 2 + len(para) <= max_chars:
            current = f"{current}\n\n{para}"
        else:
            chunks.append(current.strip())
            tail = current[-overlap_chars:] if len(current) > overlap_chars else ""
            current = f"{tail}\n{para}".strip() if tail else para

    if current.strip():
        chunks.append(current.strip())

    return chunks


def parse_and_store_hsmt(
    filename: str,
    raw_bytes: bytes,
    storage_filename: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Extract real text & tables via pdfplumber, split into chunks, store metadata in PostgreSQL (tenders + tender_chunks)
    and job status in Redis, and return page_count, character_count, and preview_snippet.
    """
    safe_name = sanitize_filename(filename, default="E-HSMT_Goi_Thau_Sovereign_AI_2026.pdf")
    if raw_bytes:
        disk_name = sanitize_filename(storage_filename) if storage_filename else build_storage_name(safe_name)
        base_dir = settings.sample_hsmt_dir.resolve()
        dest_path = (base_dir / disk_name).resolve()
        if dest_path.parent != base_dir:
            raise ValueError("Đường dẫn lưu trữ tệp không hợp lệ.")
        dest_path.write_bytes(raw_bytes)

    # 1. Create tender record in PostgreSQL and initialize PROCESSING job status in Redis
    tender_id = create_tender_record(filename=safe_name, status="processing")
    cache_set_json(
        f"job:tender:{tender_id}",
        {
            "tender_id": tender_id,
            "filename": safe_name,
            "job_status": "PROCESSING",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
    )

    # 2. Extract real PDF text & tables using pdfplumber
    extracted_text, page_count, table_count = _extract_document_content(safe_name, raw_bytes)

    # 3. Run VNPT SmartReader / keyword-aware HSMT structuring
    ocr_result = vnpt_client.ocr_document(
        filename=safe_name,
        raw_bytes=raw_bytes,
        extracted_text_hint=extracted_text,
    )
    final_text = ocr_result["text"]
    structured = ocr_result["structured_hsmt"]

    if page_count == 0:
        # Built-in sample HSMT fallback when no binary PDF was uploaded
        page_count = 18
        table_count = 4

    character_count = len(final_text)
    normalized_preview = re.sub(r"\s+", " ", final_text).strip()
    preview_snippet = (
        normalized_preview[:650] + ("..." if len(normalized_preview) > 650 else "")
    )

    # 4. Chunk text and store 1536-dim embeddings in PostgreSQL (tender_chunks)
    text_chunks = split_text_into_chunks(final_text, max_chars=1000, overlap_chars=120)
    if not text_chunks:
        text_chunks = [
            f"[{c['clause_ref']}] {c['title']}: {c['content']}"
            for c in structured.get("clauses", MOCK_HSMT_STRUCTURED["clauses"])
        ]

    chunks_with_embeddings = [
        {
            "content": chunk_str,
            "embedding": vnpt_client.embed_text(chunk_str, dim=1536),
        }
        for chunk_str in text_chunks
    ]
    save_tender_chunks(tender_id=tender_id, chunks_with_embeddings=chunks_with_embeddings)

    db_status = f"completed|p={page_count}|c={character_count}|k={len(chunks_with_embeddings)}"
    update_tender_status(tender_id=tender_id, status=db_status)

    summary = TenderSummary(
        tender_id=tender_id,
        filename=safe_name,
        status=db_status,
        job_status="COMPLETED",
        page_count=page_count,
        character_count=character_count,
        table_count=table_count,
        chunk_count=len(chunks_with_embeddings),
        preview_snippet=preview_snippet,
        detected_domain=structured.get("detected_domain", "CNTT, Phần mềm & Chuyển đổi số"),
        detected_keywords=structured.get("detected_keywords", []),
        package_name=structured["package_name"],
        package_code=structured["package_code"],
        procuring_entity=structured["procuring_entity"],
        budget_vnd=int(structured["budget_vnd"]),
        bid_security_vnd=int(structured["bid_security_vnd"]),
        bid_validity_days=int(structured["bid_validity_days"]),
        bid_closing_date=structured["bid_closing_date"],
        ocr_engine=ocr_result["engine"],
    )

    # 5. Store COMPLETED job status & parsed payload in Redis
    job_payload = {
        "tender_id": tender_id,
        "filename": safe_name,
        "job_status": "COMPLETED",
        "page_count": page_count,
        "character_count": character_count,
        "table_count": table_count,
        "chunk_count": len(chunks_with_embeddings),
        "preview_snippet": preview_snippet,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    cache_set_json(f"job:tender:{tender_id}", job_payload)

    payload = {
        "summary": summary.model_dump(),
        "structured": structured,
        "job": job_payload,
    }
    cache_set_json(f"hsmt:tender:{tender_id}", payload)
    cache_set_json("hsmt:latest", payload)
    return payload


def get_tender_job_status(tender_id: int) -> Optional[Dict[str, Any]]:
    return cache_get_json(f"job:tender:{tender_id}")


def get_or_default_hsmt(tender_id: Optional[int] = None) -> Dict[str, Any]:
    """Load parsed HSMT by tender_id from Redis/DB, or bootstrap default sample HSMT seamlessly."""
    if tender_id is not None:
        cached = cache_get_json(f"hsmt:tender:{tender_id}")
        if cached:
            return cached
        rec = get_tender_record(tender_id)
        if rec:
            default_preview = " ".join(
                f"[{c['clause_ref']}] {c['content']}" for c in MOCK_HSMT_STRUCTURED["clauses"]
            )[:650]
            summary = TenderSummary(
                tender_id=rec["id"],
                filename=rec["filename"],
                status=rec["status"],
                job_status="COMPLETED",
                page_count=18,
                character_count=len(default_preview),
                table_count=4,
                chunk_count=len(MOCK_HSMT_STRUCTURED["clauses"]),
                preview_snippet=default_preview,
                detected_domain=MOCK_HSMT_STRUCTURED["detected_domain"],
                detected_keywords=MOCK_HSMT_STRUCTURED["detected_keywords"],
                package_name=MOCK_HSMT_STRUCTURED["package_name"],
                package_code=MOCK_HSMT_STRUCTURED["package_code"],
                procuring_entity=MOCK_HSMT_STRUCTURED["procuring_entity"],
                budget_vnd=int(MOCK_HSMT_STRUCTURED["budget_vnd"]),
                bid_security_vnd=int(MOCK_HSMT_STRUCTURED["bid_security_vnd"]),
                bid_validity_days=int(MOCK_HSMT_STRUCTURED["bid_validity_days"]),
                bid_closing_date=MOCK_HSMT_STRUCTURED["bid_closing_date"],
                ocr_engine="VNPT SmartReader OCR v3.2 (Mock Sovereign Mode)",
            )
            return {"summary": summary.model_dump(), "structured": MOCK_HSMT_STRUCTURED}

    latest = cache_get_json("hsmt:latest")
    if latest:
        return latest

    return parse_and_store_hsmt(
        filename="E-HSMT_IB2600489125_NenTangDuLieu_AI_CongVu.pdf",
        raw_bytes=b"",
    )


def load_company_profile(
    profile_id: str = "profile_valid",
    override: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Load seeded company profile JSON from /app/data/company_profiles/ with strict ID validation."""
    if override:
        return override

    if not is_valid_profile_id(profile_id):
        raise ValueError("Mã hồ sơ năng lực không hợp lệ.")

    base_dir = settings.company_profiles_dir.resolve()
    profile_path = (base_dir / f"{profile_id}.json").resolve()
    if profile_path.parent != base_dir or not profile_path.exists():
        raise FileNotFoundError(f"Không tìm thấy hồ sơ năng lực: {profile_id}.json")
    return json.loads(profile_path.read_text(encoding="utf-8"))


def list_company_profiles() -> List[Dict[str, Any]]:
    profiles: List[Dict[str, Any]] = []
    for file_path in sorted(settings.company_profiles_dir.glob("*.json")):
        try:
            data = json.loads(file_path.read_text(encoding="utf-8"))
            profiles.append(
                {
                    "profile_id": data.get("profile_id", file_path.stem),
                    "profile_name": data.get("profile_name", file_path.stem),
                    "company_name": data.get("company_info", {}).get("company_name", ""),
                    "tax_code": data.get("company_info", {}).get("tax_code", ""),
                }
            )
        except Exception as exc:
            logger.warning("Skipping invalid profile %s: %s", file_path, exc)
    return profiles
