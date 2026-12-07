# 템플릿·블록·문서 백엔드 구현안

상태: 2026-12-02 팀장 승인. 제안한 DB·API·mysql2 도입을 승인받았다.
관련: #12 문서, #27 계정. 예전 apps/api 메모리 저장 범위보다 현재 SPEC의 Identity/Document 분리를 우선한다.

## 범위와 저장
- Identity NestJS: 계정·회사·팀·스페이스 멤버십·초대·서버 세션. 비밀번호는 이미 승인된 Node crypto.scrypt, 쿠키는 HttpOnly, SameSite=Lax. 세션 식별자는 무작위 생성 후 해시로 저장한다. 로그인 시 세션 교체, 로그아웃 폐기, 상태 변경 요청은 Origin 및 CSRF 검사.
- Document NestJS: 기본/회사 템플릿·재사용 블록·문서 초안·검토 상태·댓글·감사 이력. Identity의 사용자/역할을 확인하고 문서 서비스에서 최종 권한 판단. 서비스 간 SQL JOIN/외래 키 금지.
- MySQL 드라이버 mysql2를 추가하고 parameterized SQL 및 명시적 SQL 마이그레이션을 사용한다. ORM은 도입하지 않는다. 신규 드라이버 도입 승인됨.
- 로컬 개발 DB에서 먼저 실행한다. 기존 팀 DB나 배포 설정은 변경하지 않는다. DB 미연결 시 메모리 저장으로 조용히 대체하지 않는다.
- 프론트의 demo 프리뷰는 유지하되 실제 계정 데이터와 경로/저장소를 분리한다. 기존 브라우저 문서는 명시적 가져오기 전 자동 업로드하지 않는다.

## 테이블 초안
Identity 스키마: users(id,email,password_hash,status), companies(id,name), teams(id,company_id,name), memberships(id,company_id,user_id,team_id,role,status), spaces(id,company_id,name,color,game_id nullable), space_memberships(space_id,user_id), invites(id,company_id,email,role,token_hash,expires_at,accepted_at), invite_spaces(invite_id,space_id), sessions(token_hash,user_id,expires_at,csrf_hash).
Document 스키마: templates(id,company_id nullable,scope,name,description,category,report_type,required_fields_json,content_json,version,author_id), reusable_blocks(id,company_id nullable,name,category,content_json,version,author_id), documents(id,company_id,space_id,author_id,reviewer_id,parent_id nullable,title,content_json,status,version,template_id nullable,created_at,updated_at), document_references(document_id,user_id), comments(id,document_id,author_id,parent_id nullable,body,created_at), review_events(id,document_id,actor_id,from_status,to_status,reason,created_at), audit_events(id,company_id,actor_id,action,entity_id,created_at).
- content_json은 버전 있는 BlockNote JSON. 클라이언트 body 평문은 서버가 JSON에서 파생한다. 본문 크기·중첩·허용 블록 검증, 위험 URL 차단.
- document.version 비교로 동시 저장 충돌을409로 반환하며 조용히 덮어쓰지 않는다.
- 회사별 범위와 소유자 권한을 모든 읽기·쓰기에서 검사한다. 회사가 다른 문서의 존재도 노출하지 않는다.
- 확정 스냅샷·S3·Outbox 및 RAG/ABSA 연계는 별도 계약 승인 전 실제 발행하지 않는다. 서버 미연동 기능은 완료로 표시하지 않는다.

## 사용자 API 초안
Identity: POST /v1/auth/signup, /login, /logout; GET /v1/auth/me; GET/POST /v1/companies/:companyId/spaces; GET/PATCH /v1/companies/:companyId/members/:userId; POST /v1/companies/:companyId/invites; POST /v1/invites/:token/accept.
Document: GET/POST /v1/spaces/:spaceId/templates, /blocks, /documents; GET/PATCH/DELETE 각각 /:id; POST /v1/spaces/:spaceId/documents/:id/review-request, /approve, /reject, /comments; GET /v1/spaces/:spaceId/documents/:id/history.
조회는 cursor pagination+검색+분류. 오류 형식은 {code,message,fieldErrors?}; 400 입력,401 미인증,403 권한,404 범위 밖/없는 객체,409 버전/상태 충돌. CSRF 검사는 상태 변경 모든 경로에 적용한다.

## 권한 및 적용 순서
- #27에 승인된 관리자 전용 계정 분리를 실서버에 적용한다. 임원에게 관리 권한을 준 것은 화면 프리뷰 결정이며 실서버 권한으로 확대하지 않는다.
- 문서 작성자만 편집, 지정 리뷰어만 확정·반려, 현재 팀장만 새 검토 요청 대상으로 지정한다. 작성자·참조자·리뷰어의 읽기 범위와 확정 후 공개 범위는 POL 문서와 함께 구현한다.
- 승인 후: 서비스 실행 골격 → Identity/권한 → 템플릿·블록 카탈로그 → 문서 저장/검토 → 웹 API 연결 순서.
- 팀장 요청에 따라 코드 리뷰·검증 세션·테스트/린트 검사는 이번 작업에 포함하지 않는다. 실행을 위한 빌드와 레퍼런스/화면 관찰은 수행한다.
