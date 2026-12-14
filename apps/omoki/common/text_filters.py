"""입력·출력이 함께 쓰는 결정적 텍스트 검사. 모델을 부르지 않는다."""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

PROFANITY_FILE = Path(__file__).resolve().parent.parent / "search" / "profanity.txt"
INVISIBLE = re.compile("[\u200b-\u200f\u2060\ufeff\u00ad]")


def normalize(text: str) -> str:
    """NFKC·소문자, 보이지 않는 문자 제거. 길이가 바뀔 수 있으므로 마스킹 위치 계산에는 쓰지 않는다."""
    return INVISIBLE.sub("", unicodedata.normalize("NFKC", text)).casefold()


def load_profanity(path: Path = PROFANITY_FILE) -> tuple[list[str], list[str]]:
    words, exceptions = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        (exceptions if line.startswith("!") else words).append(normalize(line.lstrip("!")))
    return words, exceptions


def _spans(text: str, words: list[str], exceptions: list[str]) -> list[tuple[int, int]]:
    protected = [(m.start(), m.end()) for word in exceptions for m in re.finditer(re.escape(word), text)]
    spans = []
    for word in words:
        for m in re.finditer(re.escape(word), text):
            if not any(s <= m.start() and m.end() <= e for s, e in protected):
                spans.append((m.start(), m.end()))
    return spans


def has_profanity(text: str, path: Path = PROFANITY_FILE) -> bool:
    words, exceptions = load_profanity(path)
    return bool(_spans(normalize(text), words, exceptions))


def mask_profanity(text: str, path: Path = PROFANITY_FILE) -> str:
    """같은 길이의 *로 가린다. 입력은 NFKC·보이지 않는 문자 제거가 끝난 텍스트여야 한다."""
    words, exceptions = load_profanity(path)
    lowered = text.casefold()
    if len(lowered) != len(text):  # 대소문자 변환으로 길이가 바뀌는 드문 문자가 있으면 위치를 믿을 수 없다
        raise ValueError("Unsupported text for masking")
    chars = list(text)
    for start, end in _spans(lowered, words, exceptions):
        chars[start:end] = "*" * (end - start)
    return "".join(chars)
