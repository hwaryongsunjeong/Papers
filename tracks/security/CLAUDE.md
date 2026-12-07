# security 트랙 규칙

> 이 문서는 루트 [`CLAUDE.md`](../../CLAUDE.md)를 **상속**한다. 루트 CLAUDE.md, `docs/SPEC.md`, `docs/BOUNDARIES.md`의 공통 규칙을 덮어쓰지 않으며, 아래는 트랙 전용 보완 규칙이다.

## 담당 범위

- 라벨 `security` — `apps/rag/search/**`, `sc-test/**`, `tracks/security/**`

## 보완 규칙

- RAG 검색, 권한 필터·재검증, 프롬프트·가드레일은 `apps/rag/search/`에 둔다. 보안 검증 스크립트와 도구는 `sc-test/`에 둔다.
- Document를 문서 권한의 최종 기준으로 삼고, 전달 회수 이후 검색·답변·출처에서 권한이 반영되는지 풀스택과 검증한다.
- 테스트 결과 수치는 `docs/test-records/`에 쌓는다 (스크립트와 분리).
- 보안 스킬(`/attack-log`, `/access-audit` — 요청됨)은 [스킬 스택](../../.claude/skills/README.md) 절차로 등록한다.
- `legacy/`는 기존 하네스 원본 보관용이다. 수정하지 않는다 (설명: `legacy/ABOUT_LEGACY.md`).
- TODO: 테스트 대상 범위·허용 환경 (운영 환경 대상 공격 테스트 금지 여부 등)
