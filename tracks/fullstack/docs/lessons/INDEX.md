# fullstack 교훈 색인

> `/lesson`이 한 줄씩 추가한다. 기존 줄은 수정하지 않는다. 형식: `- [제목](파일명) — L<n>`
- [공유 패키지(dist)를 먼저 빌드하지 않으면 앱이 새 clone에서 실패한다](2026-11-27-shared-package-prebuild.md) — L2 (재발 1회, L3 제안)
- [로그인 폼의 기본 제출 방식 검사](2026-12-01-login-native-submit.md) — L3
- [핸드오프의 참고용 화면을 작업 목록에서 제외한다](2026-12-01-reference-only-pages.md) — L3
- [문서 상태 전이는 보드와 편집기에서 공유한다](2026-12-01-document-review-transition.md) — L3
- [편집기 초기화와 저장 성공을 사용자 편집과 구분한다](2026-12-01-editor-content-persistence.md) — L3
- [편집기 확장은 실제 DOM 배치와 저장 왕복을 함께 확인한다](2026-12-01-layout-block-roundtrip.md) — L3
- [편집기 메뉴와 입력 모달의 Escape 처리를 분리한다](2026-12-01-nested-editor-escape.md) — L0
- [편집기의 내부 폼은 바깥 저장 폼과 분리한다](2026-12-01-editor-form-boundaries.md) — L3 (파일 패널 Escape 재발 포함)
- [기존 본문 표의 첫 행을 제목과 구분한다](2026-12-01-legacy-table-header.md) — L3
- [저장된 리뷰어 이름과 현재 검토 요청 자격을 구분한다](2026-12-01-reviewer-membership.md) — L1

- [플로팅 UI는 기존 페이지와 스타일 범위를 공유하지 않는다](2026-12-02-css-scope-and-viewport.md) — L0
- [반응형 주축 변경과 지연 이미지의 크기를 명시한다](2026-12-02-flex-axis-and-image-dimensions.md) — L0
- [조회 실패와 사용자 입력 상태를 분리한다](2026-12-02-query-refresh-and-drafts.md) — L3

- [인증 제한은 주체별 실패와 전체 요청을 분리한다](2026-12-03-auth-limiter-scope.md) — L3
- [진단 코드 목록과 안전한 변환을 함께 공유한다](2026-12-03-shared-diagnostics.md) — L3
- [SQL 분리기의 주석 처리와 부분 적용 상태를 확인한다](2026-12-03-migration-comment-delimiter.md) — L0
- [가입 생성 결과와 이후 세션 조회 실패를 구분한다](2026-12-03-signup-result-recovery.md) — L3
- [인증 화면 표시와 요청에 같은 이메일·서버 상태를 사용한다](2026-12-03-email-proof-ui-state.md) — L3
- [상주 레이아웃의 스크롤과 실제 API 화면 높이를 검사한다](2026-12-03-persistent-shell-scroll.md) — L3
- [내비게이션 선택 상태와 전역 조회 범위를 분리한다](2026-12-03-navigation-selection-consumers.md) — L3
- [공유 양식은 조회 스페이스가 아니라 종류와 ID로 구분한다](2026-12-03-shared-catalog-search.md) — L3
- [팝업 닫힘과 비동기 결과 렌더링의 포커스를 따로 처리한다](2026-12-03-invitation-result-focus.md) — L3
- [역할 호환 필드와 재시도 결과를 실제 저장 왕복으로 검사한다](2026-12-03-permission-compatibility-idempotency.md) — L3
- [서버 렌더링의 disabled 단언은 하이드레이션 전 상태에서 항상 통과한다](2026-12-04-ssr-disabled-assertion.md) — L3
- [대기 목록의 선택 항목과 개수 상한은 실제 도달 가능성으로 검사한다](2026-12-04-pending-list-snapshot.md) — L3
- [서버에 연결한 화면은 기능과 함께 디자인 구성과 극단 입력을 확인한다](2026-12-04-real-route-design-parity.md) — L3
- [레이어 없는 전역 CSS가 유틸리티를 이기는지 계산된 스타일로 확인한다](2026-12-10-global-css-overrides-utilities.md) — L0
