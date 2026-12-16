FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN groupadd --gid 10001 ailab && useradd --uid 10001 --gid 10001 --create-home --shell /sbin/nologin ailab

COPY requirements-prod.txt ./
RUN pip install --no-cache-dir -r requirements-prod.txt

COPY api ./api
COPY badugi ./badugi
COPY common ./common
COPY datasets ./datasets
COPY db ./db
COPY eval ./eval
COPY outbox ./outbox
COPY runner ./runner

RUN chown -R 10001:10001 /app

USER 10001:10001
EXPOSE 8000

CMD ["python", "-m", "api.run"]
