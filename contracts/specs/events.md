# 이벤트 명세 (v1)

- 상태: `[설계 필요]` 초안
- 기준: [공통 규칙 10장](../common-rules.md) — 봉투, 최소 한 번 전달, 중복·순서·실패 처리
- 인프라: `infra/terraform/data/messaging.tf`에 토픽·큐·DLQ가 이미 있다. `기존`

## 전달 경로

| 토픽 (SNS) | 큐 (SQS) → 소비자 | 이벤트 | 표시 |
|---|---|---|---|
| `papers-lms-events` | `papers-document-lms-events` → Document | `lms.*` 다섯 종류 | `기존` |
| `papers-document-events` | `papers-omoki-document-events` → 오목이 | `document.document.changed` | `기존` |
| `papers-ailab-events` | `papers-document-ailab-events` → Document | 쓰지 않음 (아래 "정할 것" 1) | `기존` |
| — (SNS 없이 직통) | `papers-doc-export-jobs` → doc_export | `document.export.requested`, `document.mail.requested` | `기존` |

- 큐마다 DLQ(`<큐 이름>-dlq`)가 있고, 같은 메시지를 **5번** 받고도 처리하지 못하면 DLQ로 간다. DLQ는 14일 보관한다. `기존`(인프라 설정)
- 다시 보이기까지의 시간(visibility timeout): 이벤트 큐 60초, doc_export 큐 180초. 이 시간 안에 처리를 끝내고 메시지를 지운다. `기존`
- SNS가 봉투 JSON을 그대로 SQS 본문에 넣는다(raw message delivery). 소비자는 본문을 봉투로 바로 읽는다. `기존`
- 생산자는 SNS 메시지 속성 `type`(String)에 이벤트 이름을, `version`(Number)에 payload 버전을 함께 싣는다. 지금은 구독 필터를 쓰지 않는다. `제안`
- 소비자는 받은 봉투를 `@papers/schemas`의 스키마로 검사하고, 맞지 않으면 처리하지 않고 DLQ로 보낸다(공통 규칙 13장). `제안`

> **이유**
> - 생산자별 토픽 + 소비자별 큐 구조라, 나중에 같은 이벤트를 받을 소비자가 늘어도 생산자는 고칠 것이 없다. 큐만 하나 더 구독시키면 된다.
> - doc_export 작업은 받을 곳이 워커 하나뿐이고 "이 일을 해 줘"라는 작업 지시라서, 여러 곳에 알리는 SNS를 거치지 않는다. 인프라도 직통 큐로 만들었다.
> - 메시지 속성에 `type`을 싣는 이유: 지금은 토픽마다 받는 곳이 하나라 필요 없지만, 받는 곳이 늘면 SNS 구독 필터로 필요한 이벤트만 받게 할 수 있다. 처음부터 실어 두면 그때 생산자를 고치지 않아도 된다.
> - 실패 5번은 인프라가 정한 값이다. 일시 오류는 몇 번 다시 하면 풀리고, 계속 실패하는 메시지가 큐를 막지 않게 5번에서 끊는다.

## 한눈에 보기

| 이벤트 | 생산 → 소비 | 언제 | 중복 키 | 순서 처리 |
|---|---|---|---|---|
| `lms.learning_log.recorded` | lms_api → document | 활동 기록·퀴즈 제출 | `logId` | 필요 없음(쌓기만 함) |
| `lms.quiz_attempt.submitted` | lms_api → document | 퀴즈 제출 | `attemptId` | 필요 없음 |
| `lms.review.changed` | lms_api → document | 강의평 쓰기·고치기·지우기 | `eventId` | `updatedAt`이 더 최신일 때만 반영 |
| `lms.learner.consent_changed` | lms_api → document | 동의 바꾸기 | `eventId` | `updatedAt`이 더 최신일 때만 반영 |
| `lms.course.published` | lms_api → document | 강좌 시드·수정 | `eventId` | `courseVersion`이 더 높을 때만 반영 |
| `document.document.changed` | document → 오목이 | 문서 생성·수정·상태 변경·삭제 | `eventId` | `version`이 더 높을 때만 색인 |
| `document.export.requested` | document → doc_export | 내보내기 요청 | `jobId` | 필요 없음 |
| `document.mail.requested` | document → doc_export | 메일 발송 요청 | `mailRequestId` | 발송 직전 DB 상태 확인 |

> **이유:** "쌓기만 하는" 이벤트(로그, 응시)는 순서가 바뀌어도 결과가 같아서 중복만 거르면 된다. "덮어쓰는" 이벤트(강의평, 동의, 강좌, 문서)는 늦게 도착한 옛 상태가 새 상태를 덮으면 안 되므로, 시각이나 버전을 비교한다.

## lms.learning_log.recorded (v1)

```ts
payload: {
  logId: string;            // UUID, 화면이 만든 값
  eventTime: string;        // 서버가 받은 시각(UTC)
  learnerId: string;        // CSV 열 이름은 user_id
  courseId: string;
  contentId: string;        // 영상·퀴즈 id, course_start는 강좌 id
  eventName: 'course_start' | 'video_start' | 'progress_update' | 'video_seek' | 'quiz_submit';
  progressStatus: number;   // 0~100
  score: number | null;     // quiz_submit만
  positionSec: number | null;  // 영상 이벤트
  fromSec: number | null;      // video_seek만
  schemaVersion: '1.1';
  batchId: string;
  deviceOs: 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'other';
}
```

- 소비: Document가 `logId`로 중복을 거르고 사본에 저장한 뒤 집계 테이블을 갱신한다. `기획`
- 기획서 기본 필드에 `courseId`, `positionSec`, `fromSec`, `video_seek`을 더했다. `제안`

> **이유**
> - `courseId`를 함께 싣는 이유: 영상·퀴즈 ID만 있으면 Document가 매번 강좌 사본을 찾아 강좌를 알아내야 한다. 생산자는 이미 알고 있으니 실어 보내는 편이 집계가 단순하다.
> - 영상 위치 필드를 더한 이유는 [LMS 명세](lms.md)의 활동 기록 이유와 같다(과목 분석의 구간별 이탈·되감기 차트).
> - 이 이벤트는 개인정보(이름·이메일)를 싣지 않는다. 학습자 ID만 싣는다.

## lms.quiz_attempt.submitted (v1)

```ts
payload: {
  attemptId: string; logId: string;   // 같은 제출의 quiz_submit 로그
  learnerId: string; courseId: string; quizId: string;
  answers: { questionId: string; chosen: number; correct: boolean }[];
  score: number;
  submittedAt: string;
}
```

> **이유:** 문항별 정답률과 보기별 선택 비율(오개념 분석)을 만들 원재료다. `logId`를 함께 실어 학습 로그의 `quiz_submit` 한 줄과 이어 볼 수 있게 한다.

## lms.review.changed (v1)

```ts
payload: {
  courseId: string; learnerId: string;
  rating: 1 | 2 | 3 | 4 | 5 | null;   // 지워졌으면 null
  text: string | null;
  completed: boolean;                 // 쓴 시점에 완강했는지
  deleted: boolean;
  createdAt: string; updatedAt: string;
}
```

- 소비: `(courseId, learnerId)`로 사본을 찾고, 들어온 `updatedAt`이 저장된 값보다 새로울 때만 덮어쓴다.

> **이유**
> - 쓰기·고치기·지우기를 이벤트 하나로 두고 "바뀐 뒤 전체 상태"를 싣는다(공통 규칙 10장). 이벤트가 세 종류면 순서가 뒤섞였을 때 처리 규칙이 세 벌 필요하다.
> - `completed`를 싣는 이유: 과목 분석은 "완강한 학생의 후기"와 "중간에 그만둔 학생의 후기"를 나눠 본다. 쓴 시점의 완강 여부는 나중에 계산하기 어렵다.
> - 학습자 이름은 싣지 않는다. 화면 표시용 이름은 사본의 학습자 정보에서 붙인다.

## lms.learner.consent_changed (v1)

```ts
payload: { learnerId: string; name: string; granted: boolean; updatedAt: string }
```

- 소비: Document 사본의 동의 값을 갱신한다. 대시보드 "동의 없음" 뱃지와 발송 요청 차단에 쓴다. 실제 발송은 doc_export가 원본에 다시 묻는다. `기획`
- 보호자 이메일은 싣지 않는다. `제안`

> **이유:** 기획서가 "동의 변경을 이벤트로 Document에 전달, 사본은 화면과 예약에 사용"이라고 정했다. 이메일은 발송 순간에만 원본에서 받으면 되므로 이벤트·큐·DLQ에 남기지 않는다. 이름은 대시보드 표에 필요하고 데모 학습자의 가상 이름이라 싣는다.

## lms.course.published (v1)

```ts
payload: {
  courseVersion: number;
  course: CourseDetail;          // LMS 명세의 강좌 상세
  quizzes: { id; title; questions: { id; no; prompt; choices: string[]; answer: number; explanation: string }[] }[];
}
```

- 소비: `courseVersion`이 저장된 값보다 높을 때만 사본을 바꾼다.
- 처음 연결할 때나 사본이 틀어졌을 때는 LMS `GET /internal/v1/courses`로 한 번에 맞춘다.

> **이유:** 강좌 정보는 거의 바뀌지 않지만 대시보드마다 필요하다(제목·문항·정답). 대시보드를 열 때마다 LMS에 묻지 않으려고 사본을 둔다. 데이터 사전 "함께 정할 것" 4번의 제안이다. 강좌 하나에 문항까지 실어도 SNS 256KB 제한 안에 든다.

## document.document.changed (v1)

```ts
payload: {
  documentId: string;
  version: number;
  change: 'created' | 'updated' | 'status_changed' | 'deleted';
  departmentKey: 'service' | 'lab';
  kind: DocumentKind;
  status: DocumentStatus;
  approved: boolean;
}
```

- 본문은 싣지 않는다. 오목이는 Document `GET /internal/v2/documents/{id}/index-content`로 최신 본문을 받는다.
- 소비: 이미 같거나 더 높은 `version`을 색인했으면 건너뛴다.

> **이유**
> - 본문을 빼는 이유는 공통 규칙 10장과 같다(크기 제한, 권한 없는 사본 확산).
> - `departmentKey`·`approved`는 싣는다. 오목이가 인덱스에 권한 필터 값을 저장해야 하고, 상태만 바뀐 경우(승인)에는 본문을 다시 받지 않고 필터 값만 고칠 수 있다.

## document.export.requested (v1) — 작업 큐

```ts
payload: {
  jobId: string;
  type: 'document_pdf' | 'learning_logs_csv';
  documentId: string | null;
  filter: { from: string; to: string; learnerId: string | null } | null;
  requestedBy: string;
}
```

- 소비: doc_export가 `export_job`을 `running` → 파일 생성·저장 → `done`(또는 `failed`)으로 갱신한다.

## document.mail.requested (v1) — 작업 큐

```ts
payload: {
  mailRequestId: string;
  documentId: string;
  learnerId: string;
  mode: 'manual' | 'scheduled';
  scheduledAt: string | null;
}
```

- 소비: doc_export가 DB의 `mail_request`를 읽어 처리한다. `canceled`면 아무것도 하지 않는다. 예약 건은 예약 시각에 발송한다(`@nestjs/schedule`). `기획`
- 같은 `mailRequestId`가 다시 와도 이미 `sent`면 보내지 않는다.

> **이유**
> - 메시지에는 ID만 싣고 상태는 DB에서 읽는다. 메시지가 큐에 머무는 동안 사용자가 예약을 취소할 수 있기 때문이다. 메시지 내용을 믿으면 취소된 메일이 나간다.
> - `sent` 확인으로 중복 발송을 막는다. 학부모 메일은 두 번 가면 되돌릴 수 없는 일이라 다른 이벤트보다 엄격하게 거른다.

## 정할 것

1. **AI Lab → Document 경로.** 인프라에 `papers-ailab-events` 토픽과 Document 큐가 이미 있다(결과 보고서 생성용). 이 명세는 보고서를 **동기 API**(`GET /internal/v1/experiments/{id}/report-data`)로 받는 안이다.
   - 동기 API를 고른 이유: 사용자가 "보고서 생성"을 누르면 미리보기를 바로 보여 주고 칸반 등록 결과를 바로 알려야 한다. 이벤트로 받으면 화면은 "언젠가 만들어짐"만 알 수 있다.
   - 이벤트로 바꾸려면: AI Lab이 실험 완료 때 `ailab.experiment.finished`를 보내고, Document가 결과 사본을 미리 저장해 두는 방식이 된다. 인프라 담당과 어느 쪽으로 할지 정한다.
2. **재처리 절차.** DLQ에 쌓인 메시지를 누가 언제 어떻게 다시 넣을지 `[설계 필요]`(풀스택·인프라).
3. **처리한 `eventId` 보관 기간.** 큐 보관 4일보다 길게(기본안 7일) 두는 안. `제안`
