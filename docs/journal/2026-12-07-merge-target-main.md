# PR 머지 대상을 develop에서 main으로 변경

- 날짜: 2026-12-07
- 결정자: 팀장(요청), 작성은 Claude
- 대체하는 기록: 브랜치 전략의 `develop` 주간 통합 구조(과거 기록은 그대로 둔다)

## 배경
기존 전략은 작업 브랜치를 `develop`에 squash 머지하고 `develop`을 `main`에 주간 릴리스하는 구조였다. 팀장이 앞으로 `main`으로 바로 머지한다고 정했다.

## 결정과 이유
- 작업 브랜치는 `main`에서 따고 `main`으로 PR을 보낸다. `develop`과 `hotfix` 브랜치 체계는 쓰지 않는다. 머지 방식은 squash 하나다.
- 브랜치 접두어·커밋 scope·PR 제목 규칙은 그대로다.
- 스킬(`/seq`, `/finish`, `/check`, `/pick`, `/progress`, `/unleash`, `/codex`)과 `implementer`, workflow, BOUNDARIES, 루트 CLAUDE.md·AGENTS.md의 `develop` 기준을 `main`으로 바꿨다.

## 결과
- 아직 바뀌지 않은 것(후속 필요):
  - `.github/workflows/web.yml`의 `develop` 트리거와 `refs/heads/develop` 조건
  - 인프라의 `develop` 전제: CodeBuild buildspec의 `refs/heads/develop` 확인, GitHub OIDC 신뢰 정책의 `develop` ref, Argo CD root Application의 `develop` 추적
  - GitHub 저장소 설정: 기본 브랜치와 브랜치 보호를 `main` 기준으로 맞출 것
- 위 항목을 그대로 두고 `main`으로 머지하면 웹 이미지 게시와 인프라 plan이 동작하지 않을 수 있다. 인프라 변경은 팀장 확인과 ADR이 필요한 별도 작업이다.
- 인프라 문서와 과거 journal·ADR·lessons의 `develop` 표기는 당시 기록이라 수정하지 않았다.
