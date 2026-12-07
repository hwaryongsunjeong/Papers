# BOUNDARIES — 트랙별 수정 가능 파일 범위

> 작업의 트랙이 에이전트/작업자가 수정할 수 있는 파일 범위를 결정한다.
> 이 문서 수정은 팀장 승인이 필요하다 (루트 `CLAUDE.md` §3).
> 티켓(GitHub Issues·Projects·라벨) 전략은 쓰지 않는다. 작업은 대화로 받고, 트랙은 브랜치 이름과 커밋 scope로 드러낸다.

## 1. 트랙 = 커밋 scope = 브랜치 트랙 접두어

세 곳에 **반드시 동일한 단어**를 사용한다 ([COMMIT_CONVENTION](conventions/COMMIT_CONVENTION.md), [BRANCH_STRATEGY](conventions/BRANCH_STRATEGY.md)).

| 트랙 | 커밋 scope | 브랜치 | 담당 |
|---|---|---|---|
| `fullstack` | `feat(fullstack): ...` | `feat/fullstack/...` | fullstack 트랙 |
| `infra` | `fix(infra): ...` | `fix/infra/...` | infra 트랙 |
| `security` | `feat(security): ...` | `feat/security/...` | security 트랙 |
| `ai` | `feat(ai): ...` | `feat/ai/...` | AI 트랙 |
| `contracts` | `docs(contracts): ...` | `docs/contracts/...` | 팀장 승인 |
| `harness` | `docs(harness): ...` | `docs/harness/...` | 팀장 승인 |

- 한 작업은 **메인 트랙 하나**를 가진다. 브랜치 접두어, 기본 수정 범위, PR 제목 scope가 메인 트랙을 따른다.
- 다른 트랙의 경로를 함께 고쳐야 하면 그 트랙 경로를 수정할 수 있다. 이 경우 커밋을 그 트랙 scope로 나누고, PR 본문에 그 트랙의 리뷰가 필요하다고 적는다. 서브 라벨 같은 별도 표시는 없다.
- `contracts`, `harness`는 메인 트랙으로만 쓴다. 계약·하네스 변경은 기능 변경과 별도 브랜치·PR로 분리한다 (§3).
- 서비스별 구분이 필요하면 PR 제목이나 본문에 서비스 이름(`papers_web`, `lms_web`, `lms_api`, `identity`, `document`, `omoki`, `ailab`)을 적는다. 커밋 scope나 브랜치에는 쓰지 않는다.

## 2. 트랙별 수정 가능 경로

`tracks/`에는 팀 문서와 정책을 둔다. 애플리케이션 코드와 실행 설정은 `apps/`, 공통 인프라 코드는 `infra/`에 둔다.

> 수정 가능 범위 = **메인 트랙 경로 + 함께 고치기로 한 다른 트랙의 경로**.

### `fullstack`
- `apps/papers_web/**`, `apps/identity/**`, `apps/document/**`, `apps/lms_web/**`, `apps/lms_api/**`, `apps/omoki/api/**`
- `apps/lms_web/**`, `apps/lms_api/**`의 담당 트랙은 기본값으로 fullstack에 두며 확정은 팀장이 한다 `[설계 필요]`
- `packages/**` (공유 패키지, 예: `packages/schemas`)
- `tracks/fullstack/**`

### `infra`
- `infra/**`, `apps/omoki/indexer/**`
- `tracks/infra/**`

### `security`
- `apps/omoki/search/**`
- `sc-test/**`
- `tracks/security/**`

### `ai`
- `tracks/ai/**` — 모델 비교 실험의 평가 기준·결과 및 팀 정책 문서
- `apps/ailab/**`의 구현·실행 설정 담당 범위는 별도 합의한다 `[설계 필요]`

### `contracts` (팀장 승인)
- `contracts/**`

### `harness` (팀장 승인)
- 루트 `AGENTS.md`, `CLAUDE.md`, `setting.md`
- `docs/SPEC.md`, `docs/BOUNDARIES.md`, `docs/conventions/**`
- `docs/product/**` (기준 기획서와 v8 전환 현황)
- `docs/lessons/**` (공통으로 승격된 교훈)
- `.claude/**` (settings.json, agents/, skills/)
- `.agents/skills/**` (Claude 스킬의 Codex용 사본)
- `tracks/*/CLAUDE.md` — 트랙 하네스라도 공통 규칙과 충돌할 수 있으므로 같은 절차를 따른다
- `tracks/fullstack/docs/workflow.md`, `tracks/fullstack/docs/test-agent-rules.md`
- `apps/omoki/README.md` 및 여러 트랙이 공유하는 RAG 루트의 빌드·패키지 설정. 트랙별 실행 설정은 각 담당 하위 경로에 둔다.
- `.github/**` (PR 템플릿, CODEOWNERS, 워크플로우)
- `.gitattributes`, `.gitignore`
- 루트 `package.json`, `pnpm-workspace.yaml` (pnpm 워크스페이스 설정)

하네스 전용 경로에 해당하면 트랙 디렉토리 내부에 있어도 하네스 승인 절차를 적용한다. 루트 `docs/STATUS.md`는 §4의 팀장 갱신 규칙을 따른다.

### 모든 트랙이 쓸 수 있는 공유 경로 (§4 쓰기 규칙 적용)
- `pnpm-lock.yaml` — 의존성을 바꾼 작업이면 어느 트랙이든 수정한다. 직렬화 대상이라 `/parallel`에서 동시에 바꾸지 않는다 (`tracks/fullstack/docs/workflow.md` §6)
- `docs/journal/` — 새 파일 추가만 가능, 남의 파일 수정 금지
- `tracks/<자기 트랙>/docs/STATUS.md`

## 3. 작업 중 하네스 수정이 필요해졌을 때 `[설계 필요]`

원칙: **하네스 변경은 기능 변경과 같은 PR에 섞지 않는다.**

1. **처음부터 하네스 작업**이면 `harness` 트랙으로 브랜치(`docs/harness/...`)를 따고, PR은 팀장 승인(Code Owner 리뷰) 대상으로 표시한다.
2. **기능 작업 중 하네스 수정이 필요해진 경우**:
   1. 에이전트는 하네스 파일을 수정하지 않고 멈춘다.
   2. 필요한 변경, 사유, 영향을 정리해 사람에게 알린다. 사람이 별도 `harness` 브랜치·PR로 처리하라고 하면 그렇게 한다.
   3. 원래 작업이 그 변경 없이 진행 불가하면 사람의 결정을 기다리고, 진행 가능하면 그대로 진행한다.
3. **트랙 전용 하네스**(예: fullstack용 스킬 `.claude/skills/` 수정)도 `harness`로 처리하되, 승인은 해당 트랙 리드 + 팀장 확인으로 할 수 있다 — `[설계 필요]` 팀 논의
4. **강제 수단** (방어 수준 낮은 순):
   - 문서 규칙 (이 절)
   - 스킬 단계 — fullstack 스킬은 계획 단계에서 변경 파일 목록에 하네스 경로가 있으면 멈춘다
   - `.github/CODEOWNERS` + 브랜치 보호의 "Code Owner 리뷰 필수" — 하네스 경로는 팀장 리뷰 대상이다.

### 여러 트랙에 걸친 작업
- 한 기능에 다른 트랙이 **일부** 엮인 경우 → 메인 트랙 하나로 PR 하나에서 처리한다 (커밋은 트랙 scope별로 나눔).
- 트랙별 작업이 각각 독립적으로 클 경우 → 트랙별로 브랜치·PR을 나눈다.
- 계약(`contracts`) 변경이 포함되면 계약 PR을 먼저 머지하고 트랙 PR이 뒤따른다.

## 4. 공유 문서 충돌 방지 `[설계 필요]`

여러 PR이 같은 파일의 같은 줄을 고치면 충돌이 난다. 그래서 **"한 파일은 한 명이 쓴다"** 또는 **"항목마다 새 파일"** 둘 중 하나로 설계한다.

| 문서 | 쓰는 사람 | 방식 |
|---|---|---|
| 루트 `docs/STATUS.md` | 팀장만 (`main` 반영 시) | 트랙 PR에서는 **수정 금지**. 트랙 상태는 링크로만 참조하므로 트랙 작업 때 고칠 필요가 없다 |
| `tracks/<트랙>/docs/STATUS.md` | 해당 트랙 | 순차 작업은 PR 안에서 갱신. 병렬 작업 중에는 구현 PR에서 수정하지 않고, 머지 후 오케스트레이터가 한 번에 갱신 |
| ADR | 작성자 | 파일명에 연번 대신 **날짜**를 사용 (`ADR-<YYYYMMDD>-<slug>.md`) — 병렬 PR이 같은 번호를 잡는 충돌 방지. 기존 ADR의 `ADR-<번호>-<slug>` 이름은 그대로 둔다 |
| journal / lessons | 작성자 | 항목마다 새 파일 (`YYYY-MM-DD-<트랙>-<slug>.md`). 기존 파일은 수정하지 않는다 |
| lessons `INDEX.md` | 작성자 | 한 줄 추가만. `.gitattributes`에 `merge=union` 지정 — TODO: 로컬 merge/rebase에서만 동작하므로 GitHub 웹 머지 충돌 시 수동 해결 |

추가 규칙:
- 진행 상황의 기준은 각 트랙 `docs/STATUS.md`와 `main`의 PR·커밋 이력이다. 둘이 다르면 PR·커밋 이력을 기준으로 STATUS를 고친다.
- 브랜치가 일주일 넘게 열려 있으면 `main`을 다시 받아온다 ([BRANCH_STRATEGY](conventions/BRANCH_STRATEGY.md)).
- `[선택 확장]` 루트 STATUS의 트랙 요약 표는 각 트랙 STATUS 첫 줄을 모아 생성하는 스크립트/Action으로 대체할 수 있다.

## 5. 목줄 해제 모드 (`/unleash` · `/leash`)

초기 스캐폴딩처럼 BOUNDARIES·절차 규칙이 오히려 방해가 되는 작업에 한해, 사람이 `/unleash`를 입력했을 때만 켜진다. 에이전트가 스스로 켜지 않는다.

- 로컬 표시 파일 `.claude/unleashed`가 생긴다 (git 무시). 앞으로 훅으로 규칙을 강제할 때 이 파일이 있으면 예외로 처리한다. 티켓 라벨은 쓰지 않는다.
- 풀리는 규칙과 풀리지 않는 규칙은 루트 [`CLAUDE.md`](../CLAUDE.md) §6이 기준이다.
- 이 모드로 만든 PR은 트랙과 무관하게 **팀장 리뷰**를 받는다.
- 끝나면 `/leash`로 규칙 밖에서 한 일을 정리하고 후속 작업 목록을 만든 뒤 해제한다.

## 6. 검증은 스킬로만 실행한다

코드 검사(`format`/`lint`/`typecheck`/`test`/`build`), PR 전 코드 리뷰, 독립 검증은 **사람이 해당 스킬을 입력했을 때만** 실행한다.

| 스킬 | 하는 일 |
|---|---|
| `/check` | 변경된 앱의 로컬 검사 실행 |
| `/gpt-review` | PR 전 GPT(Codex) 코드 리뷰 |
| `/verify` | 구현에 참여하지 않은 새 세션의 PR 독립 검증 |

구현·마무리·PR 생성 스킬(`/seq`, `/parallel`, `/compare`, `/codex`, `/finish`)은 이 검증을 자동으로 호출하지 않는다. 자세한 규칙은 [workflow §6](../tracks/fullstack/docs/workflow.md)을 따른다.
