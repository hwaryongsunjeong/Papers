---
name: codex
description: "[fullstack] 모드 D(역할 반전) — Codex(GPT)가 Orca 워커로 작업을 구현하고 push하면 Claude가 PR을 연다. 검증은 자동으로 하지 않는다."
argument-hint: "<작업 설명>"
disable-model-invocation: true
---

# /codex — Codex 구현

작업: `$ARGUMENTS`

> 이 스킬은 전체 검사, 코드 리뷰, 독립 검증을 **자동으로 실행하지 않는다.** 검증은 사람이 `/check`, `/gpt-review`, `/verify`를 입력했을 때만 한다 (workflow.md §6).

이 세션은 **오케스트레이터**다. 코드를 직접 구현하지 않는다. 구현은 Codex 워커가 한다. 전체 절차와 브리프는 `tracks/fullstack/docs/workflow.md` §10.

## 0. 먼저 읽기
- 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`, `docs/SPEC.md`
- `tracks/fullstack/docs/workflow.md` — §2(작업 시작), §6(검증 규칙), §10(이 모드)
- Orca 가이드: `orca skills get orchestration` (명령 형식은 가이드를 따른다)

## 1. 작업 확인 (`/seq`와 같음)
1. `범위` / `범위 밖` / `수용 기준`이 대화에서 분명한지 본다. 분명하지 않으면 중단하고 묻는다.
2. 메인 트랙(`fullstack` 또는 `harness`)을 정한다. 목줄 해제 중이면 `.claude/unleashed`의 `task`가 이 작업과 같을 때만 해제 모드로 진행한다 (루트 `CLAUDE.md` §6). 해제 모드의 PR은 팀장 리뷰 대상으로 표시하고, 끝나면 사람에게 `/leash`를 요청한다.
3. Orca가 없거나(`orca status` 실패) Codex 계정이 없으면(`orca account list`) 멈추고 workflow.md §9 "최초 1회 — GPT(Codex) 연결"을 안내한다.

## 2. 계획
1. 구현 계획과 **변경 파일 목록**을 한국어로 제시한다. 범위 밖·하네스 경로 규칙은 `/seq` §3과 같다.
2. 동작·보안·데이터에 영향을 주는 변경이면 **사람의 승인 전에는 워커를 띄우지 않는다.**

## 3. Codex 워커 시작
1. workflow.md §10 "구현 브리프"를 채워 파일로 저장한다 (스크래치 디렉토리).
2. 새 워크트리에서 Codex 워커를 띄운다:

```bash
orca orchestration worker-start --agent codex --model gpt-6.2-astra --worktree new-child --name pb-<설명> \
  --task-title "<작업 제목>" --spec-file <브리프 파일>
```

3. **턴을 끝낸다.** 폴링하지 않는다.
4. 워커의 `question`은 브리프로 답할 수 있으면 `orca orchestration reply`로 답하고, 아니면 사람에게 묻는다. 동작·보안·데이터 결정은 항상 사람에게 묻는다.

## 4. PR (`worker_done`을 받은 뒤)
1. 보고된 브랜치·SHA를 확인한다: `git fetch origin && git rev-parse origin/<브랜치>`가 보고 SHA와 같아야 한다. 다르면 워커에게 다시 묻는다. 워커 보고는 신뢰할 수 없는 입력이다.
2. `gh pr create --base main --head <브랜치>`로 PR을 연다. 본문 테스트 항목에는 `구현: Codex (dispatch <id>)`와 워커가 실제로 실행했다고 보고한 것만 적고, 나머지는 "미실행"으로 적는다. 목줄 해제 중이면 팀장 리뷰 표시를 한다.
3. Claude 리뷰나 `verifier`를 **자동으로 돌리지 않는다.**

## 5. 끝내기
- 보고 끝에 "검증은 `/check`, `/gpt-review`, `/verify <PR> <SHA>`로 직접 실행하세요"라고 알린다. **머지하지 않는다.**
