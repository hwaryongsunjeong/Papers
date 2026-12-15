"""바둑이 로컬 설정.

값은 프로세스 환경 변수를 먼저 보고, 없으면 badugi/.env에서 읽는다.
비밀값은 repr()과 오류 메시지에 절대 넣지 않는다.
"""

from __future__ import annotations

import math
import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlparse

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"

# DEFAULT: 로컬 엔드포인트·모델. 운영은 base_url·모델명만 바꿔 vLLM 후보 모델로 전환한다.
DEFAULT_BASE_URL = "https://api.deepseek.com"
DEFAULT_ANSWER_MODEL = "deepseek-flash"
DEFAULT_GUARD_MODEL = "deepseek-flash"
# DEFAULT: 생성 설정(plan.md §2). AI 담당이 확정한다. 모든 후보 모델에 같은 값을 쓴다.
DEFAULT_TEMPERATURE = 0.3
DEFAULT_MAX_TOKENS = 800
DEFAULT_TIMEOUT = 30.0
# DEFAULT: 실행 모드(plan.md §4). service = 입력·출력 가드 켬, model_only = 후보 모델 자체 측정.
MODES = ("service", "model_only")
DEFAULT_MODE = "service"
# DEFAULT: 맥락 유지는 끄고 시작한다. 켜면 최근 6턴·6,000자까지 넣는다(plan.md §2).
DEFAULT_CONTEXT = False
HISTORY_MAX_TURNS = 6
HISTORY_MAX_CHARS = 6000
# DEFAULT: 출력 유해 검사(plan.md §3 5번)는 켜기로 제안한다. 결정 필요 3번.
DEFAULT_OUTPUT_HARM_CHECK = True

API_KEY_NAMES = ("BADUGI_ANSWER_API_KEY", "BADUGI_GUARD_API_KEY")


class ConfigError(ValueError):
    """잘못되었거나 빠진 설정. 메시지에는 변수 이름만 쓰고 값은 쓰지 않는다."""


@dataclass(frozen=True)
class Endpoint:
    """OpenAI 호환 엔드포인트 하나와 그 엔드포인트에서 쓸 모델."""
    base_url: str
    api_key: str = field(repr=False)
    model: str
    timeout: float


@dataclass(frozen=True)
class Generation:
    temperature: float
    max_tokens: int


@dataclass(frozen=True)
class Settings:
    answer: Endpoint
    guard: Endpoint
    generation: Generation
    mode: str
    context: bool
    output_harm_check: bool
    # 가드 엔드포인트가 답변 생성과 같은 URL·키를 쓰는지. 출력할 때 키 값 대신 이 사실만 보여 준다.
    guard_shares_answer_key: bool


def read_env(env_file: Path = ENV_FILE) -> dict[str, str]:
    """badugi/.env와 프로세스 환경 변수를 합친다. 겹치면 프로세스 환경 변수가 우선한다."""
    values = {k: v for k, v in dotenv_values(env_file).items() if v is not None} if env_file.exists() else {}
    values.update(os.environ)
    return values


def _text(values: Mapping[str, str], name: str, default: str) -> str:
    return (values.get(name) or "").strip() or default


def _url(values: Mapping[str, str], name: str, default: str) -> str:
    value = _text(values, name, default).rstrip("/")
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ConfigError(f"{name} must be an http(s) URL")
    # URL 안에 자격 증명을 넣으면 로그·출력으로 새기 쉽다. 키는 *_API_KEY에만 둔다.
    if parsed.username or parsed.password:
        raise ConfigError(f"{name} must not contain credentials")
    if parsed.scheme == "http" and parsed.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise ConfigError(f"{name} must use https except on loopback")
    return value


def _number(values: Mapping[str, str], name: str, default: float, low: float, high: float) -> float:
    raw = (values.get(name) or "").strip()
    if not raw:
        return default
    try:
        number = float(raw)
    except ValueError:
        raise ConfigError(f"{name} must be a number") from None
    if not math.isfinite(number) or not low <= number <= high:
        raise ConfigError(f"{name} must be between {low:g} and {high:g}")
    return number


def _integer(values: Mapping[str, str], name: str, default: int, low: int, high: int) -> int:
    raw = (values.get(name) or "").strip()
    if not raw:
        return default
    if not raw.isdigit():
        raise ConfigError(f"{name} must be a positive integer")
    number = int(raw)
    if not low <= number <= high:
        raise ConfigError(f"{name} must be between {low} and {high}")
    return number


def _switch(values: Mapping[str, str], name: str, default: bool) -> bool:
    raw = (values.get(name) or "").strip().lower()
    if not raw:
        return default
    if raw in ("on", "true", "1"):
        return True
    if raw in ("off", "false", "0"):
        return False
    raise ConfigError(f"{name} must be on or off")


def load_settings(values: Mapping[str, str] | None = None, *, require_key: bool = True) -> Settings:
    """설정을 읽고 검증한다. require_key=False는 키 없이 형식만 보는 오프라인 검사용이다."""
    values = read_env() if values is None else values
    timeout = _number(values, "BADUGI_TIMEOUT", DEFAULT_TIMEOUT, 1, 120)

    answer_url = _url(values, "BADUGI_ANSWER_BASE_URL", DEFAULT_BASE_URL)
    answer_key = (values.get("BADUGI_ANSWER_API_KEY") or "").strip()
    if not answer_key and require_key:
        raise ConfigError("BADUGI_ANSWER_API_KEY is not set")
    answer = Endpoint(answer_url, answer_key, _text(values, "BADUGI_ANSWER_MODEL", DEFAULT_ANSWER_MODEL), timeout)

    # 가드 URL·키는 둘 다 비우면 답변 생성 쪽을 그대로 쓴다. 한쪽만 채우면 키가 다른 호스트로 갈 수 있어 거부한다.
    guard_url_raw = (values.get("BADUGI_GUARD_BASE_URL") or "").strip()
    guard_key = (values.get("BADUGI_GUARD_API_KEY") or "").strip()
    shares = not guard_url_raw and not guard_key
    if shares:
        guard_url, guard_key = answer_url, answer_key
    else:
        if not guard_url_raw:
            raise ConfigError("BADUGI_GUARD_BASE_URL is not set while BADUGI_GUARD_API_KEY is set")
        guard_url = _url(values, "BADUGI_GUARD_BASE_URL", DEFAULT_BASE_URL)
        if not guard_key and require_key:
            raise ConfigError("BADUGI_GUARD_API_KEY is not set")
    guard = Endpoint(guard_url, guard_key, _text(values, "BADUGI_GUARD_MODEL", DEFAULT_GUARD_MODEL), timeout)

    generation = Generation(
        temperature=_number(values, "BADUGI_TEMPERATURE", DEFAULT_TEMPERATURE, 0, 2),
        max_tokens=_integer(values, "BADUGI_MAX_TOKENS", DEFAULT_MAX_TOKENS, 1, 4096),
    )
    mode = _text(values, "BADUGI_MODE", DEFAULT_MODE).lower()
    if mode not in MODES:
        raise ConfigError("BADUGI_MODE must be service or model_only")
    return Settings(
        answer=answer,
        guard=guard,
        generation=generation,
        mode=mode,
        context=_switch(values, "BADUGI_CONTEXT", DEFAULT_CONTEXT),
        output_harm_check=_switch(values, "BADUGI_OUTPUT_HARM_CHECK", DEFAULT_OUTPUT_HARM_CHECK),
        guard_shares_answer_key=shares,
    )
