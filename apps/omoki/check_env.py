"""로컬 환경 점검. 비밀값은 절대 출력하지 않는다.

    python check_env.py             # 오프라인: Python, 패키지, 설정
    python check_env.py --services  # + MySQL 계정과 Qdrant (Docker 실행 필요)
    python check_env.py --api       # + LLM 1회 소량 호출(유료)과 임베딩 1회
                                    #   (로컬 MiniLM: 무료, 첫 실행 때 모델을 내려받는다)
"""

from __future__ import annotations

import argparse
import importlib
import sys

from common.config import ConfigError, load_settings, read_env, secret_names

PACKAGES = ["httpx", "pydantic", "pymysql", "dotenv", "cryptography", "fastembed"]


def check_offline() -> bool:
    ok = True
    if sys.version_info[:2] != (3, 12):
        print(f"[FAIL] Python 3.12 required, found {sys.version.split()[0]}")
        ok = False
    else:
        print(f"[ OK ] Python {sys.version.split()[0]}")
    for name in PACKAGES:
        try:
            importlib.import_module(name)
            print(f"[ OK ] import {name}")
        except ImportError:
            print(f"[FAIL] import {name}")
            ok = False
    values = read_env()
    provider = (values.get("OMOKI_EMBEDDING_PROVIDER") or "local").strip().lower()
    for name in secret_names(provider):
        state = "set" if (values.get(name) or "").strip() else "not set"
        print(f"[{' OK ' if state == 'set' else 'WARN'}] {name}: {state}")
    try:
        settings = load_settings(values, require_secrets=False)
        print(f"[ OK ] LLM guard·planner {settings.llm.guard_base_url} / guard={settings.llm.guard_model} "
              f"planner={settings.llm.planner_model} mode={settings.llm.planner_mode}")
        print(f"[ OK ] LLM answer {settings.llm.base_url} / answer={settings.llm.answer_model}")
        print(f"[ OK ] Embedding {settings.embedding.provider} / {settings.embedding.model}")
        print(f"[ OK ] Qdrant collection {settings.qdrant.collection}")
        print(f"[ OK ] MySQL {settings.database.host}:{settings.database.port}, Qdrant {settings.qdrant.url}")
    except ConfigError as error:
        print(f"[FAIL] settings: {error}")
        ok = False
    return ok


def check_services() -> bool:
    import httpx
    import pymysql

    settings = load_settings()
    ok = True
    for account in settings.database.accounts.values():
        try:
            connection = pymysql.connect(host=settings.database.host, port=settings.database.port,
                                         user=account.user, password=account.password,
                                         database=account.schema, connect_timeout=5)
            with connection, connection.cursor() as cursor:
                cursor.execute("SELECT 1")
            print(f"[ OK ] MySQL {account.user} -> {account.schema}")
        except pymysql.MySQLError as error:
            print(f"[FAIL] MySQL {account.user} -> {account.schema}: error {error.args[0] if error.args else '?'}")
            ok = False
    try:
        response = httpx.get(f"{settings.qdrant.url}/readyz", timeout=5)
        print(f"[{' OK ' if response.status_code == 200 else 'FAIL'}] Qdrant HTTP {response.status_code}")
        ok = ok and response.status_code == 200
    except httpx.HTTPError:
        print("[FAIL] Qdrant unreachable")
        ok = False
    return ok


def check_api() -> bool:
    import httpx

    settings = load_settings()
    ok = True
    try:
        guard = settings.llm.guard_endpoint()  # 가드 엔드포인트로 1회. 기본값이면 답변 엔드포인트와 같다
        response = httpx.post(
            f"{guard.base_url}/chat/completions",
            headers={"Authorization": f"Bearer {guard.api_key}"},
            json={"model": guard.guard_model, "max_tokens": 5,
                  "messages": [{"role": "user", "content": "Reply with OK only."}]},
            timeout=guard.timeout)
        print(f"[{' OK ' if response.status_code == 200 else 'FAIL'}] LLM HTTP {response.status_code} (body hidden)")
        ok = response.status_code == 200
    except httpx.HTTPError:
        print("[FAIL] LLM unreachable")
        ok = False
    ok = check_embedding(settings) and ok
    return ok


def check_embedding(settings) -> bool:
    import httpx

    embedding = settings.embedding
    if embedding.provider == "local":
        try:
            from fastembed import TextEmbedding

            model = TextEmbedding(model_name=embedding.model, cache_dir=str(embedding.cache_dir))
            dims = len(next(iter(model.embed(["연결 확인"]))))
            print(f"[ OK ] Local embedding {embedding.model}, dimensions={dims}")
            return True
        except Exception as error:  # 모델 다운로드·로드 실패 형태는 라이브러리 버전마다 다르다
            print(f"[FAIL] Local embedding: {type(error).__name__}")
            return False
    try:
        response = httpx.post(
            f"{embedding.base_url}/embeddings",
            headers={"Authorization": f"Bearer {embedding.api_key}"},
            json={"model": embedding.model, "input": "연결 확인"},
            timeout=30)
        if response.status_code != 200:
            print(f"[FAIL] Embedding HTTP {response.status_code} (body hidden)")
            return False
        dims = len(response.json()["data"][0]["embedding"])
        print(f"[ OK ] Embedding HTTP 200, dimensions={dims}")
        return True
    except (httpx.HTTPError, KeyError, IndexError, ValueError):
        print("[FAIL] Embedding unreachable or unexpected response")
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--services", action="store_true", help="check MySQL accounts and Qdrant")
    parser.add_argument("--api", action="store_true", help="make one paid LLM call and one embedding call")
    args = parser.parse_args()
    ok = check_offline()
    try:
        if ok and args.services:
            ok = check_services()
        if ok and args.api:
            ok = check_api()
    except ConfigError as error:
        print(f"[FAIL] settings: {error}")
        ok = False
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
