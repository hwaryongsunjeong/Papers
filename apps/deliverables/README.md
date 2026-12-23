# Papers 프로젝트 산출물 편집 안내

[운영 산출물](https://paperbird.cloud/deliverables) · [운영 Storybook](https://paperbird.cloud/storybook/)

두 운영 페이지는 Papers 직원 로그인이 필요하다. 정적 HTML은 로그인 없이 열 수 있으며, 파일에서 디자인 시스템을 선택하면 [로컬 Storybook](http://127.0.0.1:6006/)으로 연결된다.

기존 보고서의 내용을 바꿀 때는 아래 표에서 해당 파일을 찾아 수정한다. 생성된 `apps/deliverables/dist/index.html`은 다시 빌드할 때 덮어쓴다. 공개 저장소와 오프라인 HTML에 들어가는 자료이므로 공개 범위를 확인하고 비밀번호, 토큰, 개인정보를 제외한다.

## 문서 위치

아래 경로는 [문서 입력 폴더](../../tracks/fullstack/docs/deliverables/)를 기준으로 한다.

| 화면          | 편집할 파일                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 풀스택        | `requirements.md`, `repository.md`, `api.md`. 실행 방법과 사용 예시는 저장소 루트 README, API 상세는 루트의 `contracts/openapi/`에서 가져온다.               |
| 보안          | `security/`의 보고서 Markdown. 탭 이름, 순서, 날짜는 `security/index.json`에서 관리한다.                                                                     |
| 인프라        | `infra/repository.md`, `infra/grafana.md`, `infra/operations-and-incident-report.md`. 상세 설계·검증 자료는 저장소 루트의 `tracks/infra/docs/`에서 가져온다. |
| 계약 명세     | `inputs/contracts.html`의 개요와 12개 문서를 사용한다. 입력 파일을 교체할 때는 기존 문서 키와 다운로드를 확인한다.                                           |
| 디자인 시스템 | [Storybook](../storybook/README.md)에서 관리한다. 정적 HTML을 열면 로컬 6006 포트로 연결된다.                                                                |

## 보안 탭 추가

1. [security 폴더](../../tracks/fullstack/docs/deliverables/security/)에 UTF-8 Markdown 파일을 넣는다. 첫 줄은 `# 보고서 제목`, 장 제목은 `##`로 적는다. Mermaid 코드 블록은 확대 가능한 그림으로 표시된다.
2. [security/index.json](../../tracks/fullstack/docs/deliverables/security/index.json) 배열에 다음 형식으로 항목을 추가한다. 각 항목 사이에는 쉼표를 넣는다. 배열 순서대로 탭과 사이드바 번호가 표시된다.

```json
{
  "key": "security-review",
  "title": "보안 검토 결과 보고서",
  "tab": "보안 검토",
  "file": "security-review.md",
  "date": "2026.12.23"
}
```

3. `key`는 전체 문서에서 고유한 영문 소문자·숫자·하이픈 조합이다. 공유 주소가 바뀌지 않도록 기존 키는 유지한다. `tab`을 생략하면 제목을 사용한다. 다른 산출물로 연결하려면 `[레드팀 검증](#redteam)`처럼 키를 쓴다. 상대 링크는 기본적으로 저장소의 `tracks/security/docs/reports/` 기준이다. 기준 경로가 다르면 `linkBase`에 저장소 루트 기준 폴더를 끝의 슬래시까지 적는다.

## 기존 보고서 수정 예시

보안 탭의 **AI 시스템 설계 및 모델 평가** 본문을 수정하려면 [ai-system-and-evaluation-report.md](../../tracks/fullstack/docs/deliverables/security/ai-system-and-evaluation-report.md)를 편집한다. 제목, 날짜, 순서가 그대로라면 이 파일만 변경하면 된다. 미리보기 서버를 실행한 뒤 [보안 보고서](http://127.0.0.1:6007/#ai-evaluation)에서 본문과 다이어그램을 확인한다.

## 미리보기와 공유

저장소 루트에서 처음 한 번 의존성을 설치한 뒤 로컬 서버를 실행한다.

```sh
pnpm install --frozen-lockfile
pnpm --filter @papers/deliverables dev
```

[로컬 산출물](http://127.0.0.1:6007/)에서 탭, 본문, 링크와 MD 다운로드를 확인한다. 편집 후에는 기존 서버를 Ctrl+C로 종료하고 dev 명령을 다시 실행한다. 다른 멤버에게 변경 사항을 전달하려면 원본 MD와 변경한 목록 파일을 작업 브랜치에 커밋하고 main 대상 PR을 만든다.

정적 파일만 만들려면 다음 명령을 실행하고 `apps/deliverables/dist/index.html`을 전달한다. 이미 공유한 HTML은 자동 갱신되지 않는다.

```sh
pnpm --filter @papers/deliverables build
```

화면 구성은 `apps/deliverables/src/`, 문서 조립은 `apps/deliverables/scripts/build.mjs`에서 관리한다. 보안 외의 문서 탭을 새로 추가할 때는 빌드 스크립트의 문서 목록과 `src/app.js`의 탭 목록을 함께 확인한다.
