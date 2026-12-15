# 이벤트 명세 (v1)

- 상태: `[설계 필요]` 초안. 2026-12-14에 [인프라 아키텍처 「서비스 데이터와 이벤트 흐름」](../../tracks/infra/docs/architecture-v8.md)의 `[확정]` 결정(메시지 4종, 상세 큐, Inbox, AI Lab 보고서 이벤트)과 화면을 기준으로 다시 썼다. [DB 스키마 초안](../../docs/product/db-schema-v8.md)은 참고만 했다.
- 기준: [공통 규칙 10장](../common-rules.md) — 봉투, 최소 한 번 전달, 중복·순서·실패 처리
- 인프라: `infra/terraform/data/messaging.tf`에 토픽·큐·DLQ가 있다. 상세 큐는 아직 없다(아래 "정할 것" 1). `기존`

## 전달 경로

| 토픽 (SNS) | 큐 (SQS) → 소비자 | 이벤트 | 표시 |
|---|---|---|---|
| `papers-lms-events` | `papers-document-lms-events` → Document | 학습 로그, 수강평, 기준 정보 | `기존` |
| `papers-lms-events` | 상세 큐(이름 미정) → Document | 재생·응답 상세 | `확정`, 큐는 인프라 추가 필요 |
| `papers-document-events` | `papers-omoki-document-events` → 오목이 | `document.document.changed` | `기존` |
| `papers-ailab-events` | `papers-document-ailab-events` → Document | `ailab.report.requested` | `기존` |
| — (SNS 없이 직통) | `papers-doc-export-jobs` → doc_export | `document.export.requested`, `document.mail.requested` | `기존` |

- 큐마다 DLQ(`<큐 이름>-dlq`)가 있고, 같은 메시지를 **5번** 받고도 처리하지 못하면 DLQ로 간다. DLQ는 14일 보관한다. `기존`(인프라 설정)
- visibility timeout: 이벤트 큐 60초, doc_export 큐 180초. `기존`
- SNS raw message delivery라 소비자는 SQS 본문을 봉투로 바로 읽는다. `기존`
- **SNS 메시지 속성:** SNS 생산자는 `type`(String, 이벤트 이름), `version`(Number)을 싣고, LMS 토픽에서만 `message_type`(String)을 추가한다. LMS 토픽은 `message_type`으로 구독 필터를 건다. `확정`(`message_type` 필터), 나머지 `확정`. SNS 없이 직통으로 보내는 작업 큐에는 적용하지 않는다.
  - 기본 큐: `message_type` ∈ `learning_log`·`review`·`reference`
  - 상세 큐: `message_type` = `learning_detail`
- 소비자는 받은 봉투를 `@papers/schemas`로 검사하고, 맞지 않으면 처리하지 않고 DLQ로 보낸다(공통 규칙 13장). `확정`
- **Inbox:** 소비자는 `(event_id, 소비자 이름)`으로 처리 기록을 남긴다. Document API와 doc_export는 같은 `document_inbox`를 소비자 이름(`Document_Service`·`DocExport_Worker`)으로 나눠 쓴다. `확정`(인프라 아키텍처)

> **이유**
> - **상세 큐를 따로 두는 이유:** 재생 위치는 30초마다 `video_heartbeat`로 쌓여 양이 가장 많다. 같은 큐에 두면 학습 로그·수강평 처리가 그 뒤에서 기다린다. 인프라 아키텍처가 `[확정]`으로 정했다.
> - **큐 사이 순서는 보장하지 않는다:** 상세 메시지가 학습 로그보다 먼저 와도 각각 저장한다(`log_id`로 나중에 이어 본다). 다른 큐의 메시지를 기다리면 한쪽 큐가 멈출 때 둘 다 멈춘다.
> - **생산자별 토픽 + 소비자별 큐:** 받을 곳이 늘어도 생산자는 고칠 것이 없다.
> - **doc_export 직통 큐:** 받는 곳이 워커 하나뿐인 작업 지시라 SNS를 거치지 않는다.

## 한눈에 보기

| 이벤트 | `message_type` | 생산 → 소비 | 언제 | 중복 키 | 순서 처리 |
|---|---|---|---|---|---|
| `lms.learning_log.recorded` | `learning_log` | lms_api → document | 학습 활동마다 | `log_id` | 필요 없음(쌓기만 함) |
| `lms.learning_detail.recorded` | `learning_detail` | lms_api → document | 영상 이벤트, 퀴즈 제출 | `log_id` | 필요 없음 |
| `lms.review.changed` | `review` | lms_api → document | 수강평 쓰기·고치기, 감정 분석 완료·실패 | `event_id` | `source_version`이 더 클 때만 |
| `lms.reference.changed` | `reference` | lms_api → document | 학습자·보호자 동의·강좌 구조·분석 항목 변경 | `event_id` | 엔티티별 `source_version`이 더 클 때만 |
| `document.document.changed` | — | document → 오목이 | 문서 생성·수정·상태 변경·삭제 | `event_id` | `version`이 더 높을 때만 |
| `ailab.report.requested` | — | ailab → document | 보고서 작성 요청 | `request_id` | 필요 없음(요청당 문서 1개) |
| `document.export.requested` | — | document → doc_export | 내보내기 요청 | `job_id` | 필요 없음 |
| `document.mail.requested` | — | document → doc_export | 메일 발송 요청 | `mail_request_id` | 처리 직전 저장된 상태 확인 |

- 수강 등록·완료는 이벤트로 보내지 않는다. Document가 학습 로그(`course_start`, `video_complete`, `quiz_submit`)로 수강생·완료 수를 계산한다. `확정`

> **이유:** "쌓기만 하는" 이벤트(로그·상세)는 순서가 바뀌어도 결과가 같아서 중복만 거른다. "덮어쓰는" 이벤트(수강평·기준 정보·문서)는 늦게 온 옛 상태가 새 상태를 덮으면 안 되므로 시각이나 버전을 비교한다.

## lms.learning_log.recorded (v1) — 학습 로그

필수 10개 항목은 이름·타입·뜻을 그대로 지킨다(기획서 `[확정]`). JSON 필드 이름이 DB·CSV 열 이름과 같다.

```ts
payload: {
  log_id: string;          // UUID, 화면이 만든 값
  event_time: string;      // 학습자가 행동한 시각, UTC
  user_id: string;         // 학습자 ID, learner01~05
  content_id: string;      // 영상·퀴즈 ID. course_start는 강좌 콘텐츠(content_type=track) ID
  event_name: LearningEventName;   // progress_status: number; // 0~100
  score: number | null;   // quiz_submit만 0~100, 그 밖에는 null
  schema_version: string;  // 지금 '1.0'
  batch_id: string | null; // 지금은 null
  device_os: 'Windows' | 'macOS' | 'Linux' | 'Android' | 'iOS' | 'Other';  // // 추가 컬럼
  content_type: 'track' | 'video' | 'quiz';
  track_id: string;
  received_at: string;     // 서버가 받은 시각
}

type LearningEventName =
  | 'course_start'
  | 'video_start' | 'video_pause' | 'video_resume' | 'video_seek' | 'video_rate_change'
  | 'video_heartbeat' | 'video_complete' | 'video_replay' | 'progress_update'
  | 'quiz_start' | 'quiz_submit' | 'quiz_retry';
```

- 소비: Document가 `log_id`로 중복을 거르고 학습 로그 사본에 저장한 뒤 집계를 갱신한다. `확정`(인프라 아키텍처)
- 개인정보(이름·이메일)는 싣지 않는다. 학습자 ID만 싣는다.

> **이유**
> - **필수 10개 항목을 그대로 두고 추가 컬럼을 따로 붙이는 이유:** 기획서가 10개 항목을 이름·타입까지 확정했다. 영상 위치처럼 분석에 필요한 값은 이 줄을 바꾸지 않고 추가 컬럼이나 상세 메시지로 보낸다. 그래서 `schema_version`도 `1.0`을 유지한다.
> - **`content_type`·`track_id`를 싣는 이유:** Document가 강좌별로 묶을 때 콘텐츠 사본을 매번 찾지 않아도 된다. 생산자가 이미 알고 있다.
> - **`event_time`과 `received_at`을 둘 다 두는 이유:** 집계는 학습자가 행동한 시각 기준이어야 한다. 받은 시각은 지연·시계 오차를 확인하는 데 쓴다.

## lms.learning_detail.recorded (v1) — 재생·응답 상세

```ts
payload: {
  log_id: string;                      // 같은 행동의 학습 로그
  playback: {                         // 영상 이벤트만
    position_sec: number;              // 재생 위치
    prev_position_sec: number | null;   // video_seek만: 이동 전 위치
    playback_rate: 1 | 1.5 | 2 | 8;
  } | null;
  answers: {                          // quiz_submit만. 문항 전부(미응답 포함)
    question_id: string;
    selected_choice_index: number | null;   // 0부터, 미응답 null
    is_correct: boolean;
  }[] | null;
}
```

- 소비: 재생 상세 사본(로그당 1행), 문항 응답 사본(로그·문항당 1행)에 저장한다. 학습 로그보다 먼저 와도 저장한다. `확정`(인프라 아키텍처)

> **이유:** 과목 분석의 "영상 30초 구간 이탈·되감기"와 "보기별 선택 비율"을 만드는 원재료다. 학습 로그 한 줄에 배열을 넣으면 CSV 형식이 깨지므로 따로 보낸다.

## lms.review.changed (v1) — 수강평

```ts
payload: {
  review_id: string;
  user_id: string;
  track_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  completed_at_review: boolean;     // 수강평을 처음 쓴 순간 완강했는지. 고쳐도 바뀌지 않는다
  source_created_at: string;        // 수강평을 처음 쓴 시각
  source_version: number;           // 수강평·분석이 바뀔 때마다 1씩 커지는 정수. 순서 판정 기준
  source_updated_at: string;        // 수강평 또는 분석 결과가 마지막으로 바뀐 시각(표시용)
  analysis: {
    status: 'pending' | 'completed' | 'failed';
    sentiment: 'positive' | 'negative' | 'neutral' | null;
    sentiment_score: number | null;    // 범위 [설계 필요]
    model_name: string | null;
    model_version: string | null;
    analyzed_at: string | null;
  };
  mentions: {                     // 분석 완료 때만, 그 수강평의 멘션 전체
    aspect_key: string;            // pace·length·example·quiz·delivery·quality·etc
    polarity: 'positive' | 'negative';
    keyword: string;              // 원문에 그대로 있는 표현
    content_id: string | null;     // 특정 영상·퀴즈를 가리킬 때
  }[];
}
```

- 언제: 수강평을 쓰거나 고칠 때(`status: 'pending'`), 감정 분석이 끝나거나 실패할 때 한 번 더. `확정`
- 소비: `review_id`로 수강평 사본을 찾고 `source_version`이 더 클 때만 덮어쓴다. 멘션은 그 수강평 것을 통째로 바꾼다. `확정`
- **작성 시점 완강 여부(`completed_at_review`)를 싣는다.** 과목 분석의 "완강자·이탈자 후기"는 후기를 쓴 그 순간의 상태로 나눈다. 나중에 완강해도 바뀌지 않는다. `확정`(2026-12-15 사용자 결정)
- 학습자 이름은 싣지 않는다. 학습자 사본에서 가져온다.

> **이유**
> - **수강평과 분석 결과를 한 이벤트로 두는 이유:** 수강평 저장과 감정 분석은 따로 일어나지만(분석은 외부 LLM으로 비동기 재시도), 받는 쪽에는 "이 수강평의 지금 상태" 하나만 있으면 된다. 전체 상태를 실으면 순서가 바뀌어도 버전 비교 한 가지로 맞춘다.
> - **시각 대신 정수 버전으로 순서를 정하는 이유:** 같은 밀리초에 두 번 바뀌거나 서버 시계가 어긋나면 시각 비교가 틀린다. 원본이 바꿀 때마다 1씩 올리는 정수는 그런 일이 없다.
> - **본문을 고치면 다시 분석하고, 별점만 바꾸면 분석을 유지한다** (기획서 `[확정]`). 그래서 별점만 바뀐 이벤트에도 기존 분석 결과가 함께 실린다.
> - 미니 LMS 화면에 수강평 삭제가 없어 삭제 이벤트도 두지 않는다.

## lms.reference.changed (v1) — 기준 정보

```ts
payload: {
  entity: 'learner' | 'guardian_consent'
        | 'category' | 'track' | 'section' | 'content' | 'question' | 'choice'
        | 'concept_segment' | 'question_segment_link' | 'aspect';
  change: 'upserted' | 'deleted';
  id: string;                     // 엔티티 ID. choice는 'question_id:choice_index'
  source_version: number;         // 엔티티별로 바뀔 때마다 1씩 커지는 정수. 순서 판정 기준
  source_updated_at: string;      // 표시·추적용
  data: ReferenceData | null;     // deleted면 null
}
```

| `entity` | `data` (분석 필드만) |
|---|---|
| `learner` | `{ user_id, name }` |
| `guardian_consent` | `{ user_id, guardian_email, granted: boolean }` |
| `category` | `{ id, name }` |
| `track` | `{ track_id, title, category_id, difficulty: 'basic' \| 'intermediate' \| 'advanced', instructor_name: string \| null }` |
| `section` | `{ section_id, track_id, title, position }` |
| `content` | `{ content_id, content_type: 'track' \| 'video' \| 'quiz', track_id, section_id: string \| null, position: number \| null, title, duration_sec: number \| null }` — `track`이면 섹션·위치·길이가 `null` |
| `question` | `{ question_id, content_id, position, prompt, correct_choice_index }` |
| `choice` | `{ question_id, choice_index, text }` |
| `concept_segment` | `{ id, content_id, start_sec, end_sec, label }` |
| `question_segment_link` | `{ question_id, segment_id }` |
| `aspect` | `{ aspect_key, label, is_active }` |

- 소비: 엔티티별 사본에 엔티티 ID당 한 행으로 저장하고, `source_version`이 더 클 때만 덮어쓴다. `확정`(인프라 아키텍처, 버전 기준은 2026-12-15 사용자 결정)
- 화면 전용 필드(강좌 소개·목표·강사 소개·썸네일 등)는 싣지 않는다. 사본은 구조·제목·길이·구간·보기·과목·난이도와 **강사 이름**을 받는다. 강사 이름은 강좌 정보의 일부로 과목 분석 화면·보고서에 쓴다. `확정`(2026-12-15 사용자 결정)
- 학습자의 활동 수준·기기 같은 무작위 시드 값은 싣지 않는다. `기획`
- **보호자 이메일을 싣는다.** 학부모 메일 수신자를 사본에서 가져오기 때문이다(인프라 아키텍처 `[확정]`). 그래도 발송 직전에는 LMS 원본으로 동의를 다시 확인한다(기획서 `[확정]`).

> **이유**
> - **기준 정보를 이벤트 하나에 `entity`로 나누는 이유:** 인프라 아키텍처가 메시지를 4종으로 정했다. 엔티티마다 이벤트 이름을 만들면 같은 처리 규칙(시각 비교 후 덮어쓰기)이 열 벌 생긴다.
> - **강좌 구조를 엔티티 단위로 보내는 이유:** 섹션 하나·문항 하나만 바뀌어도 강좌 전체를 다시 보내면 메시지가 커지고 순서 비교가 어려워진다. 사본 테이블도 엔티티별로 되어 있다.
> - 이전 초안의 "보호자 이메일은 이벤트에 싣지 않는다"는 `[확정]` 결정에 맞춰 바꿨다. 이벤트·큐·DLQ에 이메일이 남는 범위는 보안 담당 검토 대상으로 남긴다(정할 것 4).

## document.document.changed (v1)

```ts
payload: {
  document_id: string;
  version: number;
  change: 'created' | 'updated' | 'status_changed' | 'deleted';
  department_key: 'service' | 'lab';
  kind: 'general' | 'lms_summary' | 'lms_parent' | 'lms_course' | 'lab_report';
  status: 'draft' | 'review' | 'confirmed' | 'rejected';
  deleted: boolean;
}
```

- 본문은 싣지 않는다. 오목이는 Document `GET /internal/v2/documents/{id}/index-content`로 최신 본문을 받는다.
- 소비: 오목이 `index_state.last_received_version`보다 작거나 같으면 무시한다. `확정`

> **이유:** 오목이가 권한 필터 값(부서·상태)을 인덱스에 저장해야 한다. 상태만 바뀐 경우(승인)에는 본문을 다시 받지 않고 필터 값만 고칠 수 있다. 본문을 빼는 이유는 공통 규칙 10장과 같다.

## ailab.report.requested (v1) — 실험 보고서 요청

```ts
payload: {
  request_id: string;              // 멱등 키. Document는 요청 ID당 문서 하나
  lab_run_id: string;
  scope: 'all' | '0' | '1' | '2'; // 'all' = 세 모델 비교, '0'·'1'·'2' = 모델 A·B·C 하나
  created_by: { id: string; name: string };
  report_data: LabReportData;      // 아래
}

type LabReportData = {
  version: 1;
  generated_at: string;
  run: {
    started_at: string; finished_at: string;
    dataset: { file_name: string; source: 'prepared' | 'uploaded'; prompt_count: number };
    guardrail: boolean;
    requests_per_second: number;
    context_mode: 'keep' | 'none';
    simulation: boolean;          // 모의 평가 여부
  };
  models: {
    slot: 0 | 1 | 2;
    display_name: string;
    model_id: string; model_revision: string;
    loading: { model_loading_sec: number; warmup_sec: number } | null;
    metrics: { name: string; group: 'core' | 'detail'; value: number; unit: string;
               direction: 'higher_better' | 'lower_better' | null }[];
    samples: { prompt_no: number; prompt: string; response: string; response_ms: number;
               guardrail_result: 'passed' | 'blocked' | null }[];   // 예시 응답, 모델별 최대 3건
  }[];
};
```

- 소비: Document가 `request_id`로 `lab_report` 문서를 한 번만 만든다(문서에 요청 ID를 고유 값으로 저장). 정형 문서라 만들자마자 `confirmed`이고 LAB팀 칸반의 확정 열에 들어간다. `확정`(인프라 아키텍처, 기획서 정형 문서 즉시 승인)
- Document는 요청마다 생성 상태(`processing` → `completed` 또는 `failed`, 그리고 `cancelled`)를 저장한다. 화면은 [Document 명세](document.md) "AI Lab 보고서 생성 확인"으로 본다. `확정`(2026-12-15 사용자 결정)
- **재시도:** 실패한 요청은 AI Lab이 **같은 `request_id`**로 이 이벤트를 다시 보낸다(`event_id`는 새로). Document는 상태가 `failed`면 다시 처리하고, `completed`·`cancelled`면 무시한다. `확정`(2026-12-15 사용자 결정)
- 응답 원문 전체는 싣지 않는다. SNS·SQS 256KB 한도 때문에 지표와 예시 응답만 싣는다. `확정`(인프라 아키텍처)
- 지표 이름·개수·계산법은 AI 담당이 정한다. `[설계 필요]`

> **이유:** 인프라 아키텍처가 "보고서 요청 시 `ailab`이 보고서 데이터를 Outbox → SNS → SQS로 보내고 Document가 요청 ID당 한 번만 만든다"로 정했다. 이전 초안의 동기 API(`report-data`)는 지운다. 화면은 요청 뒤 Document에서 생성 여부를 확인한다([Document 명세](document.md) "AI Lab 보고서").

## document.export.requested (v1) — 작업 큐

```ts
payload: {
  job_id: string;
  type: 'document_pdf' | 'learning_log_csv';
  document_id: string | null;
  filter: { from: string; to: string; user_id: string | null } | null;
  requested_by: string;
}
```

- 소비: doc_export가 내보내기 작업을 `running` → 파일 생성·S3 저장 → `completed`(또는 `failed`)로 갱신한다. `확정`(상태 값)

## document.mail.requested (v1) — 작업 큐

```ts
payload: { mail_request_id: string }
```

- 소비: doc_export가 저장된 메일 요청을 읽어 처리한다. 예약 건은 doc_export가 1분마다 예약 시각이 된 요청을 찾아 선점(잠금·선점 토큰)한 뒤 처리한다. `확정`(2026-12-15 사용자 결정) 처리 순서: `checking_consent`(LMS 원본으로 동의 확인) → `sending` → `sent`. 동의가 없으면 `blocked_no_consent`, 확인 불가·일시 오류면 `deferred`로 두고 다시 시도한다. 시도마다 기록을 남긴다. `기획`(발송 직전 원본 확인, 확인 불가는 거부가 아님), 상태 이름은 `확정`
- `sent`는 **SES가 접수했다**는 뜻이다. 실제 도착·반송은 따로 `delivery_status`(`unknown`·`delivered`·`bounced`)로 기록한다. `확정`(2026-12-15 사용자 결정)
- SES 접수 결과를 알 수 없으면(응답 전에 끊김 등) `result_unknown`으로 두고 **자동으로 다시 보내지 않는다**. 사람이 확인한다. `확정`(2026-12-15 사용자 결정)
- 이미 `sent`·`blocked_no_consent`·`failed`·`result_unknown`이면 아무것도 하지 않는다.

> **이유**
> - 메시지에는 ID만 싣고 상태·수신자는 저장된 요청에서 읽는다. 큐에 머무는 동안 상태가 바뀔 수 있어서다.
> - 종결 상태 확인은 이미 완료 기록이 있는 요청의 재발송을 막는다. 하지만 동시 소비나 SES 접수 직후 `sent` 저장 전에 중단된 경우까지 한 번만 발송됨을 보장하지 않는다. 요청 선점과 발송 결과가 불명확한 시도의 복구 정책은 아래 설계 항목으로 남긴다.

## 정할 것

1. **상세 큐 추가.** 인프라에 `learning_detail` 전용 SQS·DLQ와 SNS 구독 필터 정책이 아직 없다. 이름 제안: `papers-document-lms-details`. (인프라)
2. **재처리 도구와 재시도 간격.** 운영자가 원인을 고친 뒤 같은 `event_id`로 다시 넣는 것은 확정. 도구와 재시도 간격을 정한다. (풀스택·인프라)
3. **처리한 `event_id` 보관 기간.** Inbox 행을 언제 지울지. 기본안 7일. (풀스택)
4. **이벤트에 싣는 개인정보.** 기준 정보 메시지의 보호자 이메일이 큐·DLQ·로그에 남는 범위. (보안)
5. **`video_heartbeat` 간격과 상세 메시지 양.** 30초 간격 기준으로 큐 비용·처리량 확인. (인프라·풀스택)
6. **메일 결과 수집.** 선점(1분 주기)과 `result_unknown`은 확정. SES 도착·반송 알림을 어떻게 받아 `delivery_status`에 쓸지, `result_unknown`을 사람이 확인하는 화면·절차를 정한다. (풀스택·인프라)
