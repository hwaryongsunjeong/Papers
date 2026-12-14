"""MySQL 연결. 각 서비스는 자기 계정으로 자기 스키마에만 접속한다."""

from __future__ import annotations

from contextlib import contextmanager

import pymysql
from pymysql.cursors import DictCursor

from common.config import DatabaseSettings


@contextmanager
def connect(database: DatabaseSettings, schema: str):
    account = database.accounts[schema]
    connection = pymysql.connect(host=database.host, port=database.port, user=account.user,
                                 password=account.password, database=account.schema, charset="utf8mb4",
                                 cursorclass=DictCursor, autocommit=False, connect_timeout=5)
    try:
        yield connection
    finally:
        connection.close()
