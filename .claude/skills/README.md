# 스킬 스택

> 저장소의 모든 슬래시 명령(skill)을 등록·관리하는 목록이다. **여기 등록되지 않은 스킬은 만들지 않는다.**
> 스킬은 루트 `.claude/skills/<이름>/SKILL.md`에 두며, 이 폴더는 `harness` 경로다 (추가·수정·폐기 = `harness` 이슈 + 팀장 승인).

Codex에서 같은 스킬을 쓸 때는 저장소 루트에서 `python3 .claude/sync-codex-skills.py`를 실행해 로컬 `.agents/skills/`를 갱신한다. 스킬 본문은 이 디렉토리의 원본을 편집한다.

## 1. 상태 정의

| 상태 | 의미 | `SKILL.md` |
|---|---|---|
| `요청됨` | 트랙이 필요하다고 요청함. 목적·입출력 미확정 | 없음 |
| `초안` | 명세가 정해지고 `SKILL.md`를 작성함. 실제 작업에 써 보는 중 | 있음 |
| `운영` | 팀이 실제 작업에 쓰는 중 | 있음 |
| `폐기` | 더 이상 쓰지 않음. 폴더 삭제 후 이 표에는 이력으로 남김 | 삭제 |

## 2. 등록된 스킬

### fullstack — 작업 워크플로우 (참조: [`tracks/fullstack/docs/workflow.md`](../../tracks/fullstack/docs/workflow.md))

| 스킬 | 분류 | 상태 | 자동 호출 | 입력 | 기록·출력 위치 |
|---|---|---|---|---|---|
| `/seq` | 모드 A 순차 | 초안 | 금지 | 이슈 번호 (`fullstack` 또는 `harness` 메인 라벨) | 브랜치, PR (`/finish`) |
| `/compare` | 모드 B 비교 | 초안 | 금지 | 이슈 번호 | draft PR 2개, 이슈 코멘트 |
| `/codex` | 모드 D 역할 반전 | 초안 | 금지 | 이슈 번호 | Codex 워커 브랜치, Claude 리뷰 후 PR |
| `/parallel` | 모드 C 병렬 | 초안 | 금지 | 이슈 번호 여러 개 | 이슈당 PR, 머지 후 트랙 STATUS |
| `/pick` | 비교 후 전환 | 초안 | 금지 | `1` \| `2` | 이슈 코멘트 |
| `/refine` | 비교 후 전환 | 초안 | 금지 | 피드백 문장 | 선택 브랜치 |
| `/retry` | 비교 후 전환 | 초안 | 금지 | 반려 사유 | 새 라운드 |
| `/back-to-design` | 비교 후 전환 | 초안 | 금지 | — | `needs-design` 이슈 |
| `/finish` | 마무리 | 초안 | 허용 | — | 앱·공유 패키지 GPT 리뷰(Orca+Codex) → PR, 트랙 STATUS, ADR |
| `/verify` | 검증 | 초안 | 허용 | PR 번호, SHA | PR 코멘트 (코드 수정 없음) |
| `/lesson` | 기록 | 초안 | 허용 | 사건 설명 | `tracks/fullstack/docs/lessons/` |
| `/log` | 기록 | 초안 | 허용 | 주제 | `docs/journal/` |
| `/progress` | 상태 | 초안 | 허용 | — | 없음 (읽기 전용) |

### 공통 — 목줄 해제 (기준: 루트 [`CLAUDE.md`](../../CLAUDE.md) §6, [BOUNDARIES §5](../../docs/BOUNDARIES.md))

| 스킬 | 분류 | 상태 | 자동 호출 | 입력 | 기록·출력 위치 |
|---|---|---|---|---|---|
| `/unleash` | 모드 전환 | 초안 | 금지 | 이슈 번호 | `mode:unleashed` 라벨, `.claude/unleashed`, 이슈 코멘트 |
| `/leash` | 모드 전환 | 초안 | 금지 | — | 규칙 밖 작업 정리표, 후속 이슈, 트랙 STATUS |

### 공통 — 티켓 (기준: [`docs/conventions/TICKET.md`](../../docs/conventions/TICKET.md))

| 스킬 | 분류 | 상태 | 자동 호출 | 입력 | 기록·출력 위치 |
|---|---|---|---|---|---|
| `/ticket` | 티켓 | 초안 | 허용 (생성 전 확인 필수) | 할 일 목록 (자유 서술) | 이슈, 기존 이슈 댓글 |

### security

| 스킬 | 목적 (초안) | 상태 | 자동 호출 | 입력 | 기록·출력 위치 |
|---|---|---|---|---|---|
| `/attack-log` | 보안 공격 테스트 결과를 기록 | 요청됨 | TODO | TODO | `tracks/security/docs/test-records/` (예상) |
| `/access-audit` | 역할·권한 기반 접근통제 점검 | 요청됨 | TODO | TODO | TODO |

- 목적 열은 이름에서 추정한 초안이다. **보안 멤버가 아래 §3 항목을 채운 뒤 `초안`으로 올린다.**

### infra · ML

(등록된 스킬 없음)

## 3. 새 스킬 등록 절차

1. 트랙 멤버가 `harness` 이슈를 열고 아래 내용을 적는다.
   - 이름, 담당 트랙
   - 목적 (한 문장)
   - 언제 쓰는가
   - 입력 (`argument-hint`)
   - 단계
   - 출력과 기록 위치 — BOUNDARIES의 해당 트랙 범위 안이어야 함
   - 모델 자동 호출 허용 여부 — 모드 전환·되돌리기 어려운 작업은 금지 (`disable-model-invocation: true`)
2. 이 표에 `요청됨`으로 추가한다.
3. 명세가 승인되면 `SKILL.md`를 작성하고 `초안`으로 바꾼다.
4. 실제 작업에서 써 보고 문제가 없으면 `운영`으로 바꾼다.

## 4. 작성 규칙

- **이름 충돌 금지**: 스킬은 루트에 모이므로 이름이 저장소 전체에서 하나여야 한다. Claude Code 내장 명령(`/status`, `/review`, `/init`, `/help`, `/config` 등)과 같은 이름도 쓰지 않는다.
- **트랙 표시**: YAML의 `description`을 문자열로 인용하고 맨 앞에 `[트랙]`을 붙인다. 예를 들어 `description: "[security] ..."`로 쓴다.
- **수정 범위**: 스킬은 담당 트랙의 BOUNDARIES 범위 밖 파일을 쓰지 않는다.
- **공통 규칙 유지**: 실제로 실행한 검사 결과를 보고한다. 머지는 사람이 담당한다. 하네스 파일은 승인된 하네스 작업에서 수정한다.
- **참조 문서**: 트랙 공통 설정값(명령, 라벨, 경로)은 스킬마다 반복하지 않고 트랙 참조 문서 한 곳에 둔다 (fullstack의 `workflow.md`처럼).
