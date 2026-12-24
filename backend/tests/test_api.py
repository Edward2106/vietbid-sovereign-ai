import io
import shutil
from pathlib import Path

import pytest
from docx import Document
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app


def _build_minimal_valid_pdf(text: str = "E-HSMT IB2600489125-00 Bao lanh du thau ISO 27001") -> bytes:
    """Create a minimal, standards-compliant 1-page PDF binary for testing."""
    stream = f"BT /F1 12 Tf 50 750 Td ({text}) Tj ET".encode("latin-1")
    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("latin-1") + stream + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    header = b"%PDF-1.4\n"
    offsets = []
    body = bytearray()
    for obj in objects:
        offsets.append(len(header) + len(body))
        body.extend(obj)

    xref_offset = len(header) + len(body)
    xref = [f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("latin-1")]
    for off in offsets:
        xref.append(f"{off:010d} 00000 n \n".encode("latin-1"))
    trailer = (
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF\n"
    ).encode("latin-1")
    return header + bytes(body) + b"".join(xref) + trailer


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Isolate DATA_DIR per test so no temporary exports or uploads pollute the repository."""
    repo_profiles = Path(__file__).resolve().parents[2] / "data" / "company_profiles"
    target_profiles = tmp_path / "company_profiles"
    shutil.copytree(repo_profiles, target_profiles)
    (tmp_path / "sample_hsmt").mkdir(parents=True, exist_ok=True)
    (tmp_path / "exports").mkdir(parents=True, exist_ok=True)

    monkeypatch.setattr(settings, "DATA_DIR", str(tmp_path))
    return TestClient(app)


def test_health_returns_200(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["use_mock_llm"] is True


def test_upload_rejects_invalid_and_spoofed_files_with_400(client: TestClient) -> None:
    # 1. Disallowed extension (.txt)
    res_txt = client.post(
        "/api/upload-hsmt",
        files={"file": ("notes.txt", b"plain text file", "text/plain")},
        data={"use_sample": "false"},
    )
    assert res_txt.status_code == 400
    assert res_txt.json()["error_code"] == "HTTP_400"

    # 2. Spoofed .pdf (wrong magic bytes)
    res_spoof_pdf = client.post(
        "/api/upload-hsmt",
        files={"file": ("fake_hsmt.pdf", b"NOT_A_REAL_PDF_HEADER", "application/pdf")},
        data={"use_sample": "false"},
    )
    assert res_spoof_pdf.status_code == 400

    # 3. Spoofed .docx (wrong magic bytes)
    res_spoof_docx = client.post(
        "/api/upload-hsmt",
        files={"file": ("fake_hsmt.docx", b"<html>not docx</html>", "application/octet-stream")},
        data={"use_sample": "false"},
    )
    assert res_spoof_docx.status_code == 400


def test_upload_rejects_oversized_file_with_413(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)
    oversized = b"%PDF-1.4\n" + (b"A" * (1024 * 1024 + 128))
    res = client.post(
        "/api/upload-hsmt",
        files={"file": ("huge_hsmt.pdf", oversized, "application/pdf")},
        data={"use_sample": "false"},
    )
    assert res.status_code == 413


def test_upload_and_analyze_valid_synthetic_pdf(client: TestClient) -> None:
    pdf_bytes = _build_minimal_valid_pdf()
    # Include path-traversal attempt in filename to confirm sanitization
    up_res = client.post(
        "/api/upload-hsmt",
        files={"file": ("../../etc/HSMT_Synthetic_2026.pdf", pdf_bytes, "application/pdf")},
        data={"use_sample": "false"},
    )
    assert up_res.status_code == 200
    up_body = up_res.json()
    assert up_body["page_count"] >= 1
    assert up_body["character_count"] > 0
    assert ".." not in up_body["tender"]["filename"]
    assert "/" not in up_body["tender"]["filename"]

    tender_id = up_body["tender"]["tender_id"]

    an_res = client.post(
        "/api/analyze",
        json={"tender_id": tender_id, "profile_id": "profile_valid"},
    )
    assert an_res.status_code == 200
    an_body = an_res.json()
    assert 0 <= an_body["go_nogo"]["score"] <= 100
    assert an_body["go_nogo"]["decision"] in ("NÊN THAM GIA", "CÂN NHẮC", "KHÔNG NÊN")
    assert len(an_body["go_nogo"]["risk_alerts"]) >= 3
    assert len(an_body["compliance_matrix"]) >= 6


def test_corrupted_pdf_handled_gracefully(client: TestClient) -> None:
    # Starts with valid %PDF- magic bytes but body is corrupted/truncated
    corrupted_pdf = b"%PDF-1.4\n%%corrupted-binary-stream-without-eof"
    res = client.post(
        "/api/upload-hsmt",
        files={"file": ("corrupted_scan.pdf", corrupted_pdf, "application/pdf")},
        data={"use_sample": "false"},
    )
    assert res.status_code == 200
    assert res.json()["tender"]["tender_id"] >= 1


def test_matrix_export_returns_valid_docx_binary(client: TestClient) -> None:
    pdf_bytes = _build_minimal_valid_pdf()
    up_res = client.post(
        "/api/upload-hsmt",
        files={"file": ("HSMT_Export_Test.pdf", pdf_bytes, "application/pdf")},
        data={"use_sample": "false"},
    )
    tender_id = up_res.json()["tender"]["tender_id"]

    exp_res = client.get(f"/api/matrix/export/{tender_id}", params={"profile_id": "profile_valid"})
    assert exp_res.status_code == 200
    assert (
        exp_res.headers["content-type"]
        == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    assert exp_res.content.startswith(b"PK\x03\x04")

    doc = Document(io.BytesIO(exp_res.content))
    assert len(doc.tables) == 1
    header_texts = [cell.text.strip() for cell in doc.tables[0].rows[0].cells]
    assert header_texts == [
        "STT",
        "Yêu cầu HSMT",
        "Năng lực doanh nghiệp",
        "Trạng thái",
        "Ghi chú / Hành động",
    ]


def test_preflight_audit_valid_vs_seeded_errors_and_invalid_profile(client: TestClient) -> None:
    # 1. Valid contractor profile -> PASSED (0 critical blockers)
    res_valid = client.post("/api/audit", json={"profile_id": "profile_valid"})
    assert res_valid.status_code == 200
    body_valid = res_valid.json()
    assert body_valid["passed"] is True
    assert body_valid["critical_errors"] == []

    # 2. Seeded error profile -> FAILED (exact 3 critical blockers)
    res_err = client.post("/api/audit", json={"profile_id": "profile_seeded_errors"})
    assert res_err.status_code == 200
    body_err = res_err.json()
    assert body_err["passed"] is False
    assert len(body_err["critical_errors"]) == 3

    # 3. Path traversal / malformed profile_id -> HTTP 400
    res_bad = client.post("/api/audit", json={"profile_id": "../etc/passwd"})
    assert res_bad.status_code == 400
