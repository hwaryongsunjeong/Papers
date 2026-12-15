# syntax=docker/dockerfile:1
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN groupadd --system omoki && useradd --system --gid omoki --no-create-home omoki

COPY requirements-prod.txt ./
RUN pip install --no-cache-dir -r requirements-prod.txt

COPY api/ ./api/
COPY common/ ./common/
COPY indexer/ ./indexer/
COPY search/ ./search/

USER omoki

EXPOSE 8000

# 기본은 HTTP API. 인덱서·마이그레이션·재색인은 args로 명령을 바꾼다:
# - python -m indexer.run
# - python -m indexer.run --migrate
# - python -m indexer.run --rebuild
CMD ["python", "-m", "api.run"]
