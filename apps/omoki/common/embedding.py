"""텍스트 임베딩을 하나의 인터페이스 뒤에 둔다. 인덱서와 검색은 같은 임베더를 써야 한다.

local  : CPU에서 도는 fastembed 다국어 MiniLM (개발 전용, SPEC에 없음)
openai : OpenAI Embeddings API (AWS)
"""

from __future__ import annotations

from typing import Protocol

import httpx

from common.config import EmbeddingSettings

OPENAI_BATCH = 64


class EmbeddingUnavailable(Exception):
    """임베딩 백엔드에 닿지 못했거나 응답이 이상하다. 나중에 다시 시도해도 안전하다."""


class Embedder(Protocol):
    def embed(self, texts: list[str]) -> list[list[float]]: ...


class LocalEmbedder:
    def __init__(self, settings: EmbeddingSettings):
        from fastembed import TextEmbedding

        self.model = TextEmbedding(model_name=settings.model, cache_dir=str(settings.cache_dir),
                                   providers=["CPUExecutionProvider"])

    def embed(self, texts: list[str]) -> list[list[float]]:
        return [vector.tolist() for vector in self.model.embed(texts)] if texts else []


class OpenAIEmbedder:
    def __init__(self, settings: EmbeddingSettings, timeout: float = 30.0):
        self.settings = settings
        self.client = httpx.Client(timeout=timeout)  # 재사용: 연결·TLS를 매번 새로 맺지 않는다

    def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), OPENAI_BATCH):
            batch = texts[start:start + OPENAI_BATCH]
            try:
                response = self.client.post(
                    f"{self.settings.base_url}/embeddings",
                    headers={"Authorization": f"Bearer {self.settings.api_key}"},
                    json={"model": self.settings.model, "input": batch})
                if response.status_code != 200:
                    raise EmbeddingUnavailable(f"HTTP {response.status_code}")
                data = sorted(response.json()["data"], key=lambda item: item["index"])
                if len(data) != len(batch):
                    raise EmbeddingUnavailable("count mismatch")
                vectors.extend([float(x) for x in item["embedding"]] for item in data)
            except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
                raise EmbeddingUnavailable(type(error).__name__) from error
        return vectors


def make_embedder(settings: EmbeddingSettings) -> Embedder:
    return LocalEmbedder(settings) if settings.provider == "local" else OpenAIEmbedder(settings)
