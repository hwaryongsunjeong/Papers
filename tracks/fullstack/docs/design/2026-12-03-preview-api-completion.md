# 디자인 화면의 실제 API 전환

기존 승인된 Identity/Document 계약은 그대로 재사용한다. `/workspace` 별도 화면 대신 정상 `/login` → `/` → `/spaces/<UUID>/...` 경로에서 실제 세션·서버 데이터를 사용한다. `/preview/**`와 명시적인 샘플 ID만 시안 확인용으로 유지한다. 조회 실패·권한 없음에서 샘플 데이터로 대체하지 않는다.

## 바로 구현하는 범위

- 로그인: 기존 세션/CSRF/login/logout. 가입은 계정→회사 두 단계의 메모리 입력 후 기존 signup API에 한 번 제출. 비밀번호 브라우저 저장 금지. 기존 계약의 회사 생성자는 관리자이며 실제 권한과 다른 임원 문구 수정.
- 홈/사이드바/칸반: 세션의 허용된 공간, 문서 ACL 목록, 상태 전이·버전 충돌을 재사용.
- 템플릿/블록: 서버 목록/본문/작성자와 CRUD. 같은 본문으로 썸네일·미리보기·문서 초기화.
- 문서: BlockNote 원본, 명시적 저장, reviewer/reference ID, 검토·댓글·이력 API를 기존 디자인에 연결.
- 구성원/초대/설정: 실제 역할·활성 상태, 초대 링크 생성/수락. 이메일 발송을 성공으로 가장하지 않는다.
- 검색: 접근 가능한 문서·양식의 이름/본문 검색. 의미 검색·AI 답변과 구분.

## DB·API 설계와 승인 상태

2026-12-03 사용자가 1~3번 DB·API 확장을 승인했다. 해당 범위는 구현하고, 4번 인증 이메일은 승인·공급자 결정 전 대기로 유지한다. 인프라/보안 폴더는 수정하지 않는다.

1. Identity `user_preferences(user_id PK, preferences_json, version, updated_at)`: `GET/PATCH /v1/account/preferences`. 사용자별 고정 공간 ID, 템플릿·블록 즐겨찾기/최근 사용 ID, UI 설정만 허용하며 임의 키 거부. PATCH에 version 필수, 접근 가능한 스페이스 ID만 저장. 카탈로그 ID는 불투명 참조로 보관하고 실제 본문 조회 시 Document가 권한을 다시 검사한다. 알림 읽음은 3번의 read_at에서 관리한다. 비밀번호/본문/PII 저장 금지.
2. Document `calendar_events(id, company_id, space_id, author_id, title, starts_at, ends_at, kind, document_id nullable, version, deleted_at)`: `GET/POST /v1/spaces/:id/events`, `PATCH/DELETE /events/:eventId`. space 활성 구성원 조회, 생성자/관리자만 변경, 검토 일정은 연결 문서 ACL 확인. UTC ISO8601·기간 검증, version 충돌409. 외부 캘린더 동기화 제외.
3. Document `notifications(id, recipient_id, company_id, space_id, document_id, kind, created_at, read_at)`: 검토 요청/확정/반려/댓글 트랜잭션에서 수신자별 생성. `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`. 요청 시 현재 문서 ACL 재검사하고 접근권한을 잃은 내용은 반환하지 않음. UI에서 꾸민 최근 소식을 실제 이벤트로 교체.
4. 인증 이메일/재설정: Identity 토큰 해시·용도·만료·소비 시간을 저장하는 테이블과 요청/확인 API, 일회용 토큰·재발송 제한. 실제 메일 공급자/발신 도메인이 정해져야 발송 완료를 검증할 수 있음. 브라우저에 임의 인증 성공을 보여주는 방식은 사용하지 않음.

RAG/ABSA/Steam 보고서의 운영 구현은 별도 트랙의 서비스 계약과 실행 서비스가 필요하다. 전체 UI의 API 전환과 분석 모델/인덱싱 구현을 같은 완료로 표시하지 않는다. 현재 `apps/rag`, `apps/absa`는 실행 API가 없다. 미연결 기능은 실제 화면에서 데이터 없음/연결 준비 상태를 표시하고 프리뷰 생성 결과를 실제 응답으로 반환하지 않는다. 외부 분석/메일 공급자를 임의 선택하거나 운영 시크릿을 읽지 않는다.

## 확인

실제 사용자 두 계정으로 로그인·공간 선택·문서 생성→새로고침→검토→댓글→권한 변경을 정상 디자인 URL에서 확인한다. 실패/409/세션 만료에서 입력 유지 및 허용되지 않은 정보 비노출을 확인한다. PC/MO에서 레이아웃 비교, 회귀 검사 후 커밋하며 PR #116의 스냅샷에는 후속 변경을 섞지 않는다.
