# v8 API와 이벤트 계약 대조

2026-12-18 기준 커밋 `d340d9b`에서 Identity·LMS·Document의 계약 초안과 구현을 대조했다. 경로별 링크는 해당 커밋을 가리킨다. 이 기록은 계약 변경을 확정하지 않는다.

## 범위와 결과

각 서비스 명세의 첫 API 표에서 함께 쓴 메서드와 축약 경로를 펼치고 경로 변수 이름만 정규화했다. Nest 컨트롤러 외에 Identity 내부 HTTP 리스너도 포함했다. 이전 버전, 헬스 체크, 타 서비스 소유 라우트, 본문에서만 제안한 예약 취소는 분모에서 뺐다. 구현에 추가된 경로는 각 표 뒤에 별도로 적었다.

| 서비스 | 계약표 | 메서드·경로 일치 | 대체 경로 | HTTP 미제공 | 목 응답 전용 |
|---|---:|---:|---:|---:|---:|
| Identity | 14 | 14 | 0 | 0 | 0 |
| LMS | 16 | 10 | 3 | 2 | 1 |
| Document | 66 | 54 | 12 | 0 | 0 |
| 합계 | 96 | 78 | 15 | 2 | 1 |

경로 일치는 인증·인가, 입력과 응답의 모든 필드, 오류 코드, 멱등성, 배포 환경의 접근 가능성을 보증하지 않는다. 대체 경로는 관련 기능을 제공하지만 호출자가 그대로 교체해 쓸 수 있다는 의미는 아니다. 전체 목록은 정적으로 대조했고 아래 대표 입력은 실제 공유 Zod 스키마로 검사했다. EKS, GPU, 운영 DB와 실제 큐는 사용하지 않았다.

## 먼저 결정할 사항

1. LMS 기준 정보는 현재 `sync:references`로 발행한다. HTTP 전체 조회와 동등하지 않다. 학습 로그·상세 재수신 라우트도 없다. 복구 주체, 서비스 인증, 기간·커서와 중복 수신 정책을 정해 두 경로 구현 여부를 결정한다.
2. 현재 웹과 워커가 사용하는 경로를 유지하면서 계약을 정리한다. 외부 소비자가 기존 초안을 사용 중이라면 별칭이나 버전 전환이 필요하다. 이벤트는 소비자를 먼저 호환시킨 뒤 생산자를 전환한다.
3. 바둑이는 2026-12-18 사용자 결정에 따라 질문에 웹 목 응답만 제공한다. AssistantChat이 현재 수업과 질문을 replyTo에 넘긴다. 서버 API와 GPU 연동은 구현 대상에서 제외한다. LMS 초안의 설계 대기 문구와 웹 주석은 이 결정보다 오래됐다.

## 경로만으로 확인할 수 없는 차이

- Identity 내부 직원 조회는 4011 포트에서 ID 최대 100개를 처리한다. 구현은 부서와 LEAD 조건 조회도 지원한다. 직원 생성·비밀번호 초기화는 Idempotency-Key를 검증하고 재응답 시 임시 비밀번호를 다시 노출하지 않는다. Identity 발행 이벤트는 명세상 없다.
- LMS 수강평 저장은 경로가 같아도 rating과 text만 보내면 실패한다. 동의 변경도 granted만으로는 실패한다. 두 요청 모두 request_id와 expected_version이 필수다. 웹 Reviews와 GuardianConsent는 두 필드를 포함한다. 신규 수강평은 201, 수정은 200이다.
- 학습 활동 기록은 초안의 중첩 playback과 progress_status 대신 user_id, device_os와 최상위 재생 필드를 받는다. 웹 VideoPlayer의 previous_position_sec은 발행 시 prev_position_sec으로 바뀐다. 성공 응답은 초안의 202 대신 200이며 completed와 progress_status를 반환한다.
- 퀴즈 제출도 user_id와 device_os가 필요하다. answers는 숫자 배열 대신 question_id와 choice_index를 가진 객체 배열이다. 응답은 201과 results 대신 200과 questions를 사용한다.
- 메일 즉시 요청은 mode만 보내면 실패한다. request_id, expected_version, expected_recipient_revision을 보낸다. 계정 생성은 이메일 형식의 login_id로, 일반 문서 생성은 title만 담은 입력으로 검사했다.
- 내부 동의 응답은 초안의 consent 중첩 객체와 다르게 granted, version, updated_at을 최상위에 둔다. Document의 발송 전 조회도 lmsCurrentConsentSchema를 쓴다.
- Document 학습 보고서는 kind로 lms_summary와 lms_parent를 구분한다. 강좌 초안은 비동기 작업 상태 조회를 추가했다. 학부모 메일 목록은 문서별 조회이며 전역 목록과 범위가 다르다. 이력과 예약 취소도 별도 경로다.
- 내보내기 요청은 문서 ID를 경로로, request_id·format·expected_version을 본문으로 받는다. 초안의 type과 document_id만 보내면 거부된다. 상태는 queued, processing, ready, failed, expired다. 다운로드는 별도 경로다. 임의 기간 필터 기반 CSV와 문서별 CSV의 동등성은 확인되지 않았다.

## 이벤트 8종

[이벤트 초안](../../../../contracts/specs/events.md)과 [공유 스키마](../../../../packages/schemas/src)를 대조했다. 아래 결과는 각 이벤트의 합성 예시 기준이다. 큐 순서, 재전송, 실서비스 처리 성공은 포함하지 않는다.

| 초안 이벤트 | 발행 → 수신 | Zod 결과와 차이 |
|---|---|---|
| lms.learning_log.recorded | LMS learning → Document LearningReceiver | progress_status를 포함하면 통과한다. 초안 코드 블록에서는 해당 필드가 주석에 묻혀 있다. 생략하면 거부된다. |
| lms.learning_detail.recorded | LMS learning → LearningReceiver | 재생 예시 통과. playback과 answers 중 한 종류만 허용한다. |
| lms.review.changed | LMS reviews → LearningReceiver | 분석 대기 예시 통과. source_version과 analysis, mentions를 포함한다. 모델 결과 품질은 별도 검증한다. |
| lms.reference.changed | LMS reference·sync-reference → LearningReceiver | 초안 거부. lms.reference.updated와 entity_id·revision·data.kind 예시 통과. 동의는 learner에 포함된다. 삭제는 removed_at을 쓴다. 초안의 모든 엔티티가 독립 이벤트로 제공되지는 않는다. |
| document.document.changed | Document outbox → 오목이 indexer | 생성 예시 통과. 본문 없이 메타데이터만 허용하고 change와 deleted의 일관성을 검사한다. |
| ailab.report.requested | AI Lab repository → Document lab-reports receiver | 단일 모델 모의 실행 예시 통과. scope, created_by, report_data 포함. |
| document.export.requested | Document exports → exports worker | 같은 이름이지만 job_id·type·filter·requested_by 방식은 거부된다. export_id·document_id·source_version·format 예시 통과. 초안은 직통 큐, 구현은 outbox를 사용한다. |
| document.mail.requested | Document parent-mail service·scheduler → worker | mail_request_id만 담은 초안 거부. document.parent_mail.requested, cancelled, dispatch 세 종류 모두 통과. 요청에는 not_before, 취소에는 version, 발송에는 dispatch_version이 필요하다. SES 전달 결과는 별도 입력이다. |

## 실행 기록

- pnpm으로 @papers/schemas 86건, @papers/identity 39건, @papers/lms-api 23건, @papers/document 113건, @papers/lms-web 38건, @papers/web 456건을 실행했다. 총 755건 통과했다.
- 합성 입력 28건의 기대값을 확인했다. 이벤트 14건 중 10건 수용과 4건 거부, API 14건 중 8건 수용과 6건 거부다. 거부 사례는 위 차이를 재현하기 위한 입력이다.
- HTTP 요청별 정상·실패 응답 전체와 서비스 간 전달을 검증하는 통합 테스트는 별도로 필요하다.

## API별 근거

### Identity

| 계약표 | 구현 위치 | 판정 |
|---|---|---|
| [`POST /v2/auth/login`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L12) | [`POST /v2/auth/login`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/auth.controller.ts#L43) | 경로 일치 |
| [`POST /v2/auth/logout`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L13) | [`POST /v2/auth/logout`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/auth.controller.ts#L63) | 경로 일치 |
| [`GET /v2/auth/me`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L14) | [`GET /v2/auth/me`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/auth.controller.ts#L52) | 경로 일치 |
| [`POST /v2/auth/password`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L15) | [`POST /v2/auth/password`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/auth.controller.ts#L55) | 경로 일치 |
| [`GET /v2/me/profile`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L16) | [`GET /v2/me/profile`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/profile.controller.ts#L41) | 경로 일치 |
| [`PATCH /v2/me/profile`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L16) | [`PATCH /v2/me/profile`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/profile.controller.ts#L45) | 경로 일치 |
| [`GET /v2/me/notification-preferences`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L17) | [`GET /v2/me/notification-preferences`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/preferences.controller.ts#L13) | 경로 일치 |
| [`PUT /v2/me/notification-preferences`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L17) | [`PUT /v2/me/notification-preferences`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/preferences.controller.ts#L34) | 경로 일치 |
| [`GET /v2/departments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L18) | [`GET /v2/departments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/users.controller.ts#L31) | 경로 일치 |
| [`GET /v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L19) | [`GET /v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/users.controller.ts#L40) | 경로 일치 |
| [`POST /v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L20) | [`POST /v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/users.controller.ts#L44) | 경로 일치 |
| [`PATCH /v2/users/{user_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L21) | [`PATCH /v2/users/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/users.controller.ts#L48) | 경로 일치 |
| [`POST /v2/users/{user_id}/password-reset`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L22) | [`POST /v2/users/:id/password-reset`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/users.controller.ts#L56) | 경로 일치 |
| [`GET /internal/v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/identity.md#L23) | [`GET /internal/v2/users`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/identity/src/modules/auth/internal-dev.ts#L31) | 경로 일치 |

### LMS

| 계약표 | 구현 위치 | 판정 |
|---|---|---|
| [`GET /v1/learners`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L13) | [`GET /v1/learners`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L166) | 경로 일치 |
| [`GET /v1/learners/{user_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L14) | [`GET /v1/learners/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L169) | 경로 일치 |
| [`PUT /v1/learners/{user_id}/consent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L15) | [`POST /v1/learners/:id/consent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L155) | 대체 경로 |
| [`GET /v1/categories`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L16) | [`GET /v1/categories`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L178) | 경로 일치 |
| [`GET /v1/tracks`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L17) | [`GET /v1/tracks`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L181) | 경로 일치 |
| [`GET /v1/tracks/{track_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L18) | [`GET /v1/tracks/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L184) | 경로 일치 |
| [`GET /v1/contents/{content_id}/quiz`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L19) | [`GET /v1/contents/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L121) | 대체 경로 |
| [`GET /v1/learners/{user_id}/enrollments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L20) | [`GET /v1/learners/:id/enrollments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L172) | 경로 일치 |
| [`POST /v1/learners/{user_id}/events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L21) | [`POST /v1/learners/:user/events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L133) | 경로 일치 |
| [`POST /v1/learners/{user_id}/quiz-submissions`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L22) | [`POST /v1/learners/:user/quiz-submissions`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L144) | 경로 일치 |
| [`GET /v1/tracks/{track_id}/reviews`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L23) | [`GET /v1/tracks/:id/reviews`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L87) | 경로 일치 |
| [`PUT /v1/learners/{user_id}/reviews/{track_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L24) | [`PUT /v1/learners/:user/reviews/:track`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L105) | 경로 일치 |
| [`POST /v1/learners/{user_id}/assistant/messages`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L25) | [웹의 replyTo](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_web/src/components/AssistantChat.tsx) | 목 응답 전용 |
| [`GET /internal/v1/learners/{user_id}/guardian-consent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L26) | [`GET /internal/v1/learners/:id/consent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/internal-main.ts#L27) | 대체 경로 |
| [`GET /internal/v1/reference`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L27) | [sync:references](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/sync-reference-main.ts) | CLI만 제공 |
| [`GET /internal/v1/learning-logs`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/lms.md#L28) | 대응 라우트 없음 | 미구현 |

표 밖의 추가 라우트

- [`GET /v1/learners/:user/reviews/:track`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L96)
- [`GET /v1/learners/:user/contents/:id/progress`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/lms_api/src/main.ts#L124)

### Document

| 계약표 | 구현 위치 | 판정 |
|---|---|---|
| [`GET /v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L12) | [`GET /v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L103) | 경로 일치 |
| [`POST /v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L13) | [`POST /v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L162) | 경로 일치 |
| [`GET /v2/documents/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L14) | [`GET /v2/documents/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L106) | 경로 일치 |
| [`PATCH /v2/documents/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L15) | [`PATCH /v2/documents/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L199) | 경로 일치 |
| [`DELETE /v2/documents/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L16) | [`DELETE /v2/documents/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L133) | 경로 일치 |
| [`PUT /v2/documents/{id}/star`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L17) | [`PUT /v2/documents/:id/star`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L139) | 경로 일치 |
| [`DELETE /v2/documents/{id}/star`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L17) | [`DELETE /v2/documents/:id/star`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L145) | 경로 일치 |
| [`POST /v2/documents/{id}/request-review`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L18) | [`POST /v2/documents/:id/request-review`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L165) | 경로 일치 |
| [`POST /v2/documents/{id}/approve`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L18) | [`POST /v2/documents/:id/approve`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L179) | 경로 일치 |
| [`POST /v2/documents/{id}/reject`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L18) | [`POST /v2/documents/:id/reject`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L189) | 경로 일치 |
| [`GET /v2/documents/{id}/history`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L19) | [`GET /v2/documents/:id/history`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L109) | 경로 일치 |
| [`GET /v2/documents/{id}/comments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L20) | [`GET /v2/documents/:id/comments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L121) | 경로 일치 |
| [`POST /v2/documents/{id}/comments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L20) | [`POST /v2/documents/:id/comments`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L151) | 경로 일치 |
| [`PATCH /v2/comments/{comment_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L20) | [`PATCH /v2/comments/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L214) | 경로 일치 |
| [`DELETE /v2/comments/{comment_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L20) | [`DELETE /v2/comments/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L225) | 경로 일치 |
| [`GET /v2/library-items`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L21) | [`GET /v2/library-items`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L254) | 경로 일치 |
| [`POST /v2/library-items`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L21) | [`POST /v2/library-items`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L260) | 경로 일치 |
| [`GET /v2/library-items/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L21) | [`GET /v2/library-items/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L257) | 경로 일치 |
| [`PATCH /v2/library-items/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L21) | [`PATCH /v2/library-items/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L263) | 경로 일치 |
| [`DELETE /v2/library-items/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L21) | [`DELETE /v2/library-items/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L274) | 경로 일치 |
| [`PUT /v2/library-items/{id}/favorite`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L22) | [`PUT /v2/library-items/:id/favorite`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L284) | 경로 일치 |
| [`DELETE /v2/library-items/{id}/favorite`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L22) | [`DELETE /v2/library-items/:id/favorite`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L294) | 경로 일치 |
| [`POST /v2/library-items/{id}/uses`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L22) | [`POST /v2/library-items/:id/uses`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L304) | 경로 일치 |
| [`GET /v2/me/library/recent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L22) | [`GET /v2/me/library/recent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L320) | 경로 일치 |
| [`GET /v2/activities`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L23) | [`GET /v2/activities`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L35) | 경로 일치 |
| [`GET /v2/reports/summary`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L24) | [`GET /v2/reports/summary`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L38) | 경로 일치 |
| [`GET /v2/notifications`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L25) | [`GET /v2/notifications`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L235) | 경로 일치 |
| [`POST /v2/notifications/{id}/read`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L25) | [`POST /v2/notifications/:id/read`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L244) | 경로 일치 |
| [`POST /v2/notifications/read-all`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L25) | [`POST /v2/notifications/read-all`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L241) | 경로 일치 |
| [`GET /v2/calendars`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L26) | [`GET /v2/calendars`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L41) | 경로 일치 |
| [`POST /v2/calendars`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L26) | [`POST /v2/calendars`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L44) | 경로 일치 |
| [`PATCH /v2/calendars/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L26) | [`PATCH /v2/calendars/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L47) | 경로 일치 |
| [`DELETE /v2/calendars/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L26) | [`DELETE /v2/calendars/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L58) | 경로 일치 |
| [`GET /v2/calendar-events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L27) | [`GET /v2/calendar-events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L64) | 경로 일치 |
| [`POST /v2/calendar-events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L27) | [`POST /v2/calendar-events`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L67) | 경로 일치 |
| [`PATCH /v2/calendar-events/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L27) | [`PATCH /v2/calendar-events/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L70) | 경로 일치 |
| [`DELETE /v2/calendar-events/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L27) | [`DELETE /v2/calendar-events/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L83) | 경로 일치 |
| [`GET /v2/facilities`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L28) | [`GET /v2/facilities`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L94) | 경로 일치 |
| [`GET /v2/me/calendar-member-favorites`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L29) | [`GET /v2/me/calendar-member-favorites`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L97) | 경로 일치 |
| [`PUT /v2/me/calendar-member-favorites/{email}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L29) | [`PUT /v2/me/calendar-member-favorites/:email`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L100) | 경로 일치 |
| [`DELETE /v2/me/calendar-member-favorites/{email}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L29) | [`DELETE /v2/me/calendar-member-favorites/:email`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/calendar/controller.ts#L106) | 경로 일치 |
| [`GET /v2/me/checklists/{note_slug}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L30) | [`GET /v2/me/work-notes/:slug/checklist`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/work-notes.ts#L74) | 대체 경로 |
| [`PUT /v2/me/checklists/{note_slug}/items/{item_key}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L30) | [`PUT /v2/me/work-notes/:slug/checklist/:item_id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/work-notes.ts#L80) | 대체 경로 |
| [`GET /v2/dashboards/learning`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L31) | [`GET /v2/dashboards/learning`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L327) | 경로 일치 |
| [`GET /v2/dashboards/learning/logs`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L31) | [`GET /v2/dashboards/learning/logs`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L333) | 경로 일치 |
| [`GET /v2/dashboards/courses`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L32) | [`GET /v2/dashboards/courses`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/course-analytics/query.ts#L112) | 경로 일치 |
| [`GET /v2/dashboards/courses/{track_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L32) | [`GET /v2/dashboards/courses/:track`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/course-analytics/query.ts#L115) | 경로 일치 |
| [`GET /v2/tracks/{track_id}/improvements`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L33) | [`GET /v2/learning/courses/:track/improvements`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L34) | 대체 경로 |
| [`POST /v2/tracks/{track_id}/improvements`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L33) | [`POST /v2/learning/courses/:track/improvements`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L45) | 대체 경로 |
| [`PATCH /v2/improvements/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L33) | [`PATCH /v2/learning/courses/:track/improvements/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L56) | 대체 경로 |
| [`POST /v2/reports/learning-summary`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L444) | [`POST /v2/reports/learning`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L340) | 대체 경로 |
| [`POST /v2/reports/parent`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L445) | [`POST /v2/reports/learning`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/module.ts#L340) | 대체 경로 |
| [`PUT /v2/course-report-drafts`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L446) | [`PUT /v2/course-report-drafts`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/course-reports/controller.ts#L19) | 경로 일치 |
| [`POST /v2/course-report-drafts/{draft_id}/document`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L35) | [`POST /v2/course-report-drafts/:id/document`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/course-reports/controller.ts#L34) | 경로 일치 |
| [`GET /v2/lab-reports/{request_id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L36) | [`GET /v2/lab-reports/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/lab-reports/controller.ts#L19) | 경로 일치 |
| [`POST /v2/lab-reports/{request_id}/cancel`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L36) | [`POST /v2/lab-reports/:id/cancel`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/lab-reports/controller.ts#L22) | 경로 일치 |
| [`POST /v2/exports`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L37) | [`POST /v2/documents/:id/exports`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/exports/controller.ts#L19) | 대체 경로 |
| [`GET /v2/exports/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L37) | [`GET /v2/exports/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/exports/controller.ts#L29) | 경로 일치 |
| [`GET /v2/documents/{id}/mail-preview`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L38) | [`GET /v2/documents/:id/parent-mails/preview`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L25) | 대체 경로 |
| [`POST /v2/documents/{id}/mail-requests`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L38) | [`POST /v2/documents/:id/parent-mails`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L30) | 대체 경로 |
| [`GET /v2/mail-requests`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L39) | [`GET /v2/documents/:id/parent-mails`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L40) | 대체 경로 |
| [`GET /v2/mail-requests/{id}`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L39) | [`GET /v2/parent-mails/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L49) | 대체 경로 |
| [`GET /internal/v2/documents/{id}/index-content`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L40) | [`GET /internal/v2/documents/:id/index-content`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/internal-main.ts#L43) | 경로 일치 |
| [`GET /internal/v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L40) | [`GET /internal/v2/documents`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/internal-main.ts#L36) | 경로 일치 |
| [`POST /internal/v2/documents/readable`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L40) | [`POST /internal/v2/documents/readable`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/internal-main.ts#L50) | 경로 일치 |
| [`POST /internal/v2/lab-reports/status`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/contracts/specs/document.md#L41) | [`POST /internal/v2/lab-reports/status`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/lab-reports/controller.ts#L32) | 경로 일치 |

표 밖의 추가 라우트

- [`GET /v2/course-report-drafts/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/course-reports/controller.ts#L31)
- [`GET /v2/exports/:id/download`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/exports/controller.ts#L34)
- [`GET /v2/learning/courses`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L28)
- [`GET /v2/learning/courses/:track`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L31)
- [`DELETE /v2/learning/courses/:track/improvements/:id`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/improvements/controller.ts#L71)
- [`POST /v2/parent-mails/:id/cancel`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L54)
- [`GET /v2/parent-mails/:id/history`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/parent-mail/controller.ts#L64)
- [`DELETE /v2/me/work-notes/:slug/checklist`](https://github.com/hwaryongsunjeong/Papers/blob/d340d9b458a7df8d783832dead78e9b6770cca8c/apps/document/src/v2/work-notes.ts#L93)

## 합성 입력 재현

저장소 루트에서 `pnpm --filter @papers/schemas run build`를 실행한다. 아래 예시를 임시 파일에 저장해 같은 루트에서 `node /tmp/probe.mjs`로 실행한다. false는 초안과 구현의 차이를 확인하기 위해 거부를 기대한 입력이다. 예상과 다르면 assert에서 종료한다.

<details>
<summary>API와 이벤트 입력 28건</summary>

```js
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const s = await import(
  pathToFileURL(process.cwd() + '/packages/schemas/dist/index.js')
);
const id = '11111111-1111-4111-8111-111111111111',
  t = '2026-12-18T00:00:00Z',
  user_id = 'learner01',
  track_id = 't1',
  log_id = id;
function probe(schema, data, expected = true) {
  const r = s[schema].safeParse(data);
  console.log(
    data.type ?? schema,
    r.success,
    r.error?.issues.map((i) => i.path.join('.')).join(',') ?? '',
  );
  assert.equal(r.success, expected);
}
function event(schema, producer, type, payload, ok = true) {
  probe(
    schema,
    { event_id: id, type, version: 1, producer, occurred_at: t, payload },
    ok,
  );
}
const l = (type, p, ok) =>
  event('lmsEventEnvelopeSchema', 'lms_api', 'lms.' + type, p, ok);
const log = {
  log_id,
  event_time: t,
  user_id,
  track_id,
  content_id: 'v1',
  event_name: 'video_start',
  content_type: 'video',
  score: null,
  schema_version: '1.0',
  batch_id: null,
  device_os: 'Linux',
  received_at: t,
};
l('learning_log.recorded', log, false);
l('learning_log.recorded', { ...log, progress_status: 0 });
l('learning_detail.recorded', {
  log_id,
  playback: { position_sec: 0, prev_position_sec: null, playback_rate: 1 },
  answers: null,
});
l('review.changed', {
  review_id: id,
  user_id,
  track_id,
  rating: 5,
  text: '설명이 좋아요',
  completed_at_review: false,
  source_created_at: t,
  source_updated_at: t,
  source_version: 1,
  analysis: {
    status: 'pending',
    sentiment: null,
    sentiment_score: null,
    model_name: null,
    model_version: null,
    analyzed_at: null,
  },
  mentions: [],
});
l(
  'reference.changed',
  {
    entity: 'guardian_consent',
    id: user_id,
    source_version: 1,
    source_updated_at: t,
    change: 'upserted',
    data: { user_id, guardian_email: 'demo@example.com', granted: true },
  },
  false,
);
l('reference.updated', {
  entity_id: user_id,
  revision: 1,
  data: {
    kind: 'learner',
    name: '테스트',
    user_id,
    guardian_email: 'demo@example.com',
    consent: { granted: true, version: 1, updated_at: t },
  },
});
event('documentChangedEventSchema', 'document', 'document.document.changed', {
  document_id: id,
  version: 1,
  change: 'created',
  department_key: 'service',
  kind: 'general',
  status: 'draft',
  deleted: false,
});
event('labReportEventSchema', 'ailab', 'ailab.report.requested', {
  request_id: id,
  lab_run_id: id,
  scope: 'all',
  created_by: { id, name: '테스트' },
  report_data: {
    version: 1,
    generated_at: t,
    run: {
      started_at: t,
      finished_at: t,
      dataset: { file_name: 'a', source: 'prepared', prompt_count: 1 },
      guardrail: false,
      requests_per_second: 1,
      context_mode: 'none',
      simulation: true,
    },
    models: [
      {
        slot: 0,
        display_name: 'a',
        model_id: 'a',
        model_revision: '1',
        loading: null,
        metrics: [],
        samples: [],
      },
    ],
  },
});
const exp = (p, ok) =>
  event(
    'documentExportRequestedEventSchema',
    'document',
    'document.export.requested',
    p,
    ok,
  );
exp(
  {
    job_id: id,
    type: 'document_pdf',
    document_id: id,
    filter: null,
    requested_by: id,
  },
  false,
);
exp({ export_id: id, document_id: id, source_version: 1, format: 'pdf' });
const mail = (type, p, ok) =>
  event('parentMailEventSchema', 'document', 'document.' + type, p, ok);
mail('mail.requested', { mail_request_id: id }, false);
mail('parent_mail.requested', {
  mail_id: id,
  document_id: id,
  source_version: 1,
  not_before: t,
});
mail('parent_mail.cancelled', { mail_id: id, document_id: id, version: 1 });
mail('parent_mail.dispatch', {
  mail_id: id,
  document_id: id,
  source_version: 1,
  dispatch_version: 1,
});
for (const [schema, p] of [
  ['lmsConsentChangeSchema', { granted: true }],
  ['lmsReviewWriteSchema', { rating: 5, text: '좋아요' }],
]) {
  probe(schema, p, false);
  probe(schema, { ...p, request_id: id, expected_version: 1 });
}
probe(
  'createDocumentExportSchema',
  { type: 'document_pdf', document_id: id },
  false,
);
probe('createDocumentExportSchema', {
  format: 'pdf',
  request_id: id,
  expected_version: 1,
});
const base = { log_id, event_time: t, content_id: 'v1' },
  current = { ...base, user_id, device_os: 'Linux' };
probe(
  'lmsEventSchema',
  {
    ...base,
    event_name: 'video_start',
    progress_status: 0,
    playback: { position_sec: 0, playback_rate: 1 },
  },
  false,
);
probe('lmsEventSchema', {
  ...current,
  event_name: 'video_start',
  position_sec: 0,
  playback_rate: 1,
});
probe('lmsQuizSubmitSchema', { ...base, answers: [0] }, false);
probe('lmsQuizSubmitSchema', {
  ...current,
  answers: [{ question_id: 'q1', choice_index: 0 }],
});
probe('createParentMailSchema', { mode: 'manual' }, false);
probe('createParentMailSchema', {
  request_id: id,
  expected_version: 1,
  expected_recipient_revision: 1,
});
probe('createDocumentRequestSchema', { title: '테스트' });
probe('createUserRequestSchema', {
  name: '테스트',
  login_id: 'learner01@example.com',
  role: 'STAFF',
  department_key: 'service',
});
```

</details>
