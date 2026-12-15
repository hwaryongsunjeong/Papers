# ADR-20261215: 오목이 운영 HTTP API 및 SQS 소비자 런타임 의존성 채택

- **날짜**: 2026-12-15
- **상태**: 제안 (팀장 승인 필요)
- **관련 문서**: [SPEC](../../../../docs/SPEC.md), [오목이 API 명세](../../../../contracts/specs/omoki.md), [오목이 운영 배포 설계](../plans/2026-12-14-omoki-deployment-design.md)

## 배경

`apps/omoki`는 [ADR-20261208](ADR-20261208-omoki-python-local-stack.md)으로 Python 3.12 기반 로컬 스택을 승인받았다. 운영 EKS 배포를 위해 다음 두 기능이 필요하다.

1. `contracts/specs/omoki.md` v1의 `POST /v1/chat/messages`와 `/healthz`·`/readyz`를 제공하는 HTTP API 서버 (`apps/omoki/api/`)
2. AWS SQS(`papers-omoki-document-events`)에서 `document.document.changed` 이벤트를 long poll로 소비하는 인덱서 (`apps/omoki/indexer/sqs.py`)

`docs/SPEC.md`에는 오목이의 HTTP 프레임워크와 AWS SDK가 미정(`[설계 필요]`)으로 남아 있어 ADR로 기록한다.

## 결정

다음 세 패키지를 `apps/omoki`의 운영 의존성(`requirements-prod.txt`)으로 채택한다.

1. **`fastapi==0.115.12` + `uvicorn==0.34.2`**
   - 이미 사용 중인 `pydantic v2`와 네이티브로 통합되어 요청·응답 스키마 검증(`extra="forbid"`, `snake_case`, `history` 최대 10턴)을 코드 중복 없이 강제할 수 있다.
   - `TestClient`로 외부 네트워크 없이 HTTP 계층 단위 테스트가 가능하다.
2. **`boto3==1.37.38`**
   - EKS Pod Identity 자격 증명 체인을 별도 설정 없이 자동 지원한다.
   - SQS `receive_message`(long poll 20s), `delete_message`, `change_message_visibility`를 공식 SDK로 안정적으로 처리한다.

## 대안과 기각 사유

- **표준 라이브러리 `http.server` / 직접 SigV4 서명**: 추가 의존성은 없으나 프로덕션 동시성, 스키마 검증, Pod Identity 자격 증명 갱신을 직접 구현해야 해 유지보수 및 보안 위험이 크다.
- **운영 이미지에 `fastembed` 포함**: 운영 임베딩은 OpenAI Embeddings API(`SPEC [확정]`)를 사용하므로 `requirements-prod.txt`에서 `fastembed`·`mmh3`를 분리해 ARM64 이미지 크기와 공격 면을 줄인다.

## 영향

- `apps/omoki/requirements-prod.txt`와 `apps/omoki/Dockerfile`을 추가한다.
- 로컬 개발용 `apps/omoki/requirements.txt`에도 세 패키지를 함께 명시해 로컬 테스트 일관성을 유지한다.
