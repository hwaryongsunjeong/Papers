import unittest

from common.config import (
    DEFAULT_DB_PORT,
    DEFAULT_EMBEDDING_MODELS,
    DEFAULT_LLM_MODEL,
    ROOT,
    ConfigError,
    load_settings,
)

SECRETS = {
    "OMOKI_LLM_API_KEY": "llm-secret-value",
    "OMOKI_DB_IDENTITY_PASSWORD": "identitypw1",
    "OMOKI_DB_DOCUMENT_PASSWORD": "documentpw1",
    "OMOKI_DB_RAG_PASSWORD": "ragpw1",
}


class ConfigTest(unittest.TestCase):
    def test_defaults(self):
        settings = load_settings(SECRETS)
        self.assertEqual(settings.llm.guard_model, DEFAULT_LLM_MODEL)
        self.assertEqual(settings.llm.planner_model, DEFAULT_LLM_MODEL)
        self.assertEqual(settings.llm.answer_model, DEFAULT_LLM_MODEL)
        self.assertEqual(settings.embedding.provider, "local")
        self.assertEqual(settings.embedding.model, DEFAULT_EMBEDDING_MODELS["local"])
        self.assertEqual(settings.embedding.cache_dir, ROOT / ".cache")
        self.assertEqual(settings.database.port, DEFAULT_DB_PORT)
        self.assertEqual(set(settings.database.accounts), {"identity", "document", "rag"})
        self.assertEqual(settings.database.accounts["rag"].user, "rag_svc")

    def test_local_embedding_needs_no_key(self):
        settings = load_settings(SECRETS)
        self.assertEqual(settings.embedding.api_key, "")
        self.assertEqual(settings.embedding.base_url, "")

    def test_openai_embedding_requires_key(self):
        values = {**SECRETS, "OMOKI_EMBEDDING_PROVIDER": "openai"}
        with self.assertRaisesRegex(ConfigError, "OMOKI_EMBEDDING_API_KEY"):
            load_settings(values)
        settings = load_settings({**values, "OMOKI_EMBEDDING_API_KEY": "embedding-secret-value"})
        self.assertEqual(settings.embedding.model, DEFAULT_EMBEDDING_MODELS["openai"])
        self.assertNotIn("embedding-secret-value", repr(settings))

    def test_unknown_embedding_provider_rejected(self):
        with self.assertRaisesRegex(ConfigError, "OMOKI_EMBEDDING_PROVIDER"):
            load_settings({**SECRETS, "OMOKI_EMBEDDING_PROVIDER": "deepseek"})

    def test_collection_differs_per_embedding_model(self):
        local = load_settings(SECRETS).qdrant.collection
        openai = load_settings({**SECRETS, "OMOKI_EMBEDDING_PROVIDER": "openai",
                                "OMOKI_EMBEDDING_API_KEY": "k"}).qdrant.collection
        self.assertNotEqual(local, openai)
        self.assertEqual(openai, "omoki_v8__openai_text_embedding_3_small")
        self.assertRegex(local, r"^[a-z0-9_]+$")

    def test_stage_model_overrides_base_model(self):
        settings = load_settings({**SECRETS, "OMOKI_LLM_MODEL": "base", "OMOKI_ANSWER_MODEL": "answer"})
        self.assertEqual(settings.llm.guard_model, "base")
        self.assertEqual(settings.llm.answer_model, "answer")

    def test_base_url_trailing_slash_removed(self):
        settings = load_settings({**SECRETS, "OMOKI_LLM_BASE_URL": "http://localhost:8000/v1/"})
        self.assertEqual(settings.llm.base_url, "http://localhost:8000/v1")

    def test_missing_secret_rejected(self):
        values = dict(SECRETS)
        del values["OMOKI_LLM_API_KEY"]
        with self.assertRaisesRegex(ConfigError, "OMOKI_LLM_API_KEY"):
            load_settings(values)

    def test_missing_secret_allowed_offline(self):
        settings = load_settings({}, require_secrets=False)
        self.assertEqual(settings.llm.api_key, "")

    def test_blank_value_uses_default(self):
        settings = load_settings({**SECRETS, "OMOKI_LLM_MODEL": "  "})
        self.assertEqual(settings.llm.guard_model, DEFAULT_LLM_MODEL)

    def test_invalid_values_rejected(self):
        for name, value in [("OMOKI_LLM_BASE_URL", "ftp://x"), ("OMOKI_QDRANT_URL", "localhost"),
                            ("OMOKI_DB_PORT", "70000"), ("OMOKI_DB_PORT", "abc"),
                            ("OMOKI_LLM_TIMEOUT", "0"), ("OMOKI_LLM_TIMEOUT", "fast")]:
            with self.subTest(name=name, value=value), self.assertRaisesRegex(ConfigError, name):
                load_settings({**SECRETS, name: value})

    def test_secrets_hidden_from_repr_and_errors(self):
        text = repr(load_settings(SECRETS))
        for secret in SECRETS.values():
            self.assertNotIn(secret, text)
        try:
            load_settings({**SECRETS, "OMOKI_DB_PORT": "not-a-port-secret"})
        except ConfigError as error:
            self.assertNotIn("not-a-port-secret", str(error))


class GuardEndpointTest(unittest.TestCase):
    """가드·Planner는 운영에서 LiteLLM 게이트웨이(vLLM 4B)를, 답변은 DeepSeek를 쓴다."""

    def test_guard_endpoint_follows_main_endpoint_by_default(self):
        llm = load_settings(SECRETS).llm
        self.assertEqual((llm.guard_base_url, llm.guard_api_key, llm.guard_timeout),
                         (llm.base_url, llm.api_key, llm.timeout))
        guard = llm.guard_endpoint()
        self.assertEqual((guard.base_url, guard.api_key, guard.timeout), (llm.base_url, llm.api_key, llm.timeout))

    def test_guard_endpoint_can_differ_from_answer_endpoint(self):
        llm = load_settings({**SECRETS, "OMOKI_GUARD_BASE_URL": "http://llm-gateway.ailab.svc.cluster.local:4000/v1/",
                             "OMOKI_GUARD_API_KEY": "gateway-secret", "OMOKI_GUARD_TIMEOUT": "8"}).llm
        guard = llm.guard_endpoint()
        self.assertEqual(guard.base_url, "http://llm-gateway.ailab.svc.cluster.local:4000/v1")
        self.assertEqual((guard.api_key, guard.timeout), ("gateway-secret", 8.0))
        self.assertEqual((llm.base_url, llm.api_key), ("https://api.deepseek.com", "llm-secret-value"))
        self.assertNotIn("gateway-secret", repr(llm))
        self.assertNotIn("gateway-secret", repr(guard))

    def test_invalid_guard_values_rejected(self):
        for name, value in (("OMOKI_GUARD_BASE_URL", "ftp://x"), ("OMOKI_GUARD_TIMEOUT", "0")):
            with self.subTest(name=name), self.assertRaisesRegex(ConfigError, name):
                load_settings({**SECRETS, name: value})

    def test_json_schema_planner_mode_accepted(self):
        self.assertEqual(load_settings({**SECRETS, "OMOKI_PLANNER_MODE": "json_schema"}).llm.planner_mode,
                         "json_schema")

    def test_explicit_collection_and_sqs_queue_url(self):
        settings = load_settings({
            **SECRETS,
            "OMOKI_QDRANT_COLLECTION": "omoki_prod_v1",
            "OMOKI_SQS_QUEUE_URL": "https://sqs.us-east-1.amazonaws.com/123456789012/papers-omoki-document-events/",
        })
        self.assertEqual(settings.qdrant.collection, "omoki_prod_v1")
        self.assertEqual(
            settings.services.sqs_queue_url,
            "https://sqs.us-east-1.amazonaws.com/123456789012/papers-omoki-document-events",
        )

    def test_prod_mode_requires_only_rag_db_password(self):
        prod_secrets = {"OMOKI_LLM_API_KEY": "llm-secret", "OMOKI_DB_RAG_PASSWORD": "ragpw"}
        settings = load_settings(prod_secrets, require_standin_db=False)
        self.assertEqual(settings.database.accounts["rag"].password, "ragpw")
        self.assertEqual(settings.database.accounts["identity"].password, "")
        self.assertEqual(settings.database.accounts["document"].password, "")

    def test_document_internal_bearer_tokens_and_repr_hiding(self):
        settings = load_settings(
            {
                "OMOKI_DOCUMENT_RAG_TOKEN": "rag-secret-token-32chars-xxxxxxxx",
                "OMOKI_DOCUMENT_INDEXER_TOKEN": "idx-secret-token-32chars-yyyyyyyy",
            },
            require_secrets=False,
        )
        self.assertEqual(settings.services.document_rag_token, "rag-secret-token-32chars-xxxxxxxx")
        self.assertEqual(settings.services.document_indexer_token, "idx-secret-token-32chars-yyyyyyyy")
        self.assertNotIn("rag-secret-token", repr(settings.services))
        self.assertNotIn("idx-secret-token", repr(settings.services))

        fallback = load_settings(
            {
                "DOCUMENT_RAG_TOKEN": "fallback-rag-token",
                "DOCUMENT_INDEXER_TOKEN": "fallback-idx-token",
            },
            require_secrets=False,
        )
        self.assertEqual(fallback.services.document_rag_token, "fallback-rag-token")
        self.assertEqual(fallback.services.document_indexer_token, "fallback-idx-token")


if __name__ == "__main__":
    unittest.main()
