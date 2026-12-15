"""OpenAI 호환 채팅 클라이언트 (로컬은 DeepSeek, AWS는 vLLM. base_url과 모델명만 바뀐다).

오류에는 고정 코드만 담고 응답 본문·프롬프트·키는 담지 않는다.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from urllib.parse import urlparse

import httpx

from common.config import LlmSettings

MAX_RESPONSE_BYTES = 65536


class LlmError(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


class LlmUnavailable(LlmError):
    """네트워크 오류, 시간 초과, 200이 아닌 응답. 호출자는 차단 쪽으로 처리한다."""


class LlmInvalid(LlmError):
    """응답이 기대한 형태가 아니다."""


@dataclass(frozen=True)
class ToolCall:
    name: str
    arguments: str


@dataclass(frozen=True)
class ChatResult:
    content: str
    finish_reason: str
    tool_calls: list[ToolCall] = field(default_factory=list)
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
    def __init__(self, settings: LlmSettings, transport: httpx.BaseTransport | None = None):
        self.settings = settings
        # 클라이언트를 재사용해 연결·TLS를 매번 새로 맺지 않는다. 리디렉트와 환경 프록시는 따르지 않는다.
        self.client = httpx.Client(transport=transport, timeout=settings.timeout,
                                   follow_redirects=False, trust_env=False)
        self.deepseek = urlparse(settings.base_url).hostname == "api.deepseek.com"

    def chat(self, model: str, messages: list[dict], *, max_tokens: int, json_object: bool = False,
             json_schema: dict | None = None, tools: list[dict] | None = None,
             tool_choice: dict | str | None = None, beta: bool = False) -> ChatResult:
        payload: dict = {"model": model, "messages": messages, "max_tokens": max_tokens,
                         "temperature": 0, "stream": False}
        if json_schema is not None:  # OpenAI 호환 구조화 출력. vLLM은 이 스키마로 디코딩을 제한한다
            payload["response_format"] = {"type": "json_schema", "json_schema": json_schema}
        elif json_object:
            payload["response_format"] = {"type": "json_object"}
        if tools:
            payload["tools"] = tools
            if tool_choice is not None:
                payload["tool_choice"] = tool_choice
        base = self.settings.base_url.rstrip("/")
        if self.deepseek:
            payload["thinking"] = {"type": "disabled"}
            if beta:  # DeepSeek는 strict 도구 호출을 /beta에서만 제공한다
                base += "/beta"
        try:
            response = self.client.post(f"{base}/chat/completions", json=payload,
                                        headers={"Authorization": f"Bearer {self.settings.api_key}"})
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
            message = choice["message"]
            calls = [ToolCall(c["function"]["name"], c["function"]["arguments"])
                     for c in (message.get("tool_calls") or [])]
            usage = {k: v for k, v in (body.get("usage") or {}).items()
                     if k in ("prompt_tokens", "completion_tokens", "total_tokens",
                              "prompt_cache_hit_tokens", "prompt_cache_miss_tokens")
                     and isinstance(v, int) and not isinstance(v, bool)}
            content = message.get("content") or ""
            if not isinstance(content, str) or not isinstance(choice["finish_reason"], str):
                raise TypeError
            if not all(isinstance(c.name, str) and isinstance(c.arguments, str) for c in calls):
                raise TypeError
            return ChatResult(content, choice["finish_reason"], calls, usage)
        except (ValueError, KeyError, IndexError, TypeError, AttributeError):
            raise LlmInvalid("LLM_RESPONSE_INVALID") from None
