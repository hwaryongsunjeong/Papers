# Papers 프로젝트 산출물

산출물과 Storybook은 각각 단일 HTML과 정적 폴더로 배포할 수 있다. 운영 웹의 `/deliverables`와 `/storybook/`은 직원 인증을 거친다.

## 편집 및 빌드

저장소 루트에서 `pnpm install --frozen-lockfile` 후 `pnpm --filter @papers/deliverables run build`를 실행한다. 웹의 dev와 build도 같은 조립 단계를 거친다. 결과는 `apps/deliverables/dist/index.html`이다. 빌드 결과를 파일로 전달하므로 새 자료를 넣을 때는 공개 범위와 비밀값 포함 여부를 먼저 확인한다. 공개 문서 입력과 웹 빌드의 변경 감지 범위는 papers_web CI를 따른다.

- 풀스택 문서는 requirements.md, repository.md, api.md와 루트 README, OpenAPI, 제품 문서를 사용한다. screens는 가상 데이터를 이용한 검증 화면이다.
- 계약 명세는 inputs/contracts.html의 개요와 12개 문서를 읽고 전체 파일을 내려받을 수 있게 보존한다. 입력 HTML의 스크립트는 실행하지 않는다.
- security 디렉터리에는 공개 승인을 받은 보안팀 Markdown 원문 3편을 보관한다. 각 문서에서 MD 파일을 내려받을 수 있다. 인프라는 tracks/infra/docs의 아키텍처, 단계별 검증 보고서와 재해 복구 문서를 사용한다.
- 문서 목록과 입력 경로는 apps/deliverables/scripts/build.mjs, 화면은 apps/deliverables/src 아래 index.html, style.css, app.js에서 관리한다. 문서 링크와 기준일은 제출 시점에 맞춰 검토한다.
