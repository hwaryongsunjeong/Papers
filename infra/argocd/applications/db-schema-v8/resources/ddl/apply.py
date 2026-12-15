"""Apply v8 DDL to RDS MySQL 8.4 using ESO-injected per-service secrets."""

from __future__ import annotations

import json
import os
import ssl
import sys
from pathlib import Path

import pymysql

DDL_DIR = Path("/ddl")

TARGETS = [
    ("identity", "IDENTITY_DB_JSON", "identity.sql"),
    ("ailab", "AILAB_DB_JSON", "ailab.sql"),
    ("lms", "LMS_DB_JSON", "lms.sql"),
    ("document", "DOCUMENT_DB_JSON", "document.sql"),
]


def split_statements(sql_text: str) -> list[str]:
    lines = [line for line in sql_text.splitlines() if not line.strip().startswith("--")]
    return [s.strip() for s in "\n".join(lines).split(";") if s.strip()]


def main() -> int:
    tls_ctx = ssl.create_default_context()
    tls_ctx.check_hostname = False
    tls_ctx.verify_mode = ssl.CERT_NONE

    for schema, env_key, filename in TARGETS:
        cred = json.loads(os.environ[env_key])
        stmts = split_statements((DDL_DIR / filename).read_text(encoding="utf-8"))
        conn = pymysql.connect(
            host=cred["host"],
            port=int(cred["port"]),
            user=cred["username"],
            password=cred["password"],
            database=cred["database"],
            charset="utf8mb4",
            ssl=tls_ctx,
            autocommit=True,
            connect_timeout=10,
        )
        try:
            with conn.cursor() as cur:
                for idx, stmt in enumerate(stmts, start=1):
                    try:
                        cur.execute(stmt)
                    except Exception as err:
                        head = stmt.splitlines()[0][:100]
                        print(f"[ERROR] {schema} stmt #{idx} ({head}): {err}", file=sys.stderr)
                        return 1
                cur.execute("SHOW TABLES")
                tables = [row[0] for row in cur.fetchall()]
                print(f"[OK] {schema}: {len(tables)} tables -> {', '.join(tables)}", flush=True)
        finally:
            conn.close()

    rag_cred = json.loads(os.environ["OMOKI_DB_JSON"])
    conn = pymysql.connect(
        host=rag_cred["host"],
        port=int(rag_cred["port"]),
        user=rag_cred["username"],
        password=rag_cred["password"],
        database=rag_cred["database"],
        charset="utf8mb4",
        ssl=tls_ctx,
        autocommit=True,
        connect_timeout=10,
    )
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW TABLES")
            tables = [row[0] for row in cur.fetchall()]
            print(f"[OK] rag: {len(tables)} tables -> {', '.join(tables)}", flush=True)
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
