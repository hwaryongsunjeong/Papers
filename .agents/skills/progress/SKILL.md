---
name: progress
description: "[fullstack] 읽기 전용 상태 보고 — 트랙 STATUS와 git·PR 상태를 비교해 진행 중, 다음 작업, 사람 확인 필요, 불일치를 보고한다. 세션 시작 시나 현황 질문 시 사용."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/progress/SKILL.md -->

# $progress — 상태 보고 (읽기 전용)

**아무것도 수정하지 않는다.** (원형의 `/status`는 기존 Claude 하네스의 내장 명령과 이름이 같아 `$progress`로 바꿨다.) 티켓·Projects는 쓰지 않는다.

1. `tracks/fullstack/docs/STATUS.md`를 읽는다.
2. git과 GitHub에 접근 가능하면:
   - `git branch -a --sort=-committerdate`와 `git log --oneline -20 origin/main`
   - `gh pr list --base main --json number,title,headRefName,isDraft,reviewDecision`
3. 네 묶음으로 보고한다:
   - **진행 중**: 열린 브랜치와 PR, 리뷰 상태
   - **다음 작업**: STATUS의 다음 작업
   - **사람 확인 필요**: 승인 대기, `NEEDS_PRODUCT_DECISION`, 막힌 작업
   - **불일치**: STATUS.md와 `main` 이력이 다른 항목 (PR·커밋 이력이 기준)
4. 접근하지 못했다면 그 사실과 원인을 밝히고 STATUS.md 기준으로만 보고한다.
5. 검사·리뷰는 실행하지 않는다. 필요하면 `$check`를 안내만 한다.
