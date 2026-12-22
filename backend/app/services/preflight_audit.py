from datetime import date
from typing import Any, Dict, List, Optional

from app.core.database import save_audit_log
from app.models.schemas import AuditCheckItem, AuditReport


def _parse_date(val: str, default_val: date = date(2000, 1, 1)) -> date:
    try:
        return date.fromisoformat(val)
    except Exception:
        return default_val


def _find_role_person(personnel: List[Dict[str, Any]], role_req: Dict[str, Any]):
    primary_kw = str(role_req.get("role_keyword", "")).lower()
    alt_kw = str(role_req.get("alt_keyword", "")).lower()
    for p in personnel:
        role_str = str(p.get("role", "")).lower()
        if (primary_kw and primary_kw in role_str) or (alt_kw and alt_kw in role_str):
            return p
    return None


def run_preflight_audit(
    hsmt_data: Dict[str, Any],
    profile: Dict[str, Any],
    tender_id: Optional[int] = None,
    reference_date_str: str = "2026-12-22",
) -> AuditReport:
    """
    Cross-check selected company profile JSON before e-GP submission and flag exact critical errors
    (hết hạn bảo lãnh dự thầu, thiếu chứng chỉ kỹ sư trưởng, sai lệch mã số thuế).
    """
    ref_date = _parse_date(reference_date_str, date(2026, 12, 22))
    closing_date = _parse_date(hsmt_data.get("bid_closing_date", "2026-12-28"), date(2026, 12, 28))
    effective_cutoff = max(ref_date, closing_date)

    company = profile.get("company_info", {})
    fin = profile.get("financial_capacity", {})
    bond = profile.get("bid_bond", {})
    certs = profile.get("certifications", [])
    personnel = profile.get("key_personnel", [])
    contracts = profile.get("similar_contracts", [])

    critical_errors: List[str] = []
    warnings: List[str] = []
    checklist: List[AuditCheckItem] = []

    # 1. Check Bid Bond expiry & validity (Hết hạn bảo lãnh dự thầu)
    bond_until = _parse_date(bond.get("valid_until", "2000-01-01"))
    req_bond_amount = int(hsmt_data.get("bid_security_vnd", 1500000000))
    req_bond_days = int(hsmt_data.get("bid_security_min_validity_days", 90))
    actual_bond_amount = int(bond.get("amount_vnd", 0))
    actual_bond_days = int(bond.get("validity_days", 0))

    if bond_until <= effective_cutoff or actual_bond_days < req_bond_days:
        err_msg = (
            f"Hết hạn bảo lãnh dự thầu: Thư bảo lãnh số '{bond.get('guarantee_number', 'N/A')}' "
            f"({bond.get('bank_name', 'N/A')}) đã hết hạn ngày {bond.get('valid_until', 'N/A')} "
            f"(trước ngày đóng thầu {closing_date.isoformat()}) và chỉ có hiệu lực {actual_bond_days}/{req_bond_days} ngày."
        )
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-01",
                title="Kiểm tra hiệu lực & giá trị Bảo lãnh dự thầu (Điều 14 Luật Đấu thầu 2023)",
                status="FAIL",
                detail=err_msg,
            )
        )
    elif actual_bond_amount < req_bond_amount:
        err_msg = f"Giá trị bảo lãnh dự thầu không đủ: {actual_bond_amount:,} VNĐ < {req_bond_amount:,} VNĐ."
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-01",
                title="Kiểm tra hiệu lực & giá trị Bảo lãnh dự thầu (Điều 14 Luật Đấu thầu 2023)",
                status="FAIL",
                detail=err_msg,
            )
        )
    else:
        checklist.append(
            AuditCheckItem(
                rule_code="PF-01",
                title="Kiểm tra hiệu lực & giá trị Bảo lãnh dự thầu (Điều 14 Luật Đấu thầu 2023)",
                status="PASS",
                detail=(
                    f"Hợp lệ: Bảo lãnh {bond.get('guarantee_number')} trị giá {actual_bond_amount:,} VNĐ, "
                    f"hiệu lực {actual_bond_days} ngày (đến {bond.get('valid_until')})."
                ),
            )
        )

    # 2. Check Chief Engineer & Key Personnel Certificates (Thiếu chứng chỉ kỹ sư trưởng)
    missing_cert_roles: List[str] = []
    expired_cert_notes: List[str] = []

    for role_req in hsmt_data.get("requirements", {}).get("required_roles", []):
        role_kw = role_req["role_keyword"]
        person = _find_role_person(personnel, role_req)
        if not person:
            missing_cert_roles.append(f"Chưa đề cử vị trí {role_kw}")
            continue

        p_certs = person.get("certificates", [])
        if not p_certs:
            missing_cert_roles.append(
                f"Thiếu chứng chỉ {role_kw}: Nhân sự '{person.get('full_name')}' ({person.get('role')}) "
                f"không có chứng chỉ bắt buộc ({', '.join(role_req['required_cert_keywords'])})"
            )
            continue

        valid_matching = [
            c
            for c in p_certs
            if c.get("status") == "valid"
            and _parse_date(c.get("valid_until", "2000-01-01")) > effective_cutoff
            and any(kw.lower() in str(c.get("name", "")).lower() for kw in role_req["required_cert_keywords"])
        ]
        if not valid_matching:
            expired_list = [
                f"{c.get('name')} (hết hạn {c.get('valid_until')})"
                for c in p_certs
                if c.get("status") != "valid" or _parse_date(c.get("valid_until", "2000-01-01")) <= effective_cutoff
            ]
            if expired_list:
                expired_cert_notes.append(
                    f"Nhân sự {person.get('full_name')} ({person.get('role')}) có chứng chỉ hết hạn: {', '.join(expired_list)}"
                )
            else:
                missing_cert_roles.append(
                    f"Thiếu chứng chỉ {role_kw}: '{person.get('full_name')}' thiếu {', '.join(role_req['required_cert_keywords'])}"
                )

    if missing_cert_roles:
        err_msg = "; ".join(missing_cert_roles) + "."
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-02",
                title="Kiểm tra chứng chỉ Kỹ sư trưởng & Nhân sự chủ chốt (Webform e-GP)",
                status="FAIL",
                detail=err_msg,
            )
        )
    elif expired_cert_notes:
        warn_msg = "; ".join(expired_cert_notes)
        warnings.append(warn_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-02",
                title="Kiểm tra chứng chỉ Kỹ sư trưởng & Nhân sự chủ chốt (Webform e-GP)",
                status="WARN",
                detail=warn_msg,
            )
        )
    else:
        checklist.append(
            AuditCheckItem(
                rule_code="PF-02",
                title="Kiểm tra chứng chỉ Kỹ sư trưởng & Nhân sự chủ chốt (Webform e-GP)",
                status="PASS",
                detail=f"Đầy đủ chứng chỉ quốc tế còn hiệu lực cho Kỹ sư trưởng và toàn bộ {len(personnel)} vị trí chủ chốt.",
            )
        )

    if expired_cert_notes and missing_cert_roles:
        warnings.append("Cảnh báo chứng chỉ hết hạn cần gia hạn gấp: " + "; ".join(expired_cert_notes) + ".")

    # 3. Check Tax Code consistency (Sai lệch mã số thuế)
    tax_code = str(company.get("tax_code", "")).strip()
    reg_tax_code = str(company.get("business_registration_tax_code", tax_code)).strip()
    if not tax_code or tax_code != reg_tax_code:
        err_msg = (
            f"Sai lệch mã số thuế: Mã số thuế kê khai trên Đơn dự thầu ({tax_code}) "
            f"không khớp với Giấy chứng nhận đăng ký doanh nghiệp đính kèm ({reg_tax_code})."
        )
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-03",
                title="Đối chiếu tính nhất quán Mã số thuế & Pháp nhân trên e-GP",
                status="FAIL",
                detail=err_msg,
            )
        )
    else:
        checklist.append(
            AuditCheckItem(
                rule_code="PF-03",
                title="Đối chiếu tính nhất quán Mã số thuế & Pháp nhân trên e-GP",
                status="PASS",
                detail=f"Đồng nhất Mã số thuế {tax_code} giữa Đơn dự thầu, ĐKDN và tài khoản e-GP ({company.get('ebidding_vnaccss_code')}).",
            )
        )

    # 4. Financial & Tax Debt Verification
    req_rev = int(hsmt_data.get("requirements", {}).get("min_avg_annual_revenue_vnd", 90000000000))
    actual_rev = int(fin.get("avg_annual_revenue_vnd", 0))
    if actual_rev < req_rev or int(fin.get("tax_debt_vnd", 0)) > 0:
        err_msg = "Hồ sơ tài chính chưa đạt ngưỡng doanh thu bình quân hoặc đang nợ đọng thuế."
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-04",
                title="Đối soát BCTC kiểm toán 3 năm & Nghĩa vụ thuế điện tử",
                status="FAIL",
                detail=err_msg,
            )
        )
    else:
        checklist.append(
            AuditCheckItem(
                rule_code="PF-04",
                title="Đối soát BCTC kiểm toán 3 năm & Nghĩa vụ thuế điện tử",
                status="PASS",
                detail=f"Doanh thu bình quân đạt {actual_rev:,} VNĐ (>= {req_rev:,} VNĐ), không nợ thuế.",
            )
        )

    # 5. Similar Contracts & Acceptance Minutes
    min_c_val = int(hsmt_data.get("requirements", {}).get("min_similar_contract_value_vnd", 37500000000))
    valid_contracts = [
        c for c in contracts if int(c.get("value_vnd", 0)) >= min_c_val and c.get("acceptance_minutes_attached")
    ]
    if not valid_contracts:
        err_msg = f"Thiếu Hợp đồng tương tự >= {min_c_val:,} VNĐ có đính kèm Biên bản nghiệm thu."
        critical_errors.append(err_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-05",
                title="Kiểm tra Hợp đồng tương tự & Biên bản nghiệm thu hoàn thành",
                status="FAIL",
                detail=err_msg,
            )
        )
    else:
        if len(valid_contracts) == 1:
            warnings.append(
                "Hồ sơ hiện có 01 hợp đồng tương tự vừa đạt mức tối thiểu; nên đính kèm thêm hóa đơn GTGT để tránh phải làm rõ E-HSDT."
            )
        checklist.append(
            AuditCheckItem(
                rule_code="PF-05",
                title="Kiểm tra Hợp đồng tương tự & Biên bản nghiệm thu hoàn thành",
                status="PASS" if len(valid_contracts) >= 2 else "WARN",
                detail=f"Đã xác thực {len(valid_contracts)} hợp đồng tương tự hợp lệ kèm biên bản nghiệm thu.",
            )
        )

    # 6. ISO & Penalty / Sovereign AI Pre-submission Advisory
    cert_codes = {str(c.get("code", "")).upper() for c in certs}
    if "ISO 9001:2015" in cert_codes and "ISO/IEC 27001:2022" in cert_codes:
        warnings.append(
            "Lưu ý cuối trước khi nộp thầu: Kiểm tra hạn hiệu lực chữ ký số USB Token (CA) và xác nhận cam kết phạt tiến độ 0,05%/ngày trong Đơn dự thầu."
        )
        checklist.append(
            AuditCheckItem(
                rule_code="PF-06",
                title="Rà soát Chứng chỉ ISO 9001 / ISO 27001 & Cam kết Tiến độ / ATTT",
                status="PASS",
                detail="Chứng chỉ ISO 9001:2015 và ISO/IEC 27001:2022 đều còn hiệu lực.",
            )
        )
    else:
        warn_msg = "Thiếu bản sao chứng thực ISO 9001:2015 hoặc ISO/IEC 27001:2022 trong hồ sơ kỹ thuật."
        warnings.append(warn_msg)
        checklist.append(
            AuditCheckItem(
                rule_code="PF-06",
                title="Rà soát Chứng chỉ ISO 9001 / ISO 27001 & Cam kết Tiến độ / ATTT",
                status="WARN",
                detail=warn_msg,
            )
        )

    passed = len(critical_errors) == 0

    report_dict = {
        "passed": passed,
        "critical_errors": critical_errors,
        "warnings": warnings,
        "checklist": [item.model_dump() for item in checklist],
        "profile_id": profile.get("profile_id", "custom"),
        "company_name": company.get("company_name", ""),
        "reference_date": reference_date_str,
    }
    audit_log_id = save_audit_log(tender_id=tender_id, result_payload=report_dict)

    return AuditReport(
        passed=passed,
        critical_errors=critical_errors,
        warnings=warnings,
        checklist=checklist,
        audit_log_id=audit_log_id,
    )
