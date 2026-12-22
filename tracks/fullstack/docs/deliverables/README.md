# Papers 프로젝트 산출물

Papers 웹의 `/deliverables`는 Identity가 확인한 활성 직원 세션으로만 접근한다. 초기 비밀번호 변경이 필요하면 변경 화면으로 이동한다. 웹에서 로그인 검사를 적용하지만 저장소 자체는 공개이며 보안 보고서 원문도 공개 범위에 포함된다.

## 편집 및 빌드

저장소 루트에서 `pnpm install --frozen-lockfile` 후 `pnpm --filter @papers/web run deliverables`를 실행한다. 웹의 dev와 build도 같은 조립 단계를 거친다. 결과는 `apps/papers_web/private/deliverables.html`이다. 이 파일은 내부 설계와 보안 자료를 포함하므로 인증된 웹 또는 승인된 제출 경로에서만 사용한다. 웹 CI의 경로 필터 때문에 문서만 수정한 경우 papers_web CI를 별도로 실행해야 한다.

- 풀스택 문서는 requirements.md, repository.md, api.md와 루트 README, OpenAPI, 제품 문서를 사용한다. screens는 가상 데이터를 이용한 검증 화면이다.
- 계약 명세는 inputs/contracts.html의 개요와 12개 문서를 읽고 전체 파일을 내려받을 수 있게 보존한다. 입력 HTML의 스크립트는 실행하지 않는다.
- security 디렉터리에는 공개 승인을 받은 보안팀 Markdown 원문 3편을 보관한다. 각 문서에서 MD 파일을 내려받을 수 있다. 인프라는 tracks/infra/docs의 아키텍처, 단계별 검증 보고서와 재해 복구 문서를 사용한다.
- 문서 목록과 입력 경로는 apps/papers_web/scripts/deliverables.mjs, 화면은 index.html, style.css, app.js에서 관리한다. 문서 링크와 기준일은 제출 시점에 맞춰 검토한다.
