# LMS API 명세 (v1)

- 상태: `[설계 필요]` 초안. 2026-12-14에 미니 LMS 화면(강좌 목록·상세, 영상·퀴즈 학습 화면, 섹션 구조·바둑이 탭 PR #83)을 기준으로 다시 썼다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `lms`는 참고만 했다.
- 서비스: `apps/lms_api` · 스키마 `lms`
- 책임: 데모 학습자, 강좌 → 섹션 → 콘텐츠, 학습 로그·재생·응답 상세, 수강평과 감정 분석, 보호자 이메일·동의의 **원본** `확정`
- 부르는 쪽: `apps/lms_web`(학습자 화면), Document·doc_export(내부 API)
- 기준: [공통 규칙](../common-rules.md), [이벤트 명세](events.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 | 화면 |
|---|---|---|---|
| GET | `/v1/learners` | 프로필 선택용 학습자 목록 | 학습자 선택(미구현) |
| GET | `/v1/learners/{user_id}` | 학습자 프로필과 동의 | 프로필(미구현) |
| PUT | `/v1/learners/{user_id}/consent` | 보호자 전달 동의 바꾸기 | 프로필(미구현) |
| GET | `/v1/categories` | 과목 목록 | 강좌 목록 필터 |
| GET | `/v1/tracks` | 강좌 목록 | 강좌 목록 |
| GET | `/v1/tracks/{track_id}` | 강좌 상세(섹션·콘텐츠) | 강좌 상세, 학습 화면 커리큘럼 |
| GET | `/v1/contents/{content_id}/quiz` | 퀴즈 문항(정답 없음) | 퀴즈 |
| GET | `/v1/learners/{user_id}/enrollments` | 내 수강 현황·진도 | 이어서 학습하기, 진도 |
| POST | `/v1/learners/{user_id}/events` | 학습 활동 기록 | 강좌 진입, 영상 플레이어 |
| POST | `/v1/learners/{user_id}/quiz-submissions` | 퀴즈 제출과 채점 | 퀴즈 |
| GET | `/v1/tracks/{track_id}/reviews` | 수강평 목록 | 강좌 상세 수강평 |
| PUT | `/v1/learners/{user_id}/reviews/{track_id}` | 내 수강평 쓰기·고치기 | 수강평 쓰기(미구현) |
| POST | `/v1/learners/{user_id}/assistant/messages` | 바둑이에게 묻기 `[설계 필요]` | 학습 화면 바둑이 탭 |
| GET | `/internal/v1/learners/{user_id}/guardian-consent` | 보호자 이메일·현재 동의 | (doc_export 발송 직전) |
| GET | `/internal/v1/reference` | 기준 정보 전체 | (Document 사본 맞추기) |
| GET | `/internal/v1/learning-logs` | 학습 로그·상세 다시 받기 | (Document 사본 맞추기) |

인증은 없다. 경로의 `user_id`로 학습자를 정한다. `확정`(로그인 없음)

> **이유:** 기획서가 미니 LMS의 로그인·가입을 빼고 시드 학습자 5명 중 하나를 골라 체험하도록 확정했다. 경로 이름은 학습 로그 필드(`user_id`, `track_id`, `content_id`)에 맞췄다. 화면 코드의 `course`·`lesson`은 API를 붙일 때 `track`·`content`로 바꾼다.

## 데이터 모양

```ts
type Learner = {
  user_id: string;               // learner01 ~ learner05
  name: string;                 // 학습자 1 ~ 5
  consent: { granted: boolean; updated_at: string };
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

type QuizForLearner = {
  content_id: string; track_id: string; section_id: string; title: string;
  questions: { question_id: string; position: number; prompt: string; choices: string[] }[];  // 정답·해설 없음
};

type Review = {
  review_id: string; track_id: string; user_id: string; learner_name: string;
  rating: 1 | 2 | 3 | 4 | 5; text: string;
  completed_at_review: boolean;   // 처음 쓴 순간 완강했는지(고쳐도 바뀌지 않음)
  created_at: string; updated_at: string;
};
```

- 강좌는 **강좌 → 섹션 → 콘텐츠(영상·퀴즈)** 구조다. `확정`(2026-12-14 팀 결정) 미니 LMS 시드는 섹션 2개 × (영상 2개 + 마지막 퀴즈 1개)다. 섹션 안 콘텐츠 개수는 API가 제한하지 않는다. `확정`
- 학습자 학년은 API에 없다. 화면이 하드코딩한다. `기획`
- 화면 표기 `입문`·`초급`·`중급`은 `basic`·`intermediate`·`advanced`로 바꾼다(화면 후속 작업). `기획`

> **이유**
> - 화면에 보호자 이메일 전체를 주지 않는다. 로그인이 없는 사이트라 누구나 프로필을 열 수 있다. 전체 주소는 메일을 보내는 내부 API에서만 준다.
> - 퀴즈 문항 조회에서 정답·해설을 뺀다. 개발자 도구로 정답을 보면 점수가 의미 없어진다. 정답은 제출 뒤 채점 응답으로만 준다.
> - `counts`를 목록에 넣는 이유: 강좌 카드가 "영상 4개 · 퀴즈 2개 · 52분"을 보여 준다. 목록마다 상세를 다시 부르지 않게 한다.
> - 이전 초안의 영상 강좌·퀴즈 강좌 짝(`kind`, `related_course_id`, `paired_track_id`)은 섹션 구조로 바꾸면서 지웠다. 화면에도 없다.

## 학습자

### GET /v1/learners — 학습자 목록

- 성공 `200`: `{ items: Learner[] }` (5명, 페이지 없음)

### GET /v1/learners/{user_id}

- 성공 `200`: `Learner`
- 실패: `404 LEARNER_NOT_FOUND`

### PUT /v1/learners/{user_id}/consent — 동의 바꾸기

- 보내는 값: `{ granted: boolean }`
- 성공 `200`: `Learner`
- 같은 트랜잭션에서 동의를 바꾸고, 동의 이력을 한 줄 남기고, Outbox에 `lms.reference.changed`(`guardian_consent`)를 기록한다. `확정`(인프라 아키텍처: 동의 변경은 기준 정보 메시지)
- 시드: `learner05`만 미동의. 보호자 이메일은 화면에서 바꾸지 않는다. `기획`

> **이유:** 동의는 켜고 끄는 상태 하나라서 `PUT`이 맞다. 같은 요청을 두 번 보내도 결과가 같다. 값이 그대로면 이력·이벤트를 만들지 않는다.

## 강좌

### GET /v1/categories

- 성공 `200`: `{ items: { id, name }[] }` (수학·영어·과학·코딩·국어·사회)

### GET /v1/tracks — 강좌 목록

- 쿼리: `category_id`, `difficulty`, `q`(제목·강사·태그)
- 성공 `200`: `{ items: TrackSummary[] }` (강좌 수가 적어 페이지 없음)

### GET /v1/tracks/{track_id} — 강좌 상세

- 성공 `200`: `TrackDetail`
- 실패: `404 TRACK_NOT_FOUND`

### GET /v1/contents/{content_id}/quiz — 퀴즈 문항

- 성공 `200`: `QuizForLearner`
- 실패: `404 CONTENT_NOT_FOUND`(없거나 퀴즈가 아님)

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

- 보내는 값
  ```ts
  {
    log_id: string;             // 화면이 만드는 UUID
    event_time: string;         // 행동한 시각(UTC)
    event_name: LearningEventName;     // 이벤트 명세 참고. quiz_submit은 제출 API로만
    content_id: string;
    progress_status: number;    // 0~100
    playback?: {               // 영상 이벤트에 필수
      position_sec: number;
      prev_position_sec?: number;      // video_seek에 필수
      playback_rate: 1 | 1.5 | 2 | 8;
    };
  }
  ```
- 성공 `202`: `{ log_id, received_at }`
- 서버가 정하는 값: `received_at`, `device_os`(User-Agent), `schema_version`(`'1.0'`), `batch_id`(`null`), `content_type`, `track_id`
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

- 보내는 값: `{ log_id: string, event_time: string, content_id: string, answers: (number | null)[] }`
  - `answers[i]`는 `position` 순서 i번째 문항에서 고른 보기(0부터). 안 고르면 `null`
- 성공 `201`
  ```ts
  {
    log_id: string; content_id: string;
    score: number;              // 정답 수 ÷ 문항 수 × 100, 정수. 미응답은 오답
    results: { question_id: string; selected_choice_index: number | null; correct_choice_index: number;
               is_correct: boolean; explanation: string | null }[];
    received_at: string;
  }
  ```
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

- 보내는 값: `{ rating: 1~5, text: string }` (본문 1~2000자) `확정`
- 성공 `200`: `Review` (처음 쓰면 `201`)
- 학습자·강좌마다 하나. 다시 보내면 고친다. `확정`
- 처음 쓸 때의 완강 여부를 `completed_at_review`로 저장하고 고쳐도 바꾸지 않는다. `확정`(2026-12-15 사용자 결정)
- 수강 기록(`enrollment`)이 없으면 `409 NOT_ENROLLED`. `확정`
- 본문이 바뀌면 감정 분석을 다시 하고(`pending`), 별점만 바뀌면 기존 분석을 유지한다. 분석은 저장과 분리해 비동기로 재시도한다. `확정`(인프라 아키텍처)
- 이벤트: `lms.review.changed`(저장 때, 분석 완료·실패 때)
- 삭제 API는 없다(미니 LMS 화면에 수강평 삭제가 없다).

> **이유:** 한 사람이 같은 강좌에 별점을 여러 번 남기면 평균이 왜곡된다. 학습자·강좌 쌍을 주소로 써서 "하나만"을 구조로 보장한다.

## 바둑이 `[설계 필요]`

지금 화면(PR #83)은 이 API 없이 지금 보는 수업 정보로 정해진 문장을 돌려준다. 붙일 때 아래 모양을 기본안으로 한다.

### POST /v1/learners/{user_id}/assistant/messages

- 보내는 값
  ```ts
  {
    track_id: string;
    content_id: string | null;      // 지금 보는 영상·퀴즈
    question: string;              // 1~500자
    history: { role: 'user' | 'assistant'; text: string }[];   // 최근 대화, 최대 10개
  }
  ```
- 성공 `200`: `{ answer: string, blocked: null | { reason: string; message: string } }`
- 퀴즈 화면에서는 정답 보기를 직접 알려 주지 않는다(화면 기본값과 같음). `확정`
- 실패: `503 ASSISTANT_UNAVAILABLE`(GPU Spot 중단 등)

> **이유**
> - 바둑이 대화는 저장하지 않는다(기획서 `[확정]`). 그래서 대화 맥락은 화면이 최근 대화를 함께 보낸다. 서버는 상태를 갖지 않는다.
> - 받는 서비스(`lms_api`가 vLLM으로 넘길지, 별도 서비스인지)와 모델 적용 방법(AI Lab 선정 결과)은 정해지지 않았다. 인프라 네임스페이스는 `lms`에 바둑이 서빙을 둔다.

## 내부 API

모두 mTLS 신원으로 호출 서비스를 확인한다.

### GET /internal/v1/learners/{user_id}/guardian-consent — 발송 직전 동의 확인

- 누가: doc_export
- 성공 `200`: `{ user_id, guardian_email, consent: { granted: boolean, updated_at } }`
- 실패: `404 LEARNER_NOT_FOUND`. 서버 오류·시간 초과는 호출한 쪽이 "확인 불가"로 다룬다(동의 거부로 보지 않는다). `기획`

> **이유:** 기획서가 "수동·예약 모두 발송 직전에 `doc_export`가 LMS API에서 현재 동의를 확인한다"고 확정했다. 사본은 화면과 예약에 쓰고, 마지막 판단은 원본으로 한다.

### GET /internal/v1/reference — 기준 정보 전체

- 누가: Document
- 쿼리: `entity`(여러 개 가능), `cursor`, `limit`(최대 500)
- 성공 `200`: `{ items: { entity, id, source_version, source_updated_at, data }[], next_cursor }` (`lms.reference.changed`의 payload와 같은 모양)

### GET /internal/v1/learning-logs — 학습 로그·상세 다시 받기

- 누가: Document
- 쿼리: `after`(이 `received_at` 이후), `include_detail`(기본 `true`), `cursor`, `limit`(최대 1000)
- 성공 `200`: `{ items: { log: LearningLogPayload; detail: LearningDetailPayload | null }[], next_cursor }`

> **이유:** 이벤트가 DLQ에 쌓였거나 Document를 새로 띄웠을 때 빠진 사본을 다시 채울 길이 필요하다. Document는 `log_id`·엔티티 ID로 중복을 거르므로 겹쳐 받아도 안전하다.

## 이 서비스가 내보내는 이벤트

| 이벤트 | `message_type` | 언제 |
|---|---|---|
| `lms.learning_log.recorded` | `learning_log` | 활동 기록, 퀴즈 제출 |
| `lms.learning_detail.recorded` | `learning_detail` | 영상 이벤트, 퀴즈 제출 |
| `lms.review.changed` | `review` | 수강평 쓰기·고치기, 분석 완료·실패 |
| `lms.reference.changed` | `reference` | 동의 변경, 강좌·문항·분석 항목 시드·수정 |

payload는 [이벤트 명세](events.md)에 있다.
