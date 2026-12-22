import json
import logging
from typing import Any, Dict, Optional

import redis

from app.core.config import settings

logger = logging.getLogger(__name__)

_redis_client: Optional[redis.Redis] = None
_memory_cache: Dict[str, str] = {}


def get_redis_client() -> Optional[redis.Redis]:
    global _redis_client
    if _redis_client is None:
        try:
            _redis_client = redis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                socket_connect_timeout=2,
                socket_timeout=2,
            )
        except Exception as exc:
            logger.warning("Could not initialize Redis client: %s", exc)
            _redis_client = None
    return _redis_client


def check_redis_health() -> bool:
    client = get_redis_client()
    if client is None:
        return False
    try:
        return bool(client.ping())
    except Exception as exc:
        logger.warning("Redis ping failed (using in-memory cache fallback): %s", exc)
        return False


def cache_set_json(key: str, payload: Any, ttl_seconds: int = 7200) -> None:
    serialized = json.dumps(payload, ensure_ascii=False)
    client = get_redis_client()
    if client is not None:
        try:
            client.setex(key, ttl_seconds, serialized)
            return
        except Exception as exc:
            logger.warning("Redis setex fallback to memory for %s: %s", key, exc)
    _memory_cache[key] = serialized


def cache_get_json(key: str) -> Optional[Any]:
    client = get_redis_client()
    if client is not None:
        try:
            raw = client.get(key)
            if raw is not None:
                return json.loads(raw)
        except Exception as exc:
            logger.warning("Redis get fallback to memory for %s: %s", key, exc)
    raw_mem = _memory_cache.get(key)
    return json.loads(raw_mem) if raw_mem is not None else None
