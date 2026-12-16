"""로컬 오목이 설정.

값은 프로세스 환경 변수를 먼저 보고, 없으면 apps/omoki/.env에서 읽는다.
비밀값은 repr()과 오류 메시지에 절대 넣지 않는다.
"""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from pathlib import Path
from urllib.parse import urlparse

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"

# DEFAULT: 로컬 모델·엔드포인트 값. 기본 엔드포인트는 답변 생성에 쓴다(로컬·운영 모두 DeepSeek).
# 가드·Planner는 OMOKI_GUARD_* 로 따로 지정할 수 있다(운영: LiteLLM 게이트웨이 → vLLM 4B). 비우면 기본 엔드포인트를 쓴다.
DEFAULT_LLM_BASE_URL = "https://api.deepseek.com"
DEFAULT_LLM_MODEL = "deepseek-flash"
DEFAULT_LLM_TIMEOUT = 30.0
# DEFAULT: Planner 출력 강제 방식. strict_tool = DeepSeek strict 도구 호출(베타), json_object = JSON 출력 모드,
# json_schema = response_format JSON 스키마(vLLM 구조화 출력, 운영 4B용).
PLANNER_MODES = ("strict_tool", "json_object", "json_schema")
# DEFAULT: 로컬은 CPU에서 MiniLM으로 임베딩한다(개발 전용). AWS는 OpenAI Embeddings API를 쓴다.
# 제공자나 모델을 바꾸면 새 컬렉션에 전체 재색인해야 한다.
EMBEDDING_PROVIDERS = ("local", "openai")
DEFAULT_EMBEDDING_PROVIDER = "local"
DEFAULT_EMBEDDING_MODELS = {
    "local": "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    "openai": "text-embedding-3-small",
}
DEFAULT_EMBEDDING_BASE_URL = "https://api.openai.com/v1"
DEFAULT_EMBEDDING_CACHE_DIR = ROOT / ".cache"
DEFAULT_DB_HOST = "127.0.0.1"
DEFAULT_DB_PORT = 23306
DEFAULT_QDRANT_URL = "http://127.0.0.1:26333"
DEFAULT_QDRANT_COLLECTION_PREFIX = "omoki_v8"
# Identity·Document 서비스의 로컬 루프백 대역.
DEFAULT_IDENTITY_URL = "http://127.0.0.1:18101"
DEFAULT_DOCUMENT_URL = "http://127.0.0.1:18102"
# 서비스 연동 모드: standin = 로컬 대역 경로, v2 = 운영 계약 경로(/v2/auth/me, /internal/v2/documents/readable 등).
SERVICE_MODES = ("standin", "v2")
DEFAULT_SERVICE_MODE = "standin"

# 운영 MySQL 구성처럼 로컬 대역도 서비스마다 자기 스키마와 계정을 쓴다.
DB_ACCOUNTS = {
    "identity": ("OMOKI_DB_IDENTITY_USER", "identity_svc", "OMOKI_DB_IDENTITY_PASSWORD"),
    "document": ("OMOKI_DB_DOCUMENT_USER", "document_svc", "OMOKI_DB_DOCUMENT_PASSWORD"),
    "rag": ("OMOKI_DB_RAG_USER", "rag_svc", "OMOKI_DB_RAG_PASSWORD"),
}


class ConfigError(ValueError):
    """잘못되었거나 빠진 설정. 메시지에는 변수 이름만 쓰고 값은 쓰지 않는다."""


@dataclass(frozen=True)
class LlmSettings:
    base_url: str
    api_key: str = field(repr=False)
    guard_model: str
    planner_model: str
    answer_model: str
    timeout: float
    planner_mode: str = "strict_tool"
    # 가드·Planner 엔드포인트. 비우면 위의 기본 엔드포인트를 쓴다.
    guard_base_url: str = ""
    guard_api_key: str = field(default="", repr=False)
    guard_timeout: float = 0.0

    def __post_init__(self):
        if not self.guard_base_url:
            object.__setattr__(self, "guard_base_url", self.base_url)
            object.__setattr__(self, "guard_api_key", self.guard_api_key or self.api_key)
        if not self.guard_timeout:
            object.__setattr__(self, "guard_timeout", self.timeout)

    def guard_endpoint(self) -> "LlmSettings":
        """가드·Planner 호출용 설정. LlmClient에 그대로 넘긴다."""
        return replace(self, base_url=self.guard_base_url, api_key=self.guard_api_key, timeout=self.guard_timeout)


@dataclass(frozen=True)
class EmbeddingSettings:
    provider: str
    model: str
    base_url: str  # openai 전용
    api_key: str = field(repr=False)  # openai 전용
    cache_dir: Path  # local 전용


@dataclass(frozen=True)
class DbAccount:
    schema: str
    user: str
    password: str = field(repr=False)


@dataclass(frozen=True)
class DatabaseSettings:
    host: str
    port: int
    accounts: dict[str, DbAccount]


@dataclass(frozen=True)
class QdrantSettings:
    url: str
    collection: str


@dataclass(frozen=True)
class ServiceSettings:
    identity_url: str
    document_url: str
    sqs_queue_url: str = ""
    mode: str = DEFAULT_SERVICE_MODE
    # Document 내부 API(start:internal) Bearer 인증 키. 비우면 헤더 없이 호출(로컬 대역 호환).
    document_rag_token: str = field(default="", repr=False)
    document_indexer_token: str = field(default="", repr=False)


@dataclass(frozen=True)
class Settings:
    llm: LlmSettings
    embedding: EmbeddingSettings
    database: DatabaseSettings
    qdrant: QdrantSettings
    services: ServiceSettings


def read_env(env_file: Path = ENV_FILE) -> dict[str, str]:
    """apps/omoki/.env와 프로세스 환경 변수를 합친다. 겹치면 프로세스 환경 변수가 우선한다."""
    values = {k: v for k, v in dotenv_values(env_file).items() if v is not None} if env_file.exists() else {}
    values.update(os.environ)
    return values


def _text(values: Mapping[str, str], name: str, default: str | None = None) -> str:
    value = (values.get(name) or "").strip()
    if value:
        return value
    if default is None:
        raise ConfigError(f"{name} is not set")
    return default


def _given(values: Mapping[str, str], name: str) -> bool:
    return bool((values.get(name) or "").strip())


def _secret(values: Mapping[str, str], name: str, required: bool) -> str:
    value = (values.get(name) or "").strip()
    if not value and required:
        raise ConfigError(f"{name} is not set")
    return value


def _url(values: Mapping[str, str], name: str, default: str) -> str:
    value = _text(values, name, default).rstrip("/")
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ConfigError(f"{name} must be an http(s) URL")
    return value


def _port(values: Mapping[str, str], name: str, default: int) -> int:
    raw = _text(values, name, str(default))
    if not raw.isdigit() or not 0 < int(raw) < 65536:
        raise ConfigError(f"{name} must be a port number")
    return int(raw)


def _positive(values: Mapping[str, str], name: str, default: float) -> float:
    raw = _text(values, name, str(default))
    try:
        number = float(raw)
    except ValueError:
        raise ConfigError(f"{name} must be a number") from None
    if not number > 0:
        raise ConfigError(f"{name} must be greater than 0")
    return number


def _path(values: Mapping[str, str], name: str, default: Path) -> Path:
    path = Path(_text(values, name, str(default)))
    return path if path.is_absolute() else ROOT / path


def collection_name(prefix: str, provider: str, model: str) -> str:
    """임베딩 모델마다 Qdrant 컬렉션을 따로 둬서 서로 다른 모델의 벡터가 섞이지 않게 한다."""
    slug = re.sub(r"[^a-z0-9]+", "_", model.rsplit("/", 1)[-1].lower()).strip("_")
    return f"{prefix}__{provider}_{slug}"


def load_settings(values: Mapping[str, str] | None = None, *, require_secrets: bool = True,
                  require_db: bool = True, require_standin_db: bool = True) -> Settings:
    """설정을 만든다. require_secrets=False면 키·비밀번호 없이 오프라인 점검을 할 수 있다."""
    values = read_env() if values is None else values
    base_model = _text(values, "OMOKI_LLM_MODEL", DEFAULT_LLM_MODEL)
    llm = LlmSettings(
        base_url=_url(values, "OMOKI_LLM_BASE_URL", DEFAULT_LLM_BASE_URL),
        api_key=_secret(values, "OMOKI_LLM_API_KEY", require_secrets),
        guard_model=_text(values, "OMOKI_GUARD_MODEL", base_model),
        planner_model=_text(values, "OMOKI_PLANNER_MODEL", base_model),
        answer_model=_text(values, "OMOKI_ANSWER_MODEL", base_model),
        timeout=_positive(values, "OMOKI_LLM_TIMEOUT", DEFAULT_LLM_TIMEOUT),
        planner_mode=_text(values, "OMOKI_PLANNER_MODE", PLANNER_MODES[0]),
        guard_base_url=_url(values, "OMOKI_GUARD_BASE_URL", "") if _given(values, "OMOKI_GUARD_BASE_URL") else "",
        guard_api_key=_secret(values, "OMOKI_GUARD_API_KEY", False),
        guard_timeout=_positive(values, "OMOKI_GUARD_TIMEOUT", 0) if _given(values, "OMOKI_GUARD_TIMEOUT") else 0.0,
    )
    if llm.planner_mode not in PLANNER_MODES:
        raise ConfigError(f"OMOKI_PLANNER_MODE must be one of {', '.join(PLANNER_MODES)}")
    provider = _text(values, "OMOKI_EMBEDDING_PROVIDER", DEFAULT_EMBEDDING_PROVIDER).lower()
    if provider not in EMBEDDING_PROVIDERS:
        raise ConfigError(f"OMOKI_EMBEDDING_PROVIDER must be one of {', '.join(EMBEDDING_PROVIDERS)}")
    embedding = EmbeddingSettings(
        provider=provider,
        model=_text(values, "OMOKI_EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODELS[provider]),
        base_url=_url(values, "OMOKI_EMBEDDING_BASE_URL", DEFAULT_EMBEDDING_BASE_URL) if provider == "openai" else "",
        api_key=_secret(values, "OMOKI_EMBEDDING_API_KEY", require_secrets and provider == "openai"),
        cache_dir=_path(values, "OMOKI_EMBEDDING_CACHE_DIR", DEFAULT_EMBEDDING_CACHE_DIR),
    )
    accounts = {
        schema: DbAccount(
            schema,
            _text(values, user_var, default_user),
            _secret(values, password_var, require_secrets and require_db and (schema == "rag" or require_standin_db)),
        )
        for schema, (user_var, default_user, password_var) in DB_ACCOUNTS.items()
    }
    database = DatabaseSettings(
        host=_text(values, "OMOKI_DB_HOST", DEFAULT_DB_HOST),
        port=_port(values, "OMOKI_DB_PORT", DEFAULT_DB_PORT),
        accounts=accounts,
    )
    explicit_collection = _text(values, "OMOKI_QDRANT_COLLECTION", "")
    qdrant = QdrantSettings(
        url=_url(values, "OMOKI_QDRANT_URL", DEFAULT_QDRANT_URL),
        collection=explicit_collection or collection_name(
            _text(values, "OMOKI_QDRANT_COLLECTION_PREFIX", DEFAULT_QDRANT_COLLECTION_PREFIX),
            embedding.provider, embedding.model),
    )
    service_mode = _text(values, "OMOKI_SERVICE_MODE", DEFAULT_SERVICE_MODE).lower()
    if service_mode not in SERVICE_MODES:
        raise ConfigError(f"OMOKI_SERVICE_MODE must be one of {', '.join(SERVICE_MODES)}")
    services = ServiceSettings(
        identity_url=_url(values, "OMOKI_IDENTITY_URL", DEFAULT_IDENTITY_URL),
        document_url=_url(values, "OMOKI_DOCUMENT_URL", DEFAULT_DOCUMENT_URL),
        sqs_queue_url=_url(values, "OMOKI_SQS_QUEUE_URL", "") if _given(values, "OMOKI_SQS_QUEUE_URL") else "",
        mode=service_mode,
        document_rag_token=_secret(values, "OMOKI_DOCUMENT_RAG_TOKEN", False)
        or _secret(values, "DOCUMENT_RAG_TOKEN", False),
        document_indexer_token=_secret(values, "OMOKI_DOCUMENT_INDEXER_TOKEN", False)
        or _secret(values, "DOCUMENT_INDEXER_TOKEN", False),
    )
    return Settings(llm=llm, embedding=embedding, database=database, qdrant=qdrant, services=services)


def secret_names(embedding_provider: str = DEFAULT_EMBEDDING_PROVIDER) -> list[str]:
    """해당 구성에 필요한 비밀값 이름. 값을 출력하지 않고 설정 여부만 점검할 때 쓴다."""
    names = ["OMOKI_LLM_API_KEY", "OMOKI_DB_ROOT_PASSWORD",
             *(password_var for _, _, password_var in DB_ACCOUNTS.values())]
    if embedding_provider == "openai":
        names.insert(1, "OMOKI_EMBEDDING_API_KEY")
    return names
