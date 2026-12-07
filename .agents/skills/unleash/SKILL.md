---
name: unleash
description: "[공통] 목줄 해제 모드를 켠다 — 초기 스캐폴딩처럼 BOUNDARIES·절차 규칙이 방해되는 작업에서만, 사람이 입력했을 때 사용한다."
---
<!-- 로컬 Codex용 변환본. 원본: .claude/skills/unleash/SKILL.md -->

# $unleash — 목줄 해제

작업: `<호출 입력>`

풀리는 규칙과 풀리지 않는 규칙은 루트 `CLAUDE.md` §6이 기준이다. 이 스킬은 그 범위를 넓히지 않는다. 검증은 이 모드에서도 스킬(`$check`, `$gpt-review`, `$verify`)로만 한다.

## 1. 확인
1. `.claude/unleashed`가 이미 있으면 내용을 보여주고 멈춘다. 한 번에 하나의 해제만 허용한다.
2. 브랜치·커밋 이름에 쓸 메인 트랙(BOUNDARIES §1)을 정한다. 없으면 사람에게 묻는다.
3. 왜 해제가 필요한지 한 문장으로 사람에게 확인받는다.

## 2. 해제
1. `.claude/unleashed` 파일을 만든다 (git 무시 대상):

```
task: <작업 설명>
started_at: <ISO 시각>
start_sha: <git rev-parse origin/main>
reason: <사람이 확인한 사유>
```

2. 브랜치를 만든다: `<type>/<트랙>/<설명>` (최신 `origin/main`에서).

## 3. 해제 중 규칙
- 루트 `CLAUDE.md` §6 "풀리지 않는 규칙"은 그대로 지킨다.
- 규칙 밖에서 한 일(범위 밖 파일, 하네스 수정, 건너뛴 테스트·기록)을 작업하면서 메모해 둔다. `$leash`가 이 메모로 정리한다.
- PR은 `main` 대상, 본문에 "목줄 해제 PR — 팀장 리뷰 필요"를 적는다. 머지하지 않는다.

## 4. 보고
- 해제 상태, 작업, 기준 SHA, 그리고 "끝나면 `$leash`"를 알린다.
