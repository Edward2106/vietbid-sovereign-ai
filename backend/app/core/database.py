from datetime import datetime, timezone
import json
import logging
from typing import Any, Dict, List, Optional

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings

logger = logging.getLogger(__name__)

_engine: Optional[Engine] = None
_SessionLocal = None

# Fallback in-memory storage when running outside Docker without PostgreSQL
_memory_tenders: Dict[int, Dict[str, Any]] = {}
_memory_chunks: Dict[int, List[Dict[str, Any]]] = {}
_memory_audits: List[Dict[str, Any]] = []


def get_engine() -> Optional[Engine]:
    global _engine, _SessionLocal
    if _engine is None:
        try:
            _engine = create_engine(
                settings.DATABASE_URL,
                pool_pre_ping=True,
                connect_args={"connect_timeout": 3},
            )
            _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
        except Exception as exc:
            logger.warning("Could not initialize SQLAlchemy engine: %s", exc)
            _engine = None
    return _engine


def check_db_health() -> bool:
    engine = get_engine()
    if engine is None:
        return False
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:
        logger.warning("PostgreSQL healthcheck failed (falling back to memory): %s", exc)
        return False


def create_tender_record(filename: str, status: str = "processing") -> int:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.begin() as conn:
                row = conn.execute(
                    text(
                        "INSERT INTO tenders (filename, status) "
                        "VALUES (:filename, :status) RETURNING id"
                    ),
                    {"filename": filename[:512], "status": status[:64]},
                ).fetchone()
                if row:
                    return int(row[0])
        except Exception as exc:
            logger.warning("DB insert tender fallback to memory: %s", exc)

    tender_id = len(_memory_tenders) + 1
    _memory_tenders[tender_id] = {
        "id": tender_id,
        "filename": filename[:512],
        "status": status[:64],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    return tender_id


def update_tender_status(tender_id: int, status: str) -> None:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.begin() as conn:
                conn.execute(
                    text("UPDATE tenders SET status = :status WHERE id = :id"),
                    {"status": status[:64], "id": tender_id},
                )
                return
        except Exception as exc:
            logger.warning("DB update tender status fallback to memory: %s", exc)

    if tender_id in _memory_tenders:
        _memory_tenders[tender_id]["status"] = status[:64]


def save_tender_chunks(tender_id: int, chunks_with_embeddings: List[Dict[str, Any]]) -> None:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.begin() as conn:
                for item in chunks_with_embeddings:
                    vec_literal = "[" + ",".join(f"{v:.6f}" for v in item["embedding"]) + "]"
                    conn.execute(
                        text(
                            "INSERT INTO tender_chunks (tender_id, content, embedding) "
                            "VALUES (:tender_id, :content, CAST(:embedding AS vector))"
                        ),
                        {
                            "tender_id": tender_id,
                            "content": item["content"],
                            "embedding": vec_literal,
                        },
                    )
                return
        except Exception as exc:
            logger.warning("DB insert tender_chunks fallback to memory: %s", exc)

    _memory_chunks[tender_id] = chunks_with_embeddings


def get_tender_record(tender_id: int) -> Optional[Dict[str, Any]]:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.connect() as conn:
                row = conn.execute(
                    text("SELECT id, filename, status, created_at FROM tenders WHERE id = :id"),
                    {"id": tender_id},
                ).fetchone()
                if row:
                    return {
                        "id": int(row[0]),
                        "filename": row[1],
                        "status": row[2],
                        "created_at": row[3].isoformat() if hasattr(row[3], "isoformat") else str(row[3]),
                    }
        except Exception as exc:
            logger.warning("DB fetch tender fallback to memory: %s", exc)

    return _memory_tenders.get(tender_id)


def list_tender_records() -> List[Dict[str, Any]]:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.connect() as conn:
                rows = conn.execute(
                    text("SELECT id, filename, status, created_at FROM tenders ORDER BY id DESC LIMIT 25")
                ).fetchall()
                return [
                    {
                        "id": int(r[0]),
                        "filename": r[1],
                        "status": r[2],
                        "created_at": r[3].isoformat() if hasattr(r[3], "isoformat") else str(r[3]),
                    }
                    for r in rows
                ]
        except Exception as exc:
            logger.warning("DB list tenders fallback to memory: %s", exc)

    return sorted(_memory_tenders.values(), key=lambda x: x["id"], reverse=True)


def get_tender_chunks(tender_id: int) -> List[str]:
    engine = get_engine()
    if engine is not None:
        try:
            with engine.connect() as conn:
                rows = conn.execute(
                    text("SELECT content FROM tender_chunks WHERE tender_id = :tid ORDER BY id ASC"),
                    {"tid": tender_id},
                ).fetchall()
                if rows:
                    return [str(r[0]) for r in rows]
        except Exception as exc:
            logger.warning("DB get chunks fallback to memory: %s", exc)

    return [c["content"] for c in _memory_chunks.get(tender_id, [])]


def save_audit_log(tender_id: Optional[int], result_payload: Dict[str, Any]) -> int:
    engine = get_engine()
    if engine is not None:
        try:
            valid_tid = tender_id if (tender_id and get_tender_record(tender_id)) else None
            with engine.begin() as conn:
                row = conn.execute(
                    text(
                        "INSERT INTO audit_logs (tender_id, result_json) "
                        "VALUES (:tender_id, CAST(:result_json AS jsonb)) RETURNING id"
                    ),
                    {
                        "tender_id": valid_tid,
                        "result_json": json.dumps(result_payload, ensure_ascii=False),
                    },
                ).fetchone()
                if row:
                    return int(row[0])
        except Exception as exc:
            logger.warning("DB insert audit_logs fallback to memory: %s", exc)

    audit_id = len(_memory_audits) + 1
    _memory_audits.append(
        {
            "id": audit_id,
            "tender_id": tender_id,
            "result_json": result_payload,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    return audit_id
