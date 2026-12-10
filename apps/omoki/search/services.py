"""오목이가 Identity·Document를 HTTP로 부르는 클라이언트. 응답은 계약 형태 그대로일 때만 받는다.

- 사용자가 없거나 비활성이면 Unauthorized.
- 연결 실패, 200이 아닌 응답, 형태가 다른 응답은 ServiceUnavailable(차단 쪽으로 처리).
- httpx.Client를 객체마다 하나 만들어 재사용한다. 호출마다 새로 만들면 SSL 설정 로딩에 약 200ms가 든다.
"""

from __future__ import annotations

import httpx
from pydantic import ValidationError

from common.contracts import (
    AuthContext,
    BatchAccessRequest,
    BatchAccessResult,
    ContentRequest,
    ContentResult,
    MetadataQuery,
    MetadataRequest,
    MetadataResult,
    UserFacts,
)


class Unauthorized(Exception):
    """없는 사용자, 비활성 사용자."""


class ServiceUnavailable(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def _post(client: httpx.Client, base_url: str, path: str, payload: dict, code: str) -> dict:
    try:
        response = client.post(f"{base_url}{path}", json=payload)
    except httpx.HTTPError:
        raise ServiceUnavailable(f"{code}_UNAVAILABLE") from None
    if response.status_code == 403:
        raise Unauthorized
    if response.status_code != 200:
        raise ServiceUnavailable(f"{code}_UNAVAILABLE")
    try:
        data = response.json()
    except ValueError:
        raise ServiceUnavailable(f"{code}_INVALID") from None
    if not isinstance(data, dict):
        raise ServiceUnavailable(f"{code}_INVALID")
    return data


class IdentityClient:
    def __init__(self, base_url: str, timeout: float = 3.0):
        self.base_url = base_url
        self.client = httpx.Client(timeout=timeout)

    def user(self, user_id: str) -> UserFacts:
        data = _post(self.client, self.base_url, "/identity/users/get", {"user_id": user_id}, "IDENTITY")
        if set(data) != {"user"}:
            raise ServiceUnavailable("IDENTITY_INVALID")
        if data["user"] is None:
            raise Unauthorized
        try:
            user = UserFacts.model_validate(data["user"], strict=False)
        except ValidationError:
            raise ServiceUnavailable("IDENTITY_INVALID") from None
        if user.user_id != user_id:
            raise ServiceUnavailable("IDENTITY_INVALID")
        if not user.active:
            raise Unauthorized
        return user


class DocumentClient:
    def __init__(self, base_url: str, timeout: float = 5.0):
        self.base_url = base_url
        self.client = httpx.Client(timeout=timeout)

    def _call(self, path: str, request, result_type):
        data = _post(self.client, self.base_url, path, request.model_dump(), "DOCUMENT")
        try:
            return result_type.model_validate(data, strict=False)
        except ValidationError:
            raise ServiceUnavailable("DOCUMENT_INVALID") from None

    def check_many(self, auth: AuthContext, document_ids: list[str]):
        """요청한 ID 집합과 응답 키가 정확히 같아야 한다. 다르면 응답 전체를 버린다."""
        request = BatchAccessRequest(auth=auth, document_ids=document_ids)
        result = self._call("/document/access/check-many", request, BatchAccessResult)
        try:
            return result.for_request(request.document_ids)
        except ValueError:
            raise ServiceUnavailable("DOCUMENT_INVALID") from None

    def content(self, auth: AuthContext, titles: list[str]) -> ContentResult:
        result = self._call("/document/content/by-titles", ContentRequest(auth=auth, titles=titles), ContentResult)
        if result.status == "ready" and len(result.documents) != len(titles):
            raise ServiceUnavailable("DOCUMENT_INVALID")
        return result

    def metadata(self, auth: AuthContext, query: MetadataQuery) -> MetadataResult:
        return self._call("/document/metadata", MetadataRequest(auth=auth, query=query), MetadataResult)
