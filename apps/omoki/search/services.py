"""오목이가 Identity·Document를 HTTP로 부르는 클라이언트. 응답은 계약 형태 그대로일 때만 받는다.

- 사용자가 없거나 비활성이면 Unauthorized.
- 연결 실패, 200이 아닌 응답, 형태가 다른 응답은 ServiceUnavailable(차단 쪽으로 처리).
- httpx.Client를 객체마다 하나 만들어 재사용한다. 호출마다 새로 만들면 SSL 설정 로딩에 약 200ms가 든다.
"""

from __future__ import annotations

from urllib.parse import urlencode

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
    ReadableDocument,
    ReadableResponse,
    UserFacts,
)

MAX_READABLE_BATCH = 50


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


def _get(client: httpx.Client, base_url: str, path: str, code: str) -> dict:
    try:
        response = client.get(f"{base_url}{path}")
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


def user_facts_from_v2(raw: dict) -> UserFacts:
    """Identity v2 User JSON({id, name, role, department_key, is_active})를 UserFacts로 변환한다."""
    if not isinstance(raw, dict):
        raise ValueError("user object required")
    return UserFacts.model_validate(
        {
            "user_id": raw.get("id") or raw.get("user_id"),
            "name": raw.get("name") or raw.get("display_name") or raw.get("login_id") or "",
            "role": raw.get("role"),
            "department": raw.get("department_key") if "department_key" in raw else raw.get("department"),
            "active": raw.get("is_active") if "is_active" in raw else raw.get("active", False),
        },
        strict=False,
    )


class IdentityClient:
    def __init__(self, base_url: str, timeout: float = 3.0, mode: str = "standin"):
        self.base_url = base_url
        self.mode = mode
        self.client = httpx.Client(timeout=timeout)

    def user(self, user_id: str) -> UserFacts:
        if self.mode == "v2":
            return self._user_v2(user_id)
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

    def _user_v2(self, user_id: str) -> UserFacts:
        """Identity GET /internal/v2/users?ids=... 계약으로 사용자 정보를 조회한다."""
        query = urlencode({"ids": user_id})
        data = _get(self.client, self.base_url, f"/internal/v2/users?{query}", "IDENTITY")
        raw_list = data.get("users") if isinstance(data.get("users"), list) else data.get("items")
        if not isinstance(raw_list, list):
            raise ServiceUnavailable("IDENTITY_INVALID")
        matched = [row for row in raw_list if isinstance(row, dict) and (row.get("id") or row.get("user_id")) == user_id]
        if not matched:
            raise Unauthorized
        try:
            user = user_facts_from_v2(matched[0])
        except (ValidationError, ValueError):
            raise ServiceUnavailable("IDENTITY_INVALID") from None
        if not user.active:
            raise Unauthorized
        return user


class DocumentClient:
    def __init__(self, base_url: str, timeout: float = 5.0, mode: str = "standin", bearer_token: str = ""):
        self.base_url = base_url
        self.mode = mode
        token = bearer_token.strip()
        headers = {"Authorization": f"Bearer {token}"} if token else None
        self.client = httpx.Client(timeout=timeout, headers=headers)

    def _call(self, path: str, request, result_type):
        data = _post(self.client, self.base_url, path, request.model_dump(), "DOCUMENT")
        try:
            return result_type.model_validate(data, strict=False)
        except ValidationError:
            raise ServiceUnavailable("DOCUMENT_INVALID") from None

    def check_readable(self, user: UserFacts, document_ids: list[str]) -> dict[str, ReadableDocument]:
        """Document POST /internal/v2/documents/readable 계약으로 후보 문서 권한을 일괄 확인한다(50건씩 배치)."""
        unique_ids = list(dict.fromkeys(document_ids))
        readable_map: dict[str, ReadableDocument] = {}
        user_payload = {"id": user.user_id, "role": user.role, "department_key": user.department}
        for start in range(0, len(unique_ids), MAX_READABLE_BATCH):
            batch = unique_ids[start:start + MAX_READABLE_BATCH]
            data = _post(
                self.client,
                self.base_url,
                "/internal/v2/documents/readable",
                {"user": user_payload, "document_ids": batch},
                "DOCUMENT",
            )
            try:
                parsed = ReadableResponse.model_validate(data, strict=False)
            except ValidationError:
                raise ServiceUnavailable("DOCUMENT_INVALID") from None
            batch_set = set(batch)
            for item in parsed.readable:
                if item.id not in batch_set:
                    raise ServiceUnavailable("DOCUMENT_INVALID")
                readable_map[item.id] = item
        return readable_map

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
