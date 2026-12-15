"""REST API로 Qdrant 컬렉션에 쓴다.

청크별 페이로드: document_id, version, chunk_id, chunk_no, department, approved, status,
kind, title, content_hash, text. department·approved는 검색 후보를 줄이는 데만 쓰고,
권한은 Document가 판정한다(B0).

chunk_id(`문서ID:번호`)에는 version이 없다. 그래서 point ID가 버전과 무관하게 고정되고,
상태만 바뀐 문서는 다시 임베딩하지 않고 페이로드만 고칠 수 있다(인프라 답 7).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

import httpx

POINT_NAMESPACE = uuid.UUID("6f1c7e0a-4d1b-4b8e-9a52-0d3c2f6a8e11")
KEYWORD_FIELDS = ("document_id", "department", "kind", "status")
UPSERT_BATCH = 64


class IndexUnavailable(Exception):
    """Qdrant에 닿지 못했거나 요청이 거부됐다. 나중에 다시 시도해도 안전하다."""


@dataclass(frozen=True)
class Point:
    chunk_id: str
    vector: list[float]
    payload: dict

    @property
    def point_id(self) -> str:
        return str(uuid.uuid5(POINT_NAMESPACE, self.chunk_id))


def _document_filter(document_id: str, keep_version: int | None = None) -> dict:
    query: dict = {"must": [{"key": "document_id", "match": {"value": document_id}}]}
    if keep_version is not None:
        query["must_not"] = [{"key": "version", "match": {"value": keep_version}}]
    return query


class QdrantIndex:
    def __init__(self, url: str, collection: str, timeout: float = 10.0):
        self.base = f"{url}/collections/{collection}"
        self.collection = collection
        self.client = httpx.Client(timeout=timeout)  # 재사용: 호출마다 만들면 약 200ms가 든다

    def _call(self, method: str, path: str = "", body: dict | None = None, ok=(200,)) -> httpx.Response:
        try:
            response = self.client.request(method, f"{self.base}{path}", json=body)
        except httpx.HTTPError as error:
            raise IndexUnavailable(type(error).__name__) from error
        if response.status_code not in ok:
            raise IndexUnavailable(f"HTTP {response.status_code}")
        return response

    def ensure(self, dimensions: int) -> None:
        """컬렉션과 페이로드 인덱스가 없으면 만든다. 차원이 맞지 않으면 거부한다."""
        response = self._call("GET", ok=(200, 404))
        if response.status_code == 200:
            size = response.json()["result"]["config"]["params"]["vectors"]["size"]
            if size != dimensions:
                raise SystemExit(f"Collection {self.collection} has {size} dimensions, embedder has {dimensions}")
            return
        self._call("PUT", body={"vectors": {"size": dimensions, "distance": "Cosine"}})
        for name in KEYWORD_FIELDS:
            self._call("PUT", "/index?wait=true", {"field_name": name, "field_schema": "keyword"})
        self._call("PUT", "/index?wait=true", {"field_name": "approved", "field_schema": "bool"})
        self._call("PUT", "/index?wait=true", {"field_name": "version", "field_schema": "integer"})
        self._call("PUT", "/index?wait=true", {"field_name": "chunk_no", "field_schema": "integer"})

    def replace_document(self, document_id: str, version: int, points: list[Point]) -> None:
        """새 버전 청크를 먼저 쓰고, 그 문서의 다른 버전 청크를 모두 지운다."""
        for start in range(0, len(points), UPSERT_BATCH):
            batch = points[start:start + UPSERT_BATCH]
            self._call("PUT", "/points?wait=true", {"points": [
                {"id": p.point_id, "vector": p.vector, "payload": p.payload} for p in batch]})
        self._call("POST", "/points/delete?wait=true", {"filter": _document_filter(document_id, version)})

    def current(self, document_id: str) -> dict | None:
        """그 문서의 첫 청크 페이로드(본문 해시·제목·version 비교용). 없으면 None."""
        body = {"filter": {"must": [{"key": "document_id", "match": {"value": document_id}},
                                    {"key": "chunk_no", "match": {"value": 0}}]},
                "limit": 1, "with_payload": True, "with_vector": False}
        points = self._call("POST", "/points/scroll", body).json()["result"]["points"]
        return points[0]["payload"] if points else None

    def update_payload(self, document_id: str, fields: dict) -> None:
        """그 문서의 모든 청크 페이로드에서 fields만 바꾼다. 벡터와 본문은 그대로 둔다."""
        self._call("POST", "/points/payload?wait=true", {"payload": fields, "filter": _document_filter(document_id)})

    def delete_document(self, document_id: str) -> None:
        self._call("POST", "/points/delete?wait=true", {"filter": _document_filter(document_id)})

    def drop(self) -> None:
        self._call("DELETE", ok=(200, 404))

    def count(self, document_id: str | None = None) -> int:
        body = {"exact": True}
        if document_id:
            body["filter"] = _document_filter(document_id)
        return self._call("POST", "/points/count", body).json()["result"]["count"]
