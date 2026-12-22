# LMS API 명세 (v1)

- 상태: `[설계 필요]` 초안. 2026-12-14에 미니 LMS 화면(강좌 목록·상세, 영상·퀴즈 학습 화면, 섹션 구조·바둑이 탭 PR #83)을 기준으로 다시 썼다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `lms`는 참고만 했다.
- 서비스: `apps/lms_api` · 스키마 `lms`
- 책임: 데모 학습자, 강좌 → 섹션 → 콘텐츠, 학습 로그·재생·응답 상세, 수강평과 감정 분석, 보호자 이메일·동의의 **원본** `확정`
- 부르는 쪽: `apps/lms_web`(학습자 화면), Document·doc_export(내부 API)
- 기준: [공통 규칙](../common-rules.md), [이벤트 명세](events.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 | 화면 |
|---|---|---|---|
| GET | `/health` | API와 DB 상태 | 인증 없음 |
| GET | `/v1/learners` | 프로필 선택용 학습자 목록 | 학습자 선택 |
| GET | `/v1/learners/{user_id}` | 학습자 프로필과 동의 | 프로필 |
| POST | `/v1/learners/{user_id}/consent` | 보호자 전달 동의 바꾸기 | 프로필 |
| GET | `/v1/categories` | 과목 목록 | 강좌 목록 필터 |
| GET | `/v1/tracks` | 강좌 목록 | 강좌 목록 |
| GET | `/v1/tracks/{track_id}` | 강좌 상세(섹션·콘텐츠) | 강좌 상세, 학습 화면 커리큘럼 |
| GET | `/v1/contents/{content_id}` | 영상 또는 퀴즈 문항(정답 없음) | 퀴즈 |
| GET | `/v1/learners/{user_id}/enrollments` | 내 수강 현황·진도 | 이어서 학습하기, 진도 |
| POST | `/v1/learners/{user_id}/events` | 학습 활동 기록 | 강좌 진입, 영상 플레이어 |
| POST | `/v1/learners/{user_id}/quiz-submissions` | 퀴즈 제출과 채점 | 퀴즈 |
| GET | `/v1/tracks/{track_id}/reviews` | 수강평 목록 | 강좌 상세 수강평 |
| PUT | `/v1/learners/{user_id}/reviews/{track_id}` | 내 수강평 쓰기·고치기 | 수강평 쓰기 |
| GET | `/v1/learners/{user_id}/reviews/{track_id}` | 내 수강평과 작성 가능 여부 | 수강평 |
| GET | `/v1/learners/{user_id}/contents/{content_id}/progress` | 재생 위치와 진도 | 이어보기 |
| GET | `/internal/v1/learners/{user_id}/consent` | 보호자 이메일·현재 동의 | (doc_export 발송 직전) |
| GET | `/internal/v1/reference` | 기준 정보 전체 | (Document 사본 맞추기) |
| GET | `/internal/v1/learning-logs` | 학습 로그·상세 다시 받기 | (Document 사본 맞추기) |

공개 데모 API에는 로그인이 없다. 내부 API는 별도 인증을 요구한다. 경로의 `user_id`로 학습자를 정한다. `확정`(로그인 없음)

> **이유:** 기획서가 미니 LMS의 로그인·가입을 빼고 시드 학습자 5명 중 하나를 골라 체험하도록 확정했다. 경로 이름은 학습 로그 필드(`user_id`, `track_id`, `content_id`)에 맞췄다. 화면 코드의 `course`·`lesson`은 API를 붙일 때 `track`·`content`로 바꾼다.

## 데이터 모양

```ts
type Learner = {
  user_id: string;               // learner01 ~ learner05
  name: string;                 // 학습자 1 ~ 5
  consent: { granted: boolean; version: number; updated_at: string };
  guardian_email_masked: string;  // p*******1@example.com
};

type Difficulty = 'basic' | 'intermediate' | 'advanced';

type TrackSummary = {
  track_id: string;
  title: string;
  category_id: string; category_name: string;
  difficulty: Difficulty;
  counts: { sections: number; videos: number; quizzes: number; questions: number; video_sec: number };
  rating_average: number | null;   // 소수 첫째 자리
  review_count: number;
  // 화면 전용 필드
  subtitle: string | null; instructor_name: string | null; tags: string[];
  thumbnail_theme: string | null; badge: string | null; grade_label: string | null; updated_label: string | null;
};

type TrackDetail = TrackSummary & {
  track_content_id: string;         // 강좌 자체 콘텐츠(content_type=track). course_start의 content_id
  description: string[]; goals: string[]; audience: string[]; instructor_bio: string | null;
  sections: {
    section_id: string; title: string; position: number;
    contents: (VideoContent | QuizContent)[];   // position 순
  }[];
};

type VideoContent = { content_type: 'video'; content_id: string; position: number; title: string;
                      duration_sec: number; summary: string | null };
type QuizContent  = { content_type: 'quiz';  content_id: string; position: number; title: string;
                      question_count: number };

type LearningContent = {
  content_id: string; track_id: string; title: string;
  content_type: 'video' | 'quiz'; duration_sec: number | null; summary: string | null;
  questions: { question_id: string; prompt: string; choices: { choice_index: number; text: string }[] }[];  // 정답·해설 없음
};

type Review = {
  review_id: string; version: number; track_id: string; user_id: string; learner_name: string;
  rating: 1 | 2 | 3 | 4 | 5; text: string;
  completed_at_review: boolean;   // 처음 쓴 순간 완강했는지(고쳐도 바뀌지 않음)
  created_at: string; updated_at: string;
};
```

- 강좌는 **강좌 → 섹션 → 콘텐츠(영상·퀴즈)** 구조다. `확정`(2026-12-14 팀 결정) 미니 LMS 시드는 섹션 2개 × (영상 2개 + 마지막 퀴즈 1개)다. 섹션 안 콘텐츠 개수는 API가 제한하지 않는다. `확정`
- 학습자 학년은 API에 없다. 화면이 하드코딩한다. `기획`
- 화면 표기 `입문`·`초급`·`중급`은 `basic`·`intermediate`·`advanced`로 바꾼다(화면 후속 작업). `기획`

> **이유**
> - 화면에 보호자 이메일 전체를 주지 않는다. 로그인이 없는 사이트라 누구나 프로필을 열 수 있다. 전체 주소는 인증된 내부 동의 조회와 기준 정보 복구에서만 제공한다.
> - 퀴즈 문항 조회에서 정답·해설을 뺀다. 개발자 도구로 정답을 보면 점수가 의미 없어진다. 정답은 제출 뒤 채점 응답으로만 준다.
> - `counts`를 목록에 넣는 이유: 강좌 카드가 "영상 4개 · 퀴즈 2개 · 52분"을 보여 준다. 목록마다 상세를 다시 부르지 않게 한다.
> - 이전 초안의 영상 강좌·퀴즈 강좌 짝(`kind`, `related_course_id`, `paired_track_id`)은 섹션 구조로 바꾸면서 지웠다. 화면에도 없다.

## 학습자

### GET /v1/learners — 학습자 목록

- 성공 `200`: `{ items: Learner[] }` (5명, 페이지 없음)

### GET /v1/learners/{user_id}

- 성공 `200`: `Learner`
- 실패: `404 LEARNER_NOT_FOUND`

### POST /v1/learners/{user_id}/consent — 동의 바꾸기

- 보내는 값: `{ request_id: UUID, expected_version: 양의 정수, granted: boolean }`
- 성공 `200`: `Learner`
- 같은 트랜잭션에서 동의를 바꾸고, 동의 이력을 한 줄 남기고, Outbox에 `lms.reference.updated`(`data.kind=learner`)를 기록한다. `확정`(인프라 아키텍처: 동의 변경은 기준 정보 메시지)
- 시드: `learner05`만 미동의. 보호자 이메일은 화면에서 바꾸지 않는다. `기획`

> **이유:** 같은 request_id로 같은 요청을 다시 보내면 중복 변경하지 않는다. 값이 그대로면 이력·이벤트를 만들지 않는다.

## 강좌

### GET /v1/categories

- 성공 `200`: `{ items: { id, name }[] }` (수학·영어·과학·코딩·국어·사회)

### GET /v1/tracks — 강좌 목록

- 쿼리: `category_id`, `difficulty`, `q`(제목·강사·태그)
- 성공 `200`: `{ items: TrackSummary[] }` (강좌 수가 적어 페이지 없음)

### GET /v1/tracks/{track_id} — 강좌 상세

- 성공 `200`: `TrackDetail`
- 실패: `404 TRACK_NOT_FOUND`

### GET /v1/contents/{content_id} — 영상·퀴즈

콘텐츠 종류에 따라 영상 또는 퀴즈 정보를 반환한다. 채점 전 정답은 반환하지 않는다. 학습자별 진도는 `GET /v1/learners/{user_id}/contents/{content_id}/progress`로 읽는다. [콘텐츠·진도 스키마](../../packages/schemas/src/lms/v1/learning.ts).

## 수강 현황

### GET /v1/learners/{user_id}/enrollments

- 성공 `200`
  ```ts
  { items: {
      track_id: string;
      enrolled_at: string;              // 처음 course_start 시각
      last_content_id: string | null;    // 마지막으로 연 콘텐츠
      completed_content_ids: string[];   // 완료한 영상·퀴즈
      progress: number;                // 0~100 정수
      completed: boolean;              // 완강(진도 90% 이상)
      completed_at: string | null;     // 처음 90%에 닿은 시각. 이후 취소하지 않음
  }[] }
  ```
- "수강 신청" API는 없다. 처음 `course_start`가 기록되면 `enrollment`가 생긴다. `확정`

## 완강과 진도 계산

LMS 화면과 Papers 대시보드·보고서가 같은 기준으로 센다. `확정`

| 용어 | 기준 |
|---|---|
| 영상 완료 | 그 영상의 `video_complete`가 한 번 이상 있음. `video_complete`는 재생 위치가 영상 길이의 90% 이상일 때 화면이 보낸다 |
| 퀴즈 완료 | 그 퀴즈의 `quiz_submit`이 한 번 이상 있음 |
| 콘텐츠 완료 기록 | 콘텐츠마다 처음 완료한 시각 하나. 다시 완료해도 바꾸지 않는다 |
| 진도(`progress`) | 완료한 영상·퀴즈 수 ÷ 강좌의 전체 영상·퀴즈 수 × 100, 내림한 정수(`content_type=track` 제외) |
| 완강 | 진도 90% 이상. 처음 90%에 닿은 시각을 완강 시각으로 남기고, 그 뒤 콘텐츠가 늘어 진도가 내려가도 완강을 취소하지 않는다 |
| 영상 시청 수 | 학습자가 시작한 서로 다른 영상 수(`video_start`가 있는 영상). 다시 재생은 더하지 않는다 |
| 퀴즈 응시 수 | `quiz_submit` 횟수. 다시 응시도 센다 |
| 기간 집계 | 기간 안에 처음 `course_start`한 학습자를 대상으로, 기간 끝까지 완강했는지 본다 |

> **이유**
> - 90%를 "다 봄"으로 보는 것은 끝인사처럼 끝까지 보지 않아도 되는 부분이 있어서다. 과목 분석 화면의 "90% 시청"과 같은 기준이다.
> - 완강은 진도 90%로 정했다(2026-12-14 팀 결정). 섹션 구조에서는 영상과 퀴즈가 한 강좌에 섞여 있으므로 둘을 같은 무게로 센다. 이전 초안의 "영상 강좌는 영상 전부, 퀴즈 강좌는 퀴즈 전부"는 지웠다.
> - 진도를 내림하는 이유: 반올림하면 89.5%가 90%로 보여 완강이 아닌데 완강처럼 보인다.
> - 지금 강좌는 섹션 2개 × (영상 2 + 퀴즈 1) = 콘텐츠 6개라 5개 완료는 83%다. 이 구성에서는 6개를 모두 끝내야 완강이고, 콘텐츠가 10개 이상인 강좌부터 하나를 남기고도 완강할 수 있다.
> - 완강을 취소하지 않는 이유: 강좌에 콘텐츠를 더하면 이미 완강한 학습자의 진도가 내려간다. 완강률이 소급해서 바뀌면 지난 보고서와 숫자가 맞지 않는다.
> - 처음 완료 시각만 남기면 복습 때문에 완료가 바뀌지 않는다.
> - 기간 집계를 "기간 안에 시작한 학습자"로 두면 완강률의 분모와 분자가 같은 집단이 된다.

## 학습 활동 기록

### POST /v1/learners/{user_id}/events — 활동 기록

- 본문은 `{ log_id, event_time, user_id, content_id, device_os, event_name, position_sec?, previous_position_sec?, watched_sec?, playback_rate? }`다. 경로와 본문 학습자가 같아야 한다. 영상 재생 정보는 최상위 필드이며 탐색 시 previous_position_sec을 보낸다. quiz_submit은 별도 제출 API를 사용한다.
- 성공 `200`은 `{ log_id, completed, progress_status }`다. 진도, 수신 시각과 콘텐츠 종류는 서버에서 정한다. [입력과 응답](../../packages/schemas/src/lms/v1/learning.ts).

- 같은 `log_id`가 다시 오면 저장하지 않고 처음 결과를 돌려준다.
- 같은 트랜잭션에서 학습 로그 저장, 수강 현황·완료 기록 갱신, Outbox에 `lms.learning_log.recorded`를 기록한다. 영상 이벤트일 때만 재생 상세와 `lms.learning_detail.recorded`를 함께 기록한다. `course_start`·`quiz_start`·`quiz_retry`에는 상세 메시지가 없다.
- `event_time`이 받은 시각보다 5분 넘게 미래이거나 24시간 넘게 과거이면 `400 INVALID_EVENT_TIME`. `확정`
- 실패: `400 INVALID_INPUT`(모르는 콘텐츠, 이벤트와 콘텐츠 종류가 안 맞음, 범위 밖 값), `404 LEARNER_NOT_FOUND`

| 화면 동작 | `event_name` |
|---|---|
| 강좌 상세 진입(세션에서 강좌당 처음) | `course_start` (`content_id` = `track_content_id`) |
| 재생 시작·일시 정지·다시 재생 | `video_start`·`video_pause`·`video_resume` |
| 구간 이동·속도 변경 | `video_seek`·`video_rate_change` |
| 재생 중 30초마다 | `video_heartbeat` |
| 90% 도달 | `video_complete` |
| 다 본 영상을 처음부터 | `video_replay` |
| 진도 10% 단위 | `progress_update` |
| 퀴즈 열기·다시 풀기 | `quiz_start`·`quiz_retry` |

> **이유**
> - **`log_id`를 화면이 만드는 이유:** 네트워크가 끊겨 다시 보낼 때 서버가 같은 활동인지 알아본다. 서버가 만들면 재전송마다 로그가 늘어 시청 수가 부풀려진다.
> - **`event_time`을 화면이 보내는 이유:** 발생 시각(`event_time`)과 받은 시각(`received_at`)을 나눠 기록한다. 오프라인 재전송처럼 늦게 도착한 활동도 실제 시각으로 집계해야 한다. 대신 학습자 기기 시계가 크게 틀린 값은 막는다.
> - **`202`인 이유:** 화면은 결과를 기다릴 필요가 없다. 대시보드 반영은 이벤트로 늦게 일어난다.

### POST /v1/learners/{user_id}/quiz-submissions — 퀴즈 제출

- 본문은 `{ log_id, event_time, user_id, content_id, device_os, answers: { question_id, choice_index: number | null }[] }`다. 보기 번호는 0부터 시작한다. 미응답도 null로 포함한다.
- 성공 `200`은 `{ log_id, completed, progress_status, score, correct, questions }`다. questions에는 문항 ID, 정답 보기 번호, 해설과 정오가 포함된다.

- 여러 번 응시할 수 있다. 제출마다 `quiz_submit` 로그 하나와 문항별 응답 상세(미응답 포함)가 쌓인다. `확정`(인프라 아키텍처: 문항별 선택 답은 상세 메시지)
- 같은 `log_id`가 다시 오면 처음 결과를 돌려준다.
- 실패: `400 ANSWER_COUNT_MISMATCH`, `404 CONTENT_NOT_FOUND`

> **이유:** 점수를 화면이 계산해 보내면 고쳐서 보낼 수 있다. 정답을 가진 서버가 채점해야 학부모 리포트 점수를 믿을 수 있다. `log_id`가 제출 하나를 가리켜 따로 `attempt_id`를 두지 않는다.

## 수강평

### GET /v1/tracks/{track_id}/reviews

- 쿼리: `sort`(`created_at:desc` 기본·`rating:desc`·`rating:asc`), `cursor`, `limit`
- 성공 `200`: `{ items: Review[], next_cursor }`
- 감정 분석 결과는 학습자 화면에 주지 않는다. Papers 과목 분석에서만 쓴다.

### PUT /v1/learners/{user_id}/reviews/{track_id} — 쓰기·고치기

- 보내는 값: `{ request_id: UUID, expected_version: number, rating: 1~5, text: string }` (본문 1~2000자) `확정`
- 성공 `200`: `Review` (처음 쓰면 `201`)
- 학습자·강좌마다 하나. 최초 expected_version은 0, 수정은 현재 version이다. 동일 요청 재시도에는 같은 request_id를 쓴다. `확정`
- 처음 쓸 때의 완강 여부를 `completed_at_review`로 저장하고 고쳐도 바꾸지 않는다. `확정`(2026-12-15 사용자 결정)
- 수강 기록(`enrollment`)이 없으면 `409 NOT_ENROLLED`. `확정`
- 본문이 바뀌면 감정 분석을 다시 하고(`pending`), 별점만 바뀌면 기존 분석을 유지한다. ABSA 워커가 내부 LLM 게이트웨이를 통해 저장과 분리해 비동기로 분석한다. `확정`(인프라 아키텍처)
- 이벤트: `lms.review.changed`(저장 때, 분석 완료·실패 때)
- 삭제 API는 없다(미니 LMS 화면에 수강평 삭제가 없다).

> **이유:** 한 사람이 같은 강좌에 별점을 여러 번 남기면 평균이 왜곡된다. 학습자·강좌 쌍을 주소로 써서 "하나만"을 구조로 보장한다.

### GET /v1/learners/{user_id}/reviews/{track_id}

`{ review: Review | null, can_review: boolean }`을 반환한다. [수강평 스키마](../../packages/schemas/src/lms/v1/reviews.ts).

## 바둑이

2026-12-18 결정에 따라 LMS 웹이 현재 강좌와 질문으로 목 응답을 생성한다. 별도 메시지 API, 모델 호출과 서버 대화 저장은 없다.

## 내부 API

Document 전용 내부 리스너(기본 4031)에서 `Authorization: Bearer <LMS_DOCUMENT_TOKEN>`을 검증한다. 인증 실패는 401, 잘못된 입력은 400, 원본 조회 실패는 503이다. 모든 응답은 `Cache-Control: no-store`다. 이메일·토큰·응답 본문을 로그에 남기지 않는다.

### GET /internal/v1/learners/{user_id}/consent

발송 직전 현재 동의를 조회한다. 성공 시 `{ user_id, guardian_email, granted, version, updated_at }`을 반환한다. 없는 학습자는 404다. 시간 초과와 조회 오류는 동의 거부와 구분한다.

### GET /internal/v1/reference

- 동기화한 기준 정보의 최신 revision을 종류·ID 오름차순으로 반환한다. `entity`는 learner, track, section, content, question 중 선택한다. 여러 개면 `?entity=track&entity=section`처럼 반복한다. 생략하면 전체다. limit은 기본 100, 최대 500이다.
- `{ items: ReferencePayload[], next_cursor: string | null }`. 각 항목은 [lms.reference.updated](events.md)의 payload다. 삭제 항목도 포함한다. 새 카탈로그를 넣은 뒤 먼저 `sync:references`를 실행한다. GET은 동기화나 발행을 실행하지 않는다.

- Document 재적재 도구가 `replay=true`를 지정하면 각 항목은 `{ reference, occurred_at, previous }`다. reference는 동일한 최신 payload, occurred_at은 원본 outbox 생성 시각이다. 삭제일 때만 previous에 같은 종류·ID의 직전 revision을 반환한다. 일반 항목은 null이다. 직전 사본이 없거나 유효하지 않으면 503으로 중단한다. replay 옵션도 커서에 포함된다.

### GET /internal/v1/learning-logs

- `after`는 UTC ISO 8601 시각(초 또는 소수 1~3자리, Z)이다. 원래 이벤트의 received_at이 이 값보다 큰 항목을 received_at, log_id 오름차순으로 읽는다. 생략하면 처음부터 읽는다. limit은 기본 100, 최대 1000이다.
- `{ items: { log: LearningLogPayload, detail: LearningDetailPayload | null }[], next_cursor: string | null }`. `include_detail`은 true가 기본이다. false이면 상세를 읽지 않고 null로 반환한다. 영상과 퀴즈 제출 외의 활동도 상세는 null이다.

두 조회 모두 [공유 Zod 계약](../../packages/schemas/src/lms/v1/recovery.ts)을 따른다. next_cursor가 null이 될 때까지 이전 필터를 유지하고 cursor에 반환값을 넣는다. 다른 경로나 필터에 쓰거나 변조하면 400이다. 페이지별 조회이므로 동시 변경 시에는 기간을 겹쳐 다시 읽고 log_id와 (종류, ID, revision)으로 중복을 제거한다. 복구 원본인 lms_outbox를 정리하기 전에 보존 정책과 대체 원본을 마련해야 한다.

## 이 서비스가 내보내는 이벤트

| 이벤트 | `message_type` | 언제 |
|---|---|---|
| `lms.learning_log.recorded` | `learning_log` | 활동 기록, 퀴즈 제출 |
| `lms.learning_detail.recorded` | `learning_detail` | 영상 이벤트, 퀴즈 제출 |
| `lms.review.changed` | `review` | 수강평 쓰기·고치기, 분석 완료·실패 |
| `lms.reference.updated` | `reference` | 동의 변경, 기준 정보 동기화·종료·삭제 |

payload는 [이벤트 명세](events.md)에 있다.
