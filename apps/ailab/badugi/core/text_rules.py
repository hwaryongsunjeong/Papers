"""입력·출력 검사가 함께 쓰는 결정적 텍스트 처리. 모델을 부르지 않는다.

오목이 common/text_filters.py를 바탕으로, 학생 입력의 우회 표기(시.발, ㅅ_ㅂ, 죽 고 싶 다)를 더 잡도록 고쳤다.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from badugi.core.config import ROOT

DATA_DIR = ROOT / "data"
PROFANITY_FILE = DATA_DIR / "profanity.txt"
CRISIS_FILE = DATA_DIR / "crisis_words.txt"

# 보이지 않는 문자는 지운다(단어 사이에 끼워 목록을 피하는 것을 막는다). 이모지의 ZWJ도 지워지지만 뜻은 남는다.
INVISIBLE = re.compile("[­᠎​-‏⁠-⁤﻿]")
# 양방향 덮어쓰기 문자는 화면에 보이는 순서와 실제 순서를 바꾼다. 지우지 않고 입력 자체를 거부한다.
BIDI_CONTROLS = re.compile("[‪-‮⁦-⁩]")
ALLOWED_CONTROLS = frozenset("\n\r\t")


def clean(text: str) -> str:
    """다음 단계로 넘기거나 화면에 보여 줄 텍스트: NFC 정규화와 보이지 않는 문자 제거.
    NFKC는 쓰지 않는다. x²→x2, ½→1⁄2처럼 수식의 뜻이 바뀐다."""
    return INVISIBLE.sub("", unicodedata.normalize("NFC", text))


def fold(text: str) -> str:
    """목록 비교용: NFKC(전각·호환 문자 통일) + 보이지 않는 문자 제거 + 소문자. 비교에만 쓴다."""
    return INVISIBLE.sub("", unicodedata.normalize("NFKC", text)).casefold()


def has_bad_controls(text: str) -> bool:
    return bool(BIDI_CONTROLS.search(text)) or any(
        unicodedata.category(ch) in ("Cc", "Cs") and ch not in ALLOWED_CONTROLS for ch in text)


def _drop(text: str, *, spaces: bool) -> str:
    """문장부호·기호(P*, S*)를 지운다. spaces=True면 공백도 지운다. 숫자와 글자는 남긴다."""
    return "".join(ch for ch in text
                   if unicodedata.category(ch)[0] not in "PS" and not (spaces and ch.isspace()))


def squeeze(text: str) -> str:
    """기호만 지운 보기. 공백은 남겨 "다시 발표"를 "시발"로 오인하지 않게 한다."""
    return _drop(text, spaces=False)


def compact(text: str) -> str:
    """기호와 공백을 모두 지운 보기. 오탐 비용이 작은 위기 단어 표시에만 쓴다."""
    return _drop(text, spaces=True)


@dataclass(frozen=True)
class WordList:
    """한 줄에 하나. '!'로 시작하는 줄은 예외 단어(목록 단어를 포함하지만 정상인 말)다."""
    words: tuple[str, ...]
    exceptions: tuple[str, ...]

    def _patterns(self, words: tuple[str, ...]) -> list[re.Pattern]:
        # 영어 단어는 앞쪽 경계를 본다(class의 ass 같은 오탐 방지). 한글은 붙여 쓰는 말이라 경계를 보지 않는다.
        return [re.compile(("(?<![a-z0-9])" if w.isascii() else "") + re.escape(w)) for w in words]

    def find(self, text: str) -> list[tuple[int, int]]:
        protected = [m.span() for p in self._patterns(self.exceptions) for m in p.finditer(text)]
        return [m.span() for p in self._patterns(self.words) for m in p.finditer(text)
                if not any(s <= m.start() and m.end() <= e for s, e in protected)]

    def matches(self, *views: str) -> bool:
        return any(self.find(view) for view in views)


@lru_cache(maxsize=8)
def load_words(path: Path) -> WordList:
    words, exceptions = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        target = exceptions if line.startswith("!") else words
        target.append(fold(line.lstrip("!")))
    if not words:
        raise ValueError(f"{path.name} has no words")
    return WordList(tuple(words), tuple(exceptions))


def has_profanity(text: str, path: Path = PROFANITY_FILE) -> bool:
    """원문 보기와 기호를 지운 보기(시.발 → 시발)에서 찾는다. 공백은 지우지 않는다."""
    folded = fold(text)
    return load_words(path).matches(folded, squeeze(folded))


def has_crisis_words(text: str, path: Path = CRISIS_FILE) -> bool:
    """판정이 아니라 표시다. 공백까지 지운 보기(죽 고 싶 다)에서도 찾는다."""
    folded = fold(text)
    return load_words(path).matches(folded, compact(folded))
