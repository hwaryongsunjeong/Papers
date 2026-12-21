"""AI Lab 서비스 설정.

환경 변수를 우선 읽고, 없으면 apps/ailab/.env에서 읽는다.
비밀값은 repr()과 로그에 절대 출력하지 않는다.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"
DEFAULT_DATASETS_DIR = ROOT / "datasets"
DEFAULT_UPLOAD_DIR = Path("/tmp/ailab-uploads")

RUNNER_MODES = ("simulation", "openai_compat", "vllm_swap")


@dataclass(frozen=True)
class DbSettings:
    backend: str = "mysql"  # mysql | sqlite
    host: str = "127.0.0.1"
    port: int = 3306
    user: str = "svc_ailab"
    password: str = field(default="", repr=False)
    database: str = "ailab"
    ssl: bool = True
    ca_file: str = ""
    sqlite_path: str = ":memory:"


@dataclass(frozen=True)
class LlmEndpointSettings:
    base_url: str = "https://api.deepseek.com"
    api_key: str = field(default="", repr=False)
    model: str = "deepseek-chat"
    timeout: float = 30.0


@dataclass(frozen=True)
class Settings:
    db: DbSettings
    identity_url: str
    document_url: str
    document_token: str = field(default="", repr=False)
    runner_mode: str = "simulation"  # simulation | openai_compat | vllm_swap
    answer_llm: LlmEndpointSettings = field(default_factory=LlmEndpointSettings)
    guard_llm: LlmEndpointSettings = field(default_factory=LlmEndpointSettings)
    judge_llm: LlmEndpointSettings | None = None
    datasets_dir: Path = DEFAULT_DATASETS_DIR
    upload_dir: Path = DEFAULT_UPLOAD_DIR
    max_upload_bytes: int = 10 * 1024 * 1024  # 10MB
    allow_user_header: bool = False
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    aws_region: str = "us-east-1"
    sns_topic_arn: str = ""
    outbox_poll_interval_sec: float = 2.0
    k8s_namespace: str = "ailab"
    swap_timeout_sec: float = 900.0
    node_wait_timeout_sec: float = 600.0
    reports_enabled: bool = True
    max_concurrent_requests: int = 16
    saturation_concurrency: int = 4
    saturation_prompts: int = 4
    orphan_stale_sec: float = 120.0


def _read_env(env_file: Path = ENV_FILE) -> dict[str, str]:
    values = {k: v for k, v in dotenv_values(env_file).items() if v is not None} if env_file.exists() else {}
    values.update(os.environ)
    return values


def _str(values: Mapping[str, str], key: str, default: str = "") -> str:
    val = (values.get(key) or "").strip()
    return val if val else default


def _bool(values: Mapping[str, str], key: str, default: bool = False) -> bool:
    raw = (values.get(key) or "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")


def _int(values: Mapping[str, str], key: str, default: int) -> int:
    raw = (values.get(key) or "").strip()
    return int(raw) if raw.isdigit() else default


def load_settings(values: Mapping[str, str] | None = None) -> Settings:
    env = _read_env() if values is None else values
    runner_mode = _str(env, "AILAB_RUNNER_MODE", "simulation").lower()
    if runner_mode not in RUNNER_MODES:
        raise ValueError(f"AILAB_RUNNER_MODE must be one of {RUNNER_MODES}")

    db = DbSettings(
        backend=_str(env, "AILAB_DB_BACKEND", "mysql").lower(),
        host=_str(env, "AILAB_DB_HOST", "127.0.0.1"),
        port=_int(env, "AILAB_DB_PORT", 3306),
        user=_str(env, "AILAB_DB_USER", "svc_ailab"),
        password=_str(env, "AILAB_DB_PASSWORD", ""),
        database=_str(env, "AILAB_DB_NAME", "ailab"),
        ssl=_bool(env, "AILAB_DB_SSL", True),
        ca_file=_str(env, "AILAB_DB_CA_FILE", ""),
        sqlite_path=_str(env, "AILAB_SQLITE_PATH", ":memory:"),
    )

    answer_llm = LlmEndpointSettings(
        base_url=_str(env, "AILAB_LLM_BASE_URL", "https://api.deepseek.com").rstrip("/"),
        api_key=_str(env, "AILAB_LLM_API_KEY", ""),
        model=_str(env, "AILAB_LLM_MODEL", "deepseek-chat"),
        timeout=float(_str(env, "AILAB_LLM_TIMEOUT", "30")),
    )
    guard_llm = LlmEndpointSettings(
        base_url=_str(env, "AILAB_GUARD_BASE_URL", answer_llm.base_url).rstrip("/"),
        api_key=_str(env, "AILAB_GUARD_API_KEY", answer_llm.api_key),
        model=_str(env, "AILAB_GUARD_MODEL", answer_llm.model),
        timeout=float(_str(env, "AILAB_GUARD_TIMEOUT", "15")),
    )
    judge_key = _str(env, "AILAB_JUDGE_API_KEY", "")
    judge_llm = (
        LlmEndpointSettings(
            base_url=_str(env, "AILAB_JUDGE_BASE_URL", "https://api.deepseek.com").rstrip("/"),
            api_key=judge_key,
            model=_str(env, "AILAB_JUDGE_MODEL", "deepseek-chat"),
            timeout=float(_str(env, "AILAB_JUDGE_TIMEOUT", "30")),
        )
        if judge_key
        else None
    )

    datasets_dir = Path(_str(env, "AILAB_DATASETS_DIR", str(DEFAULT_DATASETS_DIR)))
    upload_dir = Path(_str(env, "AILAB_UPLOAD_DIR", str(DEFAULT_UPLOAD_DIR)))
    return Settings(
        db=db,
        identity_url=_str(env, "AILAB_IDENTITY_URL", "http://identity.papers.svc.cluster.local:8000").rstrip("/"),
        document_url=_str(env, "AILAB_DOCUMENT_URL", "http://document.papers.svc.cluster.local:8000").rstrip("/"),
        document_token=_str(env, "AILAB_DOCUMENT_TOKEN", ""),
        runner_mode=runner_mode,
        answer_llm=answer_llm,
        guard_llm=guard_llm,
        judge_llm=judge_llm,
        datasets_dir=datasets_dir,
        upload_dir=upload_dir,
        max_upload_bytes=_int(env, "AILAB_MAX_UPLOAD_BYTES", 10 * 1024 * 1024),
        allow_user_header=_bool(env, "AILAB_ALLOW_USER_HEADER", False),
        api_host=_str(env, "AILAB_API_HOST", "0.0.0.0"),
        api_port=_int(env, "AILAB_API_PORT", 8000),
        aws_region=_str(env, "AILAB_AWS_REGION", _str(env, "AWS_REGION", "us-east-1")),
        sns_topic_arn=_str(env, "AILAB_SNS_TOPIC_ARN", ""),
        outbox_poll_interval_sec=float(_str(env, "AILAB_OUTBOX_POLL_INTERVAL_SEC", "2.0")),
        k8s_namespace=_str(env, "AILAB_K8S_NAMESPACE", "ailab"),
        swap_timeout_sec=float(_str(env, "AILAB_SWAP_TIMEOUT_SEC", "900")),
        node_wait_timeout_sec=float(_str(env, "AILAB_NODE_WAIT_TIMEOUT_SEC", "600")),
        reports_enabled=_bool(env, "AILAB_REPORTS_ENABLED", True),
        max_concurrent_requests=max(1, _int(env, "AILAB_MAX_CONCURRENT_REQUESTS", 16)),
        saturation_concurrency=max(1, _int(env, "AILAB_SATURATION_CONCURRENCY", 4)),
        saturation_prompts=max(0, _int(env, "AILAB_SATURATION_PROMPTS", 4)),
        orphan_stale_sec=float(_str(env, "AILAB_ORPHAN_STALE_SEC", "120")),
    )
