"""문서 본문을 겹치는 청크로 나눈다. 문단·문장 경계에서 자르는 것을 우선한다."""

from __future__ import annotations

import re

# DEFAULT: 로컬 MiniLM(입력 128토큰)에 맞춘 크기. AWS에서 OpenAI 모델로 다시 확인한다.
CHUNK_SIZE = 240
CHUNK_OVERLAP = 40
MAX_CHUNKS = 200  # DEFAULT: 이보다 긴 문서(약 4만 자)는 잘라내지 않고 색인을 거부한다

_BREAK = re.compile(r"\n+|[.!?。](?=\s)|다\.(?=\s)")


def chunk_text(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    if size <= 0 or overlap < 0 or overlap >= size // 2:
        raise ValueError("Invalid chunk size/overlap")
    text = text.strip()
    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            # 구간 뒤쪽 절반에 있는 마지막 경계에서 자르므로 매번 앞으로 나아간다.
            breaks = [m.end() for m in _BREAK.finditer(text, start, end) if m.end() - start >= size // 2]
            if breaks:
                end = breaks[-1]
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(text):
            break
        start = end - overlap
    if len(chunks) > MAX_CHUNKS:
        raise ValueError("Document too long to index")
    return chunks


MARKDOWN_CHUNK_SIZE = 800
MARKDOWN_CHUNK_OVERLAP = 100
_HEADING = re.compile(r"(?=\n#{1,6}\s)")


def chunk_markdown(text: str, size: int = MARKDOWN_CHUNK_SIZE, overlap: int = MARKDOWN_CHUNK_OVERLAP) -> list[str]:
    """마크다운 헤더·빈 줄 경계를 우선 보존하며 청크로 나눈다(운영 기본 800/100)."""
    if size <= 0 or overlap < 0 or overlap >= size // 2:
        raise ValueError("Invalid chunk size/overlap")
    text = text.strip()
    if not text:
        return []
    sections = [s.strip() for s in _HEADING.split(text) if s.strip()]
    chunks: list[str] = []
    for section in sections:
        if len(section) <= size:
            chunks.append(section)
        else:
            chunks.extend(chunk_text(section, size=size, overlap=overlap))
    if len(chunks) > MAX_CHUNKS:
        raise ValueError("Document too long to index")
    return chunks
