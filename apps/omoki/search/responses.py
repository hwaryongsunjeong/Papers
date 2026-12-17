"""서버가 고르는 고정 문구. 안내 문장은 모델에게 쓰게 하지 않는다.

문구는 responses.json에서 고치며 코드 변경 없이 반영된다(호출할 때마다 다시 읽는다).
"""

from __future__ import annotations

import secrets
from pathlib import Path

from typing import Annotated

from pydantic import Field, StringConstraints

from common.contracts import Contract

RESPONSES_FILE = Path(__file__).with_name("responses.json")
Text = Annotated[str, StringConstraints(min_length=1, max_length=500)]


class ResponseTexts(Contract):
    greeting: list[Text] = Field(min_length=1, max_length=5)
    thanks: Text
    farewell: Text
    intro: Text
    clarify: Text
    unsupported: Text
    metadata_unsupported: Text
    no_evidence: Text
    insufficient_evidence: Text
    too_long: Text
    metadata_clarify: Text
    metadata_none: Text
    inappropriate: Text
    blocked: Text
    unavailable: Text
    unauthorized: Text


FIXED_KEYS = tuple(name for name in ResponseTexts.model_fields if name != "greeting")


def load_texts(path: Path = RESPONSES_FILE) -> ResponseTexts:
    return ResponseTexts.model_validate_json(path.read_text(encoding="utf-8"))


def text_for(key: str, path: Path = RESPONSES_FILE) -> str:
    """key는 FIXED_KEYS 또는 small_talk 종류(greeting·thanks·farewell)."""
    texts = load_texts(path)
    if key == "greeting":
        return secrets.choice(texts.greeting)
    if key not in FIXED_KEYS:
        raise KeyError(key)
    return getattr(texts, key)


def all_texts(path: Path = RESPONSES_FILE) -> list[str]:
    texts = load_texts(path)
    return [*texts.greeting, *(getattr(texts, key) for key in FIXED_KEYS)]
