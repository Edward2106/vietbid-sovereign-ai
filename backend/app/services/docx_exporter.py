from datetime import datetime
from pathlib import Path
from typing import List, Optional

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

from app.core.config import settings
from app.models.schemas import ComplianceRow


def _set_cell_background(cell, hex_color: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def _set_cell_margins(cell, top: int = 100, bottom: int = 100, left: int = 130, right: int = 130) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tc_mar.append(node)
    tc_pr.append(tc_mar)


def export_compliance_matrix_docx(
    rows: List[ComplianceRow],
    package_name: str,
    company_name: str,
    tender_id: Optional[int] = None,
    profile_id: str = "profile_valid",
    go_nogo_score: Optional[int] = None,
    go_nogo_decision: Optional[str] = None,
) -> Path:
    """
    Generate a professional Vietnamese Word document (.docx) titled:
    'BẢNG MA TRẬN TUÂN THỦ HỒ SƠ MỜI THẦU (COMPLIANCE MATRIX)'
    with styled 5-column table: STT, Yêu cầu HSMT, Năng lực doanh nghiệp, Trạng thái, Ghi chú / Hành động.
    """
    doc = Document()

    # Configure A4 Landscape for clean, readable 5-column procurement compliance matrix
    for section in doc.sections:
        section.orientation = WD_ORIENT.LANDSCAPE
        section.page_width = Cm(29.7)
        section.page_height = Cm(21.0)
        section.top_margin = Cm(1.6)
        section.bottom_margin = Cm(1.6)
        section.left_margin = Cm(1.8)
        section.right_margin = Cm(1.8)

    normal_style = doc.styles["Normal"]
    normal_style.font.name = "Arial"
    normal_style.font.size = Pt(10)

    # Document Title
    header_p = doc.add_paragraph()
    header_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run_title = header_p.add_run("BẢNG MA TRẬN TUÂN THỦ HỒ SƠ MỜI THẦU (COMPLIANCE MATRIX)\n")
    run_title.bold = True
    run_title.font.size = Pt(15)
    run_title.font.color.rgb = RGBColor(0x00, 0x46, 0x8C)

    run_sub = header_p.add_run(
        "Trích xuất tự động bởi VietBid Sovereign AI — Chế độ Xử lý Nội địa (VNPT AI / Local Sovereign Docker)"
    )
    run_sub.italic = True
    run_sub.font.size = Pt(9.5)
    run_sub.font.color.rgb = RGBColor(0x4A, 0x55, 0x68)

    # Summary Metadata Block
    meta_p = doc.add_paragraph()
    meta_p.paragraph_format.space_before = Pt(6)
    meta_p.paragraph_format.space_after = Pt(10)

    timestamp_str = datetime.now().strftime("%d/%m/%Y %H:%M:%S")
    score_str = (
        f"{go_nogo_score}/100 ({go_nogo_decision})"
        if (go_nogo_score is not None and go_nogo_decision)
        else (f"{go_nogo_score}/100" if go_nogo_score is not None else "Đã thẩm định AI")
    )
    tender_label = f"#{tender_id} — {package_name}" if tender_id is not None else package_name

    meta_items = [
        ("Hồ sơ mời thầu (Gói thầu): ", tender_label),
        ("Doanh nghiệp dự thầu: ", f"{company_name} (Mã hồ sơ: {profile_id})"),
        ("Kết quả đánh giá Go/No-Go: ", score_str),
        ("Thời điểm kết xuất báo cáo: ", timestamp_str),
    ]
    for idx, (label, val) in enumerate(meta_items):
        r_lbl = meta_p.add_run(label)
        r_lbl.bold = True
        meta_p.add_run(val + ("\n" if idx < len(meta_items) - 1 else ""))

    # 5-Column Compliance Matrix Table
    headers = [
        "STT",
        "Yêu cầu HSMT",
        "Năng lực doanh nghiệp",
        "Trạng thái",
        "Ghi chú / Hành động",
    ]
    col_widths = [Cm(1.4), Cm(8.0), Cm(8.0), Cm(3.0), Cm(5.7)]

    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    hdr_cells = table.rows[0].cells
    for i, title_text in enumerate(headers):
        hdr_cells[i].width = col_widths[i]
        hdr_cells[i].vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        _set_cell_background(hdr_cells[i], "00468C")
        _set_cell_margins(hdr_cells[i], top=120, bottom=120)
        p = hdr_cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(title_text)
        run.bold = True
        run.font.size = Pt(10)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for idx, item in enumerate(rows, start=1):
        row_cells = table.add_row().cells
        req_text = (
            f"[{item.clause_ref}] {item.requirement}"
            if item.clause_ref
            else item.requirement
        )
        values = [
            str(idx),
            req_text,
            item.company_evidence,
            item.status,
            item.gap_note,
        ]
        bg_zebra = "F8FAFC" if idx % 2 == 0 else "FFFFFF"

        for col_i, text_val in enumerate(values):
            cell = row_cells[col_i]
            cell.width = col_widths[col_i]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            _set_cell_margins(cell)

            p = cell.paragraphs[0]
            if col_i in (0, 3):
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER

            run = p.add_run(text_val)
            run.font.size = Pt(9.5)

            if col_i == 3:
                run.bold = True
                status_norm = item.status.strip().lower()
                if status_norm in ("đạt", "dat"):
                    _set_cell_background(cell, "E6F4EA")
                    run.font.color.rgb = RGBColor(0x13, 0x73, 0x33)
                elif status_norm in ("cần bổ sung", "một phần"):
                    _set_cell_background(cell, "FEF7E0")
                    run.font.color.rgb = RGBColor(0xB0, 0x60, 0x00)
                else:
                    _set_cell_background(cell, "FCE8E6")
                    run.font.color.rgb = RGBColor(0xC5, 0x22, 0x1F)
            else:
                _set_cell_background(cell, bg_zebra)

    # Footer Note
    footer_p = doc.add_paragraph()
    footer_p.paragraph_format.space_before = Pt(12)
    footer_run = footer_p.add_run(
        "Lưu ý nghiệp vụ: Tài liệu được tạo hoàn toàn trên môi trường Sovereign AI nội địa (không gửi dữ liệu ra máy chủ nước ngoài). "
        "Tổ chuyên gia đấu thầu của doanh nghiệp cần đối chiếu chứng từ gốc trước khi ký số USB Token nộp E-HSDT trên Hệ thống mạng đấu thầu quốc gia (e-GP)."
    )
    footer_run.italic = True
    footer_run.font.size = Pt(8.5)
    footer_run.font.color.rgb = RGBColor(0x5F, 0x63, 0x68)

    ts_slug = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_profile = "".join(ch for ch in profile_id if ch.isalnum() or ch in ("_", "-")) or "profile"
    tid_part = f"T{tender_id}_" if tender_id is not None else ""
    filename = f"Compliance_Matrix_{tid_part}{safe_profile}_{ts_slug}.docx"
    output_path = settings.exports_dir / filename
    doc.save(str(output_path))
    return output_path
