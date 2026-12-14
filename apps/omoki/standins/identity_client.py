"""Document 대역이 Identity 대역에 HTTP로 사용자 정보를 묻는 클라이언트."""

from __future__ import annotations

from collections.abc import Iterable

import httpx
from pydantic import ValidationError

from common.contracts import UserFacts
from standins.document_service import IdentityUnavailable


class HttpIdentity:
    def __init__(self, base_url: str, timeout: float = 3.0):
        self.base_url = base_url
        self.client = httpx.Client(timeout=timeout)  # 재사용: 호출마다 만들면 약 200ms가 든다

    def _post(self, path: str, payload: dict) -> dict:
        try:
            response = self.client.post(f"{self.base_url}{path}", json=payload)
            if response.status_code != 200:
                raise IdentityUnavailable
            return response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise IdentityUnavailable from error

    def get(self, user_id: str) -> UserFacts | None:
        data = self._post("/identity/users/get", {"user_id": user_id})
        try:
            if set(data) != {"user"}:
                raise IdentityUnavailable
            return None if data["user"] is None else UserFacts.model_validate(data["user"], strict=False)
        except ValidationError as error:
            raise IdentityUnavailable from error

    def get_many(self, user_ids: Iterable[str]) -> list[UserFacts]:
        ids = list(dict.fromkeys(user_ids))
        if not ids:
            return []
        data = self._post("/identity/users/batch", {"user_ids": ids})
        try:
            if set(data) != {"users"}:
                raise IdentityUnavailable
            users = [UserFacts.model_validate(u, strict=False) for u in data["users"]]
        except (ValidationError, TypeError) as error:
            raise IdentityUnavailable from error
        if not {u.user_id for u in users} <= set(ids):
            raise IdentityUnavailable
        return users
