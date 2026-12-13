# 데이터 사전 초안 — API·이벤트·DB가 함께 쓰는 이름

- 날짜: 2026-12-13
- 상태: `[설계 필요]` 초안. 인프라 담당(DB 스키마)과 풀스택(API·이벤트 명세)이 이 문서로 이름을 먼저 맞춘다. 합의한 내용은 `contracts/` 공통 규칙 PR로 옮긴다.
- 근거: [기획서 v8](../../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../../docs/SPEC.md), `apps/papers_web`·`apps/lms_web` 화면이 쓰는 타입
- 표의 **근거** 열
  - `기획`: 기획서·SPEC에 적힌 값
  - `화면`: 이미 만든 화면이 필요로 하는 값
  - `제안`: 이 문서가 처음 내는 안 (합의 전)

## 1. 공통 규칙 (제안)

| 항목 | 제안 | 비고 |
|---|---|---|
| 필드 표기 | DB는 `snake_case`, API·이벤트 JSON은 `camelCase` | 학습 로그 CSV 열 이름은 기획서대로 `snake_case`(`log_id` 등) 유지 |
| ID | 서비스가 만드는 행은 UUID 문자열. 시드로 고정하는 값은 사람이 읽는 키(`learner01`, 강좌 슬러그 `integer-m1`) | 다른 서비스의 ID는 문자열로만 저장하고 외래 키를 걸지 않는다(기획 확정) |
| 시각 | ISO 8601 UTC 문자열 `2026-12-13T06:30:00Z`. 날짜만 필요하면 `YYYY-MM-DD` | 화면은 KST로 표시 |
| enum 값 | 영문 소문자 `snake_case`. 역할만 기획서대로 `STAFF`·`LEAD`·`CEO` | 화면 표시 이름(한국어)은 웹이 가진다 |
| 수치 | 원천·사본은 개수로 저장하고, 비율은 집계·API에서 계산 | 화면은 0~100 정수 퍼센트를 쓴다 |
| 삭제 | 문서·강의평은 삭제 시각(`deleted_at`)으로 표시 | 오목이 인덱스 삭제 전파에 필요 |

## 2. 서비스별 엔티티

### Identity (`identity` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| department | `key`(`service`·`lab`), `name` | 기획 |
| user | `id`, `loginId`, `name`, `role`, `departmentKey`(대표는 없음), `isActive`, `mustChangePassword`, `createdAt` | 기획. 비밀번호는 해시만 DB에 둔다 |
| password_reset_event | `userId`, `actorId`, `createdAt` | 기획 |
| session | 세션·토큰 저장 방식 | 인증 전달 방식이 정해진 뒤 결정(기획: 인프라 단계에서 논의) |

### LMS (`lms` 스키마, 원본)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| learner | `id`(`learner01`~`05`), `name`, `parentEmail`, `consent`(`granted`, `updatedAt`) | 기획. 로그인 없음, `learner05`만 미동의 |
| course | `id`, `kind`(`video`·`quiz`), `relatedCourseId`, `title`, `category`, `level`, `grade`, `instructorName`, `updatedAt` | 화면. 영상·퀴즈 강좌를 따로 두고 짝을 운영자가 정한다 |
| video | `id`, `courseId`, `order`, `title`, `seconds` | 화면 |
| quiz | `id`, `courseId`, `order`, `title` | 기획·화면 |
| question | `id`, `quizId`, `no`, `prompt`, `choices[]`, `answerIndex`, `explanation` | 화면. 객관식 5문항 |
| learning_log | `logId`, `eventTime`, `learnerId`(CSV는 `user_id`), `contentId`, `eventName`, `progressStatus`, `score`, `schemaVersion`, `batchId`, `deviceOs` | 기획(v7에서 이어받은 기본값) |
| review (강의평) | `id`, `courseId`, `learnerId`, `rating`(1~5), `text`, `createdAt`, `updatedAt` | 기획(별점·강의평 원본), 화면 |

### Document (`document` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| document | `id`, `departmentKey`, `kind`, `status`, `title`, `body`(블록 JSON), `templateId`, `authorId`, `createdAt`, `updatedAt`, `approvedAt`, `approvedBy` | 기획·화면 |
| document.snapshot | 정형 문서의 생성 시점 숫자(JSON). `lms_course`·`lab_report`는 이것으로 차트를 다시 그린다 | 화면(`courseReport`·`labReport`) |
| document_event (감사 이력) | `documentId`, `actorId`, `action`, `fromStatus`, `toStatus`, `reason`, `createdAt` | 기획(팀장 본인 승인 시 `actorId` = 작성자) |
| comment | `id`, `documentId`, `authorId`, `text`, `replyTo`, `kind`(`rejection` 등) | 화면 |
| template | `id`, `departmentKey`, `title`, `blocks` | 화면 |
| LMS 사본 | learner·course·video·quiz·question·learning_log·review를 한 번씩 저장. 로그는 `logId`, 강의평은 `id`로 중복을 거른다 | 기획 |
| 집계 테이블 | 학습자별·강좌별 통계(CQRS 2단계) | 기획. 테이블 구성은 DB 담당과 정함 |
| course_improvement | `id`, `courseId`, `videoId`, `action`, `status`(`planned`·`done`), `authorId`, `createdAt` | 화면(강좌 로그의 개선 기록) |
| mail_request | `id`, `documentId`, `learnerId`, `recipientEmail`, `mode`, `scheduledAt`, `status`, `attempts`, `lastError`, `requestedBy`, `createdAt` | 기획 |
| export_job | `id`, `documentId` 또는 CSV 필터, `format`(`pdf`·`csv`), `status`, `objectKey`, `requestedBy`, `createdAt` | 기획. 화이트보드: 처음엔 로컬 저장(localStorage) → S3, 이후 S3 presigned URL |

### AI Lab (`ailab` 스키마)

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| prompt_set | `id`, `name`, `source`(`prepared`·`uploaded`), 파일 정보 | 기획. CSV 형식은 AI 담당 |
| experiment | `id`, `promptSetId`, `requestsPerSecond`, `contextMode`, `createdBy`, `createdAt` | 기획 |
| experiment_model | `experimentId`, `slot`(`a`·`b`·`c`), `modelName`, `status`, `startedAt`, `finishedAt`, 결과 지표 | 기획. 지표는 AI 담당의 결과 계약 |

### 오목이

| 엔티티 | 주요 필드 | 근거 |
|---|---|---|
| 검색 인덱스 항목(Qdrant) | `documentId`, `version`, `departmentKey`, `approved`, 청크 | 기획. 권한 필터에 부서·승인 여부가 필요. 세부는 보안·AI 담당 |

## 3. enum 목록

| 이름 | 값 | 근거 |
|---|---|---|
| role | `STAFF`, `LEAD`, `CEO` | 기획 |
| department | `service`, `lab` | 화면 |
| document kind | `general`, `lms_summary`, `lms_parent`, `lms_course`, `lab_report` | 기획 |
| document status | `draft`(작성중), `written`(작성완료), `review_requested`(검토대기), `in_review`(검토중), `approved`(확정) | 제안. 반려는 `draft`로 돌아가고 사유는 이력에 남긴다 |
| document action | `create`, `edit`, `complete`, `submit`, `start_review`, `approve`, `reject`, `delete` | 제안 |
| course kind | `video`, `quiz` | 화면 |
| event name | `course_start`, `video_start`, `progress_update`, `quiz_submit` | 기획 |
| device os | `windows`, `macos`, `linux`, `android`, `ios`, `other` | 기획은 `Windows`처럼 대문자 시작. 표기 통일은 제안 |
| mail mode | `manual`, `scheduled` | 기획 |
| mail status | `requested`, `scheduled`, `sending`, `sent`, `blocked_no_consent`, `failed` | 제안. 재시도 횟수·간격은 설계 필요 |
| export status | `requested`, `running`, `done`, `failed` | 제안 |
| context mode | `keep`, `none` | 제안(맥락 유지·비유지) |
| model run status | `waiting`, `running`, `done`, `failed` | 기획(대기·실행 중·완료·실패) |

## 4. 이벤트 후보

이름은 `<생산 서비스>.<엔티티>.<과거형 동사>`로 짓는다(제안). 공통 봉투는 `eventId`, `type`, `version`, `occurredAt`, `producer`, `payload`다. 소비자는 `eventId`로 중복을 거르고, 실패하면 DLQ로 보낸다.

| 이벤트 | 생산 → 소비 | 내용 |
|---|---|---|
| `lms.learning_log.recorded` | lms_api → document | 학습 로그 1건 |
| `lms.review.submitted` / `lms.review.updated` | lms_api → document | 별점·강의평 |
| `lms.learner.consent_changed` | lms_api → document | 동의 여부와 변경 시각 |
| `lms.course.published` | lms_api → document | 강좌·영상·퀴즈·문항 사본. API 조회로 대신할지는 아래 5장 |
| `document.document.changed` | document → 오목이 | 생성·수정·상태 변경·삭제와 문서 버전 |
| `document.export.requested` | document → doc_export | 내보내기 작업 |
| `document.mail.requested` | document → doc_export | 수동·예약 발송 작업 |

동기 API로 두는 연동(제안)
- doc_export → lms_api: 발송 직전 동의 확인
- document → identity: 사용자·부서·역할 확인
- document → ailab: 보고서 생성 시 실험 결과 조회

## 5. 함께 정할 것

1. 필드 표기(1장)와 ID 형식(UUID 버전, 시드 키)을 그대로 쓸지
2. **학습 로그 확장:** 강좌 로그 화면의 영상 구간별 이탈·되감기와 문항별 보기 선택 비율을 그리려면 지금 로그 필드로는 부족하다. 영상 재생 위치(`positionSec`)와 문항별 선택 답(`answers[]`)을 로그에 넣을지 정해야 한다. 넣지 않으면 이 차트 두 개는 빼야 한다.
3. **강의평:** 학습자 한 명이 강좌마다 하나만 쓰는지, 수정·삭제가 되는지
4. **강좌 사본:** document가 강좌 정보를 이벤트로 받을지(`lms.course.published`), 필요할 때 LMS API로 조회할지
5. **정형 문서 숫자:** JSON 컬럼 하나에 스냅샷으로 둘지, 표로 풀어서 둘지 (화면은 JSON 스냅샷 기준으로 만들었다)
6. **개념 링크(문항 ↔ 영상 구간):** 소유자. LMS 강좌 데이터인지, document의 운영 데이터인지
7. **강사:** 이름 문자열로 둘지, 별도 엔티티로 둘지
8. **시드 강좌 수:** 기획서는 강좌 3개(강좌마다 영상 2개·퀴즈 2개)이다. 만들어 둔 미니 LMS 화면은 영상 강좌 6개와 퀴즈 강좌 6개다.
9. **화이트보드와 SPEC이 다른 곳:** 화이트보드에는 `SES → Cognito`가 있는데, SPEC은 Cognito를 쓰지 않는다고 확정했다. 내보내기 단계(로컬 저장 → S3 → presigned URL)도 SPEC에는 아직 없다.
