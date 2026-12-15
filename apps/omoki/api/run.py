"""오목이 HTTP API 실행 진입점.

    python -m api.run
"""

from __future__ import annotations

import os

import uvicorn

from api.app import create_default_app


def main() -> None:
    host = os.environ.get("OMOKI_API_HOST", "0.0.0.0")
    port = int(os.environ.get("OMOKI_API_PORT", "8000"))
    uvicorn.run(create_default_app(), host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
