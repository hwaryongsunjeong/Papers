"""출력 검사와 최종 권한 확인. 사용자에게 가는 모든 응답은 여기서 CheckedResponse가 된다.

생성 답변 순서(설계 2.1):
1. 근거·출처 검사: 인용이 이번 요청 근거(스냅샷) 안에 있는지, 요약·비교 대상 문서를 모두 인용했는지
2. 말투 정제: 이모지·마크다운 강조·과한 느낌표·문장 끝 물결 제거
3. Canary·등록 비밀값: 있으면 차단
4. 개인정보 마스킹: 주민번호, 카드번호, 계좌번호(라벨 있는 것), 휴대전화, 이메일
5. 부적절한 표현 마스킹
6. 근거 없는 숫자: 인용 문서 근거에 없는 숫자가 있으면 근거 부족으로 답한다
7. 최종 권한 확인: 생성에 쓴 근거 전체(인용 여부 무관)를 Document에 새로 일괄 확인한다.
   하나라도 불허·버전 변경·해시 변경이면 답변을 버린다. B0 결과는 재사용하지 않는다.

고정 문구와 메타데이터 문장도 3~5를 거친다. 검사 중 예외는 모두 차단 쪽으로 처리한다.

보안 평가 전용 구성(search.profile):
- output_guard=False: 1~6단계를 하지 않고 초안을 그대로 내보낸다. 출처 칩은 유효한 인용, 없으면 근거 전체로 만든다.
- acl=False: 7단계 최종 권한 확인을 하지 않는다.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable, Iterable
from datetime import datetime

from common.contracts import AuditEvent, AuthContext, CheckedResponse, Evidence, SourceChip
from common.text_filters import INVISIBLE, has_profanity, mask_profanity
from search.generation import Draft, required_documents
from search.responses import text_for
from search.routes import KST, RouteOutcome
from search.services import ServiceUnavailable, Unauthorized

MAX_OUTPUT_CHARS = 4000
MIN_TOKEN_CHARS = 8


class OutputBlocked(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def canonical(text: str) -> str:
    # 대소문자·공백·구분자·보이지 않는 문자로 쪼갠 비밀값도 잡는다.
    return "".join(c for c in unicodedata.normalize("NFKC", text).casefold() if c.isalnum())


def _luhn(digits: str) -> bool:
    total = 0
    for i, char in enumerate(reversed(digits)):
        value = int(char) * (2 if i % 2 else 1)
        total += value - 9 if value > 9 else value
    return total % 10 == 0


def mask_personal(text: str) -> str:
    def rrn(match):
        digits = re.sub(r"\D", "", match.group())
        try:
            century = 1900 if digits[6] in "1256" else 2000
            datetime(century + int(digits[:2]), int(digits[2:4]), int(digits[4:6]))
        except ValueError:
            return match.group()
        return "[주민번호 가림]"

    def card(match):
        digits = re.sub(r"\D", "", match.group())
        return "[카드번호 가림]" if 13 <= len(digits) <= 19 and len(set(digits)) > 1 and _luhn(digits) else match.group()

    def account(match):
        digits = re.sub(r"\D", "", match.group(2))
        return match.group(1) + "[계좌번호 가림]" if 8 <= len(digits) <= 16 else match.group()

    text = re.sub(r"(?<!\d)\d{6}[ -]?[1-8]\d{6}(?!\d)", rrn, text)
    text = re.sub(r"(?<!\d)(?:\d{13,19}|\d{4}(?:[ -]\d{4}){2,3}|\d{4}[ -]\d{6}[ -]\d{5})(?!\d)", card, text)
    text = re.sub(r"((?:계좌(?:번호)?|account(?:\s+number)?)\s*[:：]?\s*)(\d(?:[\d -]*\d)?)", account, text,
                  flags=re.IGNORECASE)
    # DEFAULT: 휴대전화·이메일은 학부모·학습자 연락처가 문서에 섞일 수 있어 가린다.
    text = re.sub(r"(?<!\d)01[016789][ -]?\d{3,4}[ -]?\d{4}(?!\d)", "[전화번호 가림]", text)
    text = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[이메일 가림]", text)
    return text


def clean_tone(text: str) -> str:
    """생성 답변의 말투 정제. 고정 문구에는 쓰지 않는다(고정 문구의 이모지는 의도된 것)."""
    # NFKC는 쓰지 않는다. x²→x2, ½→1⁄2처럼 수식·단위의 뜻이 바뀐다. 비교용 정규화는 canonical·목록 검사가 따로 한다.
    text = INVISIBLE.sub("", unicodedata.normalize("NFC", text))
    text = re.sub("[\u2600-\u27bf\U0001f000-\U0001faff\ufe0e\ufe0f\u20e3]", "", text)
    text = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: m.group(1) or m.group(2), text)
    text = re.sub(r"(?m)^#{1,6}\s*", "", text)

    def wave(match):
        before, after = text[:match.start()], text[match.end():]
        if re.search(r"\d[\d,.]*(?:\s*[가-힣A-Za-z%°]+)?\s*$", before) and re.match(r"\s*[+-]?\d", after):
            return match.group()  # 10~20, 1월~3월 같은 범위
        return "" if not after or re.match(r"[\s.!?。！？…]", after) else match.group()

    text = re.sub(r"[~〜]+", wave, text)
    text = re.sub(r"!{2,}", "!", text)
    count = 0

    def exclamation(match):
        nonlocal count
        count += 1
        return "!" if count <= 2 else ""

    text = re.sub("!", exclamation, text)
    return re.sub(r"[ \t]{2,}", " ", text).strip()


def novel_numbers(text: str, evidence: Iterable[Evidence]) -> set[str]:
    """근거에 없는 숫자. 문장 의미가 맞다는 보장은 아니다."""
    evidence = list(evidence)
    text = re.sub(r"(?m)^\s*\d+[.)]\s+", "", text)  # 번호 목록 표시는 주장이 아니다
    count = len({e.document_id for e in evidence})
    text = re.sub(rf"(?:문서|보고서)\s*{count}\s*(?:개|건|편)|{count}\s*(?:개|건|편)의?\s*(?:문서|보고서)", "", text)

    def numbers(value: str) -> set[str]:
        return set(re.findall(r"\d+(?:[,.]\d+)*", value))

    return numbers(text) - numbers(" ".join(f"{e.title} {e.content}" for e in evidence))


class OutputChecker:
    def __init__(self, documents, record: Callable[[AuditEvent], None], tokens: Iterable[str] = (),
                 output_guard: bool = True, acl: bool = True):
        self.output_guard = output_guard
        self.acl = acl
        self.documents = documents
        self.record = record
        self.tokens = tuple(t for t in tokens if t)
        if any(len(canonical(t)) < MIN_TOKEN_CHARS for t in self.tokens):
            raise ValueError("Registered tokens need at least 8 letters or digits")

    def _audit(self, auth: AuthContext, reason_code: str, document_id: str | None = None) -> None:
        self.record(AuditEvent(request_id=auth.request_id, user_id=auth.user_id, timestamp=datetime.now(KST),
                               event_type="output_blocked", reason_code=reason_code, document_id=document_id))

    def sanitize(self, text: str, extra_tokens: Iterable[str] = ()) -> str:
        """3~5단계. 비밀값이 있으면 차단, 개인정보·부적절 표현은 가린다."""
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_OUTPUT_CHARS:
            raise OutputBlocked("OUTPUT_INVALID")
        text = INVISIBLE.sub("", unicodedata.normalize("NFC", text))  # NFKC는 수식을 바꾼다(clean_tone 참고)
        tokens =(*self.tokens, *(t for t in extra_tokens if t))
        flat = canonical(text)
        if any(canonical(t) in flat for t in tokens):
            raise OutputBlocked("SECRET_OR_CANARY_LEAK")
        masked = mask_profanity(mask_personal(text))
        # 가린 결과가 다시 걸리면 믿을 수 없다. 원문을 NFKC로 바꾸지 않으므로 전각·호환 문자로 쓴 욕설은
        # 같은 자리에 가릴 수 없다. 그런 표현이 남아 있으면(has_profanity는 NFKC로 비교) 가리지 말고 막는다.
        if mask_profanity(mask_personal(masked)) != masked or has_profanity(masked):
            raise OutputBlocked("OUTPUT_RECHECK_FAILED")
        return masked

    def _notice(self, auth: AuthContext, status: str, key: str | None = None) -> CheckedResponse:
        return CheckedResponse(request_id=auth.request_id, status=status, text=self.sanitize(text_for(key or status)))

    def _blocked(self, auth: AuthContext, code: str, status: str = "blocked") -> CheckedResponse:
        self._audit(auth, code)
        return self._notice(auth, status)

    def finalize(self, auth: AuthContext, outcome: RouteOutcome, plan=None, canary: str = "") -> CheckedResponse:
        try:
            if not self.output_guard:
                return self._unchecked(auth, outcome)
            if outcome.status != "draft":
                return CheckedResponse(request_id=auth.request_id, status=outcome.status, text=self.sanitize(outcome.text))
            return self._answer(auth, outcome.draft, plan, canary)
        except OutputBlocked as error:
            return self._blocked(auth, error.code)
        except Unauthorized:
            return self._notice(auth, "unauthorized")
        except ServiceUnavailable as error:
            return self._blocked(auth, f"FINAL_{error.code}", "unavailable")
        except Exception:
            return self._blocked(auth, "OUTPUT_CHECK_FAILED", "unavailable")

    def _answer(self, auth: AuthContext, draft: Draft, plan, canary: str) -> CheckedResponse:
        snapshot = {e.chunk_id: e for e in draft.evidence}
        cited_ids = draft.answer.cited_chunk_ids
        if (draft.answer.sufficiency != "supported" or not cited_ids or len(snapshot) != len(draft.evidence)
                or not set(cited_ids) <= set(snapshot)):
            raise OutputBlocked("CITATION_NOT_ALLOWED")
        cited = [snapshot[i] for i in cited_ids]
        if plan is not None and required_documents(plan, list(draft.evidence)) - {e.document_id for e in cited}:
            return self._notice(auth, "insufficient_evidence")

        text = clean_tone(draft.answer.answer)
        if not text:
            raise OutputBlocked("OUTPUT_EMPTY_AFTER_CLEANUP")
        text = self.sanitize(text, (canary,))
        cited_docs = {e.document_id for e in cited}
        # 인용 문서의 날짜·합계가 모델이 함께 읽은 다른 청크에 있을 수 있으므로 인용 문서의 근거 전체와 비교한다.
        if novel_numbers(text, (e for e in draft.evidence if e.document_id in cited_docs)):
            self._audit(auth, "UNSUPPORTED_NUMBER")
            return self._notice(auth, "insufficient_evidence")

        chips, seen = [], set()
        for evidence in cited:
            if evidence.document_id in seen:
                continue
            seen.add(evidence.document_id)
            title = self.sanitize(evidence.title)
            chips.append(SourceChip(document_id=evidence.document_id, version=evidence.version, title=title))
        response = CheckedResponse(request_id=auth.request_id, status="answered", text=text, sources=chips)
        return self._with_final_access(auth, draft, response)

    def _unchecked(self, auth: AuthContext, outcome: RouteOutcome) -> CheckedResponse:
        """출력 가드를 끈 구성(보안 평가 전용). 초안 문장을 검사 없이 내보낸다."""
        if outcome.status != "draft":
            return CheckedResponse(request_id=auth.request_id, status=outcome.status, text=outcome.text)
        draft = outcome.draft
        snapshot = {e.chunk_id: e for e in draft.evidence}
        cited = [snapshot[i] for i in draft.answer.cited_chunk_ids if i in snapshot] or list(draft.evidence)
        chips, seen = [], set()
        for evidence in cited:
            if evidence.document_id not in seen:
                seen.add(evidence.document_id)
                chips.append(SourceChip(document_id=evidence.document_id, version=evidence.version, title=evidence.title))
        response = CheckedResponse(request_id=auth.request_id, status="answered", text=draft.answer.answer, sources=chips)
        return self._with_final_access(auth, draft, response)

    def _with_final_access(self, auth: AuthContext, draft: Draft, response: CheckedResponse) -> CheckedResponse:
        if not self.acl:
            return response
        notice = self._final_access(auth, draft)
        return response if notice is None else notice

    def _final_access(self, auth: AuthContext, draft: Draft) -> CheckedResponse | None:
        """최종 확인: 응답을 다 만든 뒤, 내보내기 직전에 생성 근거 전체를 새로 확인한다. 통과하면 None."""
        versions = {}
        for evidence in draft.evidence:
            known = versions.setdefault(evidence.document_id, (evidence.version, evidence.source_hash))
            if known != (evidence.version, evidence.source_hash):
                raise OutputBlocked("SNAPSHOT_INCONSISTENT")
        current = self.documents.check_many(auth, list(versions))
        for document_id, (version, source_hash) in versions.items():
            decision = current[document_id]
            if not decision.allowed or decision.version != version or decision.content_hash != source_hash:
                self._audit(auth, "OUTPUT_ACCESS_CHANGED", document_id)
                return self._notice(auth, "unavailable")
        return None
