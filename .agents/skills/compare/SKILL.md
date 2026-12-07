---
name: compare
description: "[fullstack] 모드 B(비교) — 의도적으로 다른 구현안 2개를 병렬로 만들고 프리뷰를 비교해 사람이 고르게 한다. 상호작용이 많은 UI용. 검증은 자동으로 하지 않는다."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/compare/SKILL.md -->

# $compare — 비교 모드

작업: `<호출 입력>`

> 이 스킬은 전체 검사, 코드 리뷰, 독립 검증을 **자동으로 실행하지 않는다.** 검증은 사람이 `$check`, `$gpt-review`, `$verify`를 입력했을 때만 한다 (workflow.md §6).

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — 작업 시작 조건, 브랜치, 기록 위치, 검증 규칙(§6)
- `tracks/fullstack/docs/STATUS.md`, `tracks/fullstack/docs/lessons/INDEX.md`

## 1. 준비
1. 작업 내용, 관련 설계 문서, 이전 라운드 기록(트랙 STATUS와 PR 설명)을 읽는다.
2. 라운드 번호를 정한다. **3라운드가 되면 중단하고 `$back-to-design`을 제안한다.**
3. 트랙 STATUS에 "비교 모드 라운드 N 시작"을 한 줄 남긴다 (병렬 충돌이 걱정되면 사람에게 알리기만 한다).

## 2. 브리프 2개
- 서로 **의도적으로 다른** 설계의 구현 브리프 2개를 쓴다. 각 브리프는 단독으로 읽어도 이해되게 쓴다.
- 차이 축을 명시한다 (예: 레이아웃, 상호작용 방식, 정보 밀도).

## 3. 병렬 구현
- 브랜치: `<type>/fullstack/<설명>-r<N>-v1`, `-r<N>-v2` — 각각 별도 워크트리 (workflow.md §3)
- `implementer` 에이전트 2개를 각 워크트리에서 실행한다. 각자 `main` 대상 **draft PR**을 연다. 전체 검사는 돌리지 않는다.
- 2라운드는 1라운드 브랜치를 재사용하지 않는다. 이전 브랜치는 참고용으로 남긴다.

## 4. 비교 보고
사람에게 한국어로 보고하고 두 PR 설명에도 같은 내용을 적는다:
- 두 안의 차이
- 프리뷰 링크 — **실제로 생성된 프리뷰만** 링크한다 (TODO: 프리뷰 배포 방식 확정)
- 모션 줄이기(reduced motion) 처리 방식

## 5. 사람의 선택 대기
`$pick <1|2>`, `$refine <피드백>`, `$retry <싫은 점>`, `$back-to-design` 중 하나를 기다린다. 스스로 고르지 않는다.
