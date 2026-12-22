from datetime import date
from typing import Any, Dict, List

from app.models.schemas import GoNoGoResponse, RiskAlert
from app.services.vnpt_client import vnpt_client


def _parse_iso_date(value: str, fallback: date) -> date:
    try:
        return date.fromisoformat(value)
    except Exception:
        return fallback


def _match_role(personnel: List[Dict[str, Any]], role_req: Dict[str, Any]):
    primary_kw = str(role_req.get("role_keyword", "")).lower()
    alt_kw = str(role_req.get("alt_keyword", "")).lower()
    for p in personnel:
        role_str = str(p.get("role", "")).lower()
        if (primary_kw and primary_kw in role_str) or (alt_kw and alt_kw in role_str):
            return p
    return None


def evaluate_go_nogo(hsmt_data: Dict[str, Any], profile: Dict[str, Any]) -> GoNoGoResponse:
    """
    Calculate 0-100 Go/No-Go score, Vietnamese recommendation ("NÊN THAM GIA" / "CÂN NHẮC" / "KHÔNG NÊN"),
    and 3-4 specific Vietnamese risk alerts (bảo lãnh dự thầu, chứng chỉ nhân sự chủ chốt, phạt tiến độ, pháp lý/dữ liệu).
    """
    reqs = hsmt_data.get("requirements", {})
    closing_date = _parse_iso_date(hsmt_data.get("bid_closing_date", "2026-12-28"), date(2026, 12, 28))

    company = profile.get("company_info", {})
    fin = profile.get("financial_capacity", {})
    bond = profile.get("bid_bond", {})
    certs = profile.get("certifications", [])
    personnel = profile.get("key_personnel", [])
    contracts = profile.get("similar_contracts", [])

    risk_alerts: List[RiskAlert] = []
    critical_gaps: List[str] = []

    # 1. Legal & Bid Bond (25 pts)
    legal_score = 25
    tax_code = str(company.get("tax_code", "")).strip()
    reg_tax_code = str(company.get("business_registration_tax_code", tax_code)).strip()
    if not tax_code or tax_code != reg_tax_code:
        legal_score -= 15
        critical_gaps.append("Sai lệch mã số thuế pháp lý")
        risk_alerts.append(
            RiskAlert(
                severity="CRITICAL",
                category="Tư cách pháp lý & Mã số thuế",
                clause_ref="Chương I - Mục 4 & Chương III - Mục 1.1",
                message=(
                    f"Sai lệch Mã số thuế giữa Đơn dự thầu ({tax_code}) và Giấy chứng nhận ĐKDN ({reg_tax_code})."
                ),
                recommendation="Đính chính đồng bộ Mã số thuế trên webform e-GP, Đơn dự thầu và hồ sơ pháp lý trước khi ký số.",
            )
        )

    bond_valid_until = _parse_iso_date(bond.get("valid_until", "2000-01-01"), date(2000, 1, 1))
    req_bond_amount = int(hsmt_data.get("bid_security_vnd", 1500000000))
    req_bond_days = int(hsmt_data.get("bid_security_min_validity_days", 90))

    if bond_valid_until <= closing_date or int(bond.get("validity_days", 0)) < req_bond_days:
        legal_score = max(0, legal_score - 15)
        critical_gaps.append("Hết hạn bảo lãnh dự thầu")
        risk_alerts.append(
            RiskAlert(
                severity="CRITICAL",
                category="Thời hạn Bảo lãnh dự thầu",
                clause_ref="Chương II - BDL Mục 18.2",
                message=(
                    f"Thư bảo lãnh dự thầu số {bond.get('guarantee_number', 'N/A')} hết hạn ngày {bond.get('valid_until')} "
                    f"(trước thời điểm đóng thầu {closing_date.isoformat()}) và chỉ có hiệu lực {bond.get('validity_days', 0)}/{req_bond_days} ngày."
                ),
                recommendation="Đề nghị Ngân hàng phát hành lại Bảo lãnh dự thầu điện tử có hiệu lực tối thiểu 90–120 ngày kể từ ngày đóng thầu.",
            )
        )
    elif int(bond.get("amount_vnd", 0)) < req_bond_amount:
        legal_score = max(0, legal_score - 12)
        critical_gaps.append("Giá trị bảo lãnh dự thầu không đủ")
        risk_alerts.append(
            RiskAlert(
                severity="CRITICAL",
                category="Giá trị Bảo lãnh dự thầu",
                clause_ref="Chương II - BDL Mục 18.1",
                message=f"Giá trị bảo lãnh ({bond.get('amount_vnd', 0):,} VNĐ) thấp hơn yêu cầu HSMT ({req_bond_amount:,} VNĐ).",
                recommendation="Phát hành bổ sung bảo lãnh dự thầu đạt tối thiểu mức quy định tại BDL.",
            )
        )
    else:
        risk_alerts.append(
            RiskAlert(
                severity="LOW",
                category="Thời hạn Bảo lãnh dự thầu",
                clause_ref="Chương II - BDL Mục 18.1 & 18.2",
                message=(
                    f"HSMT yêu cầu bảo đảm dự thầu {req_bond_amount:,} VNĐ, hiệu lực >= {req_bond_days} ngày. "
                    f"Bảo lãnh hiện tại ({bond.get('guarantee_number')}) đạt {int(bond.get('validity_days', 0))} ngày, hợp lệ đến {bond.get('valid_until')}."
                ),
                recommendation="Đính kèm bản gốc thư bảo lãnh điện tử có ký số của Ngân hàng trên hệ thống e-GP trước thời điểm đóng thầu tối thiểu 04 giờ.",
            )
        )

    # 2. Financial Capacity (20 pts)
    fin_score = 20
    min_rev = int(reqs.get("min_avg_annual_revenue_vnd", 90000000000))
    actual_rev = int(fin.get("avg_annual_revenue_vnd", 0))
    if actual_rev < min_rev:
        fin_score -= 12
        critical_gaps.append("Doanh thu bình quân 3 năm chưa đạt")
    elif actual_rev < int(min_rev * 1.15):
        fin_score -= 3

    # 3. Similar Contract Experience (20 pts)
    exp_score = 20
    min_contract_val = int(reqs.get("min_similar_contract_value_vnd", 37500000000))
    qualifying_contracts = [
        c
        for c in contracts
        if int(c.get("value_vnd", 0)) >= min_contract_val and c.get("acceptance_minutes_attached", False)
    ]
    if not qualifying_contracts:
        exp_score = 5
        critical_gaps.append("Thiếu hợp đồng tương tự đạt quy mô")
    elif len(qualifying_contracts) == 1:
        exp_score = 17

    # 4. Key Personnel & Chief Engineer Certifications (20 pts)
    hr_score = 20
    personnel_issues: List[str] = []
    for role_req in reqs.get("required_roles", []):
        role_kw = role_req["role_keyword"]
        matched_person = _match_role(personnel, role_req)
        if not matched_person:
            hr_score = max(0, hr_score - 8)
            personnel_issues.append(f"Chưa đề cử vị trí {role_kw}")
            continue

        valid_certs = [
            c
            for c in matched_person.get("certificates", [])
            if c.get("status") == "valid"
            and _parse_iso_date(c.get("valid_until", "2000-01-01"), date(2000, 1, 1)) > closing_date
        ]
        has_req_cert = any(
            any(kw.lower() in str(c.get("name", "")).lower() for kw in role_req["required_cert_keywords"])
            for c in valid_certs
        )
        if not has_req_cert:
            hr_score = max(0, hr_score - 9)
            personnel_issues.append(
                f"{matched_person.get('full_name')} ({role_kw}) thiếu/hết hạn chứng chỉ {', '.join(role_req['required_cert_keywords'])}"
            )

    if personnel_issues:
        critical_gaps.append("Thiếu chứng chỉ nhân sự chủ chốt / Kỹ sư trưởng")
        risk_alerts.append(
            RiskAlert(
                severity="HIGH",
                category="Yêu cầu Chứng chỉ Nhân sự chủ chốt",
                clause_ref="Chương III - Mục 2.2",
                message="Phát hiện thiếu hụt chứng chỉ bắt buộc của nhân sự chủ chốt: " + "; ".join(personnel_issues) + ".",
                recommendation="Thay thế Kỹ sư trưởng / nhân sự có chứng chỉ quốc tế (CISSP/CKS, CCNP) còn hiệu lực và cập nhật hợp đồng lao động, BHXH.",
            )
        )
    else:
        risk_alerts.append(
            RiskAlert(
                severity="LOW",
                category="Yêu cầu Chứng chỉ Nhân sự chủ chốt",
                clause_ref="Chương III - Mục 2.2",
                message=(
                    "HSMT yêu cầu khắt khe về chứng chỉ quốc tế còn hạn cho Giám đốc Dự án (PMP) và Kỹ sư trưởng (CISSP/CKS) "
                    "cùng cam kết không trùng lặp huy động nhân sự với gói thầu khác."
                ),
                recommendation="Rà soát lịch sử huy động nhân sự trên e-GP để đảm bảo Kỹ sư trưởng và PM không đang bị khóa ở hợp đồng chưa nghiệm thu khác.",
            )
        )

    # 5. Technical, ISO & Penalty Clause Risk Alert (15 pts)
    tech_score = 14
    cert_codes = {str(c.get("code", "")).upper() for c in certs}
    for req_iso in reqs.get("required_isos", ["ISO 9001:2015", "ISO/IEC 27001:2022"]):
        if req_iso.upper() not in cert_codes:
            tech_score = max(0, tech_score - 6)

    penalty_clause = hsmt_data.get(
        "delay_penalty_clause",
        "Phạt chậm tiến độ 0,05% giá trị hợp đồng/ngày chậm trễ, tối đa 8% giá trị hợp đồng.",
    )
    risk_alerts.append(
        RiskAlert(
            severity="MEDIUM",
            category="Điều khoản Phạt tiến độ & Cam kết SLA",
            clause_ref="Chương VII - Điều kiện cụ thể của Hợp đồng",
            message=(
                f"{penalty_clause} Thời gian thực hiện toàn bộ gói thầu giới hạn trong {hsmt_data.get('execution_days', 150)} ngày."
            ),
            recommendation="Lập biểu đồ Gantt chi tiết theo tuần, dự phòng 15% thời gian kiểm thử ATTT & nghiệm thu để tránh rủi ro phạt hợp đồng.",
        )
    )

    if len(risk_alerts) < 4:
        risk_alerts.append(
            RiskAlert(
                severity="MEDIUM",
                category="Chủ quyền Dữ liệu & An toàn Thông tin",
                clause_ref="Chương V - Yêu cầu Kỹ thuật",
                message=(
                    "Yêu cầu toàn bộ mô hình AI/OCR và cơ sở dữ liệu triển khai nội địa (On-Premise / Sovereign Cloud), "
                    "tuân thủ Nghị định 13/2023/NĐ-CP và tiêu chuẩn ATTT Cấp độ 3."
                ),
                recommendation="Thuyết minh rõ kiến trúc xử lý nội địa VNPT AI / Local Container trong Đề xuất kỹ thuật (E-HSĐXKT).",
            )
        )

    total_score = max(0, min(100, legal_score + fin_score + exp_score + hr_score + tech_score))

    has_critical = any(alert.severity == "CRITICAL" for alert in risk_alerts)
    if has_critical or total_score < 55:
        decision = "KHÔNG NÊN"
        if has_critical and total_score >= 55:
            total_score = 42
    elif total_score >= 78:
        decision = "NÊN THAM GIA"
    else:
        decision = "CÂN NHẮC"

    rationale = vnpt_client.generate_strategic_rationale(
        score=total_score,
        decision=decision,
        company_name=company.get("company_name", "Nhà thầu"),
        package_name=hsmt_data.get("package_name", "Gói thầu"),
        detected_domain=hsmt_data.get("detected_domain", "Đấu thầu công"),
        critical_gaps=critical_gaps,
    )

    return GoNoGoResponse(
        score=total_score,
        decision=decision,
        risk_alerts=risk_alerts[:4],
        rationale=rationale,
        category_scores={
            "Pháp lý & Bảo lãnh dự thầu (25đ)": legal_score,
            "Năng lực Tài chính (20đ)": fin_score,
            "Hợp đồng Tương tự (20đ)": exp_score,
            "Nhân sự Chủ chốt & Kỹ sư trưởng (20đ)": hr_score,
            "Kỹ thuật & Sovereign AI (15đ)": tech_score,
        },
    )
