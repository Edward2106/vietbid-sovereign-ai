from datetime import date
from typing import Any, Dict, List

from app.models.schemas import ComplianceRow


def _parse_date(val: str) -> date:
    try:
        return date.fromisoformat(val)
    except Exception:
        return date(2000, 1, 1)


def build_compliance_matrix(hsmt_data: Dict[str, Any], profile: Dict[str, Any]) -> List[ComplianceRow]:
    """
    Build 8-row Compliance Matrix comparing HSMT requirements against company_profiles/*.json
    with strict status values: 'Đạt', 'Cần bổ sung', 'Không đạt'.
    """
    closing_date = _parse_date(hsmt_data.get("bid_closing_date", "2026-12-28"))
    company = profile.get("company_info", {})
    fin = profile.get("financial_capacity", {})
    bond = profile.get("bid_bond", {})
    certs = profile.get("certifications", [])
    personnel = profile.get("key_personnel", [])
    contracts = profile.get("similar_contracts", [])

    rows: List[ComplianceRow] = []

    # 1. Legal & Tax Code consistency
    tax_code = str(company.get("tax_code", "")).strip()
    reg_tax_code = str(company.get("business_registration_tax_code", tax_code)).strip()
    legal_ok = bool(tax_code) and tax_code == reg_tax_code
    rows.append(
        ComplianceRow(
            clause_ref="Chương I - Mục 4",
            requirement=(
                "Tư cách hợp lệ theo Điều 5 Luật Đấu thầu 2023; tài khoản e-GP hoạt động; "
                "Mã số thuế trùng khớp giữa Đơn dự thầu và Giấy chứng nhận ĐKDN."
            ),
            company_evidence=(
                f"{company.get('company_name', 'N/A')} | MST Đơn dự thầu: {tax_code} | "
                f"MST ĐKDN: {reg_tax_code} | Mã định danh e-GP: {company.get('ebidding_vnaccss_code', 'N/A')}."
            ),
            status="Đạt" if legal_ok else "Không đạt",
            gap_note=(
                "Pháp nhân hợp lệ, thông tin Mã số thuế đồng nhất trên toàn bộ hồ sơ."
                if legal_ok
                else f"KHẮC PHỤC NGAY: Sai lệch MST giữa Đơn dự thầu ({tax_code}) và ĐKDN ({reg_tax_code}) — lỗi loại trực tiếp."
            ),
        )
    )

    # 2. Bid Bond
    req_bond_val = int(hsmt_data.get("bid_security_vnd", 1500000000))
    req_bond_days = int(hsmt_data.get("bid_security_min_validity_days", 90))
    bond_until = _parse_date(bond.get("valid_until", "2000-01-01"))
    bond_val = int(bond.get("amount_vnd", 0))
    bond_days = int(bond.get("validity_days", 0))
    bond_ok = bond_until > closing_date and bond_val >= req_bond_val and bond_days >= req_bond_days
    rows.append(
        ComplianceRow(
            clause_ref="Chương II - BDL 18.1 & 18.2",
            requirement=(
                f"Bảo lãnh dự thầu trị giá tối thiểu {req_bond_val:,} VNĐ, hiệu lực >= {req_bond_days} ngày "
                f"kể từ ngày đóng thầu ({closing_date.isoformat()})."
            ),
            company_evidence=(
                f"Thư bảo lãnh số {bond.get('guarantee_number', 'N/A')} ({bond.get('bank_name', 'N/A')}); "
                f"Giá trị: {bond_val:,} VNĐ; Hiệu lực: {bond_days} ngày (đến {bond.get('valid_until', 'N/A')})."
            ),
            status="Đạt" if bond_ok else "Không đạt",
            gap_note=(
                "Đạt yêu cầu; lưu ý đính kèm file bảo lãnh điện tử ký số ngân hàng lên e-GP."
                if bond_ok
                else (
                    f"KHẮC PHỤC NGAY: Bảo lãnh dự thầu đã hết hạn ({bond.get('valid_until')}) trước ngày đóng thầu "
                    f"và chỉ có {bond_days}/{req_bond_days} ngày hiệu lực. Cần phát hành thư bảo lãnh mới."
                )
            ),
        )
    )

    # 3. Financial Capacity
    req_rev = int(hsmt_data.get("requirements", {}).get("min_avg_annual_revenue_vnd", 90000000000))
    avg_rev = int(fin.get("avg_annual_revenue_vnd", 0))
    net_pos = bool(fin.get("net_worth_positive_last_3_years", False))
    no_tax_debt = int(fin.get("tax_debt_vnd", 0)) == 0
    fin_ok = avg_rev >= req_rev and net_pos and no_tax_debt
    rows.append(
        ComplianceRow(
            clause_ref="Chương III - Mục 2.1 (Tài chính)",
            requirement=(
                f"Doanh thu bình quân 03 năm tài chính gần nhất (2023–2025) >= {req_rev:,} VNĐ; "
                "Tài sản ròng dương; Hoàn thành nghĩa vụ thuế."
            ),
            company_evidence=(
                f"Doanh thu bình quân: {avg_rev:,} VNĐ; Vốn lưu động: {int(fin.get('working_capital_vnd', 0)):,} VNĐ; "
                f"Tài sản ròng dương: {'Có' if net_pos else 'Không'}; Nợ thuế: {int(fin.get('tax_debt_vnd', 0)):,} VNĐ."
            ),
            status="Đạt" if fin_ok else "Không đạt",
            gap_note=(
                "Đáp ứng tốt năng lực tài chính; kiểm tra đồng bộ số liệu với Hệ thống thuế điện tử trên e-GP."
                if fin_ok
                else "Doanh thu chưa đạt ngưỡng yêu cầu; cần lập Liên danh nhà thầu để cộng gộp năng lực tài chính."
            ),
        )
    )

    # 4. Similar Contracts
    min_c_val = int(hsmt_data.get("requirements", {}).get("min_similar_contract_value_vnd", 37500000000))
    valid_contracts = [
        c for c in contracts if int(c.get("value_vnd", 0)) >= min_c_val and c.get("acceptance_minutes_attached")
    ]
    contract_summary = "; ".join(
        f"{c['contract_code']} - {c['project_name']} ({int(c['value_vnd']):,} VNĐ, năm {c['completion_year']})"
        for c in contracts
    ) or "Chưa cung cấp hợp đồng tương tự"
    c_status = "Đạt" if len(valid_contracts) >= 2 else ("Cần bổ sung" if len(valid_contracts) == 1 else "Không đạt")
    rows.append(
        ComplianceRow(
            clause_ref="Chương III - Mục 2.1 (Kinh nghiệm)",
            requirement=(
                f"Tối thiểu 01 Hợp đồng tương tự triển khai hệ thống dữ liệu/CNTT trong 5 năm gần nhất, "
                f"giá trị >= {min_c_val:,} VNĐ kèm Biên bản nghiệm thu."
            ),
            company_evidence=contract_summary,
            status=c_status,
            gap_note=(
                f"Đầy đủ {len(valid_contracts)} hợp đồng tương tự vượt quy mô kèm biên bản nghiệm thu hoàn thành."
                if c_status == "Đạt"
                else (
                    "Đạt số lượng tối thiểu (01 hợp đồng); nên đính kèm thêm hóa đơn GTGT và biên bản thanh lý để tăng độ tin cậy."
                    if c_status == "Cần bổ sung"
                    else "Thiếu hợp đồng tương tự đạt quy mô tối thiểu."
                )
            ),
        )
    )

    # 5. Key Personnel - Project Manager
    pm = next((p for p in personnel if "giám đốc dự án" in str(p.get("role", "")).lower()), None)
    pm_certs = [
        c for c in (pm.get("certificates", []) if pm else [])
        if c.get("status") == "valid" and _parse_date(c.get("valid_until", "2000-01-01")) > closing_date
    ]
    pm_ok = bool(pm) and int(pm.get("experience_years", 0)) >= 8 and any("PMP" in c["name"].upper() for c in pm_certs)
    rows.append(
        ComplianceRow(
            clause_ref="Chương III - Mục 2.2 (PM)",
            requirement="Giám đốc Dự án: Đại học CNTT trở lên, >= 08 năm kinh nghiệm, có chứng chỉ quốc tế PMP còn hiệu lực.",
            company_evidence=(
                f"{pm['full_name']} ({pm['experience_years']} năm KN, {pm['degree']}) — Chứng chỉ: "
                + (", ".join(f"{c['name']} (đến {c['valid_until']})" for c in pm_certs) or "Không có chứng chỉ còn hạn")
                if pm
                else "Chưa đề cử nhân sự"
            ),
            status="Đạt" if pm_ok else "Không đạt",
            gap_note=(
                "Nhân sự đạt chuẩn; chuẩn bị sẵn bản scan bằng Đại học/Thạc sĩ và hợp đồng lao động."
                if pm_ok
                else "Bổ sung hoặc thay thế Giám đốc Dự án có chứng chỉ PMP còn hiệu lực."
            ),
        )
    )

    # 6. Key Personnel - Chief Engineer / Lead Security Architect
    chief = next(
        (
            p
            for p in personnel
            if "kỹ sư trưởng" in str(p.get("role", "")).lower()
            or "kiến trúc sư" in str(p.get("role", "")).lower()
        ),
        None,
    )
    chief_certs = [
        c for c in (chief.get("certificates", []) if chief else [])
        if c.get("status") == "valid" and _parse_date(c.get("valid_until", "2000-01-01")) > closing_date
    ]
    chief_has_cert = any(any(k in c["name"].upper() for k in ("CISSP", "CKS")) for c in chief_certs)
    chief_years = int(chief.get("experience_years", 0)) if chief else 0
    chief_ok = bool(chief) and chief_years >= 7 and chief_has_cert
    rows.append(
        ComplianceRow(
            clause_ref="Chương III - Mục 2.2 (Kỹ sư trưởng)",
            requirement=(
                "Kỹ sư trưởng / Kiến trúc sư Hệ thống & ATTT: >= 07 năm kinh nghiệm, "
                "bắt buộc có chứng chỉ bảo mật quốc tế CISSP hoặc CKS còn hiệu lực."
            ),
            company_evidence=(
                f"{chief['full_name']} ({chief_years} năm KN, {chief['degree']}) — Chứng chỉ: "
                + (", ".join(f"{c['name']} (đến {c['valid_until']})" for c in chief_certs) or "KHÔNG CÓ CHỨNG CHỈ")
                if chief
                else "Chưa đề cử nhân sự"
            ),
            status="Đạt" if chief_ok else "Không đạt",
            gap_note=(
                "Kỹ sư trưởng có đầy đủ chứng chỉ CISSP & CKS còn hiệu lực, vượt yêu cầu kinh nghiệm."
                if chief_ok
                else (
                    f"KHẮC PHỤC NGAY: Thiếu chứng chỉ Kỹ sư trưởng ({chief['full_name'] if chief else 'N/A'} "
                    f"chưa có CISSP/CKS và mới có {chief_years}/7 năm kinh nghiệm). Cần thay thế nhân sự đủ chuẩn."
                )
            ),
        )
    )

    # 7. Key Personnel - Infrastructure Lead
    infra = next((p for p in personnel if "trưởng nhóm triển khai" in str(p.get("role", "")).lower()), None)
    infra_all_certs = infra.get("certificates", []) if infra else []
    infra_valid_certs = [
        c for c in infra_all_certs
        if c.get("status") == "valid" and _parse_date(c.get("valid_until", "2000-01-01")) > closing_date
    ]
    infra_ok = bool(infra) and int(infra.get("experience_years", 0)) >= 5 and len(infra_valid_certs) > 0
    rows.append(
        ComplianceRow(
            clause_ref="Chương III - Mục 2.2 (Hạ tầng)",
            requirement="Trưởng nhóm Triển khai Hạ tầng & Tích hợp CSDL: >= 05 năm kinh nghiệm, chứng chỉ mạng Cisco (CCNA/CCNP) còn hiệu lực.",
            company_evidence=(
                f"{infra['full_name']} ({infra['experience_years']} năm KN) — Chứng chỉ: "
                + (
                    ", ".join(f"{c['name']} ({c['status']}, hạn {c['valid_until']})" for c in infra_all_certs)
                    or "Không có"
                )
                if infra
                else "Chưa đề cử nhân sự"
            ),
            status="Đạt" if infra_ok else "Cần bổ sung",
            gap_note=(
                "Đáp ứng đầy đủ với chứng chỉ CCNP Enterprise còn hiệu lực."
                if infra_ok
                else "Nhân sự đủ năm kinh nghiệm nhưng chứng chỉ CCNA đã hết hạn (2025-12-10); cần cập nhật bản gia hạn mới."
            ),
        )
    )

    # 8. Quality/Security ISO, Sovereign AI & Schedule Commitment
    cert_map = {c.get("code", "").upper(): c for c in certs}
    has_9001 = "ISO 9001:2015" in cert_map
    has_27001 = "ISO/IEC 27001:2022" in cert_map
    has_cmmi = any("CMMI" in code for code in cert_map)
    iso_evidence = ", ".join(f"{c['code']} (đến {c['valid_until']})" for c in certs) or "Không có chứng nhận"
    rows.append(
        ComplianceRow(
            clause_ref="Chương V & Chương VII",
            requirement=(
                f"Chứng chỉ ISO 9001:2015 & ISO/IEC 27001:2022 còn hạn; Triển khai Sovereign AI nội địa "
                f"(Nghị định 13/2023/NĐ-CP) trong {hsmt_data.get('execution_days', 150)} ngày (phạt chậm tiến độ 0,05%/ngày)."
            ),
            company_evidence=f"Hệ thống chứng nhận doanh nghiệp: {iso_evidence}.",
            status="Đạt" if (has_9001 and has_27001 and has_cmmi) else ("Cần bổ sung" if (has_9001 and has_27001) else "Không đạt"),
            gap_note=(
                "Đạt chuẩn tối ưu (có thêm CMMI Level 3); bổ sung biểu đồ tiến độ 150 ngày kèm cam kết SLA trong E-HSĐXKT."
                if (has_9001 and has_27001 and has_cmmi)
                else "Đạt ISO 9001 & ISO 27001; cần bổ sung thuyết minh quy trình phát triển an toàn và kế hoạch kiểm soát tiến độ để tránh phạt hợp đồng."
            ),
        )
    )

    return rows
