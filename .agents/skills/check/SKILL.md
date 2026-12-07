---
name: check
description: "[fullstack] 변경된 앱의 로컬 검사(format, lint, typecheck, test, build)를 실행하고 결과를 보고한다. 코드 검증은 이 스킬 같은 검증 스킬로만 한다. 사람이 입력했을 때만 실행."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/check/SKILL.md -->

# $check — 로컬 검사

코드 검사는 **사람이 이 스킬을 입력했을 때만** 실행한다. 다른 스킬이 대신 부르지 않는다 (workflow.md §6).

## 1. 대상 찾기
- `git diff --no-renames --name-only "$(git merge-base origin/main HEAD)"`와 `git ls-files --others --exclude-standard`로 변경 경로를 찾고, 해당하는 실행 단위(웹, Identity, Document, LMS, 공유 패키지 등)를 정한다.

## 2. 실행
- workflow.md §6의 `format` / `lint` / `typecheck` / `test` / `build`를 대상 앱에 대해 실행한다 (`pnpm --filter <패키지명> run <이름>`). `format:fix`는 쓰지 않는다. 파일을 고치지 않는다.
- 새 검사 스크립트를 만든 변경이면, 일부러 결함을 넣은 사본에서 **실패하는지 먼저** 확인한다.
- 검사 때문에 띄운 개발 서버·watch 프로세스는 끝나기 전에 종료한다.

## 3. 보고
- 검사별로 명령, 종료 코드, 결과를 적는다. **실행하지 않은 검사는 통과로 보고하지 않는다.** 스크립트가 TODO인 항목은 "미정의", 사정으로 못 돌린 것은 "미실행(사유)"로 적는다.
- 실패는 원인 후보와 함께 보고하되, 고치는 일은 사람이 시킨 뒤에 한다.
