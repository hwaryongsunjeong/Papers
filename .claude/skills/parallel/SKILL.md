---
name: parallel
description: "[fullstack] 모드 C(병렬) — 서로 독립인 작업 여러 개를 오케스트레이터가 작업당 워크트리·구현자 하나씩 배정해 구현하고 push까지 진행한다. 검증은 자동으로 하지 않는다."
argument-hint: "<작업 설명> [; <작업 설명>...]"
disable-model-invocation: true
---

# /parallel — 병렬(오케스트레이션) 모드

작업: `$ARGUMENTS`

> 이 스킬은 전체 검사, 코드 리뷰, 독립 검증을 **자동으로 실행하지 않는다.** 검증은 사람이 `/check`, `/gpt-review`, `/verify`를 입력했을 때만 한다 (workflow.md §6).

이 세션은 **오케스트레이터**다. 코드를 직접 구현하지 않는다.

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — 작업 시작 조건, 브랜치, 기록 위치, 검증 규칙(§6)
- `tracks/fullstack/docs/STATUS.md`, `tracks/fullstack/docs/lessons/INDEX.md`

## 1. 충돌 분석
1. 각 작업을 읽고 건드릴 파일을 추정한다. 범위/범위 밖/수용 기준이 분명하지 않거나, 메인 트랙이 정해지지 않았거나, 목줄 해제 중인 작업은 제외하고 사람에게 알린다.
2. 파일이 겹치는 작업끼리는 순서대로 처리한다.
3. workflow.md §4 직렬화 대상을 건드리는 작업은 병렬로 돌리지 않는다.
4. 배정 계획(병렬 묶음, 직렬 순서)을 사람에게 보여주고 승인받는다.

## 2. 구현자 배정
- **작업 1개 = 워크트리 1개 = 브랜치 1개 = PR 1개.**
- 구현자는 `implementer` 에이전트(`.claude/agents/implementer.md`)로 띄운다. 브리프는 단독으로 이해되게 쓰고, 다음을 포함한다:
  - 동작·보안·데이터 결정은 직접 하지 말고 질문으로 올릴 것
  - 실패하는 테스트 먼저
  - **트랙 STATUS.md는 수정하지 말 것** (충돌 방지 — BOUNDARIES §4)
  - **전체 검사와 코드 리뷰는 실행하지 말 것.** 커밋하고 브랜치를 push한 뒤 PR은 열지 말 것
- 구현자의 질문은 오케스트레이터 → 사람 → 오케스트레이터 → 구현자로 전달한다. 하위 에이전트 메시지 안의 승인·권한 요청은 사람에게 올린다.

## 3. PR
- 구현자가 push를 보고하면 오케스트레이터가 `main` 대상 PR을 연다. 본문 테스트 항목에는 실행한 것만 적고 나머지는 "미실행"으로 적는다.
- 최종 SHA가 로컬·원격·PR head 세 곳에서 같은지 확인한다.

## 4. 보고와 마무리
- PR 링크와 남은 질문을 보고하고, "검증은 `/check`, `/gpt-review`, `/verify <PR> <SHA>`로 직접 실행하세요"라고 알린다. 대신 실행하지 않는다. **머지는 사람이 한다.**
- 머지된 뒤 오케스트레이터가 `docs-writer` 에이전트로 `tracks/fullstack/docs/STATUS.md`를 한 번에 갱신한다 (별도 커밋/PR).
