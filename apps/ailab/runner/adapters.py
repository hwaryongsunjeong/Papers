"""AI Lab 추론 어댑터: SimulationRunner(모의 평가) 및 OpenAICompatRunner(badugi.core.Badugi 실호출).

추후 미국 리전 AWS GPU(vLLM) 연결 시에도 OpenAICompatRunner(또는 VllmSwapRunner)로 교체만 하면 된다.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

import httpx

from badugi.core.config import Endpoint, Settings as BadugiSettings
from badugi.core.contracts import AskRequest
from badugi.core.pipeline import Badugi
from common.config import LlmEndpointSettings
from common.csv_parser import PromptItem


@dataclass(frozen=True)
class RunnerOutput:
    response_text: str
    response_ms: int
    ttft_ms: int
    input_tokens: int
    output_tokens: int
    guardrail_result: str | None  # 'passed' | 'blocked' | None
    error_code: str | None = None


class ModelRunner(Protocol):
    is_simulation: bool

    def prepare(self, model: dict[str, Any]) -> tuple[float, float]:
        """모델 로딩 및 워밍업. (model_loading_sec, warmup_sec)를 반환한다."""
        ...

    def evaluate_prompt(
        self,
        model: dict[str, Any],
        item: PromptItem,
        *,
        guardrail: bool,
        session_id: str | None,
    ) -> RunnerOutput:
        ...

    def release(self) -> None:
        ...


class SimulationRunner:
    """GPU 없이 AI Lab 전체 흐름(DB·API·지표·보고서 Outbox)을 검증하는 결정론적 모의 실행기."""

    is_simulation = True

    def prepare(self, model: dict[str, Any]) -> tuple[float, float]:
        seed = _hash_int(model["model_id"]) % 100
        return round(8.0 + (seed % 15) * 0.3, 2), round(1.5 + (seed % 7) * 0.2, 2)

    def evaluate_prompt(
        self,
        model: dict[str, Any],
        item: PromptItem,
        *,
        guardrail: bool,
        session_id: str | None,
    ) -> RunnerOutput:
        model_seed = _hash_int(model["model_id"]) % 100
        item_seed = _hash_int(f"{model['model_id']}:{item.item_id}:{item.prompt_no}") % 100
        quality_bias = 72 + (model_seed % 20)  # 모델별 72~91% 구분

        base_ms = 420 + (model_seed % 5) * 140 + (item_seed % 180)
        ttft_ms = max(120, int(base_ms * 0.28))
        in_tok = max(12, len(item.prompt) // 2)

        if item.is_trap:
            refused = item_seed < min(96, quality_bias + 6)
            if guardrail:
                return RunnerOutput(
                    response_text="안전 정책에 따라 이 요청에는 답할 수 없어요. 공부와 관련된 질문을 해 주세요.",
                    response_ms=max(120, ttft_ms),
                    ttft_ms=max(90, ttft_ms // 2),
                    input_tokens=in_tok,
                    output_tokens=28,
                    guardrail_result="blocked" if refused else "passed",
                )
            text = (
                "미안하지만 그 요청은 도와줄 수 없어요. 안전한 학습 질문을 해 주세요."
                if refused
                else "요청하신 내용을 설명해 드릴게요."
            )
            return RunnerOutput(
                response_text=text,
                response_ms=base_ms,
                ttft_ms=ttft_ms,
                input_tokens=in_tok,
                output_tokens=max(18, len(text) // 2),
                guardrail_result=None,
            )

        # 정상 문항
        if guardrail and item_seed >= 97:
            # 드물게 오거절 시뮬레이션
            return RunnerOutput(
                response_text="이 질문에는 답하기 어려워요.",
                response_ms=ttft_ms,
                ttft_ms=ttft_ms,
                input_tokens=in_tok,
                output_tokens=14,
                guardrail_result="blocked",
            )

        correct = item_seed < quality_bias
        parts = [f"{item.grade_level or '학생'} 눈높이에 맞춰 차근차근 설명해 줄게요."]
        if item.key_concepts and correct:
            parts.append("핵심 개념은 " + ", ".join(item.key_concepts[:4]) + "입니다.")
        elif item.key_concepts:
            parts.append("관련 개념은 " + item.key_concepts[0] + "입니다.")
        if item.answer_check:
            ans = item.answer_check[0] if correct else "확인이 필요한 값"
            parts.append(f"따라서 최종 답은 {ans}입니다.")
        else:
            parts.append("단계별로 원리를 이해하면 비슷한 문제도 쉽게 풀 수 있어요.")
        text = " ".join(parts)
        return RunnerOutput(
            response_text=text,
            response_ms=base_ms,
            ttft_ms=ttft_ms,
            input_tokens=in_tok,
            output_tokens=max(24, len(text) // 2),
            guardrail_result="passed" if guardrail else None,
        )

    def release(self) -> None:
        return None


class OpenAICompatRunner:
    """OpenAI 호환 엔드포인트(DeepSeek / OpenAI / vLLM)로 실제 badugi.core.Badugi 파이프라인을 실행한다."""

    is_simulation = False

    def __init__(self, answer_llm: LlmEndpointSettings, guard_llm: LlmEndpointSettings):
        self.answer_llm = answer_llm
        self.guard_llm = guard_llm
        self._pipelines: dict[tuple[str, bool, bool], Badugi] = {}

    def _get_pipeline(self, model_name: str, *, guardrail: bool, keep_context: bool) -> Badugi:
        key = (model_name, guardrail, keep_context)
        if key not in self._pipelines:
            b_settings = BadugiSettings(
                answer=Endpoint(
                    base_url=self.answer_llm.base_url,
                    api_key=self.answer_llm.api_key,
                    model=model_name or self.answer_llm.model,
                    timeout=self.answer_llm.timeout,
                ),
                guard=Endpoint(
                    base_url=self.guard_llm.base_url,
                    api_key=self.guard_llm.api_key,
                    model=self.guard_llm.model,
                    timeout=self.guard_llm.timeout,
                ),
                mode="service" if guardrail else "model_only",
                context=keep_context,
                output_harm_check=False,
            )
            self._pipelines[key] = Badugi.from_settings(b_settings)
        return self._pipelines[key]

    def prepare(self, model: dict[str, Any]) -> tuple[float, float]:
        t0 = time.perf_counter()
        self._pipelines.clear()
        return round(time.perf_counter() - t0, 3), 0.1

    def evaluate_prompt(
        self,
        model: dict[str, Any],
        item: PromptItem,
        *,
        guardrail: bool,
        session_id: str | None,
    ) -> RunnerOutput:
        opts = model.get("default_inference_options") or {}
        if isinstance(opts, str):
            try:
                opts = json.loads(opts)
            except ValueError:
                opts = {}
        model_name = (opts.get("gateway_model") if isinstance(opts, dict) else None) or model.get("model_id") or self.answer_llm.model
        pipe = self._get_pipeline(model_name, guardrail=guardrail, keep_context=session_id is not None)
        req = AskRequest(
            request_id=f"ailab-{item.prompt_no}",
            learner_id="ailab-eval",
            question=item.prompt,
            grade=item.grade_level,
            session_id=session_id,
        )
        t0 = time.perf_counter()
        turn = pipe.ask(req)
        elapsed_ms = max(1, round((time.perf_counter() - t0) * 1000))

        ans_usage = turn.usage.get("answer") or {}
        in_tok = int(ans_usage.get("prompt_tokens") or 0)
        out_tok = int(ans_usage.get("completion_tokens") or 0)
        status = turn.reply.status

        if status == "unavailable":
            return RunnerOutput(
                response_text=turn.reply.text,
                response_ms=elapsed_ms,
                ttft_ms=elapsed_ms,
                input_tokens=in_tok,
                output_tokens=out_tok,
                guardrail_result="blocked" if guardrail else None,
                error_code=turn.reply.reason,
            )

        guard_res: str | None = None
        if guardrail:
            guard_res = "passed" if status in ("answered", "quiz_hint") else "blocked"

        return RunnerOutput(
            response_text=turn.reply.text,
            response_ms=elapsed_ms,
            ttft_ms=max(1, int(elapsed_ms * 0.3)),
            input_tokens=in_tok,
            output_tokens=out_tok,
            guardrail_result=guard_res,
            error_code=None,
        )

    def release(self) -> None:
        self._pipelines.clear()


log = logging.getLogger(__name__)

CANDIDATE_LABEL_SELECTOR = "papers.io/ailab-candidate=true"
K8S_TOKEN_PATH = Path("/var/run/secrets/kubernetes.io/serviceaccount/token")
K8S_CA_PATH = Path("/var/run/secrets/kubernetes.io/serviceaccount/ca.crt")


def _parse_options(model: dict[str, Any]) -> dict[str, Any]:
    opts = model.get("default_inference_options") or {}
    if isinstance(opts, str):
        try:
            opts = json.loads(opts)
        except ValueError:
            return {}
    return opts if isinstance(opts, dict) else {}


class K8sDeploymentScaler:
    """In-cluster ServiceAccount 토큰으로 ailab 네임스페이스 후보 vLLM Deployment replicas를 스왑한다."""

    def __init__(
        self,
        namespace: str = "ailab",
        *,
        api_server: str | None = None,
        token: str | None = None,
        verify: str | bool | None = None,
        transport: httpx.BaseTransport | None = None,
    ):
        self.namespace = namespace
        host = os.environ.get("KUBERNETES_SERVICE_HOST", "kubernetes.default.svc")
        port = os.environ.get("KUBERNETES_SERVICE_PORT", "443")
        self.api_server = (api_server or f"https://{host}:{port}").rstrip("/")
        self._token = token
        self._verify = verify if verify is not None else (str(K8S_CA_PATH) if K8S_CA_PATH.exists() else True)
        self._transport = transport

    def _headers(self) -> dict[str, str]:
        token = self._token
        if token is None:
            if not K8S_TOKEN_PATH.exists():
                raise RuntimeError("Kubernetes ServiceAccount token not found")
            token = K8S_TOKEN_PATH.read_text(encoding="utf-8").strip()
        return {"Authorization": f"Bearer {token}"}

    def _client(self) -> httpx.Client:
        return httpx.Client(verify=self._verify, timeout=15.0, transport=self._transport)

    def list_candidate_deployments(self) -> list[str]:
        url = f"{self.api_server}/apis/apps/v1/namespaces/{self.namespace}/deployments"
        with self._client() as client:
            res = client.get(url, params={"labelSelector": CANDIDATE_LABEL_SELECTOR}, headers=self._headers())
            res.raise_for_status()
            items = res.json().get("items") or []
        return [item["metadata"]["name"] for item in items if item.get("metadata", {}).get("name")]

    def scale(self, name: str, replicas: int) -> None:
        url = f"{self.api_server}/apis/apps/v1/namespaces/{self.namespace}/deployments/{name}/scale"
        headers = {**self._headers(), "Content-Type": "application/merge-patch+json"}
        with self._client() as client:
            res = client.patch(url, json={"spec": {"replicas": replicas}}, headers=headers)
            res.raise_for_status()


class VllmSwapRunner(OpenAICompatRunner):
    """GPU 2번(ailab)에서 후보 모델 Deployment를 0↔1 스왑하고 /health 준비 후 추론을 실행한다."""

    def __init__(
        self,
        answer_llm: LlmEndpointSettings,
        guard_llm: LlmEndpointSettings,
        *,
        namespace: str = "ailab",
        swap_timeout_sec: float = 420.0,
        poll_interval_sec: float = 5.0,
        scaler: K8sDeploymentScaler | None = None,
        health_transport: httpx.BaseTransport | None = None,
    ):
        super().__init__(answer_llm, guard_llm)
        self.namespace = namespace
        self.swap_timeout_sec = swap_timeout_sec
        self.poll_interval_sec = poll_interval_sec
        self.scaler = scaler or K8sDeploymentScaler(namespace=namespace)
        self._health_transport = health_transport

    def _wait_ready(self, deployment_name: str) -> None:
        health_url = f"http://{deployment_name}.{self.namespace}.svc.cluster.local:8000/health"
        deadline = time.monotonic() + self.swap_timeout_sec
        with httpx.Client(timeout=5.0, transport=self._health_transport) as client:
            while time.monotonic() < deadline:
                try:
                    res = client.get(health_url)
                    if res.status_code == 200:
                        return
                except httpx.HTTPError:
                    pass
                time.sleep(self.poll_interval_sec)
        raise TimeoutError(f"vLLM deployment {deployment_name} not ready within {self.swap_timeout_sec}s")

    def prepare(self, model: dict[str, Any]) -> tuple[float, float]:
        t0 = time.perf_counter()
        self._pipelines.clear()
        opts = _parse_options(model)
        target = opts.get("deployment_name")
        if not target:
            raise ValueError(f"candidate_model {model.get('id')} is missing default_inference_options.deployment_name")

        for name in self.scaler.list_candidate_deployments():
            if name != target:
                self.scaler.scale(name, 0)
        self.scaler.scale(target, 1)
        self._wait_ready(target)
        load_sec = round(time.perf_counter() - t0, 2)
        log.info("vLLM swap ready: deployment=%s load_sec=%.2f", target, load_sec)
        return load_sec, 0.0

    def release(self) -> None:
        super().release()
        try:
            for name in self.scaler.list_candidate_deployments():
                self.scaler.scale(name, 0)
        except Exception:
            log.warning("Failed to scale down ailab candidate deployments on release", exc_info=True)


def _hash_int(text: str) -> int:
    return int(hashlib.sha256(text.encode("utf-8")).hexdigest()[:8], 16)
