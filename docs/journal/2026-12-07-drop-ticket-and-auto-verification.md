# 티켓 전략 폐기와 검증의 스킬 전용화

- 날짜: 2026-12-07
- 결정자: 팀장(요청), 작성은 Claude
- 관련 PR: 없음
- 대체하는 기록: [2026-11-26 주간 티켓 흐름](2026-11-26-harness-weekly-ticket-flow.md), [2026-12-07 `candidate` 라벨 제거](2026-12-07-remove-candidate-label.md)

## 배경
저장소는 GitHub Issues·Projects·라벨(메인/서브/mode)로 작업 범위를 정하고, `/finish`가 로컬 검사·GPT 리뷰를 자동으로 돌린 뒤 `/verify`를 요청하는 구조였다. 팀장이 브랜치·커밋·PR 전략만 남기고 나머지 티켓 전략은 없애며, 작업 중 자동으로 도는 코드 검증은 모두 생략하고 스킬을 입력할 때만 검증하길 원했다.

## 선택지
- 티켓 문서·스킬만 지우고 라벨·Projects 참조는 둔다.
- 티켓·라벨·Projects 참조를 전부 걷어내고 작업을 대화로 받는다. 트랙은 브랜치 접두어와 커밋 scope로만 쓴다.
- 검증을 `/finish` 안에 두되 사람이 입력할 때만 실행하게 한다 / 검증을 별도 스킬로 분리한다.

## 결정과 이유
- 두 번째와 세 번째의 후자를 택했다. 라벨이 사라지면 BOUNDARIES의 "라벨별 범위"는 의미가 없으므로 "트랙별 범위"로 바꾸고, 서브 라벨은 "다른 트랙 경로를 함께 수정하고 커밋을 그 scope로 나눈다"로 대체했다.
- 삭제: `docs/conventions/TICKET.md`, `/ticket` 스킬(Claude·Codex 사본), `.github/ISSUE_TEMPLATE/task.md`.
- 유지: 브랜치·커밋·PR 컨벤션(문구에서 라벨 표현만 트랙으로 변경), 목줄 해제 모드(`mode:unleashed` 라벨 없이 `.claude/unleashed`만 사용).
- 스킬 입력을 이슈 번호에서 작업 설명으로 바꿨다. 범위·범위 밖·수용 기준은 대화에서 분명할 때만 시작한다.
- 검증 스킬 3개를 분리해 모두 모델 자동 호출을 금지했다: `/check`(로컬 검사, 신규), `/gpt-review`(PR 전 GPT 리뷰, 신규), `/verify`(독립 검증, 자동 호출 허용 → 금지). `/finish`는 커밋·PR까지만 하고 검증을 호출하지 않는다. `/seq`·`/parallel`·`/compare`·`/codex`·`/refine`·`implementer`도 검사·리뷰를 실행하지 않는다.
- ADR 파일명은 이슈 번호 대신 날짜(`ADR-<YYYYMMDD>-<slug>.md`)를 쓴다. 기존 ADR은 이름을 바꾸지 않는다.

## 결과
- 문서와 스킬만 바뀌었다. 소스·DB·API·Terraform 변경과 검사 실행은 없다.
- 구현 중 개별 테스트를 작성하고 돌려 보는 것(테스트 우선)은 구현의 일부로 두었다. 전체 검사 묶음은 `/check`에서만 돈다. 이 경계가 팀장의 의도와 다르면 알려 달라.
- GitHub Actions(`.github/workflows/web.yml`)는 `develop` 머지 후 파이프라인이라 이번에 건드리지 않았다.
- GitHub 저장소의 기존 라벨과 Projects 보드는 지우지 않았다. 필요하면 팀장이 정리한다.
- 과거 journal·ADR·lessons·research·design과 인프라 문서의 이슈 번호 표기는 기존 규칙(기존 파일은 수정하지 않는다)에 따라 그대로 둔다.
- 공통 하네스 파일을 고쳤으므로 PR은 `harness` 트랙과 팀장 승인이 필요하다.
