"""Actual Omoki source/indexer + real Document HTTP + disposable Qdrant.
The deterministic embedder tests indexing transport, not semantic quality or LLM answers.
No settings loader or .env is read. No external model API is called.
"""
import hashlib
import json
import os
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'omoki'))
from common.contracts import AuthContext
from indexer.consumer import Indexer
from indexer.qdrant_index import QdrantIndex
from indexer.source import HttpDocumentSource
from indexer.state import MemoryState
from search.services import DocumentClient

class TestEmbedder:
    def embed(self, texts):
        return [[(byte + 1) / 256 for byte in hashlib.sha256(text.encode()).digest()] for text in texts]

ids = json.loads(os.environ['TEST_DOCUMENT_IDS'])
source = HttpDocumentSource(os.environ['DOCUMENT_INTERNAL_URL'])
source.client.headers['Authorization'] = 'Bearer ' + os.environ['DOCUMENT_INDEXER_TOKEN']
permissions = DocumentClient(os.environ['DOCUMENT_INTERNAL_URL'])
permissions.client.headers['Authorization'] = 'Bearer ' + os.environ['DOCUMENT_RAG_TOKEN']
index = QdrantIndex(os.environ['TEST_QDRANT_URL'], 'document_internal_test')
index.ensure(32)
state = MemoryState()
worker = Indexer(source, index, TestEmbedder(), state)
try:
    if sys.argv[1] == 'initial':
        result = worker.reindex(page_size=7)
        assert not result.stopped and result.failed == 0, result
        for doc in ids.values():
            assert index.count(doc) > 0
            current = source.index_content(doc)
            payload = index.current(doc)
            assert payload['version'] == current.version
            assert payload['content_hash'] == hashlib.sha256(current.text.encode()).hexdigest()
        # Retrieve actual Qdrant candidates then enforce the actual Document B0 contract.
        vector = TestEmbedder().embed(['겨울 수학 수업'])[0]
        hits = index._call('POST', '/points/query', {'query': vector, 'limit': 100, 'with_payload': True, 'filter': {'must': [{'key': 'document_id', 'match': {'any': list(ids.values())}}]}}).json()['result']['points']
        assert any(hit['payload']['document_id'] == ids['draft'] for hit in hits)
        checks = permissions.check_many(AuthContext(request_id='rag-integration', user_id=os.environ['TEST_USER_ID']), list(ids.values()))
        assert checks[ids['draft']].allowed and checks[ids['confirmed']].allowed
        assert not checks[ids['lab']].allowed
        assert checks[ids['draft']].content_hash == index.current(ids['draft'])['content_hash']
        print('PASS: real Document -> existing Omoki pagination/chunking -> Qdrant indexing/query -> live Document B0 permission/hash; deterministic test embeddings only')
    else:
        old_hash = index.current(ids['draft'])['content_hash']
        assert worker.sync(ids['draft']) == 'indexed'
        assert index.current(ids['draft'])['content_hash'] != old_hash
        prior = index.current(ids['erased'])
        state.mark_indexed(ids['erased'], prior['version'], 'service', 'draft')
        assert worker.sync(ids['erased']) == 'deleted'
        assert index.count(ids['erased']) == 0
        checks = permissions.check_many(AuthContext(request_id='rag-updated', user_id=os.environ['TEST_USER_ID']), list(ids.values()))
        assert not checks[ids['erased']].allowed
        assert checks[ids['draft']].version == index.current(ids['draft'])['version']
        print('PASS: actual API edit/delete -> explicit indexer sync -> updated hash/version and removed Qdrant chunks')
finally:
    source.client.close()
    permissions.client.close()
    index.client.close()
