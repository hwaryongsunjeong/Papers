# 데이터 사전 — API·이벤트·DB가 함께 쓰는 이름

- 날짜: 2026-12-13 작성, 2026-12-14 계약 명세 최종 점검에 맞춰 다시 씀
- 상태: `[설계 필요]` 초안. 팀장 승인 전.
- **이 문서의 역할:** 계약 명세(`contracts/`)에 흩어진 이름을 한곳에 모은 **색인**이다. 규칙과 이유는 명세에 있고, 이름이 서로 다르면 **명세가 맞다.**
- **작업 순서:** 화면 → 명세 → DB 스키마(2026-12-14 팀 결정). DB 스키마는 명세와 이 사전을 기준으로 다시 쓴다. [DB 스키마 초안](../../../../docs/product/db-schema-v8.md)(#79)은 참고만 한다. 초안과 다른 곳은 [공통 규칙 15장](../../../../contracts/common-rules.md)에 모았다.
- 명세: [공통 규칙](../../../../contracts/common-rules.md) · [Identity](../../../../contracts/specs/identity.md) · [LMS](../../../../contracts/specs/lms.md) · [Document](../../../../contracts/specs/document.md) · [AI Lab](../../../../contracts/specs/ailab.md) · [오목이](../../../../contracts/specs/omoki.md) · [이벤트](../../../../contracts/specs/events.md)

## 1. 표기 규칙 (요약)

| 대상 | 규칙 | 예 |
|---|---|---|
| API·이벤트 JSON 필드 | `camelCase` | `userId`, `sourceUpdatedAt` |
| DB 컬럼, 학습 로그 CSV 열 | `snake_case` | `user_id`, `log_id` |
| ID | 항상 문자열. 서비스가 만드는 것은 UUID, 시드는 읽을 수 있는 키 | `learner01`, `integer-m1` |
| 시각 · 날짜 | UTC ISO 8601 · `YYYY-MM-DD`(KST 하루, 끝 날짜 포함) | `2026-12-14T06:30:00Z` |
| enum | 소문자 `snake_case`. 예외: 역할(`STAFF`), `deviceOs`(기획서 값), 알림 종류(화면 코드 값), AI Lab 보고서 범위(화면 코드 값) | `confirmed` |
| 비율 · 별점 평균 | 0~100 정수 · 소수 첫째 자리 | `completionRate: 72` |
| 동시 수정 | 고칠 수 있는 것은 정수 `version` | |
| 다른 서비스의 사람 이름 | 쓸 때 받아 함께 저장(`UserRef = { id, name }`) | `author: UserRef` |

## 2. 엔티티와 주요 필드

**원본**은 그 서비스가 만들고 고치는 데이터, **사본**은 이벤트로 받아 두는 데이터다. 서비스끼리 DB를 직접 읽지 않는다.

### Identity — 직원 계정 원본

| 엔티티 | 주요 필드 (API 이름) | 비고 |
|---|---|---|
| user | `id`, `loginId`, `name`, `role`, `departmentKey`(대표는 `null`), `isActive`, `mustChangePassword`, `createdAt`, `version` | 비밀번호는 해시만. 활성 대표는 한 명 |
| department | `key`, `name` | 서비스팀 `service`, LAB팀 `lab` |
| profile | `displayName`, `contactEmail`, `intro`, `updatedAt` | 본인이 고침. 계정 이름 `name`은 대표가 고침 |
| notification preferences | `comments`, `review`, `summary` | 기본 `true`·`true`·`false` |
| session | 토큰 해시, 만든 시각, 끊은 시각 | 쿠키 `pb_session` |
| account audit | 대상, 한 사람, 동작(`create`·`deactivate`·`password_reset`), 시각 | |

### LMS — 학습 원본

| 엔티티 | 주요 필드 (API 이름) | 비고 |
|---|---|---|
| learner | `userId`(`learner01`~`05`), `name` | 로그인 없음. 학년은 화면 하드코딩 |
| guardian consent | `userId`, `guardianEmail`, `consent: { granted, updatedAt }` + 변경 이력 | `learner05`만 미동의. 화면에는 가린 이메일 `guardianEmailMasked`만 |
| category | `id`, `name` | 수학·영어·과학·코딩·국어·사회 |
| track (강좌) | `trackId`, `title`, `categoryId`, `difficulty`, `trackContentId` + 화면 전용 필드(부제·강사·태그·소개 등) | 화면 전용 필드는 Document로 보내지 않는다 |
| section | `sectionId`, `trackId`, `title`, `position` | 시드는 강좌마다 2개 |
| content | `contentId`, `contentType`, `trackId`, `sectionId`, `position`, `title`, `durationSec`(영상), `summary` | 섹션마다 영상 2 + 마지막 퀴즈 1(시드) |
| question · choice | `questionId`, `contentId`, `position`, `prompt`, `choices[]`, `correctChoiceIndex`(0부터), `explanation` | 정답은 학습자 조회에 주지 않음 |
| concept segment | `id`, `contentId`, `startSec`, `endSec`, `label` + 문항 연결 | 문항 ↔ 영상 구간 |
| learning log | 필수 10개 + `contentType`, `trackId`, `receivedAt` | 3장 |
| learning detail | `logId`, `playback { positionSec, prevPositionSec, playbackRate }`, `answers[] { questionId, selectedChoiceIndex, isCorrect }` | 영상 이벤트·퀴즈 제출 |
| enrollment · completion | `trackId`, `enrolledAt`, `lastContentId`, `completedContentIds`, `progress`, `completed`(+ 완강 시각) | 처음 `course_start`로 생김. 수강 신청 API 없음 |
| review (수강평) | `reviewId`, `trackId`, `userId`, `rating`(1~5), `text`, `createdAt`, `updatedAt` | 학습자·강좌마다 하나. 삭제 없음 |
| review analysis | `status`, `sentiment`, `sentimentScore`, `modelName`, `modelVersion`, `analyzedAt` + `mentions[] { aspectKey, polarity, keyword, contentId }` | 외부 LLM, 저장과 분리해 비동기 |
| aspect | `aspectKey`, `label`, `isActive` | 후기 분석 항목 |

### Document — 업무 원본과 LMS 사본

| 엔티티 | 주요 필드 (API 이름) | 비고 |
|---|---|---|
| document | `id`, `departmentKey`, `kind`, `status`, `title`, `priority`, `author`, `reviewer`, `cc[]`, `body`(일반) 또는 `reportData`(정형), `templateId`, `confirmedBy`, `confirmedAt`, `rejectionReason`, `version` | 정형 문서는 만들자마자 `confirmed`, 수정 불가 |
| status history | `fromStatus`, `toStatus`, `actor`, `reason`, `createdAt` | |
| comment | `id`, `documentId`, `author`, `authorRole`, `text`, `parentId`, `commentType`, `editedAt`, `createdAt` | 답글은 문서 작성자만, 댓글마다 하나 |
| star | 사용자 · 문서 | 즐겨찾기 |
| library item | `id`, `itemType`, `name`, `description`, `scope`, `categoryLabel`, `contentBlocks`, `readonly`, `favorite`, `version` + 최근 사용 | 템플릿과 블록을 한 목록으로 |
| notification | `id`, `type`, `document { id, title }`, `read`, `createdAt` | 받는 사람의 알림 설정을 따른다 |
| calendar | `id`, `name`, `color`, `scope`, `departmentKey`, `owner`, `builtIn` | 공개 범위는 캘린더 종류가 정한다 |
| calendar event | `id`, `calendarId`, `scope`(읽기 전용), `title`, `startAt`, `endAt`, `allDay`, `kind`, `facility`, `attendees[]`, `series`, `author`, `version` | 일정마다 공개 범위를 고르지 않는다 |
| facility | `id`, `name` | 시간 겹침 금지 |
| checklist | `noteSlug`, `itemKey`, `checked`, `updatedAt` | 업무 노트 체크 상태 |
| improvement | `id`, `trackId`, `contentId`, `segmentId`, `recordDate`, `action`, `status`, `sourceInsightTitle`, `effects[]`, `author` | 강좌 로그 개선 기록 |
| course report draft | `draftId`, `title`, `reportData`, `generatorModel`, `sentenceGeneratedAt`, `expiresAt` | 24시간, 같은 조건이면 재사용 |
| export job | `id`, `type`, `status`, `fileName`, `downloadUrl`, `downloadUrlExpiresAt`, `errorCode` | doc_export 워커가 처리 |
| mail request · attempt | `id`, `documentId`, `learnerUserId`, `mode`, `scheduledAt`, `status`, `recipientEmailMasked`, `requestedBy`, `attempts[] { attemptNo, consentResult, errorCode, attemptedAt }` | 발송 직전 LMS 원본으로 동의 확인 |
| LMS 사본 | 학습자·동의(보호자 이메일 포함)·과목·강좌·섹션·콘텐츠·문항·보기·개념 구간·분석 항목, 학습 로그, 재생·응답 상세, 수강평·분석 | 이벤트로 받음. 대시보드는 LMS를 부르지 않는다 |
| 집계 | 기간(`d7`·`d30`·`term`)별 학습자·강좌·분류 통계, 영상 30초 구간, 문항 보기 선택, 후기 항목 | 매일 갱신, `refreshedAt` |
| inbox · idempotency key | `(eventId, 소비자 이름)` · `(key, 사용자)` + 처음 응답 | 중복 처리 방지 |

### AI Lab — 실험 원본

| 엔티티 | 주요 필드 (API 이름) | 비고 |
|---|---|---|
| candidate model | `candidateModelId`, `displayName`, `available` | |
| dataset | `datasetId`, `fileName`, `source`, `promptCount` | CSV 형식은 AI 담당 |
| run | `runId`, `dataset`, `guardrail`, `requestsPerSecond`(1~100), `contextMode`, `simulation`, `status`, `slots[]`, `createdBy` | 사용자별 최근 1건. 새로 시작하면 이전 것 삭제 |
| slot | `slot`, `model`, `status`, `progress { done, total }`, `executed { modelId, modelRevision, runtimeImageDigest }`, `loading`, `metrics[]` | A·B·C 순서로 평가 |
| response | `promptNo`, `conversationId`, `turnNo`, `prompt`, `response`, `responseMs`, `inputTokens`, `outputTokens`, `guardrailResult`, `errorCode` | |
| metric | `name`, `group`, `value`, `unit`, `direction` | 지표 목록은 AI 담당 |
| report request | `requestId`, `scope`, `createdAt` | 범위별 1건, 실행당 최대 4건 |

### 오목이 — 대화·색인 원본

| 엔티티 | 주요 필드 (API 이름) | 비고 |
|---|---|---|
| chat session | `sessionId`, `title`, `departmentKey`, `lastMessageAt`, `createdAt` | 화면은 부서마다 대화 하나를 이어 씀 |
| chat message | `messageId`, `seq`, `role`, `text`, `guardrailResult`, `createdAt` | 차단도 정상 응답 |
| citation | `documentId`, `documentVersion`, 순서 | 열 때 권한을 다시 확인 |
| index state | 문서 ID, 마지막으로 받은 `version`, 부서·상태(검색 필터용), 색인 상태 | Qdrant와 함께 |

## 3. 학습 로그 필수 10개 항목

기획서 `[확정]`. 이름·타입·뜻을 바꾸지 않는다.

| JSON | CSV·DB | 뜻 |
|---|---|---|
| `logId` | `log_id` | 화면이 만드는 UUID. 중복 제거 키 |
| `eventTime` | `event_time` | 학습자가 행동한 시각(UTC) |
| `userId` | `user_id` | 학습자 ID |
| `contentId` | `content_id` | 영상·퀴즈 ID. `course_start`는 강좌 콘텐츠 ID |
| `eventName` | `event_name` | 4장 `event name` |
| `progressStatus` | `progress_status` | 0~100 |
| `score` | `score` | `quiz_submit`만 0~100, 그 밖에는 `null` |
| `schemaVersion` | `schema_version` | 지금 `'1.0'` |
| `batchId` | `batch_id` | 지금 `null` |
| `deviceOs` | `device_os` | 4장 `device os` |

추가 컬럼: `contentType`, `trackId`, `receivedAt`(서버가 받은 시각).

## 4. enum 값

| 이름 | 값 | 화면 표시 / 비고 |
|---|---|---|
| role | `STAFF` `LEAD` `CEO` | 직원 · 팀장 · 대표 |
| department | `service` `lab` | 서비스팀 · LAB팀 |
| difficulty | `basic` `intermediate` `advanced` | 입문 · 초급 · 중급 (화면 표기 바꿀 예정) |
| content type | `track` `video` `quiz` | `track`은 강좌 자체(`course_start`용) |
| event name | `course_start` · `video_start` `video_pause` `video_resume` `video_seek` `video_rate_change` `video_heartbeat` `video_complete` `video_replay` `progress_update` · `quiz_start` `quiz_submit` `quiz_retry` | 13개. `video_complete`는 90% 시청, `video_heartbeat`는 30초마다 |
| device os | `Windows` `macOS` `Linux` `Android` `iOS` `Other` | 기획서 값 그대로 |
| playback rate | `1` `1.5` `2` `8` | |
| review analysis status | `pending` `completed` `failed` | |
| sentiment · polarity | `positive` `negative` `neutral` · `positive` `negative` | |
| aspect key | `pace` `length` `example` `quiz` `delivery` `quality` `etc` | 후기 분석 항목 |
| reference entity | `learner` `guardian_consent` `category` `track` `section` `content` `question` `choice` `concept_segment` `question_segment_link` `aspect` | 기준 정보 메시지 |
| document kind | `general` `lms_summary` `lms_parent` `lms_course` `lab_report` | 일반 · 학습 로그 통합본 · 학부모용 · 과목 분석 · AI LAB 보고서 |
| document status | `draft` `review` `confirmed` `rejected` | 작성 · 검토 · 확정 · 반려 (4단계 칸반) |
| document action | `request_review` `approve` `reject` | 검토 요청 · 승인 · 반려 |
| document change | `created` `updated` `status_changed` `deleted` | 오목이로 가는 이벤트 |
| priority | `high` `normal` `low` | 높음 · 보통 · 낮음 |
| comment type · author role | `general` `rejection` · `author` `reviewer` `cc` | 반려 사유도 댓글로 보인다 |
| library item type · scope | `template` `block` · `common` `service` `lab` `personal` | 공통 · 서비스팀 · LAB팀 · 개인 |
| notification type | `review-request` `approve` `reject` `comment` | 화면 코드 값 그대로 |
| calendar scope | `team` `personal` | 팀 공유 · 나만 보기 |
| calendar event kind | `report` `review` `general` | 주간 보고 · 검토 마감 · 일반 일정 |
| attendee response · repeat rule | `accepted` `declined` `tentative` · `daily` `weekly` `monthly` | |
| improvement status | `done` `planned` | 완료 · 예정 |
| dashboard period | `d7` `d30` `term` | 최근 7일 · 최근 30일 · 학기 |
| report text source | `model` `template` | 문장 생성 실패 시 템플릿 |
| export type · status | `document_pdf` `learning_log_csv` · `requested` `running` `completed` `failed` | |
| mail mode | `manual` `scheduled` | 바로 · 예약 |
| mail status | `requested` `scheduled` `checking_consent` `sending` `sent` `blocked_no_consent` `deferred` `failed` | `deferred` = 동의 확인 불가로 다시 시도 |
| consent result | `granted` `denied` `unavailable` | 발송 시도마다 |
| slot | `0` `1` `2` | 모델 A · B · C |
| run status · slot status | `running` `done` `failed` · `waiting` `running` `interrupted` `done` `failed` | `interrupted` = GPU Spot 중단 후 이어서 실행 |
| dataset source · context mode | `prepared` `uploaded` · `keep` `none` | |
| metric group · direction | `core` `detail` · `higher_better` `lower_better` | |
| report scope | `all` `0` `1` `2` | 세 모델 비교 · 모델 A·B·C 하나 (화면 코드 값) |
| guardrail result | `passed` `blocked` | AI Lab 응답, 오목이 답변 |
| chat role · blocked reason | `user` `assistant` · `input_policy` `output_policy` | |

## 5. 이벤트

payload와 처리 규칙은 [이벤트 명세](../../../../contracts/specs/events.md)에 있다.

| 이벤트 | 생산 → 소비 | 큐 | 중복 · 순서 |
|---|---|---|---|
| `lms.learning_log.recorded` | lms_api → Document | `papers-document-lms-events` | `logId` · 쌓기만 |
| `lms.learning_detail.recorded` | lms_api → Document | 상세 큐(인프라 추가 필요) | `logId` · 쌓기만 |
| `lms.review.changed` | lms_api → Document | `papers-document-lms-events` | `eventId` · `sourceUpdatedAt` 최신만 |
| `lms.reference.changed` | lms_api → Document | `papers-document-lms-events` | `eventId` · 엔티티별 `sourceUpdatedAt` 최신만 |
| `document.document.changed` | Document → 오목이 | `papers-omoki-document-events` | `eventId` · `version` 높은 것만 |
| `ailab.report.requested` | AI Lab → Document | `papers-document-ailab-events` | `requestId` · 요청당 문서 하나 |
| `document.export.requested` | Document → doc_export | `papers-doc-export-jobs`(직통) | `jobId` |
| `document.mail.requested` | Document → doc_export | `papers-doc-export-jobs`(직통) | `mailRequestId` · 끝난 요청은 건너뜀 |

- 봉투: `eventId`, `type`, `version`, `occurredAt`, `producer`, `traceparent`, `payload`. SNS 메시지 속성 `message_type`(`learning_log`·`learning_detail`·`review`·`reference`)으로 LMS 큐를 나눈다.
- 수강 등록·완료는 이벤트로 보내지 않는다. Document가 학습 로그로 계산한다.

## 6. 계산 기준

LMS 화면과 Papers 대시보드·보고서가 같은 숫자를 내도록 한 기준이다. 자세한 표는 [LMS 명세 "완강과 진도 계산"](../../../../contracts/specs/lms.md).

| 용어 | 기준 |
|---|---|
| 영상 완료 | `video_complete`(재생 위치 90% 이상)가 한 번 이상 |
| 퀴즈 완료 | `quiz_submit`이 한 번 이상 |
| 진도 | 완료한 영상·퀴즈 수 ÷ 강좌의 전체 영상·퀴즈 수 × 100, 내림 |
| **완강** | **진도 90% 이상.** 처음 닿은 시각을 남기고 취소하지 않는다 (2026-12-14 팀 결정) |
| 영상 시청 수 | 시작한 서로 다른 영상 수. 다시 재생은 더하지 않는다 |
| 퀴즈 응시 수 | `quiz_submit` 횟수. 다시 응시도 센다 |
| 퀴즈 점수 | 정답 수 ÷ 문항 수 × 100, 미응답은 오답. 서버가 채점 |
| 학부모용 평균 점수 | 기간 안 퀴즈별 마지막 점수의 평균 |
| 기간 집계 | 기간 안에 처음 `course_start`한 학습자가 기간 끝까지 완강했는지 |

## 7. 아직 정하지 않은 것

명세마다 "정할 것"에 있다. 이름에 영향을 주는 것만 모았다.

| 항목 | 어디 |
|---|---|
| 예약 메일 취소(`canceled` 상태를 더할지) — 학부모 메일 화면을 만들 때 | [Document](../../../../contracts/specs/document.md) |
| `term` 기간의 범위와 매일 집계 시각 | [Document](../../../../contracts/specs/document.md) |
| LMS 상세 큐 이름(제안 `papers-document-lms-details`) | [이벤트](../../../../contracts/specs/events.md) |
| `sentimentScore` 범위, AI Lab 지표 이름·CSV 열 | [이벤트](../../../../contracts/specs/events.md), [AI Lab](../../../../contracts/specs/ailab.md) |
| 업무 노트 `itemKey` 형식 | [Document](../../../../contracts/specs/document.md) |
| UUID 버전(v4·v7) | [공통 규칙](../../../../contracts/common-rules.md) |
| 메일 동시 소비 선점·발송 결과 불명 시 복구 정책 | [이벤트](../../../../contracts/specs/events.md), [Document](../../../../contracts/specs/document.md) |
