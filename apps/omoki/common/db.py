"""MySQL 연결. 각 서비스는 자기 계정으로 자기 스키마에만 접속한다."""

from __future__ import annotations

import os
import ssl
from contextlib import contextmanager

import pymysql
from pymysql.cursors import DictCursor

from common.config import DatabaseSettings


def _ssl_context(host: str) -> ssl.SSLContext | None:
    flag = os.environ.get("OMOKI_DB_SSL", "").strip().lower()
    if flag in ("0", "false", "no", "off"):
        return None
    if flag in ("1", "true", "yes", "on", "require") or host not in ("127.0.0.1", "localhost"):
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        return ctx
    return None


@contextmanager
def connect(database: DatabaseSettings, schema: str):
    account = database.accounts[schema]
    kwargs: dict = {}
    tls = _ssl_context(database.host)
    if tls is not None:
        kwargs["ssl"] = tls
    connection = pymysql.connect(host=database.host, port=database.port, user=account.user,
                                 password=account.password, database=account.schema, charset="utf8mb4",
                                 cursorclass=DictCursor, autocommit=False, connect_timeout=5, **kwargs)
    try:
        yield connection
    finally:
        connection.close()
