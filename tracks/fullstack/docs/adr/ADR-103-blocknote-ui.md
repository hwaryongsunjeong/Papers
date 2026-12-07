# ADR-103 BlockNote 프론트 에디터 적용

- 승인 근거는 2026-12-01 팀장의 BlockNote 사용 지시다.
- 기존 ADR-12의 에디터 선택과 섹션 단위 저장을 이어서 적용한다.
- @blocknote/core, @blocknote/react, @blocknote/shadcn 0.57.0을 사용한다. 각 패키지의 package.json 라이선스는 MPL-2.0이다.
- Next.js 클라이언트 동적 로딩과 한국어 메뉴를 사용하고 Tailwind·shadcn 구성에 연결한다.
- 프론트 미리보기 저장소에는 heading과 blocks를 가진 sections 및 기존 소비자를 위한 body 텍스트를 함께 저장한다. 기존 텍스트는 최초 로딩 시 제목과 표를 변환한다. 서비스 API 연결과 서버 문서 계약은 후속 작업이다.
- Confluence 지정 사이트는 REA의 2026-12-01 접근에서 Atlassian 로그인으로 이동했다. Evidence ev_ad3026d1e7e54d635a7d96934052378fc38c66f7261ca9f01642fed63a4ad839. 최초에는 실제 상호작용 분석이 인증 대기 상태였으며, 로그인 이후 관찰은 아래에 기록했다.
- 초기 패널은 색상 문단, 2단 레이아웃은 2열 표로 임시 표현했다. 로그인 이후 보완에서 전용 블록으로 교체했다.

## 로그인 세션 관찰 후 보완

- 2026-12-01 사용자의 로그인 완료 통보 후 `seungyeol.atlassian.net`의 실제 화면을 REA로 분석했다. 최초 요청의 `iseung10.atlassian.net`과는 별도 사이트임을 기록한다. [관찰 범위와 근거](../research/2026-12-01-confluence-templates.md).
- 앞선 색상 문단·2열 표의 임시 표현을 전용 스키마로 교체한다. `pbPanel`, `pbColumns`/`pbColumn`, `pbDecision`, `pbStatus`를 추가한다. 기존 문서의 기본 BlockNote 타입은 유지한다.
- 2단은 각 열의 자식 블록을 같은 문서 트리에 저장한다. BlockNote 0.57.0의 layoutOnly/renderFrame API를 사용하며 새 의존성은 없다. 이 API는 upstream preview이므로 라이브러리 갱신 시 문서 왕복 회귀 검사를 필수로 한다.
- 사용자 템플릿에는 안정적인 ID·이름·설명과 body/sections를 함께 저장한다. 이름만 저장된 이전 양식도 읽고, 미리보기와 생성·교체가 동일한 데이터를 사용한다. 프론트 저장 계약에 한정되며 서버 API 계약 변경은 없다.
