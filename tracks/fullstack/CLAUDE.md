# fullstack 트랙 규칙

> 이 문서는 루트 [`CLAUDE.md`](../../CLAUDE.md)를 **상속**한다. 루트 CLAUDE.md, `docs/SPEC.md`, `docs/BOUNDARIES.md`의 공통 규칙을 덮어쓰지 않으며, 아래는 트랙 전용 보완 규칙이다.

## 담당 범위

- 트랙 `fullstack` — `apps/papers_web/**`, `apps/identity/**`, `apps/document/**`, `apps/lms_web/**`, `apps/lms_api/**`, `apps/omoki/api/**`, `packages/**`, `tracks/fullstack/**`. 공통 하네스 경로는 [BOUNDARIES](../../docs/BOUNDARIES.md)의 승인 절차를 적용한다.

## 보완 규칙

- 서비스 경계와 기술 스택은 [SPEC](../../docs/SPEC.md)을 따르며, 제품 요구사항의 기준 기획서는 [`docs/product/Papers_기획서_v8.md`](../../docs/product/Papers_기획서_v8.md)다. 구현 전에 읽고, `[확정]`은 그대로 따르며 "기본값"은 코드에 `// DEFAULT:` 주석을 남긴다. 기획서가 정하지 않은 항목은 임의로 정하지 않고 [v8 전환 현황](../../docs/product/v8-transition.md) §3처럼 `[설계 필요]`로 올린다.
- 이름 규칙: 서비스는 `Papers`, 스페이스는 `부서`(영문 키 `department`), 역할 키는 `CEO`·`LEAD`·`STAFF`, 메뉴·라우트는 `AI LAB`·`/ai-lab`. LMS 학습 도우미 페르소나는 바둑이이며 이름은 `ASSISTANT_NAME` 상수 한 곳에서 관리한다.
- 기획서의 권한표(대표는 작성·승인 불가, 승인된 문서만 조회)는 UI 숨김과 별개로 API에서 항상 검사한다.
- v8 전환은 DB 스키마·공개 API 계약을 바꾸므로 시작 전에 ADR과 팀장 확인이 필요하다(루트 CLAUDE.md §3).
- 슬래시 명령(skill)은 루트 `.claude/skills/`에 둔다. 작업 스킬은 fullstack 트랙 워크플로우용이다 (스킬 수정은 별도 `harness` 브랜치·PR).
- 작업 지시는 대화로 받는다. 티켓(GitHub Issues·Projects·라벨)은 쓰지 않는다. 시작 조건, 브랜치, 기록 위치는 [`docs/workflow.md`](docs/workflow.md)
- 작업 스킬: `/seq` `/compare` `/parallel` `/codex`(Codex 구현) `/pick` `/refine` `/retry` `/back-to-design` `/finish`(커밋·PR) `/lesson` `/log` `/progress`. 검증 스킬: `/check` `/gpt-review` `/verify` — 전체 목록은 스킬 스택(`.claude/skills/README.md`)
- 모드는 사람이 슬래시 명령을 입력할 때만 바뀐다. 에이전트가 스스로 모드를 바꾸지 않는다.
- **검증은 스킬로만 한다.** 코드 검사, GPT 리뷰, 독립 검증은 사람이 `/check`, `/gpt-review`, `/verify`를 입력했을 때만 실행하고, 구현·마무리 중에 자동으로 실행하지 않는다. 구현자는 자기 작업을 검증하지 않으며, `/verify`는 새 세션에서 한다. 에이전트는 머지하지 않는다.
- 웹은 서비스별 사용자용 API를 호출한다. RAG HTTP API는 보안 트랙의 검색·권한 모듈을 호출한다. 풀스택은 인덱싱·검색과 학습 로그 수집·AI LAB 연동에 쓸 공통 입출력 예시를 작성하고 담당 트랙과 검증한다.
- 테스트 코드는 [`docs/test-agent-rules.md`](docs/test-agent-rules.md)의 검증 대상이다.
- 트랙 결정은 `docs/adr/ADR-<YYYYMMDD>-<slug>.md`, 교훈은 `docs/lessons/`(+ `INDEX.md`)에 기록한다.
- 서비스별 DB 스키마와 API·이벤트 계약의 세부 설계는 풀스택이 정한다. 이벤트 실패는 DLQ를 사용하고 중복·재시도·재처리 정책을 구체화한다. 인증 정보 전달과 권한 연동의 구체적인 방식은 인프라 아키텍처 설계에서 보안·인프라와 협의한다.
- TODO: 프론트/백엔드 세부 규칙
