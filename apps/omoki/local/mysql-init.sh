#!/bin/bash
# MySQL 볼륨을 처음 만들 때 한 번만 실행된다.
# 서비스마다 스키마 하나와 계정 하나. 어떤 계정도 다른 서비스의 스키마를 읽을 수 없다.
set -euo pipefail

# 아래 SQL에 값을 그대로 넣으므로 안전한 문자만 허용한다.
for var in IDENTITY_DB_USER IDENTITY_DB_PASSWORD DOCUMENT_DB_USER DOCUMENT_DB_PASSWORD RAG_DB_USER RAG_DB_PASSWORD; do
  if [[ ! "${!var}" =~ ^[A-Za-z0-9_]+$ ]]; then
    echo "${var} must contain only letters, digits and underscores" >&2
    exit 1
  fi
done

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE DATABASE IF NOT EXISTS identity CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS document CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS rag CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS '${IDENTITY_DB_USER}'@'%' IDENTIFIED BY '${IDENTITY_DB_PASSWORD}';
CREATE USER IF NOT EXISTS '${DOCUMENT_DB_USER}'@'%' IDENTIFIED BY '${DOCUMENT_DB_PASSWORD}';
CREATE USER IF NOT EXISTS '${RAG_DB_USER}'@'%' IDENTIFIED BY '${RAG_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON identity.* TO '${IDENTITY_DB_USER}'@'%';
GRANT ALL PRIVILEGES ON document.* TO '${DOCUMENT_DB_USER}'@'%';
GRANT ALL PRIVILEGES ON rag.* TO '${RAG_DB_USER}'@'%';
FLUSH PRIVILEGES;
SQL
