# infra 트랙 규칙

> 이 문서는 루트 [`CLAUDE.md`](../../CLAUDE.md)를 **상속**한다. 루트 CLAUDE.md, `docs/SPEC.md`, `docs/BOUNDARIES.md`의 공통 규칙을 덮어쓰지 않으며, 아래는 트랙 전용 보완 규칙이다.

## 담당 범위

- 트랙 `infra` — `infra/**`, `apps/omoki/indexer/**`, `tracks/infra/**`

## 보완 규칙

- AWS·EKS 기반, 배포·관측·복구와 모델 서빙의 플랫폼 코드는 루트 `infra/`에 둔다. RAG 워커 코드는 `apps/omoki/indexer/`에 둔다.
- 배포 설정 변경은 되돌리기 어려운 변경이다 → 팀장 확인 + `docs/adr/` 기록 (루트 CLAUDE.md §3).
- 사용 도구와 미확정 구성은 [인프라 아키텍처](docs/architecture-v8.md)와 [SPEC](../../docs/SPEC.md)을 따른다.
- v8 배포 소스는 `main`이다. 인증 정보 전달·서비스 간 권한 연동, 예약 발송 실행 수단은 풀스택·보안과 세부 설계한다.
- TODO: 환경 구분(dev/stage/prod)
