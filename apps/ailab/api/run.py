"""AI Lab HTTP API 서버 실행 진입점."""

from __future__ import annotations

import uvicorn

from common.config import load_settings


def main() -> None:
    cfg = load_settings()
    uvicorn.run("api.app:create_default_app", factory=True, host=cfg.api_host, port=cfg.api_port)


if __name__ == "__main__":
    main()
