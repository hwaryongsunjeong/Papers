# LMS API 명세 (v1)

- 상태: `[설계 필요]` 초안
- 서비스: `apps/lms_api` · 스키마 `lms`
- 책임: 데모 학습자 프로필, 강좌·영상·퀴즈, 학습 로그·퀴즈 응시·별점·강의평, 보호자 이메일·동의의 **원본** `기획`
- 부르는 쪽: `apps/lms_web`(학습자 화면), Document·doc_export(내부 API)
- 기준: [공통 규칙](../common-rules.md), [이벤트 명세](events.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 |
|---|---|---|
| GET | `/v1/learners` | 프로필 선택용 학습자 목록 |
| GET | `/v1/learners/{learnerId}` | 학습자 프로필 |
| PUT | `/v1/learners/{learnerId}/consent` | 보호자 전달 동의 바꾸기 |
| GET | `/v1/courses` | 강좌 목록 |
| GET | `/v1/courses/{courseId}` | 강좌 상세(영상·퀴즈 목록) |
| GET | `/v1/quizzes/{quizId}` | 퀴즈 문항 (정답 없음) |
| GET | `/v1/learners/{learnerId}/enrollments` | 내 수강 현황 |
| POST | `/v1/learners/{learnerId}/activities` | 학습 활동 기록(강좌 진입·영상 재생·진행·구간 이동) |
| POST | `/v1/learners/{learnerId}/quiz-attempts` | 퀴즈 제출과 채점 |
| GET | `/v1/courses/{courseId}/reviews` | 강의평 목록 |
| PUT | `/v1/learners/{learnerId}/reviews/{courseId}` | 내 강의평 쓰기·고치기 |
| DELETE | `/v1/learners/{learnerId}/reviews/{courseId}` | 내 강의평 지우기 |
| GET | `/internal/v1/learners/{learnerId}/contact` | 보호자 이메일·현재 동의 (발송 직전 확인) |
| GET | `/internal/v1/courses` | 강좌 카탈로그 전체 (사본 맞추기) |
| GET | `/internal/v1/learning-logs` | 학습 로그 다시 받기 (과거 데이터 동기화) |

인증은 없다. 경로의 `learnerId`로 학습자를 정한다. `기획`(로그인 없음)

> **이유:** 기획서가 미니 LMS의 로그인·가입을 빼고 시드 학습자 5명 중 하나를 골라 체험하도록 확정했다. 학습자 ID를 경로에 두면 "누구의 활동인가"가 주소에서 바로 보이고, 화면은 고른 학습자 ID만 기억하면 된다.

## 데이터 모양

```ts
type Learner = {
  id: string;               // learner01 ~ learner05
  name: string;             // 학습자 1 ~ 5
  grade: string | null;     // 중학 1학년 등
  consent: { granted: boolean; updatedAt: string };
  parentEmailMasked: string; // p*******1@example.com
};

type CourseKind = 'video' | 'quiz';
type CourseSummary = {
  id: string;               // integer-m1, integer-m1-quiz
  kind: CourseKind;
  relatedCourseId: string | null;  // 짝 강좌(영상 ↔ 퀴즈)
  title: string; subtitle: string;
  category: string; level: string; grade: string;
  instructorName: string;
  ratingAverage: number | null;    // 소수 첫째 자리
  reviewCount: number;
  learnerCount: number;
  updatedAt: string;
};
type CourseDetail = CourseSummary & {
  description: string[]; goals: string[]; audience: string[];
  sections: { title: string; items: (VideoItem | QuizItem)[] }[];
};
type VideoItem = { kind: 'video'; id: string; order: number; title: string; seconds: number; summary: string };
type QuizItem  = { kind: 'quiz';  id: string; order: number; title: string; questionCount: number };

type QuizForLearner = {
  id: string; courseId: string; title: string;
  questions: { id: string; no: number; prompt: string; choices: string[] }[];  // 정답·해설 없음
};

type Review = {
  courseId: string; learnerId: string; learnerName: string;
  rating: 1 | 2 | 3 | 4 | 5; text: string;
  createdAt: string; updatedAt: string;
};
```

> **이유**
> - 화면에 보호자 이메일 전체를 주지 않고 가린 값만 준다. 로그인이 없는 사이트라 누구나 학습자 프로필을 열 수 있기 때문이다. 실제 이메일은 메일을 보내는 내부 API에서만 준다.
> - 퀴즈 문항 조회에 정답·해설을 빼는 이유: 브라우저 개발자 도구로 정답을 볼 수 있으면 점수가 의미 없어진다. 정답은 제출 뒤 채점 응답으로만 준다.
> - 영상 강좌와 퀴즈 강좌를 따로 두고 `relatedCourseId`로 잇는 것은 이미 만든 화면과 천재교육 데이터셋 구조를 따른 것이다. 짝은 운영자가 정한다(데이터셋에 공통 필드가 없다).

## 학습자

### GET /v1/learners — 학습자 목록

- 성공 `200`: `{ items: Learner[] }` (5명, 페이지 없음)

### GET /v1/learners/{learnerId} — 학습자 프로필

- 성공 `200`: `Learner`
- 실패: `404 LEARNER_NOT_FOUND`

### PUT /v1/learners/{learnerId}/consent — 동의 바꾸기

- 보내는 값: `{ granted: boolean }`
- 성공 `200`: `Learner`
- 이벤트: `lms.learner.consent_changed`를 같은 트랜잭션의 Outbox에 기록한다.
- 시드: `learner05`만 미동의. `기획`

> **이유:** 동의는 켜고 끄는 상태 하나라서 `PUT`(그 값으로 덮어쓰기)이 맞다. 같은 요청을 두 번 보내도 결과가 같아서 재시도가 안전하다.

## 강좌

### GET /v1/courses — 강좌 목록

- 쿼리: `kind`(`video`·`quiz`), `category`, `q`
- 성공 `200`: `{ items: CourseSummary[] }` (강좌 수가 적어 페이지 없음)

### GET /v1/courses/{courseId} — 강좌 상세

- 성공 `200`: `CourseDetail`
- 실패: `404 COURSE_NOT_FOUND`

### GET /v1/quizzes/{quizId} — 퀴즈 문항

- 성공 `200`: `QuizForLearner`

> **이유:** 강좌 상세에는 문항 개수만 넣고, 문항 본문은 퀴즈를 열 때 따로 받는다. 강좌 상세가 가벼워지고, 문항 조회 시점과 제출 시점을 분리할 수 있다.

## 수강 현황

### GET /v1/learners/{learnerId}/enrollments — 내 수강 현황

- 성공 `200`
  ```ts
  { items: {
      courseId: string;
      startedAt: string;               // 처음 course_start 시각
      completedItemIds: string[];      // 다 본 영상, 마친 퀴즈 (아래 완강과 진도 계산)
      lastItemId: string | null;
      progress: number;                // 0~100
  }[] }
  ```
- 따로 "수강 신청" API는 없다. 처음 `course_start` 활동이 기록되면 수강 중으로 본다. `제안`

> **이유:** 기획서의 로그 규칙에 수강 신청 단계가 없다. 별도 신청 표를 만들면 "신청은 했는데 로그는 없음" 같은 어긋남이 생긴다. 로그에서 계산하면 원천이 하나다.

## 완강과 진도 계산

LMS 화면(수강 현황)과 Papers 대시보드·보고서가 같은 기준으로 센다. `제안`

| 용어 | 기준 |
|---|---|
| 영상 다 봄 | 그 영상의 `progress_update` 중 가장 큰 값이 90 이상 |
| 퀴즈 마침 | 그 퀴즈를 한 번 이상 제출 |
| 영상 강좌 완강 | 강좌의 모든 영상을 다 봄 |
| 퀴즈 강좌 완강 | 강좌의 모든 퀴즈를 마침 |
| 강좌 진도(`progress`) | 다 본 영상(또는 마친 퀴즈) 수 ÷ 전체 수 × 100, 정수 |
| 다시 볼 때 | 같은 영상을 여러 번 봐도 진도는 가장 큰 값 하나만 센다. 되감기·다시 보기는 진도를 낮추지 않는다 |
| 영상 시청 수 | 학습자가 시작한 서로 다른 영상 수(`video_start`가 있는 영상). 다시 재생은 더하지 않는다 |
| 퀴즈 응시 수 | 제출 횟수. 다시 응시도 센다 |
| 기간 집계 | 기간 안에 처음 `course_start`한 학습자를 대상으로, 기간 끝(`to`)까지 완강했는지 본다 |

- 짝 강좌(영상 ↔ 퀴즈)는 완강을 따로 센다. 영상 강좌 완강에 퀴즈 강좌 제출은 필요 없다.

> **이유**
> - 90%를 "다 봄"으로 보는 것은 엔딩 크레딧·마무리 인사처럼 끝까지 보지 않아도 되는 부분이 있기 때문이다. 이미 만든 화면(강좌 로그의 "90% 이상 본 학생")도 이 기준이다.
> - 다시 볼 때 가장 큰 값만 세지 않으면, 복습하려고 앞부분을 다시 연 학생의 진도가 거꾸로 줄어든다.
> - 영상 시청 수를 "서로 다른 영상 수"로 두는 이유: 같은 영상을 다섯 번 튼 학생이 다섯 개를 본 것처럼 부풀지 않게 하려는 것이다. 반복 재생 자체는 시청 곡선(되감기)에서 따로 본다.
> - 퀴즈 응시는 기획서가 "여러 번 응시할 수 있고 응시마다 로그가 쌓인다"고 정해서 횟수로 센다.
> - 기간 집계를 "기간 안에 시작한 학습자" 기준으로 두는 이유: 기간 전에 시작해 기간 안에 끝낸 학생까지 섞으면 완강률 분모와 분자가 다른 집단이 된다. 화면의 "기간 안에 수강을 시작한 학생 수"와 같은 정의다.
> - 짝 강좌를 따로 세는 것은 천재교육 데이터셋처럼 영상·퀴즈 강좌가 별개 상품이기 때문이다.

## 학습 활동 기록

### POST /v1/learners/{learnerId}/activities — 활동 기록

- 보내는 값
  ```ts
  {
    logId: string;            // 화면이 만드는 UUID
    batchId: string;          // 프로필을 고를 때 화면이 만드는 값, batch_YYYYMMDD_HHmmss
    eventName: 'course_start' | 'video_start' | 'progress_update' | 'video_seek';
    contentId: string;        // 영상 id (course_start는 강좌 id)
    progressStatus: number;   // course_start·video_start는 0, progress_update는 10 단위
    positionSec?: number;     // 영상 재생 위치(초). 영상 이벤트에 필수
    fromSec?: number;         // video_seek만: 이동 전 위치
  }
  ```
- 성공 `202`: `{ logId, eventTime }`
- 서버가 정하는 값: `eventTime`(받은 시각, UTC), `deviceOs`(User-Agent에서 추출), `schemaVersion`(`1.1`), `courseId`
- 같은 `logId`가 다시 오면 저장하지 않고 처음 결과를 돌려준다.
- 이벤트: `lms.learning_log.recorded`
- 실패: `400 INVALID_INPUT`(모르는 contentId, 범위 밖 값), `404 LEARNER_NOT_FOUND`

> **이유**
> - **`logId`를 화면이 만드는 이유:** 네트워크가 끊겨 화면이 다시 보낼 때, 서버가 같은 활동인지 알아볼 수 있다. 서버가 ID를 만들면 재전송마다 새 로그가 생겨 시청 수가 부풀려진다.
> - **시각·기기를 서버가 정하는 이유:** 학습자 컴퓨터의 시계는 틀릴 수 있다. 집계 기준 시각은 서버 하나로 맞춘다. 기기 종류는 기획서대로 User-Agent에서 뽑는다.
> - **`positionSec`·`video_seek`를 더하는 이유:** 과목 분석 대시보드의 "영상 구간별 이탈·되감기" 차트는 영상의 몇 초에서 떠났는지, 어디로 되감았는지가 있어야 그릴 수 있다. 기획서의 v7 로그(`progress_update` 10% 단위)만으로는 30초 구간을 알 수 없다. 데이터 사전 "함께 정할 것" 2번의 제안이며, 빼기로 하면 이 차트도 뺀다. `제안`
> - **`schemaVersion`을 `1.1`로 올리는 이유:** 필드를 더한 것이라 기존 CSV 열은 그대로 두고, 새 필드가 있는 로그인지 구분할 수 있게 한다.
> - **`202`인 이유:** 활동 기록은 화면이 결과를 기다릴 필요가 없다. 원본 저장만 하면 대시보드 반영은 이벤트로 늦게 일어난다.

### POST /v1/learners/{learnerId}/quiz-attempts — 퀴즈 제출

- 보내는 값: `{ attemptId: string, logId: string, batchId: string, quizId: string, answers: number[] }`
  - `answers[i]`는 i번 문항에서 고른 보기 번호(0부터)
- 성공 `201`
  ```ts
  {
    attemptId: string; quizId: string;
    score: number;                       // 정답 수 ÷ 문항 수 × 100, 정수
    results: { questionId: string; chosen: number; answer: number; correct: boolean; explanation: string }[];
    submittedAt: string;
  }
  ```
- 여러 번 응시할 수 있다. 응시마다 `quiz_submit` 로그가 하나 쌓인다. `기획`
- 같은 `attemptId`가 다시 오면 처음 결과를 돌려준다.
- 이벤트: `lms.learning_log.recorded`(`quiz_submit`, `score`) + `lms.quiz_attempt.submitted`(문항별 선택)
- 실패: `400 ANSWER_COUNT_MISMATCH`, `404 QUIZ_NOT_FOUND`

> **이유**
> - **서버가 채점하는 이유:** 점수를 화면이 계산해 보내면 고쳐서 보낼 수 있다. 정답을 가진 서버가 계산해야 학부모 리포트의 점수를 믿을 수 있다.
> - **문항별 선택을 따로 이벤트로 보내는 이유:** 대시보드의 "보기별 선택 비율", "오개념 문항" 분석에 필요하다. 학습 로그는 CSV와 같은 평평한 한 줄 형식이라 배열을 넣기 어렵다. 그래서 퀴즈 응시를 별도 이벤트로 둔다. 데이터 사전 "함께 정할 것" 2번의 제안이다. `제안`

## 강의평

### GET /v1/courses/{courseId}/reviews — 강의평 목록

- 쿼리: `sort`(`createdAt:desc`·`rating:desc`·`rating:asc`), `cursor`, `limit`
- 성공 `200`: `{ items: Review[], nextCursor }`

### PUT /v1/learners/{learnerId}/reviews/{courseId} — 강의평 쓰기·고치기

- 보내는 값: `{ rating: 1~5, text: string }` (본문 1~1000자)
- 성공 `200`: `Review` (처음 쓰면 `201`)
- 학습자 한 명이 강좌마다 강의평 하나. 다시 보내면 고친다. `제안`
- 수강 기록(`course_start`)이 없는 강좌에는 쓸 수 없다: `409 NOT_ENROLLED`. `제안`
- 이벤트: `lms.review.changed`

### DELETE /v1/learners/{learnerId}/reviews/{courseId} — 강의평 지우기

- 성공 `204`. 이벤트: `lms.review.changed`(`deleted: true`)

> **이유**
> - 한 사람이 같은 강좌에 별점을 여러 번 남기면 평균이 왜곡된다. 학습자·강좌 쌍을 주소로 써서 "하나만"을 구조로 보장한다. 데이터 사전 "함께 정할 것" 3번의 제안이다.
> - 수강하지 않은 강좌의 강의평을 막아야 "완강자 후기 vs 미완강자 후기" 분석이 의미를 가진다.

## 바둑이 챗봇

- 학습자 화면의 바둑이 챗봇 API는 `[설계 필요]`.
- 어느 서비스가 받을지(lms_api가 vLLM으로 넘길지, 별도 서비스가 받을지)와 어떤 모델을 쓸지(AI Lab 선정 결과 적용 방법)가 정해지지 않았다. `기획`(LMS 적용 방법은 설계 필요)

## 내부 API

모두 mTLS 신원으로 호출 서비스를 확인한다.

### GET /internal/v1/learners/{learnerId}/contact — 보호자 연락처와 현재 동의

- 누가: doc_export(메일 발송 직전), Document(발송 확인 창)
- 성공 `200`: `{ learnerId, name, parentEmail, consent: { granted, updatedAt } }`
- 실패: `404 LEARNER_NOT_FOUND`. 서버 오류·시간 초과는 호출한 쪽이 "확인 불가"로 다룬다(동의 거부로 보지 않는다). `기획`

> **이유**
> - 기획서가 "발송 직전에 LMS API로 현재 동의를 확인한다"고 확정했다.
> - 보호자 이메일도 여기서만 준다. Document가 이메일 사본을 들고 있지 않으면, 개인정보가 저장되는 곳이 LMS 한 군데로 줄어든다. 발송 확인 창에도 같은 API로 최신 값을 보여 준다.

### GET /internal/v1/courses — 강좌 카탈로그

- 누가: Document
- 성공 `200`: `{ items: (CourseDetail & { quizzes: QuizWithAnswers[] })[] }`
  - `QuizWithAnswers`는 문항에 `answer`(정답 보기 번호)와 `explanation`을 포함한다.

> **이유:** 대시보드는 문항별 정답률을 계산하려면 정답이 필요하다. 평소에는 `lms.course.published` 이벤트로 사본을 맞추고, 처음 연결하거나 사본이 틀어졌을 때 이 API로 한 번에 다시 맞춘다.

### GET /internal/v1/learning-logs — 학습 로그 다시 받기

- 누가: Document
- 쿼리: `after`(이 시각 이후, `eventTime` 기준), `cursor`, `limit`(최대 1000)
- 성공 `200`: `{ items: LearningLog[], nextCursor }` (`LearningLog`는 [이벤트 명세](events.md)의 payload와 같다)

> **이유:** 이벤트가 DLQ에 쌓였거나 Document를 새로 띄웠을 때, 빠진 로그를 다시 채울 길이 필요하다(기획: 과거 데이터 동기화는 풀스택 설계). Document는 `logId`로 중복을 거르므로 겹쳐 받아도 안전하다.

## 이 서비스가 내보내는 이벤트

| 이벤트 | 언제 |
|---|---|
| `lms.learning_log.recorded` | 활동 기록, 퀴즈 제출 |
| `lms.quiz_attempt.submitted` | 퀴즈 제출 |
| `lms.review.changed` | 강의평 쓰기·고치기·지우기 |
| `lms.learner.consent_changed` | 동의 바꾸기 |
| `lms.course.published` | 강좌·문항 시드 반영, 강좌 정보 수정 |

payload는 [이벤트 명세](events.md)에 있다.
