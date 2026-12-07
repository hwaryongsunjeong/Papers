---
name: finish
description: "[fullstack] 구현 작업을 마무리한다 — 로컬 검사, 앱·공유 패키지 PR 전 코드 리뷰, develop 대상 한국어 PR, 기록, 트랙 STATUS 갱신, push, SHA 확인, 독립 검증 요청. 모든 구현 작업 끝에 실행."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/finish/SKILL.md -->

# $finish — 마무리

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — GitHub Projects 명령, 라벨, 검사, 기록 위치
- `tracks/fullstack/docs/STATUS.md`, `tracks/fullstack/docs/lessons/INDEX.md`

## 1. 범위 확인
- `git diff --no-renames --name-only "$(git merge-base origin/develop HEAD)"`와 `git ls-files --others --exclude-standard`로 커밋·스테이징·작업 트리·미추적 파일의 범위를 확인한다.
- 허용 범위(메인 라벨 경로 + 서브 라벨 트랙 경로) 밖 파일, (메인 라벨이 `harness`가 아닌데) `harness` 경로, 루트 `docs/STATUS.md`가 있으면 **중단**한다.
- 메인 라벨이 `harness`이면 커밋 scope·PR 제목을 `harness`로 쓰고, PR 본문의 "팀장 승인 필요"를 체크한다.
- `mode:unleashed` 이슈이면 중단하지 않고, 범위 밖 파일 목록을 PR 본문에 적는다 (정리는 `$leash`).
- 서브 라벨 트랙 경로를 수정했다면 커밋을 그 트랙 scope로 나누고, PR 본문에 서브 트랙 리뷰가 필요함을 적는다.

## 2. 로컬 검사
- workflow.md §6의 format / lint / type / test / build를 변경된 앱에 대해 실행한다.
- 새 검사 스크립트를 만들었다면, 일부러 결함을 넣은 사본에서 **실패하는지 먼저** 확인한다.
- **실행하지 않은 검사는 통과로 보고하지 않는다.** 명령이 TODO인 항목은 "미정의"로 보고한다.

## 3. GPT 코드 리뷰 (PR 전)
- workflow.md §11의 리뷰 대상에 해당하면 Orca로 Codex 리뷰 워커를 띄우고 **턴을 끝낸다.**
- `worker_done`을 받으면 §11 "판정과 수정 반복"을 따른다. 통과하기 전에는 PR을 만들지 않는다.
- 대상 경로가 없으면 이 단계를 건너뛰고 보고에 "GPT 리뷰 대상 아님"을 적는다.
- `mode:codex`(Codex가 구현) 이슈는 이 단계 대신 workflow.md §12의 Claude 리뷰를 쓴다 (`/codex`가 처리).

## 4. 기록
- 결정이 있었으면 `$log`, 실수·유효 지적이 있었으면 `$lesson`.
- 되돌리기 어려운 결정은 `tracks/fullstack/docs/adr/ADR-<이슈번호>-<slug>.md`.
- `mode:seq`이면 `tracks/fullstack/docs/STATUS.md`를 갱신한다. `mode:parallel` 구현자는 갱신하지 않는다.

## 5. 커밋·PR
- 커밋: `<type>(<메인 라벨>): <요약>` — 한 커밋에 한 가지 변경 ([COMMIT_CONVENTION](../../../docs/conventions/COMMIT_CONVENTION.md))
- `gh pr create --base develop` — 제목은 커밋 형식, 본문은 PR 템플릿 항목(변경 요약, 영향받는 트랙, 범위 확인, 테스트, 팀장 승인 필요 여부) + `관련 이슈: #<번호>`. 테스트 항목에 GPT 리뷰 결과를 적는다.
- Projects Status를 `In review`로 변경 (workflow.md §2)

## 6. push와 확인
- push 후 로컬 `git rev-parse HEAD`, 원격 `git rev-parse origin/<브랜치>`, PR `gh pr view --json headRefOid`가 **모두 같은지** 확인한 뒤 보고한다.

## 7. 검증 요청
- 보고 끝에 "새 세션에서 `$verify <PR> <SHA>` 실행"을 요청한다. **머지하지 않는다.**
- 예외: 기능 변경이 없는 세팅·하네스 PR(새 기능·동작 변경 없이 프로젝트 설정, 도구, 문서, 하네스만 바꾸는 PR)은 `$verify`를 생략할 수 있다. 생략하면 PR 본문 테스트 항목에 "`$verify` 생략 — 기능 변경 없음"을 적는다. GPT 리뷰(§11) 대상 경로가 있으면 GPT 리뷰는 생략하지 않는다. (workflow.md §11)
