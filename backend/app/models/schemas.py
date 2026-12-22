from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class RiskAlert(BaseModel):
    model_config = ConfigDict(extra="forbid")

    severity: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    category: str = Field(..., min_length=1, description="Nhóm rủi ro đấu thầu")
    clause_ref: str = Field(..., min_length=1, description="Tham chiếu chương/mục HSMT")
    message: str = Field(..., min_length=1, description="Nội dung cảnh báo rủi ro")
    recommendation: str = Field(..., min_length=1, description="Khuyến nghị xử lý")


class GoNoGoResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int = Field(..., ge=0, le=100, description="Điểm đánh giá năng lực dự thầu (0-100)")
    decision: Literal["NÊN THAM GIA", "CÂN NHẮC", "KHÔNG NÊN"] = Field(
        ..., description="Khuyến nghị quyết định dự thầu"
    )
    risk_alerts: List[RiskAlert] = Field(
        default_factory=list, description="Danh sách cảnh báo rủi ro cụ thể từ HSMT & Hồ sơ năng lực"
    )
    rationale: str = Field(default="", description="Tổng hợp nhận định chiến lược từ VNPT AI")
    category_scores: Dict[str, int] = Field(
        default_factory=dict, description="Điểm thành phần theo nhóm tiêu chí"
    )


class ComplianceRow(BaseModel):
    model_config = ConfigDict(extra="forbid")

    clause_ref: str = Field(default="", description="Mã tham chiếu mục HSMT")
    requirement: str = Field(..., min_length=1, description="Yêu cầu của Hồ sơ mời thầu (HSMT)")
    company_evidence: str = Field(..., min_length=1, description="Năng lực / Minh chứng của doanh nghiệp")
    status: Literal["Đạt", "Cần bổ sung", "Không đạt"] = Field(
        ..., description="Trạng thái tuân thủ"
    )
    gap_note: str = Field(..., description="Ghi chú chênh lệch / Hành động cần thực hiện")


class AuditCheckItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rule_code: str
    title: str
    status: Literal["PASS", "WARN", "FAIL"]
    detail: str


class AuditReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    passed: bool = Field(..., description="Kết quả kiểm tra Pre-flight tổng thể")
    critical_errors: List[str] = Field(
        default_factory=list,
        description="Các lỗi nghiêm trọng dẫn đến loại trực tiếp E-HSDT",
    )
    warnings: List[str] = Field(
        default_factory=list,
        description="Các cảnh báo cần làm rõ hoặc rà soát thêm",
    )
    checklist: List[AuditCheckItem] = Field(
        default_factory=list,
        description="Danh mục kiểm tra chi tiết theo Luật Đấu thầu 2023",
    )
    audit_log_id: Optional[int] = Field(default=None, description="ID bản ghi lưu trong bảng audit_logs")


class TenderSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tender_id: int
    filename: str
    status: str = "completed"
    job_status: str = "COMPLETED"
    page_count: int = Field(default=1, ge=0)
    character_count: int = Field(default=0, ge=0)
    table_count: int = Field(default=0, ge=0)
    chunk_count: int = Field(default=0, ge=0)
    preview_snippet: str = Field(default="")
    detected_domain: str = Field(default="CNTT & Chuyển đổi số")
    detected_keywords: List[str] = Field(default_factory=list)
    package_name: str
    package_code: str
    procuring_entity: str
    budget_vnd: int
    bid_security_vnd: int
    bid_validity_days: int
    bid_closing_date: str
    ocr_engine: str


class UploadHSMTResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str
    page_count: int
    character_count: int
    preview_snippet: str
    tender: TenderSummary


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tender_id: Optional[int] = Field(default=None, description="ID gói thầu đã tải lên")
    profile_id: str = Field(default="profile_valid", description="ID hồ sơ năng lực nhà thầu")
    company_profile_override: Optional[Dict[str, Any]] = Field(
        default=None, description="Dữ liệu JSON hồ sơ tùy chỉnh (nếu có)"
    )


class AnalyzeResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tender: TenderSummary
    profile_id: str
    company_name: str
    go_nogo: GoNoGoResponse
    compliance_matrix: List[ComplianceRow]
    preflight_audit: Optional[AuditReport] = None


class MatrixExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tender_id: Optional[int] = None
    profile_id: str = "profile_valid"
    package_name: str = "Gói thầu: Xây dựng Nền tảng Dữ liệu & Trợ lý AI Chuyên ngành Công vụ"
    company_name: str = "Công ty Cổ phần Công nghệ và Hạ tầng Số Sao Việt"
    go_nogo_score: Optional[int] = Field(default=None, ge=0, le=100)
    rows: Optional[List[ComplianceRow]] = None


class AuditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tender_id: Optional[int] = None
    profile_id: str = "profile_valid"
    reference_date: str = Field(
        default="2026-12-22",
        description="Ngày kiểm tra trước thời điểm đóng thầu (YYYY-MM-DD)",
    )
    company_profile_override: Optional[Dict[str, Any]] = None
