# 티켓 `candidate` 라벨과 주간 승인 흐름 제거

- 날짜: 2026-12-07
- 결정자: 팀장
- 관련 이슈: #136
- 대체하는 기록: [2026-11-26 주간 티켓 흐름](2026-11-26-harness-weekly-ticket-flow.md)

## 결정
티켓을 만들 때 `candidate` 라벨을 붙이지 않는다. 후보 등록 → 금요일 `/triage` 승인 → 월요일 착수의 주간 흐름과 `/triage` 스킬(Claude·Codex 사본)을 함께 제거한다.

## 새 규칙
- 티켓은 필요할 때 언제든 만들고 보드에 `Backlog`로 들어간다.
- `Ready`와 `Iteration`은 팀장이 정한다.
- 작업은 `범위`·`범위 밖`·`수용 기준`이 있는 티켓으로만 시작한다. 승인 전 작업 금지 규칙은 없다.

## 영향
- 하네스 문서, `/ticket`·`/seq`·`/compare`·`/parallel`·`/codex`·`/unleash`·`/leash`·`/back-to-design`, 이슈 템플릿을 고쳤다.
- GitHub 저장소의 `candidate` 라벨은 지우지 않았다. 필요하면 팀장이 삭제한다.
- 과거 결정 일지와 ADR·교훈 기록은 당시 표현을 그대로 둔다.
