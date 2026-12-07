---
name: seq
description: "[fullstack] 모드 A(순차) — 작업 하나를 구현자 1명이 계획→승인→테스트 우선 구현까지 진행하고 멈춘다. 검증과 PR은 자동으로 하지 않는다."
argument-hint: "<작업 설명>"
disable-model-invocation: true
---

# /seq — 순차 모드

작업: `$ARGUMENTS`

> 이 스킬은 format/lint/typecheck/test/build 전체 검사, 코드 리뷰, 독립 검증을 **자동으로 실행하지 않는다.** 검증은 사람이 `/check`, `/gpt-review`, `/verify`를 입력했을 때만 한다 (workflow.md §6).

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — 작업 시작 조건, 브랜치, 기록 위치, 검증 규칙(§6)
- `tracks/fullstack/docs/STATUS.md`, `tracks/fullstack/docs/lessons/INDEX.md`

## 1. 작업 확인
1. 작업의 `범위` / `범위 밖` / `수용 기준`이 대화에서 분명한지 본다. 분명하지 않으면 **중단**하고 사람에게 묻는다 (workflow.md §2). 추측해서 채우지 않는다.
2. 메인 트랙(`fullstack` 또는 `harness`)을 정한다 (BOUNDARIES §1). 다른 트랙 경로를 함께 고쳐야 하면 그 사실을 계획에 적는다. 메인 트랙이 `harness`이면 하네스 작업이다: 브랜치·커밋 scope는 `harness`, 수정 범위는 BOUNDARIES §2 `harness` 경로이고, PR은 팀장 승인(Code Owner 리뷰)이 필요하다고 계획에 표시한다.
3. 목줄 해제 중(`.claude/unleashed`가 있음)이면 `/seq`가 아니라 해제 모드로 진행 중이므로 멈추고 알린다.

## 2. 브랜치
- `git fetch origin && git switch -c <type>/<트랙>/<설명> origin/main`

## 3. 계획 제시 (한국어)
- 구현 계획과 **변경 파일 목록**을 제시한다.
- 변경 파일이 BOUNDARIES의 허용 범위 밖이면 중단한다.
- 메인 트랙이 `fullstack`인데 변경 파일에 `harness` 경로가 있으면 중단하고 별도 `harness` 브랜치·PR로 분리하자고 제안한다 (BOUNDARIES §3).
- 동작·보안·데이터에 영향을 주는 변경이면 **사람의 승인 전에는 구현하지 않는다.**
- 되돌리기 어려운 변경(DB 스키마, 공개 API 계약, 배포 설정)이면 팀장 확인 + ADR이 필요함을 알린다.

## 4. 구현
1. 수용 기준을 확인하는 **실패하는 테스트를 먼저** 작성한다.
2. 구현한다. 필요하면 그 테스트만 돌려 볼 수 있지만, 전체 검사 묶음은 돌리지 않는다.

## 5. 끝내기
- 구현을 끝내고 **멈춘다.** 커밋·PR이 필요하면 사람이 `/finish`를 입력하고, 검증이 필요하면 `/check`, `/gpt-review`, `/verify`를 입력한다고 알린다.
