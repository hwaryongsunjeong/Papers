# Document API 명세 (v2)

- 상태: `[설계 필요]` 초안. 2026-12-14에 Papers 화면을 기준으로 다시 썼다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `document`는 참고만 했다. [기획서 v8](../../docs/product/Papers_기획서_v8.md)의 4단계 칸반도 반영했다. 대조한 화면: 칸반·뷰어·라이브러리·홈 캘린더·알림·업무 노트·강좌 로그·AI LAB.
- 서비스: `apps/document` + 비동기 워커 `doc_export` · 스키마 `document`
- 책임: 일반·정형 문서, 4단계 칸반과 승인, 상태 이력, 댓글, 템플릿·블록 라이브러리, 알림, 캘린더·설비 예약, 업무 노트 체크리스트, LMS 사본과 대시보드 집계(CQRS 2단계), 정형 보고서, 내보내기·학부모 메일 `확정`
- 기준: [공통 규칙](../common-rules.md), [Identity](identity.md), [LMS](lms.md), [AI Lab](ailab.md), [이벤트 명세](events.md)

## 한눈에 보기

| 묶음 | 방식 · 경로 | 하는 일 | 화면 |
|---|---|---|---|
| 문서 | `GET /v2/documents` | 칸반·보고받은 문서·검색 목록 | 칸반, 보고받은 문서, 홈 |
| | `POST /v2/documents` | 일반 문서 만들기 | 새 문서 |
| | `GET /v2/documents/{id}` | 문서 보기 | 뷰어 |
| | `PATCH /v2/documents/{id}` | 일반 문서 고치기 | 뷰어 수정 모드 |
| | `DELETE /v2/documents/{id}` | 작성 상태 일반 문서 지우기 | 뷰어 |
| | `PUT` · `DELETE /v2/documents/{id}/star` | 즐겨찾기 | 홈 즐겨찾기 |
| 상태 | `POST /v2/documents/{id}/request-review` · `/approve` · `/reject` | 상태 바꾸기 | 뷰어 버튼 |
| | `GET /v2/documents/{id}/history` | 상태 이력 | 뷰어 |
| 댓글 | `GET` · `POST /v2/documents/{id}/comments`, `PATCH` · `DELETE /v2/comments/{comment_id}` | 댓글·답글 | 뷰어 |
| 라이브러리 | `GET` · `POST /v2/library-items`, `GET` · `PATCH` · `DELETE /v2/library-items/{id}` | 템플릿·블록 | 템플릿, 블록 |
| | `PUT` · `DELETE /v2/library-items/{id}/favorite`, `POST /v2/library-items/{id}/uses`, `GET /v2/me/library/recent` | 즐겨찾기·최근 사용 | 템플릿, 블록, 에디터 |
| | `GET /v2/activities` | 부서 최근 활동(상태 변경·댓글) | 홈 팀 업무 데스크 "최근 활동" |
| | `GET /v2/reports/summary` | 확정 보고 현황(종류별 수, 이번 주, 최신) | 관리자 홈 |
| 알림 | `GET /v2/notifications`, `POST /v2/notifications/{id}/read`, `POST /v2/notifications/read-all` | 알림 | 알림 |
| 캘린더 | `GET` · `POST /v2/calendars`, `PATCH` · `DELETE /v2/calendars/{id}` | 캘린더 | 홈 캘린더 |
| | `GET` · `POST /v2/calendar-events`, `PATCH` · `DELETE /v2/calendar-events/{id}` | 일정·반복·설비 예약 | 홈 캘린더 |
| | `GET /v2/facilities` | 설비 목록 | 일정 만들기 |
| | `GET /v2/me/calendar-member-favorites`, `PUT` · `DELETE /v2/me/calendar-member-favorites/{email}` | 구성원 일정 즐겨찾기 | 캘린더 "구성원 일정" |
| 업무 노트 | `GET /v2/me/checklists/{note_slug}`, `PUT /v2/me/checklists/{note_slug}/items/{item_key}` | 체크리스트 상태 | 업무 노트 |
| 대시보드 | `GET /v2/dashboards/learning`, `GET /v2/dashboards/learning/logs` | 학습 로그 대시보드 | 학생 로그(미구현) |
| | `GET /v2/dashboards/courses`, `GET /v2/dashboards/courses/{track_id}` | 강좌 로그 목록·과목 분석 | 강좌 로그 |
| 개선 기록 | `GET` · `POST /v2/tracks/{track_id}/improvements`, `PATCH /v2/improvements/{id}` | 개선 기록 | 강좌 로그 |
| 정형 보고서 | `POST /v2/reports/learning-summary` · `/parent` | 통합본·학부모용 만들기 | 학생 로그(미구현) |
| | `PUT /v2/course-report-drafts`, `POST /v2/course-report-drafts/{draft_id}/document` | 과목 분석 초안·문서로 만들기 | 강좌 로그 리포트 미리보기 |
| | `GET /v2/lab-reports/{request_id}`, `POST /v2/lab-reports/{request_id}/cancel` | AI Lab 보고서 생성 상태·취소 | AI LAB 보고서 작성하기 |
| 내보내기 | `POST /v2/exports`, `GET /v2/exports/{id}` | PDF·CSV | 뷰어, 학생 로그 |
| 학부모 메일 | `GET /v2/documents/{id}/mail-preview`, `POST /v2/documents/{id}/mail-requests` | 발송 확인·요청 | 학부모용 문서 뷰어 |
| | `GET /v2/mail-requests`, `GET /v2/mail-requests/{id}` | 발송 이력 | 학부모용 문서 뷰어 |
| 내부 | `GET /internal/v2/documents/{id}/index-content`, `GET /internal/v2/documents`, `POST /internal/v2/documents/readable` | 오목이 색인·권한 확인 | — |
| | `POST /internal/v2/lab-reports/status` | AI Lab이 새 실행 전에 보고서 생성 상태 확인 | — |

모든 사용자 API는 쿠키로 Identity `/v2/auth/me`를 확인한 뒤 동작한다(공통 규칙 4장).

## 권한

| 동작 | 직원 `STAFF` | 팀장 `LEAD` | 관리자 `ADMIN` | 표시 |
|---|---|---|---|---|
| 문서 보기 | 자기 부서의 모든 상태 | 자기 부서의 모든 상태 | 모든 부서의 `confirmed`만 | `확정` |
| 일반 문서 만들기·고치기 | 자기 부서 | 자기 부서 | 불가 | `확정` |
| 검토 요청 | 자기 부서 | 자기 부서 | 불가 | `확정` |
| 승인·반려 | 불가 | 자기 부서(본인 문서 포함) | 불가 | `확정` |
| 댓글 쓰기 | 자기 부서 | 자기 부서 | 불가(보기만) | `확정` |
| 대시보드·`lms_*` 보고서·학부모 메일·CSV | 서비스팀 | 서비스팀 | 불가 | `확정` |
| AI Lab 보고서 확인 | LAB팀 | LAB팀 | 불가 | `확정` |
| 문서 PDF 내보내기 | 볼 수 있는 문서 | 볼 수 있는 문서 | 볼 수 있는 문서 | `확정` |
| 라이브러리 `공통`·부서 양식 보기 | 공통 + 자기 부서 | 공통 + 자기 부서 | 공통 | `확정` |
| 팀 일정 보기 | 자기 부서 | 자기 부서 | 없음(부서가 없다) | `확정` |
| 팀 일정 만들기 | 자기 부서 | 자기 부서 | 불가 | `확정` |
| 팀 일정 고치기·지우기 | 내가 만든 것 | 자기 부서 전부 | 불가 | `확정` |
| 개인 일정 | 본인 것만 | 본인 것만 | 본인 것만 | `확정` |
| 알림·체크리스트 | 본인 것 | 본인 것 | 본인 것 | `확정` |

볼 수 없는 문서는 `404 DOCUMENT_NOT_FOUND`, 볼 수는 있지만 할 수 없는 동작은 `403 FORBIDDEN`.

> **이유:** 권한표는 기획서 확정 사항이고, 기획서에 없던 행(댓글, PDF 내보내기, 라이브러리, 팀 일정 수정, 알림·체크리스트)은 2026-12-14 팀 결정으로 확정했다. 관리자가 확정 전 문서를 열려고 할 때 `403`이 아니라 `404`를 주는 것은 공통 규칙 4장대로 "그런 문서가 있다"는 것조차 숨기기 위해서다.

## 데이터 모양

```ts
type DocumentKind = 'general' | 'lms_summary' | 'lms_parent' | 'lms_course' | 'lab_report';
type DocumentStatus = 'draft' | 'review' | 'confirmed' | 'rejected';   // 화면: 작성·검토·확정·반려
type Priority = 'high' | 'normal' | 'low';                             // 화면: 높음·보통·낮음
type UserRef = { id: string; name: string };                           // 이름은 저장 당시 값

type DocumentSummary = {
  id: string;
  department_key: 'service' | 'lab';
  kind: DocumentKind;
  status: DocumentStatus;
  title: string;                  // 1~120자
  priority: Priority | null;
  author: UserRef;
  reviewer: UserRef | null;
  updated_at: string;
  starred: boolean;               // 내가 즐겨찾기했는지
  editable: boolean;              // 지금 사용자가 고칠 수 있는지
  actions: DocumentAction[];      // 지금 사용자가 누를 수 있는 상태 버튼
};
type DocumentAction = 'request_review' | 'approve' | 'reject';

type Document = DocumentSummary & {
  body: Block[] | null;           // 일반 문서 본문(BlockNote JSON)
  report_data: ReportData | null;  // 정형 문서의 보고서 내용(생성 때 고정)
  cc: UserRef[];                  // 참조자
  template_id: string | null;
  created_at: string;
  confirmed_by: UserRef | null;
  confirmed_at: string | null;
  rejection_reason: string | null; // 지금 반려 상태일 때의 사유
  version: number;
};

type ReportData =
  | { kind: 'lms_summary'; version: 1; data: LearningSummaryData }
  | { kind: 'lms_parent';  version: 1; data: ParentReportData }
  | { kind: 'lms_course';  version: 1; data: CourseReportData }   // 화면 courseReportSchema
  | { kind: 'lab_report';  version: 1; data: LabReportData };     // 이벤트 명세 ailab.report.requested
```

> **이유**
> - **`editable`·`actions`를 서버가 주는 이유:** "누가 어떤 상태에서 무엇을 누를 수 있나"는 역할·부서·상태·종류·작성자가 얽힌 규칙이다. 화면이 같은 규칙을 다시 구현하면 서버와 어긋난다. 실제 동작 요청 때 서버가 한 번 더 검사한다.
> - **정형 문서를 숫자 데이터(`report_data`)로 저장하는 이유:** 과목 분석·AI Lab 보고서는 차트가 들어간 수정 불가 문서다. 생성 때 숫자를 고정해 두면 화면이 대시보드와 같은 차트로 다시 그리고, 원본 로그가 늘어도 문서는 바뀌지 않는다. `version`은 형식이 바뀌어도 옛 문서를 구분해 그리기 위해 둔다.
> - **작성자 이름을 문서에 저장하는 이유:** 작성 당시 이름을 함께 저장하면 목록을 그릴 때마다 Identity를 부르지 않는다. 이름이 나중에 바뀌어도 이미 쓴 문서에는 당시 이름이 남는다([Identity 내부 API](identity.md)).
> - **상태 값을 영문으로 주는 이유:** 화면은 한글(`작성`·`검토`·`확정`·`반려`)로 보여 주지만 API enum은 공통 규칙 2장의 소문자 영문이다. 표시 이름은 화면이 가진다.

## 문서

### GET /v2/documents — 목록

- 쿼리: `department_key`, `status`(여러 개), `kind`, `author_id`, `reviewer_id`, `starred`(`true`), `q`(제목·본문 평문), `sort`(`updated_at:desc` 기본·`title:asc`·`priority:desc`), `cursor`, `limit`
- 성공 `200`: `{ items: DocumentSummary[], next_cursor }`
- 서버가 권한에 맞는 문서만 준다. 관리자가 `status=draft`를 요청해도 빈 목록이다. 지운 문서는 빠진다.

> **이유:** 칸반(부서별 4열), 관리자의 보고받은 문서(확정 문서 모음), 홈 즐겨찾기, 검색은 같은 목록에 필터만 다르다. API 하나로 두고 권한 거르기는 서버가 한다.

### POST /v2/documents — 일반 문서 만들기

- 보내는 값: `{ title, body?, template_id?, priority?, reviewer_id?, cc_ids?: string[] }`
- 성공 `201`: `Document` (`kind=general`, `status=draft`, 부서는 작성자 부서)
- 리뷰어는 같은 부서 **팀장만**, 참조자는 같은 부서 직원·팀장만 지정할 수 있다. 이름은 Identity 내부 API로 받아 함께 저장한다. 어기면 `400 INVALID_INPUT` `확정`(2026-12-14 팀 결정)
- `template_id`를 쓰면 그 양식의 최근 사용 기록을 남긴다.
- 실패: `403 FORBIDDEN`(관리자)

> **이유:** 부서는 요청에서 받지 않는다. 직원은 자기 부서 문서만 만들 수 있으니 Identity가 알려 준 부서를 쓴다.

### GET /v2/documents/{id}

- 성공 `200`: `Document`

### PATCH /v2/documents/{id} — 일반 문서 고치기

- 보내는 값: `{ title?, body?, priority?, reviewer_id?, cc_ids?, version }`
- 조건: `kind=general`, 상태 `draft`·`rejected`, 자기 부서 직원·팀장 `확정`
- 본문이 바뀌면 검색용 평문을 다시 만든다. 이벤트 `document.document.changed`(`updated`)
- 성공 `200`: `Document`
- 실패: `409 VERSION_CONFLICT`, `409 DOCUMENT_LOCKED`(정형 문서: "자동 생성 문서는 수정할 수 없어요.", 또는 검토·확정 상태)

### DELETE /v2/documents/{id} — 지우기

- 조건: `kind=general`, 상태 `draft`, 작성자 본인 `확정`(2026-12-14 팀 결정)
- 성공 `204`. 지운 사람·시각만 기록하고 내용은 남긴다(목록·검색에서 빠진다). 이벤트 `document.document.changed`(`deleted`)

> **이유:** 기획서에 삭제가 없지만 작성 중 문서를 버리는 동작은 필요하다. 범위를 "작성 상태의 내 일반 문서"로 좁혀 검토에 들어간 문서가 사라지는 일을 막는다. 복구·영구 삭제는 `[설계 필요]`(정할 것 5).

### PUT · DELETE /v2/documents/{id}/star — 즐겨찾기

- 성공 `204`. 볼 수 있는 문서만.

## 상태 바꾸기

모두 `POST`, 본문 `{ version }`(반려는 `reason` 추가), 성공 `200`: `Document`. 같은 트랜잭션에서 상태 이력 추가, 알림, Outbox `document.document.changed`(`status_changed`)를 기록한다. `kind=general`만 해당한다.

| 경로 | 바뀌는 상태 | 누가 | 알림 |
|---|---|---|---|
| `/request-review` | `draft`·`rejected` → `review` | 자기 부서 직원·팀장 | 리뷰어(없으면 부서 팀장 전원)에게 `review-request` |
| `/approve` | `review` → `confirmed` | 자기 부서 팀장(본인 문서 포함) | 작성자·참조자에게 `approve` |
| `/reject` | `review` → `rejected` | 자기 부서 팀장. `reason` 필수(1~2000자) | 작성자·참조자에게 `reject` |

- 지금 상태에서 할 수 없으면 `409 INVALID_TRANSITION`.
- 승인하면 `confirmed_by`·`confirmed_at`을 기록한다. 팀장이 본인 문서를 승인하면 이력의 `actor`가 작성자와 같다. `확정`
- 반려하면 사유를 문서(`rejection_reason`), 이력, 댓글(`comment_type: 'rejection'`)에 남긴다. 다시 검토를 요청하면 `rejection_reason`을 비운다. `확정`
- 정형 문서는 생성 때 바로 `confirmed`이고 상태 버튼이 없다. `확정`

> **이유**
> - 기획서가 2026-12 화면 기준으로 4단계(작성 → 검토 → 확정, 검토 중 반려 → 반려)를 확정했다. 이전 초안의 5단계와 `complete`·`submit`·`start-review`는 지웠다.
> - 리뷰어는 "검토를 부탁받는 사람"이고 팀장 직급만 될 수 있다(2026-12-14 팀 결정). 승인 권한도 같은 부서 팀장에게만 있으므로(기획서 `확정`), 검토를 부탁받은 사람이 곧바로 승인·반려할 수 있다.
> - 알림은 받는 사람의 알림 설정(`review`)이 꺼져 있으면 만들지 않는다.

### GET /v2/documents/{id}/history

- 성공 `200`: `{ items: { from_status: DocumentStatus | null, to_status, actor: UserRef, reason: string | null, created_at }[], next_cursor }`
- 정형 문서는 생성 기록 하나(`from_status: null` → `confirmed`)가 있다.

## 댓글

```ts
type Comment = {
  id: string; document_id: string;
  author: UserRef;
  author_role: 'author' | 'reviewer' | 'cc' | null;   // 그 문서에서의 역할(작성자·리뷰어·참조자)
  text: string;                    // 1~4000자
  parent_id: string | null;         // 최상위 댓글만 가리킨다(답글은 한 단계)
  comment_type: 'general' | 'rejection';
  edited_at: string | null;
  created_at: string;
};
```

- `GET /v2/documents/{id}/comments` → `{ items: Comment[], next_cursor }`
- `POST /v2/documents/{id}/comments` `{ text, parent_id? }` → `201 Comment`. 작성자·리뷰어·참조자에게 `comment` 알림(설정 `comments`)
- `PATCH /v2/comments/{comment_id}` `{ text }` → `200` (본인만, `edited_at` 기록)
- `DELETE /v2/comments/{comment_id}` → `204` (본인만, 반려 댓글은 지울 수 없음)
- 답글은 **문서 작성자만**, 최상위 댓글마다 **하나만** 단다. 작성자가 아니면 `403 FORBIDDEN`, 이미 달았으면 `409 REPLY_LIMIT`. `기존`(화면: "작성자만 댓글당 답글 하나를 남길 수 있어요")

> **이유:** 반려 사유를 댓글 목록에 `rejection`으로 함께 보여 준다. 사용자는 "왜 반려됐는지"를 대화 흐름 안에서 본다. 지금 화면도 이렇게 그린다.

## 템플릿·블록 라이브러리

```ts
type LibraryItem = {
  id: string;
  item_type: 'template' | 'block';
  name: string;                    // 1~120자
  description: string;             // 0~1000자
  scope: 'common' | 'service' | 'lab' | 'personal';   // 화면: 공통·서비스팀·LAB팀·개인
  category_label: string;           // 분류·블록 그룹
  content_blocks: Block[];
  readonly: boolean;               // Papers 기본 양식
  author: UserRef | null;
  favorite: boolean;               // 내가 즐겨찾기했는지
  version: number;
  updated_at: string;
};
```

- `GET /v2/library-items?item_type=&scope=&favorite=&q=` → `{ items: LibraryItem[] }` (`content_blocks` 빼고). 보이는 것: 공통 + 내 부서 + 내 개인 양식
- `GET /v2/library-items/{id}` → `LibraryItem`
- `POST /v2/library-items` `{ item_type, name, description?, scope, category_label, content_blocks }` → `201`. `scope`는 `personal` 또는 내 부서만
- `PATCH /v2/library-items/{id}` `{ ..., version }` → `200`. 기본 양식(`readonly`)은 `403`
- `DELETE /v2/library-items/{id}` → `204`. 목록에서 숨기기만 하고 내용은 남긴다. 이미 쓴 문서 본문은 바뀌지 않는다. 만든 사람만 지울 수 있고 기본 양식(`readonly`)은 `403`. `확정`(2026-12-14 팀 결정)
- `PUT` · `DELETE /v2/library-items/{id}/favorite` → `204`
- `POST /v2/library-items/{id}/uses` `{ department_key }` → `204`. 에디터에 넣을 때 화면이 부른다
- `GET /v2/me/library/recent?item_type=&department_key=` → `{ items: LibraryItem[] }` (최근 순, 사용자·부서·종류마다 최대 50건)

> **이유**
> - 템플릿과 블록은 같은 라이브러리 화면(분류·즐겨찾기·검색)을 쓴다. API도 하나로 두고 `item_type`으로 나눈다.
> - 지울 때 행을 남기는 이유: 그 양식으로 만든 문서가 `template_id`로 가리키고 있다.

## 알림

```ts
type Notification = {
  id: string;
  type: 'review-request' | 'approve' | 'reject' | 'comment';   // 지금 화면 코드 값 그대로(공통 규칙 2장 예외)
  document: { id: string; title: string };   // 제목은 알림을 만든 때 값
  read: boolean;
  created_at: string;
};
```

- `GET /v2/notifications?unread=true&cursor=&limit=` → `{ items: Notification[], next_cursor, unread_count }`
- `POST /v2/notifications/{id}/read` → `204`, `POST /v2/notifications/read-all` → `204`
- 알림은 Document 안의 일(상태 변경·댓글)로만 생긴다. 이메일·푸시는 없다. `기획`

## 최근 활동과 보고 현황

### GET /v2/activities — 부서 최근 활동

- 쿼리: `department_key`(필수, 자기 부서만), `cursor`, `limit`
- 성공 `200`: `{ items: { type: 'status_changed' | 'comment', document: { id, title }, actor: UserRef, to_status: DocumentStatus | null, comment_excerpt: string | null, created_at }[], next_cursor }` (최근 순)
- 상태 이력과 댓글에서 만든다. 볼 수 없는 문서의 활동은 빠진다. `제안`

### GET /v2/reports/summary — 확정 보고 현황 (관리자)

- 성공 `200`: `{ by_kind: { kind: DocumentKind, count: number }[], this_week: number, latest: DocumentSummary | null, latest_lab_report: { id, title, report_data: ReportData } | null }`
- 관리자만. 확정 문서만 센다. `제안`

> **이유:** 홈의 "최근 활동"과 관리자 홈의 통계는 지금 화면이 문서 전체를 받아 브라우저에서 계산한다. 목록 API는 페이지로 끊어 주므로 같은 계산을 할 수 없다. 서버가 한 번에 계산해 준다.

## 캘린더

일정의 공개 범위는 **캘린더 종류**가 정한다. 일정마다 따로 고르지 않는다. `확정`(2026-12-14 팀 결정)

| 종류 | 누가 보나 | 만드는 방법 |
|---|---|---|
| 팀 캘린더 `team` | 그 부서의 직원·팀장 모두. 빼고 볼 수 없다 | 부서마다 하나를 서버가 만든다. 같은 부서에 팀 캘린더를 더 만들 수 있다 |
| 개인 캘린더 `personal` | 만든 사람만. 팀장·관리자도 볼 수 없다 | 사용자마다 하나를 서버가 만든다. 더 만들 수 있다 |

```ts
type CalendarScope = 'team' | 'personal';
type Calendar = {
  id: string; name: string; color: string;
  scope: CalendarScope;
  department_key: 'service' | 'lab' | null;   // team이면 부서, personal이면 null
  owner: UserRef;                            // team이면 만든 사람
  built_in: boolean;                          // 서버가 만든 기본 캘린더(지울 수 없다)
};

type CalendarEvent = {
  id: string; calendar_id: string;
  scope: CalendarScope;                      // 캘린더에서 따라온 값(읽기 전용)
  title: string;                             // 1~300자
  start_at: string; end_at: string; all_day: boolean;
  kind: 'report' | 'review' | 'general';     // 주간 보고 · 검토 마감 · 일반 일정
  document_id: string | null;
  description: string | null; location: string | null; meeting_url: string | null;
  facility: { id: string; name: string } | null;
  attendees: { email: string; user_id: string | null; response: 'accepted' | 'declined' | 'tentative' | null }[];
  series: { series_id: string; repeat_rule: 'daily' | 'weekly' | 'monthly'; repeat_count: number } | null;
  author: UserRef;
  version: number;
};
```

- `GET /v2/calendars` → `{ items: Calendar[] }` — 내 부서의 팀 캘린더 + 내 개인 캘린더
- `POST /v2/calendars` `{ name, color, scope }` → `201`. `scope=team`이면 내 부서 캘린더가 된다(관리자는 `403 FORBIDDEN`)
- `PATCH /v2/calendars/{id}` `{ name?, color? }` → `200`. **`scope`는 바꿀 수 없다.** 보내면 `400 INVALID_INPUT`
- `DELETE /v2/calendars/{id}` → `204`. 기본 캘린더는 `409 CALENDAR_BUILT_IN`, 일정이 남아 있으면 `409 CALENDAR_NOT_EMPTY`
- `GET /v2/calendar-events?from=&to=&calendar_ids=` → `{ items: CalendarEvent[] }` (기간 최대 62일). 볼 수 없는 캘린더 ID는 결과에서 빠진다
- `POST /v2/calendar-events` `{ calendar_id, title, start_at, end_at, all_day, kind, ..., repeat?: { rule, count } }` → `201 { items: CalendarEvent[] }`. 반복이면 같은 `series_id`로 횟수만큼 만든다(1~52). 요청에 `scope`·`visibility`를 받지 않는다
- `PATCH /v2/calendar-events/{id}?apply=this|series` `{ ..., version }` → `200`. `calendar_id`를 바꾸면 공개 범위도 새 캘린더를 따른다
- `DELETE /v2/calendar-events/{id}?apply=this|series` → `204`
- `GET /v2/facilities` → `{ items: { id, name }[] }`
- `GET /v2/calendar-events`에 `attendee_email` 쿼리를 더하면 그 사람이 참석자로 적힌 일정 중 **내가 볼 수 있는 것만** 준다(구성원 일정 보기).
- 구성원 일정 즐겨찾기: `GET /v2/me/calendar-member-favorites` → `{ items: { email, created_at }[] }`, `PUT` · `DELETE /v2/me/calendar-member-favorites/{email}` → `204`. 본인 것만. `제안`
- 설비 시간이 겹치면(반복 일정의 각 회차 포함) `409 FACILITY_BUSY`. 응답에는 겹치는 시간만 주고 상대 일정의 제목·캘린더는 주지 않는다. `확정`(설비 겹침 금지)
- `end_at < start_at`이면 `400 INVALID_INPUT`.
- 볼 수 없는 일정·캘린더는 `404 EVENT_NOT_FOUND`·`404 CALENDAR_NOT_FOUND`(있다는 것도 숨긴다).
- 참석자는 기록일 뿐 공개 범위를 넓히지 않는다. 개인 일정에 다른 사람 이메일을 적어도 그 사람에게 보이지 않는다. 초대 메일은 없다. `확정`(2026-12-14 팀 결정)

> **이유**
> - **공개 범위를 캘린더에 묶는 이유:** 이전 화면은 "팀 일정" 유형을 "내 일정" 캘린더에 두고 일정마다 공개 범위를 다시 고르게 해서, 같은 팀 일정이 팀원에게 보이기도 하고 안 보이기도 했다. 팀 캘린더는 무조건 팀 공유, 개인 캘린더는 무조건 본인만으로 두면 한 가지 규칙으로 설명된다.
> - **`scope`를 바꿀 수 없는 이유:** 개인 캘린더를 팀 캘린더로 바꾸면 이미 적어 둔 개인 일정이 한꺼번에 팀에 공개된다. 반대도 마찬가지다. 범위를 바꾸려면 일정을 다른 캘린더로 옮긴다.
> - **팀장도 개인 일정을 못 보는 이유:** "개인 일정은 절대 공유하지 않는다"가 결정이다. 관리 권한으로 예외를 두지 않는다.
> - **설비 겹침 응답에서 상대 일정을 숨기는 이유:** 다른 사람의 개인 일정이 설비를 잡았을 수 있다. 제목을 돌려주면 개인 일정이 새어 나간다.
> - **유형 `general`:** 화면의 "팀 일정" 유형을 "일반 일정"으로 바꿨다. 캘린더 이름 "팀 일정"과 겹쳐 공개 범위로 오해했기 때문이다. 화면 코드 안의 키는 아직 `team`이며 API를 붙일 때 `general`로 바꾼다.

## 업무 노트 체크리스트

- `GET /v2/me/checklists/{note_slug}` → `{ note_slug, items: { item_key, checked, updated_at }[] }`
- `PUT /v2/me/checklists/{note_slug}/items/{item_key}` `{ checked: boolean }` → `204`
- `note_slug`: `weekly-report`·`review-ready`·`model-comparison`·`reading-reports`. 노트 본문은 화면에 고정되어 있고 체크 상태만 저장한다. `확정`
- `item_key` 형식은 `[설계 필요]`(기본안: 노트 안 항목 순번 문자열).

## 대시보드

대시보드 숫자는 LMS 메시지로 받은 사본과 집계 테이블에서 읽는다(CQRS 2단계). LMS를 부르지 않는다. `확정`

- 공통 쿼리: `period` = `d7` · `d30`(기본) · `term`. 응답에 `period: { kind, from, to }`와 `refreshed_at`(그 기간의 마지막 집계 갱신 시각)을 넣는다. `확정`
- 집계는 **매일 09:00(KST)에 전날까지**의 데이터로 다시 한다. 늦게 도착한 이벤트가 이미 집계한 기간에 들어가면 다음 집계에서 그 기간을 다시 계산한다. `확정`(2026-12-15 사용자 결정)
- `d7`·`d30`은 전날로 끝나는 최근 7일·30일이다. `term`의 범위(학기 시작·끝)는 설정으로 두며 값은 `[설계 필요]`.
- **영상 30초 구간 판정:** 일시 정지를 뺀 그 구간의 재생 시간이 구간 길이 이상이면 "본 것", 모자라면 "이탈"이다. 배속을 반영한 영상 시간으로 센다(30초 구간을 2배속으로 15초에 다 보면 본 것). `확정`(2026-12-15 사용자 결정) 같은 구간을 다시 보거나 건너뛴 시간의 중복 처리는 `[설계 필요]`.

> **이유**
> - 기획서는 "기간 필터"를 두고, 지금 강좌 로그 화면은 "최근 30일 · 매일 09:00 집계"를 보여 준다. 기간을 정해진 몇 가지로 두면 매일 미리 집계해 둘 수 있다. 임의 날짜 범위를 받으면 볼 때마다 사본 전체를 다시 계산해야 한다.
> - `refreshed_at`으로 "언제 기준 숫자인지"를 보여 준다. 화면의 "매일 09:00 집계" 표시와 이벤트 지연을 설명한다.

### GET /v2/dashboards/learning — 학습 로그 대시보드

- 쿼리: `period`, `user_id`
- 성공 `200`
  ```ts
  {
    period; refreshed_at;
    totals: { logs: number; learners: number; video_views: number; quiz_attempts: number };
    learners: { user_id, name, consent_granted: boolean, events: number, video_views: number,
                quiz_attempts: number, average_score: number | null,
                progress: { track_id, title, progress: number, completed: boolean }[] }[];
    tracks: { track_id, title, learners: number, completed: number, average_progress: number }[];
    last_event_at: string | null;      // 사본에 들어온 마지막 로그 시각
  }
  ```
- 로그가 없으면 빈 배열과 `last_event_at: null`. 화면은 빈 상태를 보여 주고 버튼 3개를 막는다. `확정`
- 계산 기준은 [LMS 명세의 완강과 진도 계산](lms.md)을 따른다.

### GET /v2/dashboards/learning/logs — 학습 로그 목록

- 쿼리: `from`, `to`(UTC 시각), `user_id`, `event_name`, `cursor`, `limit`
- 성공 `200`: `{ items: LearningLog[], next_cursor }` (필수 10개 항목 + `content_type`·`track_id`)

### GET /v2/dashboards/courses — 강좌 로그 목록

- 쿼리: `period`, `category_id`, `q`
- 성공 `200`
  ```ts
  { period; refreshed_at;
    items: { track_id, title, category_id, category_name, difficulty,
             started: number, completed: number, completion_rate: number,
             rating_average: number | null, review_count: number, positive_review_share: number | null,
             signals: number }[];          // 기준을 넘은 신호 수
    base: { overall: number; by_category: { category_id, completion_rate: number }[] } }   // 완강률 비교 기준
  ```

### GET /v2/dashboards/courses/{track_id} — 과목 분석 상세

- 쿼리: `period`
- 성공 `200`: `CourseAnalysis`. 화면의 `CourseLog` 타입(`features/course-logs/types.ts`, PR #83의 섹션 구조)과 같은 모양이다.
  ```ts
  type CourseAnalysis = {
    period; refreshed_at;
    track: { track_id, title, category_id, category_name, difficulty, instructor_name: string | null };
    started: number; completed: number;
    sections: { section_id, title, content_ids: string[] }[];      // 학습 순서
    contents: { content_id, content_type: 'video' | 'quiz', title, duration_sec: number | null,
                started: number, finished: number }[];           // 영상: 시작·90% 시청, 퀴즈: 시작·제출
    watch_bins: { content_id, bin_start_sec: number, bin_len_sec: number,
                 viewers: number, leaves: number, rewinds: number }[];   // 영상 30초 구간
    questions: { question_id, content_id, position, prompt, choices: string[], correct_choice_index,
                 responses: number, correct: number, unanswered: number, picks: number[],
                 concept: { content_id, start_sec, end_sec, label } | null }[];
    reviews: { review_id, rating, text, completed: boolean, date,
               sentiment: 'positive' | 'negative' | 'neutral' | null,
               mentions: { aspect_key, polarity, keyword, content_id: string | null }[] }[];
    aspects: { aspect_key, label, positive: number, negative: number,
               avg_rating_positive: number | null, avg_rating_negative: number | null,
               negative_completed: number, negative_not_completed: number }[];   // 항목별 후기 반응
    base: { label: string; completion_rate: number };   // 같은 분류 평균 또는 전체 평균
  };
  ```
- `reviews[].completed`는 수강평을 처음 쓴 순간의 완강 여부(`completed_at_review`, LMS가 보냄)다. 나중에 완강해도 바뀌지 않는다. `확정`(2026-12-15 사용자 결정)
- 신호 판정·개선 포인트 문장 템플릿은 화면과 보고서 생성이 같은 계산 코드(`packages/`로 옮김)를 쓴다. `확정`
- 강사 이름(`instructor_name`)은 강좌 정보의 일부로 준다. LMS 기준 정보 메시지로 받은 강좌 사본에서 읽고, 과목 분석 리포트에는 만든 때의 값을 고정한다. 원본에 없으면 `null`. `확정`(2026-12-15 사용자 결정)

> **이유**
> - 화면이 이미 이 모양으로 만들어져 있어서 API가 같은 모양을 주면 더미 데이터를 API 호출로 바꾸기만 하면 된다.
> - 이전 초안에서 `[설계 필요]`로 비워 둔 항목별 반응(`mentions`)과 문항↔영상 구간(`concept`)은 이제 LMS 원본(수강평 감정 분석, 문항↔영상 구간 연결)이 기준 정보·수강평 메시지로 와서 채운다.

### 개선 기록

```ts
type Improvement = {
  id: string; track_id: string; content_id: string | null; segment_id: string | null;
  record_date: string;              // YYYY-MM-DD
  action: string;                  // 1~2000자
  status: 'done' | 'planned';      // 화면: 완료·예정
  source_insight_title: string | null;   // "개선 기록에 추가"로 만들 때 인사이트 제목
  effects: { label: string; before: number; after: number; unit: string }[];
  author: UserRef;
  updated_at: string;
};
```

- `GET /v2/tracks/{track_id}/improvements` → `{ items: Improvement[] }`
- `POST /v2/tracks/{track_id}/improvements` → `201`
- `PATCH /v2/improvements/{id}` `{ ..., effects? }` → `200` (`effects`는 통째로 바꾼다)

## 정형 보고서

네 종류 모두 생성 즉시 `confirmed`로 저장되고 수정할 수 없다. 우측 하단 "칸반에 등록했어요" 토스트는 응답의 문서 ID로 띄운다. `확정`

| 종류 | 만드는 방법 | 제목 |
|---|---|---|
| `lms_summary` | `POST /v2/reports/learning-summary` 한 번에 | `학습 로그 통합본 — YYYY.MM.DD` |
| `lms_parent` | `POST /v2/reports/parent` 한 번에 | `○○ 학습 리포트 — YYYY.MM.DD` |
| `lms_course` | 초안(`PUT /v2/course-report-drafts`) → 문서로 만들기 | `과목 분석 리포트 — ○○ (YYYY.MM.DD)` |
| `lab_report` | AI Lab 보고서 요청 → 이벤트로 Document가 만듦 | `AI LAB 모델 비교 — YYYY.MM.DD`, `AI LAB ○○ 평가 — YYYY.MM.DD` (`기존` 화면) |

### POST /v2/reports/learning-summary — 통합본

- 헤더: `Idempotency-Key`
- 보내는 값: `{ period, user_ids?: string[] }`
- 성공 `201`: `Document`
- 실패: `409 NO_LOGS` — 기간 안에 학습 로그가 없음 `확정`

### POST /v2/reports/parent — 학부모용

- 헤더: `Idempotency-Key`
- 보내는 값: `{ period, user_id }`
- 성공 `201`: `Document`. 동의가 없는 학습자도 문서는 만든다(전송만 막는다). `확정`

```ts
type LearningSummaryData = {          // lms_summary
  generated_at: string; period: { kind; from; to };
  totals: { logs: number; learners: number; video_views: number; quiz_attempts: number };
  learners: { user_id: string; name: string; events: number; video_views: number;
              quiz_attempts: number; average_score: number | null }[];
  tracks: { track_id: string; title: string; learners: number; completed: number; average_progress: number }[];
};

type ParentReportData = {             // lms_parent
  generated_at: string; period: { kind; from; to };
  learner: { user_id: string; name: string };
  tracks: { track_id: string; title: string; progress: number; completed: boolean }[];
  quizzes: { content_id: string; title: string; track_title: string; section_title: string;
             attempts: number; best_score: number; last_score: number; last_submitted_at: string }[];
  average_score: number | null;        // 기간 안 퀴즈별 마지막 점수의 평균
  summary: string;                    // 한 줄 요약
  text_source: 'model' | 'template';
};
```

> **이유**
> - 통합본·학부모용은 기획서가 미리보기 단계 없이 "문서 만들기"로 바로 만든다. 미리보기 초안은 `lms_course`만 쓴다. 두 번 눌러도 하나만 생기게 멱등 키를 받는다.
> - 통합본에 보호자 이메일을, 학부모용에 로그 원본 필드(`log_id`, `device_os` 등)를 넣지 않는 것은 기획서 규칙이다. 자리를 두지 않아 실수로 들어갈 수 없게 한다.
> - 평균 점수를 "마지막 점수의 평균"으로 두면 처음 틀린 점수가 계속 끌어내리지 않는다. 최고 점수와 응시 횟수는 따로 보여 준다.

### PUT /v2/course-report-drafts — 과목 분석 초안 열기

- 보내는 값: `{ track_id, period }`
- 성공: 새로 만들면 `201`, 재사용하면 `200`. `{ draft_id, title, report_data: CourseReportData, generator_model, sentence_generated_at, expires_at }`
- 같은 사용자·강좌·기간이고 집계 갱신 시각이 같으면 저장된 초안을 그대로 준다. 갱신 시각이 바뀌었으면 초안을 새로 만든다. `확정`
- 근거·제안 문장은 LLM 게이트웨이의 `papers-report-generator`로 만든다(시간 제한 30초). 실패하면 템플릿 문장으로 채우고 `report_data.text_source: 'template'`을 남긴다. `확정`(생성기), 대체 문장은 `확정`
- 초안은 만든 지 24시간 뒤 지운다. `확정`
- 실패: `403 FORBIDDEN`(서비스팀이 아님), `404 TRACK_NOT_FOUND`

### POST /v2/course-report-drafts/{draft_id}/document — 문서로 만들기

- 성공 `201`: `Document`. 초안의 `report_data`를 그대로 옮기고, 같은 트랜잭션에서 초안을 지우고 어느 초안에서 만들었는지 문서에 남긴다. `확정`(인프라 아키텍처: 초안을 그대로 확정)
- 같은 `draft_id`로 다시 오면 처음 만든 문서를 `200`으로 돌려준다.
- 실패: `410 DRAFT_EXPIRED`(24시간 지남), `404 DRAFT_NOT_FOUND`(다른 사람 초안)

> **이유**
> - **초안을 저장해 두는 이유:** 미리보기 창을 닫았다 다시 열 때마다 문장을 새로 만들면 GPU 비용이 들고, 본 것과 저장되는 것이 달라질 수 있다. 같은 조건이면 재사용한다(인프라 아키텍처 `확정`).
> - **`PUT`인 이유:** "이 조건의 초안을 달라"는 요청이라 여러 번 보내도 같은 초안이 나온다.
> - **초안 ID가 멱등 키인 이유:** "문서로 만들기"를 두 번 눌러도 초안 하나에서 문서는 하나만 생긴다.

### GET /v2/lab-reports/{request_id} — AI Lab 보고서 생성 확인

- 성공 `200`
  ```ts
  {
    request_id: string;
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
    document_id: string | null;      // completed일 때
    attempt_count: number;
    last_error_code: string | null;  // failed일 때
  }
  ```
  - `pending`: Document가 아직 요청 이벤트를 받지 못함(행 없음). 처리 중으로 본다
  - `failed`: 화면은 "다시 시도"(AI Lab `POST /v1/runs/{run_id}/reports/{request_id}/retry`)와 "취소"를 보여 준다
  - `확정`(2026-12-15 사용자 결정)
- 화면은 AI Lab `POST /v1/runs/{run_id}/reports`가 준 `request_id`로 1초 간격, 최대 30초 확인한다. 30초가 지나면 "보고서를 만드는 중이에요. 칸반에서 확인해 주세요"를 보여 준다. `확정`
- 문서는 `ailab.report.requested`를 받아 `request_id`당 하나만 만든다. `확정`(인프라 아키텍처)
- LAB팀이 아니면 `403 FORBIDDEN`.

### POST /v2/lab-reports/{request_id}/cancel — 보고서 생성 취소

- 요청자 본인만. 성공 `200`: 위와 같은 모양(`status: 'cancelled'`)
- `completed`면 `409 REPORT_ALREADY_CREATED`. 이벤트가 아직 안 왔으면(`pending`) `cancelled` 행을 먼저 만들어 나중에 온 이벤트도 무시한다
- 실패한 보고서를 포기하고 새 실행을 시작하려 할 때 쓴다(AI Lab은 보고서가 처리 중·실패면 새 실행을 막는다). `확정`(2026-12-15 사용자 결정)

### POST /internal/v2/lab-reports/status — 생성 상태 묶음 확인

- 누가: AI Lab(새 실행을 시작하기 전)
- 보내는 값: `{ request_ids: string[] }` (최대 4개)
- 성공 `200`: `{ items: { request_id, status }[] }`. 행이 없으면 `pending`

> **이유:** 보고서 데이터는 이벤트로 오므로 요청 직후에는 문서가 아직 없을 수 있다. 문서를 실제로 만드는 Document가 생성 상태를 가지면 AI Lab이 문서 ID나 상태를 복제하지 않아도 된다. 모르는 `request_id`도 `pending`으로 답한다(이벤트가 아직 안 왔을 수 있다). 실패한 보고서가 남은 채 새 실행이 이전 실행을 지우면 보고서 데이터가 사라지므로, 처리 중·실패 요청이 있으면 새 실행을 막는다.

## 내보내기

### POST /v2/exports

- 헤더: `Idempotency-Key`
- 보내는 값: `{ type: 'document_pdf'; document_id } | { type: 'learning_log_csv'; from; to; user_id? }`
- 성공 `202`: `ExportJob`. Outbox 대신 직통 큐로 `document.export.requested`를 보낸다.

### GET /v2/exports/{id}

```ts
type ExportJob = {
  id: string; type: 'document_pdf' | 'learning_log_csv';
  status: 'requested' | 'running' | 'completed' | 'failed';
  file_name: string;                  // learning_logs_YYYYMMDD_HHmm.csv 등
  download_url: string | null;        // completed일 때만. 짧게 유효한 S3 서명 URL
  download_url_expires_at: string | null;
  error_code: string | null;
  created_at: string; completed_at: string | null;
};
```

- 화면은 2초 간격으로 상태를 확인한다. `확정`
- CSV 열 순서·인코딩(UTF-8 BOM)·파일명은 기획서 기본값을 따른다. `기획`

> **이유:** PDF 렌더링이 무거워 `doc_export` 워커로 분리했다(SPEC). 요청은 바로 `202`로 받고 결과는 상태 조회로 받는다. 다운로드는 권한 확인 뒤 짧게 유효한 서명 URL로만 준다.

## 학부모 메일

대상은 `lms_parent` 문서다. 서비스팀 직원·팀장만 쓴다.

### GET /v2/documents/{id}/mail-preview — 발송 확인 창

- 성공 `200`: `{ document_title, learner: { user_id, name }, recipient_email, consent: { granted, updated_at } }`
- 값은 Document의 학습자·동의 사본에서 읽는다(LMS를 부르지 않는다). `확정`(인프라 아키텍처)

### POST /v2/documents/{id}/mail-requests — 발송 요청

- 헤더: `Idempotency-Key`
- 보내는 값: `{ mode: 'manual' } | { mode: 'scheduled', scheduled_at: string }`
- 성공 `202`: `MailRequest`. 수신자는 요청 시점 사본의 보호자 이메일로 고정한다(요청에서 받지 않는다). `확정`
- 사본의 동의가 없으면 `409 CONSENT_REQUIRED` — "동의가 없어 보낼 수 없어요" `확정`
- 예약 시각: 지금부터 10분 뒤 ~ 30일 안, 5분 단위. 벗어나면 `400 INVALID_SCHEDULE` `확정`
- 같은 문서에 끝나지 않은 요청(`requested`·`scheduled`·`checking_consent`·`sending`·`deferred`)이 있으면 `409 MAIL_ALREADY_PENDING` `확정`

```ts
type MailRequest = {
  id: string; document_id: string; learner_user_id: string;
  mode: 'manual' | 'scheduled'; scheduled_at: string | null;
  status: 'requested' | 'scheduled' | 'checking_consent' | 'sending' | 'sent'
        | 'blocked_no_consent' | 'deferred' | 'failed' | 'result_unknown';
  delivery_status: 'unknown' | 'delivered' | 'bounced';   // sent 뒤 실제 도착·반송
  recipient_email_masked: string;
  requested_by: UserRef; created_at: string; completed_at: string | null;
  attempts: { attempt_no: number; consent_result: 'granted' | 'denied' | 'unavailable';
              error_code: string | null; attempted_at: string }[];   // 상세 조회에서만
};
```

### GET /v2/mail-requests · GET /v2/mail-requests/{id}

- 목록 쿼리: `document_id`, `learner_user_id`, `status`, `cursor`, `limit`

> **이유**
> - **요청 때 사본으로, 발송 직전 원본으로 확인한다:** 요청 때 사본으로 확인하면 사용자가 바로 결과를 안다. 예약 발송은 그사이 동의가 바뀔 수 있어서 발송 직전에 LMS 원본으로 다시 확인한다(기획서 `확정`).
> - **확인 불가는 `deferred`:** LMS가 잠시 멈췄다고 "동의 없음"으로 처리하면 안 된다(기획서 `확정`). 제한된 횟수만 다시 시도하고 넘으면 `failed`.
> - **시도마다 기록하는 이유:** 동의 결과·실패 코드·SES 메시지 ID를 시도 단위로 남겨야 "왜 안 갔는지"를 설명할 수 있다.
> - **`sent`와 `delivery_status`를 나누는 이유:** SES가 접수한 것과 학부모 메일함에 도착한 것은 다르다. 접수만으로 "보냈어요"라고 단정하지 않는다.
> - **`result_unknown`을 자동으로 다시 보내지 않는 이유:** 실제로는 이미 갔을 수 있다. 학부모 메일은 두 번 가면 되돌릴 수 없다. `확정`(2026-12-15 사용자 결정)

## 내부 API (오목이용)

### GET /internal/v2/documents/{id}/index-content

- 성공 `200`: `{ id, version, department_key, kind, status, title, text, updated_at, deleted: boolean }`
  - `text`는 블록 본문이나 보고서 데이터를 평문으로 바꾼 것

### GET /internal/v2/documents — 재색인용 전체 목록

- 쿼리: `updated_after`, `include_deleted`(기본 `true`), `cursor`, `limit`(최대 500)
- 성공 `200`: `{ items: { id, version, department_key, status, updated_at, deleted }[], next_cursor }`

### POST /internal/v2/documents/readable — 권한 확인

- 보내는 값: `{ user: { id, role, department_key }, document_ids: string[] }` (최대 50개)
- 성공 `200`: `{ readable: { id: string; title: string; version: number }[] }`

> **이유:** 오목이 답변 근거는 질문자의 문서 조회 권한과 같다(기획서 `확정`). 권한 규칙을 Document 한 곳에 두고, 오목이는 후보를 이 API로 거른다. 제목을 함께 주는 이유: 오목이가 답변 근거에 문서 제목을 보여 줄 때 권한 확인과 제목을 한 번에 받는다.

## doc_export 워커

- API는 없다. `document.export.requested`, `document.mail.requested`를 소비한다.
- `document` 스키마의 내보내기 작업·메일 요청·발송 시도 기록을 직접 갱신한다. Inbox 소비자 이름은 `DocExport_Worker`. `확정`(인프라 아키텍처)
- 메일: 1분마다 예약 시각이 된 요청을 선점(잠금·선점 토큰·만료)한다 → `checking_consent` → LMS `/internal/v1/learners/{user_id}/guardian-consent`로 확인 → 동의 없으면 `blocked_no_consent` → 있으면 `sending` → SES → `sent`(SES 접수). 확인 불가·일시 오류는 `deferred`로 두고 다시 시도한다. SES 결과를 알 수 없으면 `result_unknown`으로 두고 자동으로 다시 보내지 않는다. `확정`(2026-12-15 사용자 결정) 재시도 횟수·간격은 `[설계 필요]`.

## 이 서비스가 주고받는 이벤트

| 이벤트 | 방향 |
|---|---|
| `lms.learning_log.recorded`, `lms.learning_detail.recorded`, `lms.review.changed`, `lms.reference.changed` | 받음 (LMS 사본·집계) |
| `ailab.report.requested` | 받음 (`lab_report` 생성) |
| `document.document.changed` | 보냄 → 오목이 |
| `document.export.requested`, `document.mail.requested` | 보냄 → doc_export |

## 정할 것

1. **예약 메일 취소.** 학부모 메일 화면이 아직 없다. 화면을 만들 때 예약 취소 버튼을 둘지 정하고, 두면 `canceled` 상태와 `POST /v2/mail-requests/{id}/cancel`을 더한다. (풀스택)
2. **예약 메일 실패 알림.** 알림 종류에 메일 실패가 없다. 발송 이력 화면에서만 볼지, 알림 종류를 더할지. (풀스택)
3. **`term` 기간 범위.** 학기 시작·끝 설정 값(매일 09:00 집계는 확정). (풀스택)
4. **문서 영구 삭제·보존 기간.** 지우기는 논리 삭제이고 복구 화면은 없다(확정). 영구 삭제 시점을 정한다. (풀스택)
5. **메일 결과 수집.** 선점과 `result_unknown`은 확정. SES 도착·반송 알림 수집과 `result_unknown` 확인 절차. [이벤트 명세](events.md)의 같은 항목을 따른다. (풀스택·인프라)
6. **영상 구간 판정 세부.** 다시 보기·건너뛰기로 겹친 재생 시간을 어떻게 셀지. (풀스택·AI)
