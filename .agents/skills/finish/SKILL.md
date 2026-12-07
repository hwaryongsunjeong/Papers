---
name: finish
description: "[fullstack] 구현 작업을 마무리한다 — 범위 확인, 기록, 한국어 커밋, main 대상 PR, push. 코드 검사·리뷰·독립 검증은 하지 않는다. 사람이 입력했을 때만 실행."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/finish/SKILL.md -->

# $finish — 마무리 (커밋·PR)

> 이 스킬은 format/lint/typecheck/test/build 전체 검사, 코드 리뷰, 독립 검증을 **자동으로 실행하지 않는다.** 검증은 사람이 `$check`, `$gpt-review`, `$verify`를 입력했을 때만 한다 (workflow.md §6).

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — 작업 시작 조건, 브랜치, 기록 위치, 검증 규칙(§6)
- `tracks/fullstack/docs/STATUS.md`, `tracks/fullstack/docs/lessons/INDEX.md`

## 1. 범위 확인
- `git diff --no-renames --name-only "$(git merge-base origin/main HEAD)"`와 `git ls-files --others --exclude-standard`로 커밋·스테이징·작업 트리·미추적 파일의 범위를 확인한다.
- 허용 범위(메인 트랙 경로 + 함께 고치기로 한 다른 트랙 경로) 밖 파일, (메인 트랙이 `harness`가 아닌데) `harness` 경로, 루트 `docs/STATUS.md`가 있으면 **중단**한다.
- 메인 트랙이 `harness`이면 커밋 scope·PR 제목을 `harness`로 쓰고, PR 본문의 "팀장 승인 필요"를 체크한다.
- 목줄 해제 중이면 중단하지 않고, 범위 밖 파일 목록을 PR 본문에 적는다 (정리는 `$leash`).
- 다른 트랙 경로를 수정했다면 커밋을 그 트랙 scope로 나누고, PR 본문에 그 트랙 리뷰가 필요함을 적는다.

## 2. 기록
- 결정이 있었으면 `$log`, 실수·유효 지적이 있었으면 `$lesson`.
- 되돌리기 어려운 결정은 `tracks/fullstack/docs/adr/ADR-<YYYYMMDD>-<slug>.md`.
- 순차 작업이면 `tracks/fullstack/docs/STATUS.md`를 갱신한다. 병렬 구현자는 갱신하지 않는다.

## 3. 커밋·PR
- 커밋: `<type>(<트랙>): <요약>` — 한 커밋에 한 가지 변경 ([COMMIT_CONVENTION](../../../docs/conventions/COMMIT_CONVENTION.md))
- `gh pr create --base main` — 제목은 커밋 형식, 본문은 PR 템플릿 항목(변경 요약, 영향받는 트랙, 범위 확인, 테스트, 팀장 승인 필요 여부). **테스트 항목에는 이 세션에서 실제로 실행한 것만 적고, 실행하지 않은 검사·리뷰·검증은 "미실행"으로 적는다.**

## 4. push와 확인
- push 후 로컬 `git rev-parse HEAD`, 원격 `git rev-parse origin/<브랜치>`, PR `gh pr view --json headRefOid`가 **모두 같은지** 확인한 뒤 보고한다.

## 5. 끝내기
- 보고 끝에 "검증은 `$check`, `$gpt-review`, `$verify <PR> <SHA>`로 직접 실행하세요"라고 알린다. 대신 실행하지 않는다. **머지하지 않는다.**
