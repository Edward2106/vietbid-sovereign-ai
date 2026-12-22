import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_data_dir() -> str:
    docker_path = Path("/app/data")
    if docker_path.exists():
        return str(docker_path)
    local_path = Path(__file__).resolve().parents[3] / "data"
    return str(local_path)


class Settings(BaseSettings):
    APP_NAME: str = "VietBid Sovereign AI API"
    APP_VERSION: str = "1.0.0"

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://vietbid:vietbid_secret@postgres:5432/vietbid_db",
    )
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://redis:6379/0")

    VNPT_API_KEY: str = os.getenv("VNPT_API_KEY", "mock-vnpt-key")
    VNPT_TOKEN_ID: str = os.getenv("VNPT_TOKEN_ID", "")
    VNPT_TOKEN_KEY: str = os.getenv("VNPT_TOKEN_KEY", "")
    VNPT_LLM_ENDPOINT: str = os.getenv(
        "VNPT_LLM_ENDPOINT",
        "https://api.idg.vnpt.vn/llm-service/v1/chat/completions",
    )
    VNPT_OCR_ENDPOINT: str = os.getenv(
        "VNPT_OCR_ENDPOINT",
        "https://api.idg.vnpt.vn/smartreader-service/v1/ocr/document",
    )
    USE_MOCK_LLM: bool = os.getenv("USE_MOCK_LLM", "true").lower() in ("true", "1", "yes")

    DATA_DIR: str = os.getenv("DATA_DIR", _default_data_dir())

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sample_hsmt_dir(self) -> Path:
        path = Path(self.DATA_DIR) / "sample_hsmt"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def company_profiles_dir(self) -> Path:
        path = Path(self.DATA_DIR) / "company_profiles"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def exports_dir(self) -> Path:
        path = Path(self.DATA_DIR) / "exports"
        path.mkdir(parents=True, exist_ok=True)
        return path


settings = Settings()
