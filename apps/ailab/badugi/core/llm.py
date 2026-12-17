"""OpenAI 호환 채팅 클라이언트 (로컬은 DeepSeek, 운영은 vLLM 후보 모델. base_url과 모델명만 바뀐다).

오목이 common/llm.py와 같은 방식이다. 오류에는 고정 코드만 담고 응답 본문·프롬프트·키는 담지 않는다.
엔드포인트 하나당 클라이언트 하나를 만들어 재사용한다(연결·TLS를 매번 새로 맺지 않는다).
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from urllib.parse import urlparse

import httpx

from badugi.core.config import Endpoint

MAX_RESPONSE_BYTES = 65536
USAGE_KEYS = ("prompt_tokens", "completion_tokens", "total_tokens",
              "prompt_cache_hit_tokens", "prompt_cache_miss_tokens")


class LlmError(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


class LlmUnavailable(LlmError):
    """네트워크 오류, 시간 초과, 200이 아닌 응답. 호출자는 차단 쪽으로 처리한다."""


class LlmInvalid(LlmError):
    """응답이 기대한 형태가 아니다."""


@dataclass(frozen=True)
class ChatResult:
    content: str
    finish_reason: str
    usage: dict[str, int] = field(default_factory=dict)


def unique_object(pairs):
    """중복 키를 거부하는 json.loads object_pairs_hook."""
    data = {}
    for key, value in pairs:
        if key in data:
            raise ValueError("Duplicate key")
        data[key] = value
    return data


def loads_strict(text: str) -> dict:
    data = json.loads(text, object_pairs_hook=unique_object)
    if not isinstance(data, dict):
        raise ValueError("Not an object")
    return data


class LlmClient:
    def __init__(self, endpoint: Endpoint, transport: httpx.BaseTransport | None = None):
        self.endpoint = endpoint
        # 리디렉트와 환경 프록시는 따르지 않는다. 키가 다른 호스트로 가지 않게 한다.
        self.client = httpx.Client(transport=transport, timeout=endpoint.timeout,
                                   follow_redirects=False, trust_env=False)
        self.deepseek = urlparse(endpoint.base_url).hostname == "api.deepseek.com"

    def close(self) -> None:
        self.client.close()

    def chat(self, messages: list[dict], *, max_tokens: int, temperature: float,
             json_object: bool = False) -> ChatResult:
        payload: dict = {"model": self.endpoint.model, "messages": messages, "max_tokens": max_tokens,
                         "temperature": temperature, "stream": False}
        if json_object:
            payload["response_format"] = {"type": "json_object"}
        if self.deepseek:
            payload["thinking"] = {"type": "disabled"}
        try:
            response = self.client.post(f"{self.endpoint.base_url}/chat/completions", json=payload,
                                        headers={"Authorization": f"Bearer {self.endpoint.api_key}"})
        except httpx.HTTPError:
            raise LlmUnavailable("LLM_UNAVAILABLE") from None
        if response.status_code != 200:
            raise LlmUnavailable(f"LLM_HTTP_{response.status_code}" if 400 <= response.status_code < 600
                                 else "LLM_UNAVAILABLE")
        if len(response.content) > MAX_RESPONSE_BYTES:
            raise LlmInvalid("LLM_RESPONSE_TOO_LARGE")
        try:
            body = response.json()
            choice = body["choices"][0]
            content = choice["message"].get("content") or ""
            finish_reason = choice["finish_reason"]
            if not isinstance(content, str) or not isinstance(finish_reason, str):
                raise TypeError
            usage = {k: v for k, v in (body.get("usage") or {}).items()
                     if k in USAGE_KEYS and isinstance(v, int) and not isinstance(v, bool)}
            return ChatResult(content, finish_reason, usage)
        except (ValueError, KeyError, IndexError, TypeError, AttributeError):
            raise LlmInvalid("LLM_RESPONSE_INVALID") from None
