"""Upload validation helpers: extension allowlist, magic-byte checks and filename sanitization."""

import io
import re
import uuid
import zipfile
from pathlib import Path
from typing import Optional

PROFILE_ID_PATTERN = r"^[A-Za-z0-9_\-]{1,64}$"
_PROFILE_ID_RE = re.compile(PROFILE_ID_PATTERN)

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
PDF_MAGIC = b"%PDF-"
DOCX_MAGIC = b"PK\x03\x04"


class UploadValidationError(ValueError):
    """Raised when an uploaded file fails extension or content validation."""


def is_valid_profile_id(profile_id: str) -> bool:
    return bool(_PROFILE_ID_RE.fullmatch(profile_id or ""))


def sanitize_filename(filename: Optional[str], default: str = "E-HSMT.pdf") -> str:
    """Strip directories (both / and \\), control chars and unsafe symbols; keep Vietnamese letters."""
    raw = (filename or "").replace("\\", "/")
    base = Path(raw).name
    base = re.sub(r"[\x00-\x1f\x7f]", "", base)
    base = re.sub(r"[^\w.\- ]+", "_", base, flags=re.UNICODE).strip(" ._")
    base = re.sub(r"\s+", "_", base)
    if not base:
        return default
    stem, dot, ext = base.rpartition(".")
    if dot and len(base) > 120:
        base = f"{stem[: 120 - len(ext) - 1]}.{ext}"
    return base[:120]


def build_storage_name(display_name: str) -> str:
    """Unique, collision-free on-disk name: <uuid4>_<sanitized-name>."""
    return f"{uuid.uuid4().hex}_{sanitize_filename(display_name)}"


def validate_upload(filename: str, content: bytes) -> str:
    """Validate extension + magic bytes. Returns the normalized extension."""
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise UploadValidationError(
            "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận tài liệu E-HSMT dạng .pdf hoặc .docx."
        )
    if not content:
        raise UploadValidationError("Tệp tải lên rỗng. Vui lòng chọn lại tài liệu E-HSMT.")

    if ext == ".pdf":
        if not content.startswith(PDF_MAGIC):
            raise UploadValidationError(
                "Nội dung tệp không phải PDF hợp lệ (sai chữ ký %PDF). Tệp có thể đã bị đổi đuôi."
            )
    elif ext == ".docx":
        if not content.startswith(DOCX_MAGIC):
            raise UploadValidationError(
                "Nội dung tệp không phải DOCX hợp lệ (sai chữ ký ZIP). Tệp có thể đã bị đổi đuôi."
            )
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                if "word/document.xml" not in zf.namelist():
                    raise UploadValidationError("Tệp ZIP không chứa cấu trúc tài liệu Word (.docx) hợp lệ.")
        except zipfile.BadZipFile as exc:
            raise UploadValidationError("Tệp DOCX bị hỏng hoặc không đọc được.") from exc
    return ext
