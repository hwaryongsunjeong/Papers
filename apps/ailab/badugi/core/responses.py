"""고정 문구. 모델 없이도 나가야 하는 안내(위기·차단·오류)는 모두 여기서 온다."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from badugi.core.config import ROOT

RESPONSES_FILE = ROOT / "responses.json"
REQUIRED_KEYS = frozenset({
    "crisis", "blocked", "refused", "inappropriate", "output_blocked",
    "invalid_empty", "invalid_long", "invalid_chars", "unavailable", "quiz_hint",
})
# 위기 안내에 반드시 들어가야 하는 연락처. 문구를 고치다 빠뜨리지 않게 불러올 때 확인한다.
CRISIS_CONTACTS = ("109", "1388", "112", "119")


class ResponsesError(ValueError):
    pass


def load_responses(path: Path = RESPONSES_FILE) -> dict[str, str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise ResponsesError("responses.json cannot be read") from None
    if not isinstance(data, dict) or set(data) != REQUIRED_KEYS:
        raise ResponsesError("responses.json keys do not match")
    if not all(isinstance(v, str) and v.strip() for v in data.values()):
        raise ResponsesError("responses.json has an empty text")
    if not all(contact in data["crisis"] for contact in CRISIS_CONTACTS):
        raise ResponsesError("crisis text is missing a contact number")
    return data


@lru_cache(maxsize=1)
def responses() -> dict[str, str]:
    return load_responses()


def text(key: str) -> str:
    return responses()[key]
