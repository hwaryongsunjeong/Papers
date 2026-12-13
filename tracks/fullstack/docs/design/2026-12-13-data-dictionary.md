# 데이터 사전 초안 — API·이벤트·DB가 함께 쓰는 이름

- 날짜: 2026-12-13
- 상태: `[설계 필요]` 초안. 인프라 담당(DB 스키마)과 풀스택(API·이벤트 명세)이 이 문서로 이름을 먼저 맞춘다. 합의한 내용은 `contracts/` 공통 규칙으로 옮긴다.
- 함께 보는 문서: [계약 공통 규칙](../../../../contracts/common-rules.md)과 서비스별 명세(`contracts/specs/`). 이 문서의 이름은 명세와 같다.
- 근거: [기획서 v8](../../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../../docs/SPEC.md), `apps/papers_web`·`apps/lms_web` 화면이 쓰는 타입, `infra/terraform/data/messaging.tf`
- 표의 **근거** 열
  - `기획`: 기획서·SPEC에 적힌 값
  - `화면`: 이미 만든 화면이 필요로 하는 값
  - `기존`: 지금 코드·인프라가 이미 쓰는 값
  - `제안`: 이 문서와 명세가 처음 내는 안 (합의 전)

## 1. 공통 규칙 (요약)

자세한 내용과 이유는 [계약 공통 규칙](../../../../contracts/common-rules.md)에 있다.

| 항목 | 제안 | 근거 |
|---|---|---|
| 필드 표기 | DB는 `snake_case`, API·이벤트 JSON은 `camelCase`. 학습 로그 CSV 열은 기획서대로 `snake_case`(`log_id` 등) | `기존`(JSON) `제안`(DB) |
| ID | 서비스가 만드는 행은 UUID 문자열. 시드로 고정하는 값은 사람이 읽는 키(`learner01`, 강좌 슬러그 `integer-m1`). 다른 서비스의 ID는 문자열로만 저장하고 외래 키를 걸지 않는다 | `기획`(외래 키 금지) `제안` |
| 시각 | UTC ISO 8601 `2026-12-13T06:30:00Z`. 날짜만이면 `YYYY-MM-DD`(KST 기준 하루) | `제안` |
| enum 값 | 영문 소문자 `snake_case`. 역할만 `STAFF`·`LEAD`·`CEO`. 한국어 표시 이름은 웹이 가진다 | `제안` |
| 수치 | 원천·사본은 개수로 저장하고 비율은 집계에서 계산. API 비율은 0~100 정수, 별점 평균은 소수 첫째 자리 | `제안` |
| 동시 수정 | 고칠 수 있는 행은 정수 `version` | `기존` |
| 삭제 | 문서는 `deleted_at`으로 표시(오목이 색인 삭제 전파). 강의평은 실제로 지우고 이벤트로 알린다 | `제안` |
| 개인정보 | 보호자 이메일은 LMS에만 둔다. Document·이벤트에 사본을 두지 않는다 | `제안` |

## 2. 서비스별 엔티티

### Identity (`identity` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| department | `key`(`service`·`lab`), `name` | `기획` |
| user | `id`, `loginId`, `name`, `role`, `departmentKey`(대표는 `null`), `isActive`, `mustChangePassword`, `createdAt`, `version`. 비밀번호는 해시만 | `기획` |
| password_reset_event | `userId`, `actorId`, `createdAt` | `기획` |
| session | 지금은 쿠키 `pb_session` 세션. v8 인증 방식은 설계 필요 | `기존` |

### LMS (`lms` 스키마, 원본)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| learner | `id`(`learner01`~`05`), `name`, `grade`, `parentEmail`, `consentGranted`, `consentUpdatedAt`. 로그인 없음, `learner05`만 미동의 | `기획` |
| course | `id`, `kind`(`video`·`quiz`), `relatedCourseId`, `title`, `subtitle`, `category`, `level`, `grade`, `instructorName`(문자열), `courseVersion`, `updatedAt` | `화면` `제안` |
| video | `id`, `courseId`, `order`, `title`, `seconds`, `summary` | `화면` |
| quiz | `id`, `courseId`, `order`, `title` | `기획` `화면` |
| question | `id`, `quizId`, `no`, `prompt`, `choices[]`, `answer`(0부터), `explanation` | `화면` |
| learning_log | `logId`, `eventTime`, `learnerId`(CSV는 `user_id`), `courseId`, `contentId`, `eventName`, `progressStatus`, `score`, `positionSec`, `fromSec`, `schemaVersion`(`1.1`), `batchId`, `deviceOs` | `기획`(v7 기본 필드) `제안`(`courseId`·`positionSec`·`fromSec`) |
| quiz_attempt | `attemptId`, `logId`, `learnerId`, `courseId`, `quizId`, `answers[]`(문항별 고른 보기·정답 여부), `score`, `submittedAt` | `제안` |
| review (강의평) | 키 `(courseId, learnerId)`, `rating`(1~5), `text`, `completed`(쓴 시점 완강 여부), `createdAt`, `updatedAt`. 학습자당 강좌별 하나 | `기획` `제안` |
| outbox | 원본 변경과 같은 트랜잭션에 기록하는 보낼 이벤트 | `기획` |

- 수강 신청 표는 두지 않는다. 처음 `course_start` 로그로 수강 중을 판단한다. `제안`

### Document (`document` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| document | `id`, `departmentKey`, `kind`, `status`, `title`, `body`(블록 JSON), `snapshot`(정형 문서 숫자 JSON), `templateId`, `authorId`, `createdAt`, `updatedAt`, `approvedAt`, `approvedBy`, `deletedAt`, `version` | `기획` `화면` |
| document_event (감사 이력) | `documentId`, `actorId`, `action`, `fromStatus`, `toStatus`, `reason`, `createdAt` | `기획`(팀장 본인 승인 기록) |
| comment | `id`, `documentId`, `authorId`, `text`, `replyTo`, `kind`(`comment`·`rejection`), `createdAt`, `updatedAt`, `version` | `화면` |
| template | `id`, `departmentKey`(기본 템플릿은 `null`), `title`, `blocks`, `isBase` | `화면` |
| report_preview | `previewId`, `kind`, `params`(기간·학습자·강좌·실험), `title`, `snapshot`, `createdBy`, `expiresAt`(30분), `documentId`(확정 후) | `제안` |
| LMS 사본 | learner(`id`, `name`, `consentGranted`, `consentUpdatedAt` — 이메일 없음), course·video·quiz·question(정답 포함, `courseVersion`), learning_log(`logId` 고유), quiz_attempt(`attemptId` 고유), review(`(courseId, learnerId)` 고유, `updatedAt`) | `기획` `제안` |
| 처리한 이벤트 | `eventId`, `processedAt`. 7일 보관 | `제안` |
| 집계 테이블 | 학습자별·강좌별 통계, 영상 30초 구간 통계, 문항별 보기 선택 수 (CQRS 2단계) | `기획` `제안`. 구성은 DB 담당과 정함 |
| course_improvement | `id`, `courseId`, `videoId`, `action`, `status`(`planned`·`done`), `authorId`, `createdAt`, `version` | `화면` |
| mail_request | `id`, `documentId`, `learnerId`, `mode`, `scheduledAt`, `status`, `attempts`, `recipientEmailMasked`(보낸 뒤), `lastError`, `requestedBy`, `createdAt`, `sentAt` | `기획` `제안` |
| export_job | `id`, `type`, `documentId` 또는 CSV 필터, `status`, `fileName`, `objectKey`, `error`, `requestedBy`, `createdAt`, `finishedAt` | `기획`. 저장소는 로컬 → S3(presigned URL) 순서 |
| idempotency_key | `key`, `userId`, `requestHash`, `response`, `createdAt`. 24시간 보관 | `제안` |

### AI Lab (`ailab` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| prompt_set | `id`, `name`, `source`(`prepared`·`uploaded`), `rowCount`, `conversationCount`, 파일 위치, `uploadedBy`, `createdAt`. CSV 형식은 AI 담당 | `기획` |
| experiment | `id`, `promptSetId`, `requestsPerSecond`, `contextMode`, `status`, `createdBy`, `createdAt` | `기획` |
| experiment_model | `experimentId`, `slot`(`a`·`b`·`c`), `modelName`, `status`, `progressDone`, `progressTotal`, `startedAt`, `finishedAt`, `error`, 결과 지표(이름·값·단위 목록, AI 담당) | `기획` |

### 오목이

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| 검색 색인 항목(Qdrant) | `documentId`, `version`, `departmentKey`, `approved`, 청크 | `기획`. 세부는 보안·AI |
| conversation | `id`, `userId`, `createdAt` | `제안`. 보관 기간은 보안 |
| message | `id`, `conversationId`, `role`(`user`·`assistant`), `text`, `citations`(문서 ID·제목·발췌), `blocked`, `createdAt` | `제안` |

## 3. enum 목록

| 이름 | 값 | 근거 |
|---|---|---|
| role | `STAFF` `LEAD` `CEO` | `기획` |
| department | `service` `lab` | `화면` |
| document kind | `general` `lms_summary` `lms_parent` `lms_course` `lab_report` | `기획` |
| document status | `draft` 작성중 · `written` 작성완료 · `review_requested` 검토대기 · `in_review` 검토중 · `approved` 확정. 반려는 `draft`로 돌아가고 사유는 이력에 | `제안` |
| document action | `create` `edit` `complete` `submit` `start_review` `approve` `reject` `delete` | `제안` |
| document change (이벤트) | `created` `updated` `status_changed` `deleted` | `제안` |
| course kind | `video` `quiz` | `화면` |
| event name | `course_start` `video_start` `progress_update` `video_seek` `quiz_submit` | `기획` + `제안`(`video_seek`) |
| device os | `windows` `macos` `linux` `android` `ios` `other` | `제안`. 기획서는 대문자 시작 |
| export type | `document_pdf` `learning_logs_csv` | `제안` |
| export status | `requested` `running` `done` `failed` | `제안` |
| mail mode | `manual` `scheduled` | `기획` |
| mail status | `requested` `scheduled` `sending` `sent` `blocked_no_consent` `failed` `canceled` | `제안` |
| improvement status | `planned` `done` | `화면` |
| prompt set source | `prepared` `uploaded` | `기획` |
| context mode | `keep` 맥락 유지 · `none` 비유지 | `제안` |
| experiment·model run status | `waiting` `running` `done` `failed` `canceled` | `기획` + `제안`(`canceled`) |

## 4. 이벤트

payload와 처리 규칙은 [이벤트 명세](../../../../contracts/specs/events.md)에 있다.

| 이벤트 | 생산 → 소비 | 큐 | 중복 키 |
|---|---|---|---|
| `lms.learning_log.recorded` | lms_api → document | `papers-document-lms-events` | `logId` |
| `lms.quiz_attempt.submitted` | lms_api → document | 같음 | `attemptId` |
| `lms.review.changed` | lms_api → document | 같음 | `eventId` + `updatedAt` 비교 |
| `lms.learner.consent_changed` | lms_api → document | 같음 | `eventId` + `updatedAt` 비교 |
| `lms.course.published` | lms_api → document | 같음 | `eventId` + `courseVersion` 비교 |
| `document.document.changed` | document → 오목이 | `papers-omoki-document-events` | `eventId` + `version` 비교 |
| `document.export.requested` | document → doc_export | `papers-doc-export-jobs`(직통) | `jobId` |
| `document.mail.requested` | document → doc_export | `papers-doc-export-jobs`(직통) | `mailRequestId` |

- 큐 이름과 "5번 실패하면 DLQ"는 인프라가 이미 만들었다. `기존`
- 인프라의 `papers-ailab-events` → `papers-document-ailab-events`는 명세에서 아직 쓰지 않는다. AI Lab 결과는 동기 API로 받는 안이다(아래 6번).

동기 API로 두는 연동
- doc_export·Document → lms_api: 보호자 연락처와 현재 동의
- Document → Identity: 사용자·부서·역할 확인, 작성자 이름 조회
- Document → AI Lab: 보고서용 실험 결과
- Document → 오목이: 보고서 요약 문장
- 오목이 → Document: 색인용 본문, 답변 근거 권한 확인

## 5. 명세에서 제안으로 채운 것

처음 초안에서 "함께 정할 것"이던 항목 가운데 명세를 쓰며 제안으로 채운 것이다. 합의 때 함께 확인한다.

| 항목 | 제안 | 이유 |
|---|---|---|
| 학습 로그 확장 | `positionSec`, `fromSec`, `video_seek` 추가, `schemaVersion` `1.1` | 과목 분석의 영상 30초 구간별 이탈·되감기 차트에 필요. 빼면 그 차트도 뺀다 |
| 퀴즈 문항별 선택 | `quiz_attempt`와 `lms.quiz_attempt.submitted` 추가 | 보기별 선택 비율·오개념 분석에 필요. 학습 로그 한 줄에는 배열을 넣기 어렵다 |
| 강의평 | 학습자당 강좌별 하나, 고치기·지우기 가능, 수강하지 않은 강좌는 불가 | 한 사람이 여러 번 남기면 평균이 왜곡된다 |
| 강좌 사본 | `lms.course.published` 이벤트 + 처음 맞출 때 내부 API | 대시보드마다 LMS에 묻지 않으려고 |
| 정형 문서 숫자 | `document.snapshot` JSON 하나 | 화면이 이미 스냅샷으로 차트를 다시 그린다. 수정 불가 문서라 표로 풀 이유가 적다 |
| 강사 | 이름 문자열 `instructorName` | 강사 화면·권한이 없어 별도 엔티티가 필요 없다 |
| 보호자 이메일 | LMS에만 두고 필요할 때 내부 API로 조회 | 개인정보 사본을 한 곳으로 줄인다 |
| 완강·진도 | 영상 다 봄 = 진도 최댓값 90 이상, 영상 강좌 완강 = 모든 영상 다 봄, 퀴즈 강좌 완강 = 모든 퀴즈 한 번 이상 제출. 다시 봐도 진도는 최댓값 | LMS 화면과 대시보드·보고서가 같은 숫자를 내야 한다. 자세한 표는 LMS 명세 "완강과 진도 계산" |
| 영상 시청 수 | 시작한 서로 다른 영상 수(다시 재생은 더하지 않음). 퀴즈 응시 수는 제출 횟수 | 반복 재생으로 숫자가 부풀지 않게 한다 |
| 기간 집계 | 기간 안에 처음 수강을 시작한 학습자가 기간 끝까지 완강했는지 | 완강률의 분모와 분자를 같은 집단으로 맞춘다 |
| 보고서 스냅샷 | 네 종류 모두 `version`을 가진 JSON. 통합본·학부모용 모양은 Document 명세에 정의 | 수정 불가 문서라 옛 버전 스냅샷도 계속 그려야 한다 |

## 6. 아직 함께 정할 것

1. **표기와 ID:** 1장(camelCase/snake_case, UUID 버전, 시드 키)을 그대로 쓸지
2. **개념 링크(문항 ↔ 영상 구간):** LMS 강좌 데이터인지, Document 운영 데이터인지. 정해질 때까지 API는 `null`
3. **후기 분석(`mentions`):** 후기의 항목별 긍·부정 표현을 누가 어떻게 만들지. 정해질 때까지 API는 `null`
4. **시드 강좌 수:** 기획서는 강좌 3개(강좌마다 영상 2·퀴즈 2), 만든 미니 LMS 화면은 영상 강좌 6개 + 퀴즈 강좌 6개
5. **화이트보드와 SPEC 차이:** 화이트보드의 `SES → Cognito`와 SPEC의 "Cognito 사용 안 함"
6. **AI Lab → Document 경로:** 인프라의 이벤트 큐를 쓸지, 명세의 동기 API를 쓸지
