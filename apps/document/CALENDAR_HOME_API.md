# 부서 활동·관리자 보고 현황·캘린더 API

현재 브랜치의 서버 구현이다. 웹 화면의 로컬 프리뷰를 자동으로 전환하지 않았고 운영 마이그레이션·배포는 별도다. 요청과 응답은 `@papers/schemas`의 `document/v2/home`, `document/v2/calendar`를 사용한다.

## 공통

Identity 세션 쿠키로 현재 역할·부서를 확인한다. 비활성 계정은 거부한다. POST/PATCH/PUT/DELETE는 기존 Origin·CSRF 검사도 적용한다. 사용자 API는 기존 Document 리스너의 `/v2` 아래이며 웹 프록시에서는 `/api/document/v2`이다.

## 홈 조회

- `GET /v2/activities?department_key=service&limit=20&cursor=...`
  - 활성 직원·팀장만 자기 부서를 조회한다. 관리자는 부서가 없어 403.
  - 상태 이력과 댓글을 합쳐 생성 시각 내림차순, 종류·행 ID로 동률을 정렬한다. 댓글 편집은 기존 댓글의 본문에 반영되며 새 활동으로 만들지 않는다.
  - 삭제 문서/삭제 댓글은 제외한다. 댓글 미리보기는 최대 200자다. 커서는 사용자·부서에 묶인다. limit 1~100.
- `GET /v2/reports/summary`
  - 관리자만. 미삭제 confirmed 문서를 종류별로 센다(일반 문서도 포함). 없는 종류도 0으로 제공한다.
  - `this_week`: KST 월요일 00:00부터 다음 월요일 전까지 **확정 시각 confirmed_at** 기준.
  - `latest`, `latest_lab_report`: 확정 시각/ID 내림차순. 집계와 최신 문서를 한 repeatable-read 스냅샷에서 조회한다. 데이터가 없으면 0/null.

## 캘린더와 일정

| 메서드·경로                                        | 동작                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| GET /v2/calendars                                  | 기본 캘린더 보장 후 내 개인+내 부서 팀 캘린더                          |
| POST /v2/calendars                                 | `{name,color,scope}` 생성, 201                                         |
| PATCH /v2/calendars/{id}                           | `{name?,color?}` 변경. scope 변경 거부                                 |
| DELETE /v2/calendars/{id}                          | 204. 기본/일정이 있는 캘린더는 409                                     |
| GET /v2/calendar-events                            | from/to 필수 UTC ISO, 최대 62일; calendar_ids CSV, attendee_email 선택 |
| POST /v2/calendar-events                           | 일정 또는 반복 회차를 원자적으로 생성, 201 `{items}`                   |
| PATCH /v2/calendar-events/{id}?apply=this\|series  | version과 변경 필드. 200 `{items}`                                     |
| DELETE /v2/calendar-events/{id}?apply=this\|series | 선택 회차/전체 시리즈 삭제, 204                                        |
| GET /v2/facilities                                 | 등록된 설비 `{items:[{id,name}]}`                                      |
| GET /v2/me/calendar-member-favorites               | 본인 이메일 즐겨찾기                                                   |
| PUT /v2/me/calendar-member-favorites/{email}       | 이메일 trim/lowercase, 중복 저장 방지, 204                             |
| DELETE /v2/me/calendar-member-favorites/{email}    | 삭제, 204                                                              |

ID는 UUID, color는 `#RRGGBB`. 기본 캘린더는 최초 목록 조회 때 생성한다. 팀 기본 캘린더는 부서당 하나, 개인 기본 캘린더는 사용자당 하나다. 관리자에게는 개인 기본 캘린더만 생성한다. 기본 이름은 ‘팀 일정’·‘내 일정’, 색은 `#7D2030`이다. 팀 기본 캘린더 owner는 최초 초기화를 수행한 사용자이며 소유자가 바뀌어도 팀원 조회 범위는 변하지 않는다.

캘린더 수정·삭제는 개인 소유자, 팀 캘린더 생성자 또는 같은 부서 팀장이 가능하다. 기본 캘린더 삭제는 누구에게도 허용하지 않는다. 팀 일정 생성은 해당 부서 직원·팀장, 수정·삭제는 일정 작성자 또는 같은 부서 팀장만 가능하다. 개인 일정은 캘린더 소유자만 볼 수 있으며 팀장·관리자 예외가 없다. 보이지 않는 캘린더/일정은 404, 보이지만 수정 권한이 없으면 403이다.

생성 본문 예시:

```json
{
  "calendar_id": "8f21f3b6-1683-46d0-9dfd-3953a501eeed",
  "title": "주간 검토",
  "start_at": "2027-01-10T01:00:00Z",
  "end_at": "2027-01-10T02:00:00Z",
  "all_day": false,
  "kind": "review",
  "facility_id": null,
  "attendees": [{ "email": "member@example.com", "response": null }],
  "repeat": { "rule": "weekly", "count": 4 }
}
```

선택 필드: document_id, description, location, meeting_url(HTTP/HTTPS), facility_id, attendees. 생략한 PATCH 필드는 유지한다. 일정 공개 범위 scope/visibility와 생성자의 신원은 클라이언트가 지정할 수 없다. 연결 문서는 현재 사용자가 읽을 수 있어야 하며 이후 접근할 수 없게 되면 일정 응답의 document_id를 null로 가린다.

참석자 이메일은 기록/검색 조건일 뿐 초대·접근 권한이 아니다. Identity 내부 조회에 이메일→직원 매핑 계약이 없으므로 응답 user_id는 null이며 클라이언트가 직원 ID를 지정할 수 없다. response는 작성자가 기록하는 상태이며 초대/RSVP 인증 시스템을 뜻하지 않는다. 이메일·달력 필터/즐겨찾기는 개인 일정 권한을 넓히지 않는다.

## 반복·예약 동시성

- 반복은 daily/weekly/monthly, 1~52회. KST 벽시계 시간을 유지하며 월 반복은 원래 일자를 기준으로 월말에 맞춘다(1/31 → 2/28 → 3/31). 각 회차의 지속 시간은 원본과 같다.
- apply 생략 시 this. series 시간 수정은 선택한 회차 기준 시작/끝 시각의 차이를 모든 회차에 적용한다. 반복 규칙/횟수 자체는 PATCH로 받지 않는다.
- 모든 회차를 먼저 권한·시간·설비 검사하고 한 트랜잭션으로 변경한다. 일부 회차가 다른 사용자의 개인 캘린더로 이동했다면 보이는 회차를 통해 일괄 변경/삭제할 수 없다.
- 설비 예약은 `[start_at,end_at)`이며 인접한 예약은 허용한다. 설비를 사용하는 0시간 일정은 거부한다. 예약 충돌 응답은 시간만 제공하고 다른 일정 제목·소유자·캘린더 ID는 제공하지 않는다.
- 초기 규모에서는 calendar_write_lock의 단일 행을 모든 캘린더·일정 변경 트랜잭션에서 잠근다. 생성/이동/반복 수정/삭제 간 경쟁을 직렬화한다. 서로 다른 설비도 직렬 처리되는 성능 비용이 있으며, 이후 분할 시 같은 권한/잠금 규칙을 유지해야 한다.

## 운영·검증

- 012 마이그레이션을 먼저 적용한 뒤 API를 배포한다. 2026-12-16 공용 RDS에 012 적용과 실제 MySQL/HTTP 격리 검증을 완료했다. 앱 배포는 별도다.
- 시설은 `facility`에 운영자가 UUID·이름을 등록한다. 실제 설비가 미정이므로 임의 회의실을 시드하지 않는다. 등록 전 목록은 비어 있다.
- 런타임에 calendar 관련 테이블 CRUD, facility SELECT, 기존 문서·이력·댓글 SELECT가 필요하다. DDL/설비 관리 권한은 별도다.
- `node apps/document/scripts/check-calendar-home.mjs`: 빌드 후 DB 환경을 안전하게 주입한다. 랜덤 접두어 임시 테이블만 사용한다. 실제 MySQL/HTTP와 Identity HTTP 대역으로 권한·CSRF·동시 예약·원자성·활동 커서·관리자 집계를 확인하며 임시 테이블을 정리한다.
- 프론트 연결·배포·실제 이메일 초대·외부 캘린더 동기화는 포함하지 않는다.

## Papers 웹 연결 (2026-12-16)

- 로그인한 직원 홈 `팀 업무 데스크 → 최근 활동`은 `/v2/activities`를 사용한다. 관리자 홈은 `/v2/reports/summary`의 종류별 수·이번 주·최신 보고를 사용하며 부서별 수/목록은 기존 문서 전체 페이지 조회 결과를 사용한다. 요약 API에 없는 AI 평가 수치를 만들어 표시하지 않는다.
- `/calendar`, 홈 미니 달력, 우측 캘린더 패널은 사용자별 공유 Query 캐시와 v2 응답을 사용한다. 로컬 저장은 프리뷰/기존 legacy 모드에만 남아 있다. 월·주·일 화면의 경계 날짜까지 조회하며 현재 기간 안에서 검색/참석자 필터를 적용한다.
- 일정 CRUD, 생성 시 반복, 기존 반복의 this/series 변경·삭제, 개인/팀 캘린더 설정, 참석자 이메일 저장, 실제 설비 선택, 구성원 즐겨찾기를 연결했다. 변경 시 CSRF와 기존 일정 version을 전달한다. 실패 시 폼을 유지하고 성공 시 다른 달/패널 쿼리까지 무효화한다.
- 다른 직원의 팀 일정은 직원에게 수정·삭제 버튼을 숨기고 같은 부서 팀장에게 허용한다. 서버 권한 검증이 최종 기준이다. 개인 일정은 본인만 접근한다. 팀 캘린더 숨김은 비활성화한다. 초대 메일·참석 응답 전용 API는 없으므로 실서비스 화면에 응답 처리 버튼을 표시하지 않는다.
- API 오류를 빈 목록/0건으로 바꾸지 않고 오류와 재시도를 표시한다. 설비 충돌은 비공개 예약까지 검사하는 서버 결과를 사용한다. 화면에 없는 다른 사람 예약으로 빈 시간을 단정하지 않는다.
- 브라우저 검증: `CALENDAR_TEST_PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs CALENDAR_TEST_WEB_ORIGIN=http://localhost:4311 node apps/papers_web/scripts/check-home-calendar.mjs`. Chrome과 실행 중인 웹이 필요하다. v2 응답을 주입해 CRUD·CSRF·반복/버전·권한 UI·실패/복구·관리자 집계·모바일을 검사하며 실제 DB/운영 API를 변경하지 않는다.
- 프론트 연결은 운영 배포와 별개다. 운영에서는 012 마이그레이션 적용과 새 Document API·Papers 웹 배포가 선행되어야 한다.
