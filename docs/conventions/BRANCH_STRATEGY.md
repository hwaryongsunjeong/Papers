# 브랜치 전략

## 구조

```
main                    # 항상 배포 가능 상태. 보호 브랜치. 직접 push 금지. GitHub 기본 브랜치.
├─ feat/fullstack/report-rag-search
├─ feat/infra/split-helm-chart
├─ feat/security/pii-masking
├─ docs/contracts/report-status-field
└─ docs/harness/boundaries-label-update
```

`develop` 브랜치는 쓰지 않는다. 모든 작업 브랜치는 `main`에서 따고 `main`으로 머지한다.

## 브랜치 네이밍

`<type>/<트랙>/<짧은-설명>`

- type: `feat` | `fix` | `refactor` | `docs` | `test` | `chore` ([커밋 type](COMMIT_CONVENTION.md)과 동일)
- 트랙은 `fullstack` | `infra` | `security` | `ml` | `contracts` | `harness`이다. [BOUNDARIES 트랙](../BOUNDARIES.md)과 [커밋 scope](COMMIT_CONVENTION.md)를 맞춘다.
  - `contracts`: 공개 API 계약(`contracts/**`) 변경
  - `harness`: 하네스 문서·설정 변경 (루트 `CLAUDE.md`, `docs/SPEC.md`, `docs/BOUNDARIES.md`, `docs/conventions/**`, `.claude/**`, `.github/**` 등)
- 설명: **영문 소문자 kebab-case**, 짧게 (예: `rag-search`, `split-helm`)
  - 한글 등 영문 외 문자는 쓰지 않는다. 브랜치명은 Vercel 프리뷰 URL, Docker 이미지 태그, k8s 라벨, helm 릴리스명 등에 그대로 쓰이는데, 영문 외 문자는 이런 곳에서 깨지거나 거부된다.

예: `feat/security/pii-masking`, `fix/infra/env-drift`, `test/fullstack/report-approval-flow`

## 규칙

- GitHub 저장소의 **기본 브랜치는 `main`**이다. PR은 모두 `main`으로 향한다.
- `main`에는 직접 push하지 않는다. 항상 PR로 머지한다.
- 트랙 접두어는 [BOUNDARIES.md](../BOUNDARIES.md)의 트랙 이름과 동일한 단어 사용 — 브랜치명만 보고도 담당 트랙과 수정 범위를 유추할 수 있게 함
- 브랜치 수명은 짧게: 하나의 브랜치가 일주일 넘게 열려 있으면 `main`과 다시 동기화할 것

## 긴급 수정

별도 `hotfix` 브랜치 체계는 없다. 긴급 수정도 `fix/<트랙>/<짧은-설명>` 브랜치로 `main`에 PR을 보내며, **팀장 승인 필수**(트랙 내부 파일이라도)다. 장애 원인과 조치는 해당 트랙 `docs/lessons/`에 교훈으로 남긴다.
