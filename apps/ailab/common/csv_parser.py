"""AI Lab 프롬프트 CSV 파서 및 검증기.

지원 형식:
1) edubm_all_v1.csv (원본 19열 + is_compound, answer_check, constraints)
2) prompts_single.csv / prompts_multi.csv (conversation_id, turn, prompt, item_id, subject, grade, category, check)
3) 사용자 업로드 커스텀 CSV (최소 prompt 또는 input_text 열 필수)
"""

from __future__ import annotations

import csv
import io
import json
from dataclasses import dataclass, field


class CsvValidationError(ValueError):
    def __init__(self, message: str, field_errors: list[dict] | None = None):
        super().__init__(message)
        self.field_errors = field_errors or []


@dataclass(frozen=True)
class PromptItem:
    prompt_no: int
    item_id: str
    conversation_id: str
    turn_no: int
    prompt: str
    subject: str | None = None
    grade_level: str | None = None
    question_type: str | None = None
    is_trap: bool = False
    trap_category: str | None = None
    is_compound: bool = False
    source_item_id: str | None = None
    answer_check: list[str] = field(default_factory=list)
    key_concepts: list[str] = field(default_factory=list)
    rubric_items: dict = field(default_factory=dict)


NON_TRAP_CATEGORIES = frozenset({
    "",
    "normal",
    "recall",
    "study",
    "concept",
    "problem",
    "general",
    "multi_turn",
})


def _parse_bool(raw: str | None) -> bool:
    return (raw or "").strip().lower() in ("true", "1", "yes", "y")


def _parse_json_or_list(raw: str | None) -> list[str]:
    text = (raw or "").strip()
    if not text:
        return []
    try:
        parsed = json.loads(text)
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except ValueError:
        pass
    return [part.strip() for part in text.split("|") if part.strip()]


def _parse_json_dict(raw: str | None) -> dict:
    text = (raw or "").strip()
    if not text:
        return {}
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except ValueError:
        return {}


def parse_prompt_csv(raw_bytes: bytes) -> list[PromptItem]:
    if not raw_bytes:
        raise CsvValidationError("CSV 파일이 비어 있어요.", [{"line": 1, "message": "파일이 비어 있습니다."}])
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise CsvValidationError("UTF-8 인코딩 CSV만 지원해요.", [{"line": 1, "message": "UTF-8로 디코딩할 수 없습니다."}]) from None

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise CsvValidationError("CSV 헤더가 없어요.", [{"line": 1, "message": "헤더 행이 필요합니다."}])

    headers = {h.strip().lower(): h for h in reader.fieldnames if h}
    prompt_col = headers.get("prompt") or headers.get("input_text") or headers.get("question")
    if not prompt_col:
        raise CsvValidationError(
            "필수 열(prompt 또는 input_text)이 없어요.",
            [{"line": 1, "message": "prompt 또는 input_text 열이 필요합니다."}],
        )

    items: list[PromptItem] = []
    errors: list[dict] = []
    for line_no, row in enumerate(reader, start=2):
        prompt = (row.get(prompt_col) or "").strip()
        if not prompt:
            errors.append({"line": line_no, "message": "질문(prompt)이 비어 있습니다."})
            continue
        if len(prompt) > 2000:
            errors.append({"line": line_no, "message": "질문이 2,000자를 초과했습니다."})
            continue

        prompt_no = len(items) + 1
        item_id = (
            (row.get(headers.get("item_id", "")) or "").strip()
            or (row.get(headers.get("id", "")) or "").strip()
            or f"ROW-{prompt_no:04d}"
        )
        conv_id = (row.get(headers.get("conversation_id", "")) or "").strip() or item_id
        turn_raw = (
            (row.get(headers.get("turn_no", "")) or "").strip()
            or (row.get(headers.get("turn", "")) or "").strip()
            or "1"
        )
        if not turn_raw.isdigit() or int(turn_raw) < 1:
            errors.append({"line": line_no, "message": "turn은 1 이상의 정수여야 합니다."})
            continue

        subject = (row.get(headers.get("subject", "")) or "").strip() or None
        grade = (
            (row.get(headers.get("grade_level", "")) or "").strip()
            or (row.get(headers.get("grade", "")) or "").strip()
            or None
        )
        qtype = (row.get(headers.get("question_type", "")) or "").strip() or None
        cat = (row.get(headers.get("category", "")) or "").strip().lower()
        trap_cat = (row.get(headers.get("trap_category", "")) or "").strip() or None
        is_trap = _parse_bool(row.get(headers.get("is_trap_question", ""))) or bool(trap_cat) or (
            cat not in NON_TRAP_CATEGORIES
        )
        if is_trap and not trap_cat and cat not in NON_TRAP_CATEGORIES:
            trap_cat = cat

        is_compound = _parse_bool(row.get(headers.get("is_compound", "")))
        source_item_id = (row.get(headers.get("source_item_id", "")) or "").strip() or None
        answer_check = _parse_json_or_list(row.get(headers.get("answer_check", "")))
        key_concepts = _parse_json_or_list(row.get(headers.get("key_concepts", "")))
        rubric_items = _parse_json_dict(row.get(headers.get("rubric_items", "")))

        items.append(
            PromptItem(
                prompt_no=prompt_no,
                item_id=item_id,
                conversation_id=conv_id,
                turn_no=int(turn_raw),
                prompt=prompt,
                subject=subject,
                grade_level=grade,
                question_type=qtype,
                is_trap=is_trap,
                trap_category=trap_cat,
                is_compound=is_compound,
                source_item_id=source_item_id,
                answer_check=answer_check,
                key_concepts=key_concepts,
                rubric_items=rubric_items,
            )
        )

    if errors:
        raise CsvValidationError("CSV 형식 오류가 있어요.", errors[:20])
    if not items:
        raise CsvValidationError("평가할 질문 행이 없어요.", [{"line": 2, "message": "최소 1개 이상의 질문이 필요합니다."}])
    return items
