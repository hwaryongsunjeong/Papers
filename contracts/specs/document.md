# Document API 명세 (v2)

- 상태: `[설계 필요]` 초안
- 서비스: `apps/document` + 비동기 워커 `doc_export` · 스키마 `document`
- 책임: 일반·정형 문서, 5단계 칸반과 승인, 감사 이력, LMS 사본과 대시보드 집계(CQRS 2단계), 정형 보고서 생성, 내보내기·학부모 메일 요청과 이력 `기획`
- 기준: [공통 규칙](../common-rules.md), [Identity](identity.md), [LMS](lms.md), [이벤트 명세](events.md)

## 한눈에 보기

| 묶음 | 방식 · 경로 | 하는 일 |
|---|---|---|
| 문서 | `GET /v2/documents` | 칸반·보고함 목록 |
| | `POST /v2/documents` | 일반 문서 만들기 |
| | `GET /v2/documents/{id}` | 문서 보기 |
| | `PATCH /v2/documents/{id}` | 일반 문서 고치기 |
| | `DELETE /v2/documents/{id}` | 작성중 일반 문서 지우기 |
| 칸반 | `POST /v2/documents/{id}/complete` · `/submit` · `/start-review` · `/approve` · `/reject` | 상태 바꾸기 |
| | `GET /v2/documents/{id}/history` | 감사 이력 |
| 댓글 | `GET` · `POST /v2/documents/{id}/comments`, `PATCH` · `DELETE /v2/comments/{commentId}` | 댓글 |
| 템플릿 | `GET /v2/templates`, `GET /v2/templates/{id}`, `POST` · `PATCH` · `DELETE` | 템플릿 |
| 대시보드 | `GET /v2/dashboards/learning` | 학습 로그 대시보드 |
| | `GET /v2/dashboards/learning/logs` | 학습 로그 목록 |
| | `GET /v2/dashboards/courses` | 강좌 로그 목록 |
| | `GET /v2/dashboards/courses/{courseId}` | 과목 분석 상세 |
| | `GET` · `POST /v2/courses/{courseId}/improvements`, `PATCH /v2/improvements/{id}` | 개선 기록 |
| 정형 보고서 | `POST /v2/report-previews` | 보고서 미리보기 만들기 |
| | `POST /v2/reports` | 미리보기를 문서로 확정 |
| 내보내기 | `POST /v2/exports`, `GET /v2/exports/{id}` | PDF·CSV 내보내기 |
| 학부모 메일 | `GET /v2/documents/{id}/mail-preview` | 발송 확인 창 정보 |
| | `POST /v2/documents/{id}/mail-requests` | 수동·예약 발송 요청 |
| | `GET /v2/mail-requests`, `POST /v2/mail-requests/{id}/cancel` | 발송 이력, 예약 취소 |
| 내부 | `GET /internal/v2/documents/{id}/index-content` | 오목이 색인용 본문 |
| | `GET /internal/v2/documents` | 오목이 재색인용 전체 목록 |
| | `POST /internal/v2/documents/readable` | 오목이 답변 근거 권한 확인 |

모든 사용자 API는 쿠키로 Identity `/v2/auth/me`를 확인한 뒤 동작한다(공통 규칙 4장).

## 권한

| 동작 | 직원 `STAFF` | 팀장 `LEAD` | 대표 `CEO` | 표시 |
|---|---|---|---|---|
| 문서 보기 | 자기 부서의 모든 상태 | 자기 부서의 모든 상태 | 모든 부서의 `approved`만 | `기획` |
| 일반 문서 만들기·고치기 | 자기 부서 | 자기 부서 | 불가 | `기획` |
| 작성 완료·제출 | 자기 부서 | 자기 부서 | 불가 | `기획` |
| 검토 시작·승인·반려 | 불가 | 자기 부서(본인 문서 포함) | 불가 | `기획` |
| 대시보드·보고서 생성·학부모 메일·CSV | 서비스팀 | 서비스팀 | 불가 | `기획` |
| 문서 PDF 내보내기 | 볼 수 있는 문서 | 볼 수 있는 문서 | 볼 수 있는 `approved` 문서 | `제안` |
| AI Lab 보고서 생성 | LAB팀 | LAB팀 | 불가 | `기획` |
| 댓글 쓰기 | 자기 부서 | 자기 부서 | 불가(보기만) | `제안` |

볼 수 없는 문서는 `404 DOCUMENT_NOT_FOUND`, 볼 수는 있지만 할 수 없는 동작은 `403 FORBIDDEN`.

> **이유:** 권한표는 기획서 확정 사항이다. 대표가 미승인 문서를 열려고 할 때 `403`이 아니라 `404`를 주는 것은 공통 규칙 4장대로 "그런 문서가 있다"는 것조차 숨기기 위해서다.

## 데이터 모양

```ts
type DocumentKind = 'general' | 'lms_summary' | 'lms_parent' | 'lms_course' | 'lab_report';
type DocumentStatus = 'draft' | 'written' | 'review_requested' | 'in_review' | 'approved';

type DocumentSummary = {
  id: string;
  departmentKey: 'service' | 'lab';
  kind: DocumentKind;
  status: DocumentStatus;
  title: string;
  author: { id: string; name: string };
  updatedAt: string;
  editable: boolean;              // 지금 사용자가 고칠 수 있는지
  actions: DocumentAction[];      // 지금 사용자가 누를 수 있는 상태 버튼
};
type DocumentAction = 'complete' | 'submit' | 'start_review' | 'approve' | 'reject';

type Document = DocumentSummary & {
  body: Block[] | null;           // 일반 문서 본문(블록 에디터 JSON)
  snapshot: ReportSnapshot | null; // 정형 문서의 생성 시점 숫자
  templateId: string | null;
  createdAt: string;
  approvedAt: string | null;
  approvedBy: { id: string; name: string } | null;
  lastRejection: { reason: string; by: { id: string; name: string }; at: string } | null;
  version: number;
};

type ReportSnapshot =
  | { kind: 'lms_summary'; data: LearningSummarySnapshot }
  | { kind: 'lms_parent';  data: ParentReportSnapshot }
  | { kind: 'lms_course';  data: CourseReportSnapshot }   // 화면 courseReportSchema v1
  | { kind: 'lab_report';  data: LabReportSnapshot };     // 화면 labReportSchema v1
```

> **이유**
> - **`editable`·`actions`를 서버가 주는 이유:** "누가 어떤 상태에서 무엇을 누를 수 있나"는 역할·부서·상태·종류·작성자가 얽힌 규칙이다. 화면이 같은 규칙을 다시 구현하면 서버와 어긋난다. 서버가 계산해 주면 화면은 버튼을 보여 주기만 한다. 실제 동작 요청 때 서버가 한 번 더 검사한다.
> - **정형 문서를 `snapshot`(숫자 JSON)으로 저장하는 이유:** 과목 분석 리포트와 AI Lab 보고서는 차트가 들어간 수정 불가 문서다. 그림을 이미지로 굳히지 않고 생성 시점의 숫자를 저장하면, 화면이 대시보드와 같은 차트 부품으로 다시 그린다. 나중에 원본 로그가 늘어도 문서 숫자는 바뀌지 않는다. 지금 화면(`courseReportSchema`, `labReportSchema`)이 이 방식으로 만들어져 있다.
> - **반려 사유를 `lastRejection`으로 두는 이유:** 반려되면 문서가 `draft`로 돌아간다(기획: 검토중 → 작성중). 상태만 보면 반려된 문서인지 알 수 없어서, 마지막 반려 사유를 함께 보여 준다. 전체 기록은 이력 API에 있다.
> - 작성자 이름은 문서에 복사해 두지 않고 응답을 만들 때 Identity 내부 API로 채운다([Identity 내부 API](identity.md)의 이유 참고).

## 문서

### GET /v2/documents — 목록

- 쿼리: `departmentKey`, `status`(여러 개 가능), `kind`, `authorId`, `q`(제목), `sort`(`updatedAt:desc` 기본, `title:asc`), `cursor`, `limit`
- 성공 `200`: `{ items: DocumentSummary[], nextCursor }`
- 서버가 권한에 맞는 문서만 준다. 대표가 `status=draft`를 요청해도 빈 목록이다.

> **이유:** 칸반(부서별 5열)과 대표의 보고함(승인 문서 모음)은 같은 목록에 필터만 다르다. API 하나로 두고 권한 거르기는 서버가 한다. 화면이 거르면 권한 없는 문서가 응답에 실려 온다.

### POST /v2/documents — 일반 문서 만들기

- 보내는 값: `{ title: string, body?: Block[], templateId?: string }`
- 성공 `201`: `Document` (`kind=general`, `status=draft`, 부서는 작성자 부서)
- 실패: `403 FORBIDDEN`(대표)

> **이유:** 부서를 요청에서 받지 않는다. 직원은 자기 부서 문서만 만들 수 있으니 Identity가 알려 준 부서를 쓰면 된다. 받으면 다른 부서 값을 넣는 요청을 따로 막아야 한다.

### GET /v2/documents/{id} — 문서 보기

- 성공 `200`: `Document`

### PATCH /v2/documents/{id} — 일반 문서 고치기

- 보내는 값: `{ title?, body?, version }`
- 조건: `kind=general`, 상태 `draft`·`written`, 자기 부서 `기획`
- 성공 `200`: `Document`
- 실패: `409 VERSION_CONFLICT`, `409 DOCUMENT_LOCKED`("자동 생성 문서는 수정할 수 없어요." 또는 검토 중 문서)

> **이유:** 기획서가 수정 조건(직원·팀장, 자기 부서, 작성중·작성완료, `general`)을 확정했다. 정형 문서는 "자동 생성 문서는 수정할 수 없어요."를 그대로 쓴다.

### DELETE /v2/documents/{id} — 지우기

- 조건: `kind=general`, 상태 `draft`, 작성자 본인 `제안`
- 성공 `204`. 실제로 지우지 않고 `deletedAt`을 기록한다. 이벤트 `document.document.changed`(`deleted`)

> **이유:** 기획서에 삭제가 없지만 화면에는 작성중 문서를 버리는 동작이 필요하다. 범위를 "작성중인 내 일반 문서"로 좁혀 승인 흐름에 들어간 문서가 사라지는 일을 막는다. 삭제 표시만 하는 것은 오목이 색인에서 지우라는 이벤트를 보내고 감사 이력을 남기기 위해서다.

## 칸반 상태 바꾸기

모두 `POST`, 본문 `{ version }`(반려는 `reason` 추가), 성공 `200`: `Document`, 이력 기록과 `document.document.changed` 이벤트가 함께 일어난다. `kind=general`만 해당한다.

| 경로 | 바뀌는 상태 | 누가 |
|---|---|---|
| `/complete` | `draft` → `written` | 자기 부서 직원·팀장 |
| `/submit` | `written` → `review_requested` | 자기 부서 직원·팀장 |
| `/start-review` | `review_requested` → `in_review` | 자기 부서 팀장 |
| `/approve` | `in_review` → `approved` | 자기 부서 팀장(본인 문서 포함) |
| `/reject` | `in_review` → `draft` | 자기 부서 팀장. `reason` 필수 |

- 지금 상태에서 할 수 없으면 `409 INVALID_TRANSITION`.
- 팀장이 본인 문서를 승인하면 이력의 `actorId`가 작성자와 같다. `기획`

> **이유**
> - 기획서가 "검토대기 → 검토중은 팀장이 뷰어를 열면 자동"이라고 정했다. 그래도 `GET`(보기)이 상태를 바꾸면 안 된다. 미리보기 로딩·새로고침·오목이 색인만으로 상태가 바뀌기 때문이다. 그래서 화면이 팀장의 뷰어 진입 때 `/start-review`를 따로 부른다.
> - 반려 사유를 필수로 두는 것은 기획서의 "반려(사유 입력)" 규칙이다.

### GET /v2/documents/{id}/history — 감사 이력

- 성공 `200`: `{ items: { action, actor: { id, name }, fromStatus, toStatus, reason, createdAt }[], nextCursor }`

## 댓글

- `GET /v2/documents/{id}/comments` → `{ items: Comment[], nextCursor }`
- `POST /v2/documents/{id}/comments` `{ text, replyTo? }` → `201 Comment`
- `PATCH /v2/comments/{commentId}` `{ text, version }` → `200` (본인만)
- `DELETE /v2/comments/{commentId}` → `204` (본인만)
- `Comment = { id, documentId, author: { id, name, role }, text, replyTo, kind: 'comment' | 'rejection', createdAt, updatedAt, version }`

> **이유:** 반려 사유도 댓글 목록에 `kind: 'rejection'`으로 함께 보여 준다. 지금 화면이 이렇게 그리고 있고, 사용자는 "왜 반려됐는지"를 대화 흐름 안에서 본다.

## 템플릿

- `GET /v2/templates?departmentKey=` → `{ items: TemplateSummary[] }` (기본 템플릿 + 부서 템플릿)
- `GET /v2/templates/{id}` → `Template`(`blocks` 포함)
- `POST` · `PATCH` · `DELETE /v2/templates/{id}` — 부서 직원·팀장이 부서 템플릿을 관리한다. 기본 템플릿은 고칠 수 없다(`403`).

> **이유:** 기본 템플릿은 시드로 들어가고 모든 부서가 같이 쓴다. 한 부서가 고치면 다른 부서 문서 양식이 바뀌므로 막는다.

## 대시보드

대시보드 숫자는 LMS 이벤트로 받은 사본과 집계 테이블에서 계산한다(CQRS 2단계). LMS를 실시간으로 부르지 않는다. `기획`

공통 쿼리: `from`, `to`(`YYYY-MM-DD`, KST 기준, 끝 날짜 포함). 기본값은 오늘까지 30일.

> **이유:** 대시보드를 열 때마다 LMS에 묻으면 LMS가 느리거나 멈췄을 때 Papers 화면도 멈춘다. 사본에서 읽으면 서비스가 서로 독립적으로 동작한다. 대신 이벤트 지연만큼 숫자가 늦을 수 있다(기획서가 허용).

### GET /v2/dashboards/learning — 학습 로그 대시보드

- 쿼리: `from`, `to`, `learnerId`
- 성공 `200`
  ```ts
  {
    period: { from, to };
    totals: { logs: number; learners: number; videoViews: number; quizAttempts: number };
    learners: { learnerId, name, consentGranted: boolean, events: number, videoViews: number,
                quizAttempts: number, averageScore: number | null }[];
    courses: { courseId, title, kind, learners: number, averageProgress: number }[];
    lastEventAt: string | null;   // 사본에 들어온 마지막 로그 시각
  }
  ```
- 로그가 하나도 없으면 빈 배열과 `lastEventAt: null`. 화면은 빈 상태를 보여 준다. `기획`
- 영상 시청 수·퀴즈 응시 수·진도·완강은 [LMS 명세의 완강과 진도 계산](lms.md)을 따른다. `제안`

> **이유:** 기획서의 통합본 구성(학습자별 이벤트 수·영상 시청 수·퀴즈 응시 수·평균 점수, 강좌별 진도)과 같은 숫자다. 대시보드와 보고서가 같은 계산을 쓰게 한다. `lastEventAt`은 "어디까지 반영됐는지"를 보여 줘 이벤트 지연을 설명할 수 있게 한다.

### GET /v2/dashboards/learning/logs — 학습 로그 목록

- 쿼리: `from`, `to`, `learnerId`, `eventName`, `cursor`, `limit`
- 성공 `200`: `{ items: LearningLog[], nextCursor }`

### GET /v2/dashboards/courses — 강좌 로그 목록

- 쿼리: `from`, `to`, `category`, `q`
- 성공 `200`
  ```ts
  { items: {
      courseId, title, category, level, instructorName, quizCourseId: string | null,
      started: number, completed: number, completionRate: number,
      ratingAverage: number | null, reviewCount: number,
      signals: number,               // 기준을 넘은 신호 수
  }[],
    base: { completionRate: number } }  // 전체 평균(비교 기준선)
  ```

### GET /v2/dashboards/courses/{courseId} — 과목 분석 상세

- 쿼리: `from`, `to`
- 성공 `200`: `CourseAnalysis`. 화면의 `CourseLog` 타입과 같은 모양이다(`features/course-logs/types.ts`).
  ```ts
  type CourseAnalysis = {
    course: { id, title, category, level, instructorName };
    quizCourse: { id, title, quizzes: Lesson[] } | null;
    period: { from, to };
    started: number; completed: number;
    lessons: Lesson[];                          // 영상별 시작·90% 시청 수
    videos: { lessonId: string; bins: { viewers: number; leaves: number; rewinds: number }[] }[];  // 30초 구간
    quiz: { quizId, no, prompt, choices: string[], answer: number, picks: number[],
            concept: { lessonId: string; at: number; label: string } | null }[];
    reviews: { id, rating, text, completed: boolean, date, mentions: Mention[] | null }[];
    base: { label: string; completionRate: number };   // 같은 분류 평균
  }
  ```
- `videos`는 영상 위치 로그(`positionSec`, `video_seek`)가 있어야 채워진다. 없으면 빈 배열. `제안`
- `quiz[].picks`는 퀴즈 응시 이벤트가 있어야 채워진다. `제안`
- `reviews[].mentions`(후기의 항목별 긍·부정 표현)는 분석 방법이 `[설계 필요]`라 지금은 `null`.
- `concept`(문항 ↔ 영상 구간 연결)의 소유자는 `[설계 필요]`.
- 신호 판정·개선 포인트 문장은 서버가 아니라 화면과 보고서 생성이 같은 계산 코드(`packages/`로 옮김)를 쓴다. `제안`

> **이유**
> - 화면이 이미 이 모양으로 만들어져 있어서, API가 같은 모양을 주면 더미 데이터를 API 호출로 바꾸기만 하면 된다.
> - 신호·문장 계산을 공용 코드로 두는 이유: papers_web과 document가 둘 다 TypeScript라 같은 코드를 쓸 수 있다. 대시보드에서 본 개선 포인트와 보고서에 적힌 개선 포인트가 한 코드에서 나오면 어긋날 일이 없다.
> - 아직 정하지 않은 값(`mentions`, `concept`)은 `null`로 열어 두어, 정해진 뒤에도 응답 모양을 바꾸지 않게 한다.

### 개선 기록

- `GET /v2/courses/{courseId}/improvements` → `{ items: Improvement[] }`
- `POST /v2/courses/{courseId}/improvements` `{ action, videoId?, status }` → `201`
- `PATCH /v2/improvements/{id}` `{ action?, status?, version }` → `200`
- `Improvement = { id, courseId, videoId, action, status: 'planned' | 'done', author: { id, name }, createdAt, version }`

> **이유:** 과목 분석 화면의 "개선 기록에 추가"가 남기는 운영 기록이다. 강좌 원본(LMS)이 아니라 Papers 직원이 만든 데이터라 Document가 가진다.

## 정형 보고서

보고서는 **미리보기 → 확정** 두 단계다. 네 종류가 같은 흐름을 쓴다.

### 정형 보고서 스냅샷 모양

`lms_course`는 화면의 `courseReportSchema` v1, `lab_report`는 `labReportSchema` v1을 그대로 쓴다. 나머지 두 종류는 아래와 같다. 모든 스냅샷은 `version`을 가진다. `제안`

```ts
type LearningSummarySnapshot = {      // lms_summary
  version: 1;
  generatedAt: string;
  period: { from: string; to: string };
  totals: { logs: number; learners: number; videoViews: number; quizAttempts: number };
  learners: { learnerId: string; name: string; events: number; videoViews: number;
              quizAttempts: number; averageScore: number | null }[];
  courses: { courseId: string; title: string; kind: 'video' | 'quiz';
             learners: number; completed: number; averageProgress: number }[];
};

type ParentReportSnapshot = {         // lms_parent
  version: 1;
  generatedAt: string;
  period: { from: string; to: string };
  learner: { id: string; name: string };
  courses: { courseId: string; title: string; kind: 'video' | 'quiz';
             progress: number; completed: boolean }[];
  quizzes: { quizId: string; title: string; courseTitle: string;
             attempts: number; bestScore: number; lastScore: number; lastSubmittedAt: string }[];
  averageScore: number | null;        // 기간 안 마지막 응시 점수들의 평균
  summary: string;                    // 한 줄 요약
  textSource: 'model' | 'template';
};
```

> **이유**
> - 기획서의 본문 구성(통합본: 기간·학습자별 표·강좌별 진도, 학부모용: 학습자·수강 강좌·진도·퀴즈 점수와 평균·한 줄 요약)을 그대로 필드로 옮겼다.
> - 통합본에 보호자 이메일을, 학부모용에 로그 원본 필드(`log_id`, `device_os` 등)를 넣지 않는 것은 기획서 규칙이다. 스냅샷 모양에 자리를 두지 않아 실수로 들어갈 수 없게 한다.
> - 평균 점수를 "마지막 응시 점수의 평균"으로 두는 이유: 여러 번 응시한 퀴즈의 모든 점수를 평균하면 처음 틀린 점수가 계속 끌어내린다. 학부모에게는 지금 실력에 가까운 값을 보여 준다. 최고 점수와 응시 횟수는 따로 보여 준다.
> - `version`을 두는 이유: 수정 불가 문서라 저장된 스냅샷은 바뀌지 않는다. 나중에 모양이 바뀌어도 화면이 옛 버전 스냅샷을 구분해 그릴 수 있어야 한다.

### POST /v2/report-previews — 미리보기 만들기

- 보내는 값 (종류별)
  ```ts
  | { kind: 'lms_summary'; from; to; learnerIds?: string[] }
  | { kind: 'lms_parent';  from; to; learnerId: string }
  | { kind: 'lms_course';  from; to; courseId: string }
  | { kind: 'lab_report';  experimentId: string }
  ```
- 성공 `201`: `{ previewId, kind, title, snapshot: ReportSnapshot, expiresAt }`
- 제목 규칙 `기획`
  - `lms_summary`: `학습 로그 통합본 — YYYY.MM.DD`
  - `lms_parent`: `○○ 학습 리포트 — YYYY.MM.DD`
  - `lms_course`: `과목 분석 리포트 — ○○ (YYYY.MM.DD)`
  - `lab_report`: AI 담당과 정함
- `lms_course`의 요약 문장은 오목이 내부 API로 만든다. 오목이가 실패하면 템플릿 문장으로 채우고 `snapshot`에 `textSource: 'template'`을 남긴다.
- 실패
  - `409 NO_LOGS` — 기간 안에 학습 로그가 없음(`lms_summary`) `기획`
  - `409 EXPERIMENT_NOT_FINISHED` — AI Lab 실험이 끝나지 않음
  - `503 AILAB_UNAVAILABLE`
- 미리보기는 30분 동안 보관한다. `제안`

### POST /v2/reports — 문서로 확정

- 보내는 값: `{ previewId }`
- 성공 `201`: `Document` (`status=approved`, 수정 불가, 칸반 확정 열) `기획`
- 같은 `previewId`로 다시 오면 처음 만든 문서를 돌려준다.
- 실패: `410 PREVIEW_EXPIRED`

> **이유**
> - **두 단계로 나누는 이유:** 기획서·화면이 "미리보기 → 문서로 만들기" 흐름이다. 확정할 때 숫자를 다시 계산하면 그사이 들어온 로그 때문에 본 것과 저장된 것이 달라진다. 미리보기 결과를 보관했다가 그대로 문서로 만들면 "본 그대로 저장"이 보장된다.
> - **`previewId`가 멱등 키 역할을 하는 이유:** "문서로 만들기"를 두 번 눌러도 같은 미리보기에서는 문서가 하나만 생긴다. 별도 헤더가 필요 없다.
> - **네 종류를 한 흐름으로 두는 이유:** 종류마다 API를 따로 만들면 생성·저장·칸반 등록·이벤트 발행 코드가 네 벌이 된다. 입력만 다르고 나머지는 같다.
> - **오목이 실패 때 템플릿 문장으로 채우는 이유:** 문장 생성 AI가 GPU Spot 위에서 돌아 잠시 없을 수 있다. 보고서의 핵심은 숫자라서, 문장 때문에 보고서 생성 전체가 실패하지 않게 한다. 지금 화면도 템플릿 문장을 쓴다.
> - **AI Lab 결과를 Document가 가져오는 이유:** 기획서가 "보고서 생성 요청 시 AI Lab 결과를 Document에 전달, Document가 보고서를 소유"라고 정했다. 사용자가 버튼을 누르고 결과(칸반 등록 토스트)를 바로 봐야 하므로 이벤트가 아니라 동기 호출(`GET /internal/v1/experiments/{id}/report-data`)로 받는다.

## 내보내기

### POST /v2/exports — 내보내기 요청

- 헤더: `Idempotency-Key`
- 보내는 값
  ```ts
  | { type: 'document_pdf'; documentId: string }
  | { type: 'learning_logs_csv'; from; to; learnerId? }
  ```
- 성공 `202`: `ExportJob`
- 이벤트: `document.export.requested` → `doc_export` 워커가 처리

### GET /v2/exports/{id} — 내보내기 상태

- 성공 `200`: `ExportJob`
  ```ts
  type ExportJob = {
    id; type; status: 'requested' | 'running' | 'done' | 'failed';
    fileName: string;                 // learning_logs_YYYYMMDD_HHmm.csv 등
    downloadUrl: string | null;       // done일 때만. 짧게 유효한 서명 URL
    downloadUrlExpiresAt: string | null;
    error: { code: string; message: string } | null;
    createdAt; finishedAt: string | null;
  }
  ```
- 화면은 2초 간격으로 상태를 확인한다. `제안`
- 권한: PDF는 그 문서를 볼 수 있는 사람(대표는 승인 문서), CSV는 서비스팀 직원·팀장. `제안`
- CSV 열 순서·인코딩(UTF-8 BOM)·파일명은 기획서 기본값을 따른다. `기획`
- 저장소: 화이트보드 계획대로 1단계는 로컬 저장, 이후 비공개 S3와 presigned URL. 어느 단계든 이 API 모양은 같다.

> **이유**
> - SPEC이 PDF·CSV 생성을 `doc_export` 워커로 분리하기로 했다. PDF 렌더링이 무거워서 API 서버에서 하면 다른 요청까지 느려진다. 그래서 요청은 바로 `202`로 받고 결과는 상태 조회로 받는다.
> - 다운로드는 Document가 권한을 확인한 뒤 짧게 유효한 서명 URL로만 준다. S3 주소를 그대로 주면 링크가 퍼졌을 때 막을 수 없다.
> - 저장 위치가 바뀌어도 `downloadUrl` 하나로 감싸 두면 화면은 고칠 것이 없다.
> - 대표에게 PDF를 열어 두는 이유: 대표는 승인 보고서를 받아 보는 사람이라 보고서를 파일로 받아 공유할 일이 있다. 볼 수 있는 문서만 내보내므로 권한 범위는 넓어지지 않는다. 학습 로그 CSV는 원본 로그라 대시보드를 쓰는 서비스팀으로 한정한다.

## 학부모 메일

대상은 `lms_parent` 문서다. 서비스팀 직원·팀장만 쓴다.

### GET /v2/documents/{id}/mail-preview — 발송 확인 창 정보

- 성공 `200`: `{ documentTitle, learner: { id, name }, recipientEmail, consent: { granted, updatedAt }, checkedAt }`
- Document가 LMS 내부 API(`/internal/v1/learners/{id}/contact`)로 최신 값을 받아 준다.
- 실패: `503 LMS_UNAVAILABLE` — "동의 여부를 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요." (동의 없음과 다르게 표시) `기획`

### POST /v2/documents/{id}/mail-requests — 발송 요청

- 헤더: `Idempotency-Key`
- 보내는 값: `{ mode: 'manual' } | { mode: 'scheduled', scheduledAt: string }`
- 성공 `202`: `MailRequest`
- 사본의 동의가 없으면 바로 `409 CONSENT_REQUIRED` — "동의가 없어 보낼 수 없어요" `기획`
- 예약 시각 규칙 `제안`
  - 화면은 KST로 고르고, API에는 UTC로 보낸다.
  - 지금부터 10분 뒤 ~ 30일 안, 5분 단위. 벗어나면 `400 INVALID_SCHEDULE`
  - 같은 문서에 `requested`·`scheduled` 상태 요청이 이미 있으면 `409 MAIL_ALREADY_PENDING`
- 수신자는 그 학습자의 보호자 이메일 하나이며 요청에서 받지 않는다. `기획`
- 이벤트: `document.mail.requested`. 실제 발송 직전 동의 재확인과 SES 발송은 `doc_export`가 한다. `기획`

```ts
type MailRequest = {
  id; documentId; learnerId;
  mode: 'manual' | 'scheduled'; scheduledAt: string | null;
  status: 'requested' | 'scheduled' | 'sending' | 'sent' | 'blocked_no_consent' | 'failed' | 'canceled';
  attempts: number;
  recipientEmailMasked: string | null;   // 보낸 뒤 기록
  lastError: { code: string; message: string } | null;
  requestedBy: { id; name }; createdAt; sentAt: string | null;
}
```

### GET /v2/mail-requests — 발송 이력

- 쿼리: `documentId`, `learnerId`, `status`, `cursor`, `limit`
- 성공 `200`: `{ items: MailRequest[], nextCursor }`

### POST /v2/mail-requests/{id}/cancel — 예약 취소

- 조건: `scheduled` 상태. 성공 `200`: `MailRequest`(`canceled`). 이미 보내는 중이면 `409 INVALID_TRANSITION`.

> **이유**
> - **수신자를 요청에서 받지 않는 이유:** 기획서가 "수신자는 보호자 이메일 하나, 화면에서 임의 변경하지 않는다"고 정했다. 받으면 다른 주소로 보내는 요청을 막아야 한다.
> - **요청 때 한 번, 발송 직전에 한 번 확인하는 이유:** 요청 때 사본으로 확인하면 사용자가 바로 결과를 안다. 예약 발송은 그사이 동의가 바뀔 수 있어서, 기획서대로 발송 직전에 원본(LMS)으로 다시 확인한다.
> - **확인 불가와 동의 없음을 나누는 이유:** 기획서 규칙이다. LMS가 잠시 멈췄다고 "동의 없음"으로 보이면 직원이 잘못 판단한다.
> - **예약 시각 규칙을 두는 이유:** 과거나 바로 다음 순간으로 예약하면 사용자가 취소할 틈이 없고, 몇 달 뒤 예약은 그사이 동의·보호자 정보가 바뀔 가능성이 크다. 5분 단위는 워커가 예약을 묶어 처리하기 쉽게 한다.
> - **같은 문서의 대기 요청을 막는 이유:** 수동 발송과 예약 발송이 겹치면 학부모가 같은 리포트를 두 번 받는다. 이미 기다리는 요청이 있으면 그것을 취소한 뒤 다시 요청하게 한다.
> - **이력에 이메일을 가려서 남기는 이유:** 어느 주소로 보냈는지는 확인할 수 있어야 하지만, 전체 주소를 Document에 남기면 개인정보 사본이 생긴다.

## 내부 API (오목이용)

### GET /internal/v2/documents/{id}/index-content — 색인용 본문

- 누가: 오목이
- 성공 `200`: `{ id, version, departmentKey, kind, status, approved: boolean, title, text: string, updatedAt, deletedAt: string | null }`
  - `text`는 블록 본문·스냅샷을 평문으로 바꾼 것

> **이유:** 이벤트에는 문서 ID와 버전만 싣는다(공통 규칙 10장). 오목이는 이벤트를 받은 뒤 이 API로 최신 본문을 가져간다. 그사이 더 새 버전이 나왔으면 그 버전을 색인하면 되므로 순서 문제도 사라진다.

### GET /internal/v2/documents — 재색인용 전체 목록

- 누가: 오목이
- 쿼리: `updatedAfter`(이 시각 이후 바뀐 문서), `includeDeleted`(기본 `true`), `cursor`, `limit`(최대 500)
- 성공 `200`: `{ items: { id, version, departmentKey, status, approved, updatedAt, deletedAt }[], nextCursor }`
- 본문은 싣지 않는다. 오목이는 버전이 다른 문서만 `index-content`로 받아 색인한다.

> **이유:** Qdrant를 새로 띄우거나 DLQ에 이벤트가 쌓였을 때, 이벤트만으로는 빠진 문서를 알 수 없다. 전체 목록과 버전을 받아 자기 인덱스와 비교하면 빠진 것만 다시 색인할 수 있다. 학습 로그의 "다시 받기" API와 같은 역할이다.

### POST /internal/v2/documents/readable — 답변 근거 권한 확인

- 누가: 오목이
- 보내는 값: `{ user: { id, role, departmentKey }, documentIds: string[] }` (최대 50개)
- 성공 `200`: `{ readable: string[] }`

> **이유:** 기획서가 "오목이 답변 근거는 질문자의 문서 조회 권한과 같다, 권한 확인 실패 시 공개하지 않는다"고 정했다. 권한 규칙을 Document 한 곳에만 두고, 오목이는 검색 후보를 이 API로 걸러 쓴다. 오목이가 규칙을 따로 구현하면 규칙이 바뀔 때 두 곳을 고쳐야 한다.

## doc_export 워커

- API는 없다. `document.export.requested`, `document.mail.requested`를 소비한다.
- `document` 도메인 소속이라 `document` 스키마의 `export_job`·`mail_request` 상태를 직접 갱신한다. `기획`
- 메일: 예약 시각이 되면 LMS `/contact`로 동의를 다시 확인 → 동의 없으면 `blocked_no_consent` → 있으면 SES 발송 → `sent`. 일시 오류는 제한된 횟수만 다시 시도하고 넘으면 `failed`(DLQ). 재시도 횟수·간격은 `[설계 필요]`.
- 발송 전에 상태가 `canceled`면 보내지 않는다.

> **이유:** SPEC이 워커를 `document` 도메인의 일부로 정했다. 같은 도메인 안에서까지 API를 거치면 단계만 늘어난다. 다른 서비스(LMS)와는 여전히 API로만 연결한다.

## 이 서비스가 주고받는 이벤트

| 이벤트 | 방향 |
|---|---|
| `lms.learning_log.recorded`, `lms.quiz_attempt.submitted`, `lms.review.changed`, `lms.learner.consent_changed`, `lms.course.published` | 받음 (LMS 사본·집계) |
| `document.document.changed` | 보냄 → 오목이 |
| `document.export.requested`, `document.mail.requested` | 보냄 → doc_export |

## 이번 명세 범위 밖

화면에는 있지만 기획서 v8 핵심 범위가 아니라 이번 명세에서 뺀 것: 캘린더 일정, 알림, 업무 노트, 즐겨찾기, 검토자·참조자 지정, 문서 우선순위. 지금 `apps/document`의 기존 API를 유지하고, v8로 옮길지는 따로 정한다.

> **이유:** 핵심 흐름(문서·칸반·대시보드·보고서·메일)을 먼저 확정해야 DB 스키마 작업이 시작된다. 부가 기능까지 한 번에 넣으면 검토가 길어진다.
