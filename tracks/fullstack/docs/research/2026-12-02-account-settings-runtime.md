# 계정·스페이스 설정 실행 기록

- 관련: #27 / ADR-27-account-space-settings
- 서비스: 웹 3960, Identity 4010, Document 4020
- `pnpm --filter @papers/identity build`, `pnpm --filter @papers/web build`는 서비스 실행을 위한 컴파일이다.
- 로컬 서비스 런처가 `002_account_space_settings.sql` 적용 완료를 출력했고 기존 Document 마이그레이션·카탈로그 데이터는 유지했다. 기존 팀 DB는 접근하지 않았다.
- Playwright로 독립 로컬 데모 계정을 만들어 프로필 직무·소개, 스페이스 설명·색상 저장 후 새로고침 화면을 관찰했다. 개인 계정/기존 작업 데이터를 수정하지 않았다. 프로필 PC/MO와 설정 화면을 캡처했다.
- 화면 관찰 중 브라우저 기본 fieldset 테두리/링크 색상을 제거하고, 값이 채워진 textarea의 레이블 연결을 명시적인 id/htmlFor로 변경했다.
- 테스트 스위트·린트·별도 타입 검사·코드 리뷰·독립 검증은 실행하지 않았다. 이 기록은 전체 기능 검증/디자인 완전 일치를 뜻하지 않는다.
- 첨부 참고: 「Papers 기능별 아키텍처와 팀 연결 가이드」 검토용 v0.5, 2026-11-29. Identity 데이터 소유와 Document의 현재 권한 조회를 반영했다. 문서의 미확정 예시 및 타 트랙 배포/검색/모델 구성은 적용하지 않았다.

## 캡처

최종 화면은 로컬 데모 데이터로 촬영했다. PC 1440×1000, 모바일 390×844 기준이다. 프로필 직무·소개와 스페이스 설명·색상은 저장 후 새로고침했고 보고서 수신 토글은 저장 완료 화면을 캡처했다. 비밀번호/삭제의 별도 회귀 시나리오는 이번에 실행하지 않았다.

- [프로필 PC](../../../../apps/papers_web/public/design-review/connected-settings/profile-pc.png) · [프로필 MO](../../../../apps/papers_web/public/design-review/connected-settings/profile-mo.png)
- [스페이스 PC](../../../../apps/papers_web/public/design-review/connected-settings/space-pc.png) · [스페이스 MO](../../../../apps/papers_web/public/design-review/connected-settings/space-mo.png)
- [보고서 수신 설정 MO](../../../../apps/papers_web/public/design-review/connected-settings/report-mo.png)

구현 커밋: `52110ba` (Identity/API/ADR), `bb666d7` (웹 연결).
