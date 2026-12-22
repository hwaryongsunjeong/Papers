"""OpenTelemetry 분산 트레이싱 + 구조화 trace_id 액세스 로그 (DEV-07).

OTEL_EXPORTER_OTLP_ENDPOINT 환경변수가 설정된 환경(EKS)에서만 활성화되며,
로컬 개발/테스트 환경에서는 no-op으로 동작한다.
"""

from __future__ import annotations

import json
import os
import time
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from fastapi import FastAPI

_IGNORED_PATHS = frozenset({"/health", "/healthz", "/readyz", "/metrics"})
_PROVIDER_INITIALIZED = False


def setup_tracing(app: FastAPI, default_service_name: str) -> None:
    global _PROVIDER_INITIALIZED
    if not os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT") or os.environ.get("OTEL_SDK_DISABLED") == "true":
        return

    try:
        from opentelemetry import trace
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
        from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
        from opentelemetry.instrumentation.pymysql import PyMySQLInstrumentor
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
    except ImportError:
        return

    service_name = os.environ.get("OTEL_SERVICE_NAME") or default_service_name
    if not _PROVIDER_INITIALIZED:
        provider = TracerProvider(resource=Resource.create({"service.name": service_name}))
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
        trace.set_tracer_provider(provider)
        HTTPXClientInstrumentor().instrument()
        PyMySQLInstrumentor().instrument()
        _PROVIDER_INITIALIZED = True

    @app.middleware("http")
    async def _trace_access_log(request, call_next):
        if request.url.path in _IGNORED_PATHS:
            return await call_next(request)
        start = time.perf_counter()
        response = await call_next(request)
        span = trace.get_current_span()
        ctx = span.get_span_context() if span else None
        if ctx and ctx.is_valid:
            duration_ms = round((time.perf_counter() - start) * 1000, 2)
            print(
                json.dumps(
                    {
                        "level": "error" if response.status_code >= 500 else "info",
                        "service": service_name,
                        "method": request.method,
                        "path": request.url.path,
                        "status": response.status_code,
                        "duration_ms": duration_ms,
                        "trace_id": format(ctx.trace_id, "032x"),
                    },
                    ensure_ascii=False,
                ),
                flush=True,
            )
        return response

    FastAPIInstrumentor.instrument_app(app, excluded_urls="health,healthz,readyz,metrics")
