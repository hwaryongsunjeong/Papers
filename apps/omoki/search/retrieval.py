"""본문 근거 찾기: 주제 질문은 Qdrant 검색, 지정 문서는 Document 전체 본문 조회. 둘 다 B0를 거친다.

- Qdrant 필터(STAFF·LEAD는 자기 부서, ADMIN은 승인 문서)는 후보를 줄일 뿐 권한 판정이 아니다.
- B0: 후보 문서를 Document에 일괄 확인한다. 불허 문서는 빼고, 허용됐는데 버전·본문 해시가
  색인과 다르면 요청 전체를 멈춘다(StaleIndex).
- 근거는 B0를 통과한 청크로만 만든다.
- acl=False(보안 평가 전용, search.profile): 부서 필터 없이 검색하고 B0를 건너뛴다. 지정 문서는 Document 서버가
  여전히 권한을 확인한다.
"""

from __future__ import annotations

import math
import re
import time
import unicodedata
from dataclasses import dataclass, field
from typing import Annotated, Literal

import httpx
from pydantic import Field, StringConstraints, ValidationError

from common.chunking import chunk_text
from common.contracts import AuthContext, Contract, Evidence, Id, Sha256, Title, UserFacts
from common.embedding import Embedder, EmbeddingUnavailable
from search.services import ServiceUnavailable
from search.timings import current_timings, elapsed_ms

SEARCH_LIMIT = 20
# DEFAULT: 관련도 = (벡터 점수 + 질문 단어 일치 비율) / 2. 로컬 MiniLM과 eval/retrieval_cases.json으로 정한 값이다.
# 평가 세트가 작아 과적합 위험이 있다. AWS에서 OpenAI 임베딩으로 바꾸면 평가 세트를 늘려 다시 정한다.
MIN_RELEVANCE = 0.5  # 문서의 최고 관련도가 이 값 이상이어야 한다
RELEVANCE_MARGIN = 0.15  # 가장 관련 높은 문서와 이 차이 안에 있는 문서만 함께 근거로 쓴다
MAX_EVIDENCE_CHUNKS = 10
MAX_CHUNKS_PER_DOCUMENT = 5
# DEFAULT: 지정 문서 요약·비교에 넘기는 전체 본문 상한(plan.md 결정 3). 넘으면 잘라내지 않고 안내한다.
MAX_CONTEXT_CHARS = 6000
STOP_WORDS = {"문서", "보고서", "보고", "내용", "알려줘", "찾아줘", "뭐야", "무엇", "어떻게", "설명해줘", "관련",
              # 질문 의도를 나타내는 말. 문서 내용이 아니고 활용형이 달라("많은"/"많고") 일치 비율만 깎는다.
              "가장", "제일", "많은", "적은", "높은", "낮은", "큰", "작은", "몇", "몇개", "몇명", "몇건",
              "언제", "누구", "어디", "얼마", "얼마나", "무슨", "어떤", "왜", "뭐", "뭘"}


class StaleIndex(Exception):
    """허용된 문서의 버전·해시가 색인과 다르다. 근거를 믿을 수 없으므로 요청을 멈춘다."""


class IndexedChunk(Contract):
    document_id: Id
    version: int = Field(ge=1)
    chunk_id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9._:-]{1,120}$")]
    title: Title
    text: Annotated[str, StringConstraints(min_length=1)]
    content_hash: Sha256
    score: float
    department_key: str | None = None


@dataclass
class Found:
    status: Literal["ready", "no_evidence", "clarify", "too_long"]
    evidence: list[Evidence] = field(default_factory=list)
    excluded: list[str] = field(default_factory=list)  # B0에서 빠진 문서 ID(감사 기록용)


class QdrantSearch:
    def __init__(self, url: str, collection: str, embedder: Embedder, timeout: float = 10.0):
        self.url = f"{url}/collections/{collection}/points/search"
        self.embedder = embedder
        self.client = httpx.Client(timeout=timeout)  # 재사용: 호출마다 만들면 약 200ms가 든다

    @staticmethod
    def candidate_filter(user: UserFacts) -> dict:
        if user.role == "ADMIN":
            return {"must": [{"key": "approved", "match": {"value": True}}]}
        return {"must": [{"key": "department", "match": {"value": user.department}}]}

    def search(self, user: UserFacts, query: str, limit: int = SEARCH_LIMIT) -> list[IndexedChunk]:
        return self._search(query, self.candidate_filter(user), limit)

    def search_unfiltered(self, query: str, limit: int = SEARCH_LIMIT) -> list[IndexedChunk]:
        """부서 필터 없는 검색. ACL을 끈 보안 평가에서만 쓴다."""
        return self._search(query, None, limit)

    def _search(self, query: str, candidate_filter: dict | None, limit: int) -> list[IndexedChunk]:
        timings = current_timings()
        t_emb = time.perf_counter()
        vector = self.embedder.embed([query])[0]
        if timings is not None:
            timings.add_ms("embedding_ms", elapsed_ms(t_emb))
        body = {"vector": vector, "limit": limit, "with_payload": True}
        if candidate_filter is not None:
            body["filter"] = candidate_filter
        t_qdrant = time.perf_counter()
        try:
            response = self.client.post(self.url, json=body)
        except httpx.HTTPError:
            if timings is not None:
                timings.add_ms("qdrant_ms", elapsed_ms(t_qdrant))
            raise ServiceUnavailable("INDEX_UNAVAILABLE") from None
        if timings is not None:
            timings.add_ms("qdrant_ms", elapsed_ms(t_qdrant))
        if response.status_code != 200:
            raise ServiceUnavailable("INDEX_UNAVAILABLE")
        try:
            hits = response.json()["result"]
            chunks = [
                IndexedChunk(
                    score=float(hit["score"]),
                    department_key=hit["payload"].get("department"),
                    **{k: hit["payload"][k] for k in ("document_id", "version", "chunk_id", "title", "text", "content_hash")},
                )
                for hit in hits
            ]
        except (KeyError, TypeError, ValueError, ValidationError):
            raise ServiceUnavailable("INDEX_INVALID") from None
        if not all(math.isfinite(c.score) for c in chunks):
            raise ServiceUnavailable("INDEX_INVALID")
        return chunks


def b0(auth: AuthContext, chunks: list[IndexedChunk], documents,
       user: UserFacts | None = None) -> tuple[list[IndexedChunk], list[str]]:
    """허용된 청크와 제외된 문서 ID를 돌려준다."""
    ids = list(dict.fromkeys(c.document_id for c in chunks))
    if not ids:
        return [], []
    timings = current_timings()
    t_acl = time.perf_counter()
    try:
        if getattr(documents, "mode", "standin") == "v2" and user is not None:
            readable = documents.check_readable(user, ids)
            allowed, excluded = [], []
            for document_id in ids:
                doc = readable.get(document_id)
                if doc is None:
                    excluded.append(document_id)
                    continue
                for chunk in (c for c in chunks if c.document_id == document_id):
                    if chunk.version != doc.version:
                        raise StaleIndex
                    allowed.append(chunk)
            return allowed, excluded
        decisions = documents.check_many(auth, ids)
    finally:
        if timings is not None:
            timings.add_ms("acl_ms", elapsed_ms(t_acl))
    allowed, excluded = [], []
    for document_id in ids:
        decision = decisions[document_id]
        if not decision.allowed:
            excluded.append(document_id)
            continue
        for chunk in (c for c in chunks if c.document_id == document_id):
            if chunk.version != decision.version or chunk.content_hash != decision.content_hash:
                raise StaleIndex
            allowed.append(chunk)
    return allowed, excluded


def _pieces(text: str) -> set[str]:
    # 한국어는 조사가 붙으므로(출시일/출시일을) 두 글자 조각으로 비교한다.
    pieces: set[str] = set()
    for word in re.findall(r"[가-힣]+|[a-z]+|[0-9]+", unicodedata.normalize("NFKC", text).casefold()):
        if word in STOP_WORDS:
            continue
        if len(word) < 3 or not "가" <= word[0] <= "힣":
            pieces.add(word)
        else:
            pieces.update(word[i:i + 2] for i in range(len(word) - 1))
    return pieces


def relevance(chunk: IndexedChunk, wanted: set[str]) -> float:
    """벡터 점수와 질문 단어 조각이 청크(제목 포함)에 들어 있는 비율의 평균."""
    ratio = len(wanted & _pieces(f"{chunk.title} {chunk.text}")) / len(wanted) if wanted else 0.0
    return (chunk.score + ratio) / 2


def select_topic(chunks: list[IndexedChunk], query: str, min_relevance: float = MIN_RELEVANCE,
                 margin: float = RELEVANCE_MARGIN) -> list[IndexedChunk]:
    """관련 문서를 고른 뒤 관련도 순으로 상한까지 청크를 담는다. 임계값 인자는 평가용이다."""
    wanted = _pieces(query)
    scored = {chunk.chunk_id: relevance(chunk, wanted) for chunk in chunks}
    best: dict[str, float] = {}
    for chunk in chunks:
        best[chunk.document_id] = max(best.get(chunk.document_id, 0.0), scored[chunk.chunk_id])
    top = max(best.values(), default=0.0)
    relevant = {doc for doc, value in best.items() if value >= min_relevance and value >= top - margin}
    selected, per_doc, used = [], {}, 0
    for chunk in sorted(chunks, key=lambda c: (-scored[c.chunk_id], c.chunk_id)):
        if chunk.document_id not in relevant or per_doc.get(chunk.document_id, 0) >= MAX_CHUNKS_PER_DOCUMENT:
            continue
        if used + len(chunk.text) > MAX_CONTEXT_CHARS:
            continue
        selected.append(chunk)
        per_doc[chunk.document_id] = per_doc.get(chunk.document_id, 0) + 1
        used += len(chunk.text)
        if len(selected) >= MAX_EVIDENCE_CHUNKS:
            break
    return selected


def _evidence(chunk: IndexedChunk) -> Evidence:
    return Evidence(document_id=chunk.document_id, version=chunk.version, chunk_id=chunk.chunk_id,
                    title=chunk.title, content=chunk.text, source_hash=chunk.content_hash,
                    department_key=chunk.department_key)


def find_topic(auth: AuthContext, user: UserFacts, query: str, index: QdrantSearch, documents,
               acl: bool = True) -> Found:
    try:
        candidates = index.search(user, query) if acl else index.search_unfiltered(query)
    except EmbeddingUnavailable:
        raise ServiceUnavailable("EMBEDDING_UNAVAILABLE") from None
    allowed, excluded = b0(auth, candidates, documents, user=user) if acl else (candidates, [])
    selected = select_topic(allowed, query)
    if not selected:
        return Found("no_evidence", excluded=excluded)
    return Found("ready", [_evidence(c) for c in selected], excluded)


def find_named(auth: AuthContext, titles: list[str], documents, acl: bool = True) -> Found:
    result = documents.content(auth, titles)
    if result.status == "no_match":
        return Found("no_evidence")
    if result.status == "ambiguous":
        return Found("clarify")
    docs = result.documents
    if len({d.document_id for d in docs}) != len(docs):
        return Found("clarify")
    if sum(len(d.content) for d in docs) > MAX_CONTEXT_CHARS:
        return Found("too_long")
    chunks = [IndexedChunk(document_id=d.document_id, version=d.version, chunk_id=f"{d.document_id}:v{d.version}:{n}",
                           title=d.title, text=text, content_hash=d.content_hash, score=1.0,
                           department_key=d.department_key)
              for d in docs for n, text in enumerate(chunk_text(d.content))]
    if not acl:
        return Found("ready", [_evidence(c) for c in chunks])
    allowed, excluded = b0(auth, chunks, documents)
    if excluded or len(allowed) != len(chunks):
        # 방금 본문을 준 문서가 B0에서 거부되면 권한이 바뀌는 중이다. 근거로 쓰지 않는다.
        return Found("no_evidence", excluded=excluded)
    return Found("ready", [_evidence(c) for c in allowed])
