# 계정·스페이스 설정 서버 확장 제안

상태: 2026-12-02 팀장 승인 (“제안한 DB·API 확장 승인”). 기존 ADR-12의 MySQL+mysql2·서비스 분리·CSRF·회사별 권한을 유지한다.

## 구체 변경

- Identity users에 profile_json JSON(직무·소개·아바타·알림 설정), spaces에 settings_json JSON(설명·아바타·보고서 설정), deleted_at nullable을 추가하는 명시적 SQL 마이그레이션.
- GET/PATCH /v1/account/profile: 본인 프로필만 조회/수정. 이름120·직무120·소개1000자 제한, 알림 키 허용 목록. 비밀번호·이메일은 프로필 응답/수정 범위에서 제외.
- POST /v1/account/password: 현재 비밀번호 확인 후 scrypt 교체, 다른 세션 폐기, 현재 세션 유지. 15분10회 시도 제한.
- GET/PATCH /v1/spaces/:spaceId/settings: 활성 회사/스페이스 구성원만 조회, 관리자만 수정. 이름120·설명1000·색상hex·게임ID·보고서 알림/언어만 허용.
- DELETE /v1/spaces/:spaceId: 관리자·이름 재입력 확인 후 soft delete. Identity 접근 사실에서 제외되어 Document의 기존 ACL 재검증으로 문서 차단. 타 서비스 DB 직접 변경 없음.
- 아바타는 이번 로컬 구현에 한해 320px로 자른 PNG/JPEG/WebP data URL, 최대256KiB, 파일 시그니처·MIME 확인 후 JSON 저장. SVG/외부 URL 불허. 운영 전 S3 업로드 계약으로 별도 전환 필요.
- 새 응답/입력 계약은 트랙 README에 먼저 기록하고 공통 contracts 변경은 별도 승인 범위로 둔다.

## 기존 계약에서 즉시 진행할 수 있는 작업

- Document 댓글: 지정 리뷰어·참조자만 원댓글, 작성자만 부모 댓글당 답글1개. 문서 row lock으로 동시 중복 저장 방지. 대댓글의 답글 금지.
- 반려 사유를 원댓글로 같은 트랜잭션에 기록하고 검토 이력 보존.
- 기존 멤버 목록·권한 변경·초대·문서·양식 CRUD API 연결.

## 범위 밖의 외부 설정

실제 이메일 발송 공급자·발신 도메인, RAG/ABSA 모델 서비스, S3/Outbox 운영 연결, 결제는 별도 설정과 담당 트랙 계약이 필요하다. 결제 버튼은 요청대로 준비 중 alert만 제공한다.
