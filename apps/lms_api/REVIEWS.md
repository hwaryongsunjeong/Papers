# 별점·수강평

## API

- GET `/v1/tracks/:track_id/reviews`: `sort=created_at:desc|rating:desc|rating:asc`, `limit=1..100`(기본 20), `cursor`. 응답 `{items,next_cursor}`.
- GET `/v1/learners/:user_id/reviews/:track_id`: `{review: Review|null, can_review: boolean}`. 없는 학습자/강좌는 404.
- PUT 같은 경로: `{rating: 1..5, text: string, request_id: UUID, expected_version: number}`. 처음 작성할 때 expected_version=0, 수정 시 기존 review.version을 전달한다. `LMS_WEB_ORIGIN`과 같은 Origin을 요구한다.
- 최초 201, 수정/같은 요청 재시도 200. 수강 기록 없으면 409 NOT_ENROLLED, 오래된 버전 409 VERSION_CONFLICT, 같은 요청 ID의 다른 내용 409 IDEMPOTENCY_CONFLICT. 본문 1~2000자, 정수 별점만 허용한다.
- 같은 학습자·강좌에 하나만 저장한다. 작성 당시 완강 여부는 수정해도 변하지 않는다. 삭제 API는 없다.
- 공개 Review에는 review_id/user_id/track_id/learner_name/rating/text/completed_at_review/version/created_at/updated_at만 포함한다. 감정 분석·이메일은 공개하지 않는다.

## 실행

공유 schemas/server, LMS API, Document를 빌드하고 LMS migration 006, Document v2 migration 008까지 적용한다. 기존 로컬 LMS 런처는 새 migration과 필요한 최소 쓰기 권한을 적용한다.

```sh
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api start:publisher
pnpm --filter @papers/document start:lms-consumer
```

기본 큐의 SNS message_type 필터를 `["learning_log","reference","review"]`로 설정한다. 상세 큐는 learning_detail이다. 기본 큐 이름은 기존 DOCUMENT_LMS_LOG_QUEUE_URL 설정을 유지한다. raw message delivery, IAM, DLQ와 재처리는 [전달 안내](../document/LMS_DELIVERY.md)를 따른다.

DB 권한: LMS API에 course_review/review_request SELECT·INSERT·UPDATE, 기존 learning_lock/enrollment 잠금 읽기 권한과 Outbox INSERT가 필요하다. 발행기 권한은 그대로다. Document 수신기에 document_lms_review SELECT·INSERT·UPDATE를 추가한다. 서비스 간 DB 접근은 금지한다.

## 감정 분석 후속

원본에 analysis/mentions/text_version을 보존한다. 처음 작성하거나 본문을 바꾸면 pending 및 빈 멘션이 된다. 별점만 바꾸면 기존 분석을 유지한다. 실제 분석 워커/외부 LLM은 이번 구현에 없다. 후속 워커는 분석한 text_version과 현재 본문 버전을 비교하고, 분석 반영·source_version 증가·lms.review.changed Outbox를 원자적으로 저장해야 한다.

## 검증

- `test:integration`: 실제 HTTP/MySQL 작성·수정·동시 요청·수강 제한·평균/커서·완강 불변·분석 보존/초기화·롤백.
- `test:delivery`: 위 흐름과 격리 LocalStack SNS/SQS 발행/Document 저장, 중복·역순·충돌·롤백.
- 빌드된 LMS 웹과 `LMS_TEST_PLAYWRIGHT_MODULE`을 지정하면 Chrome 생성·수정·재시도·충돌·학습자 전환·모바일도 검사한다.

실제 AWS 배포나 운영 큐 발행은 검증에 포함되지 않는다. Document의 수강평 사본을 이용한 강의 분석 집계·보고서는 별도 후속이다.

강좌 상세 첫 진입은 기존 명세대로 course_start를 저장해 수강 기록을 만든다. 이 저장이 성공하면 수강평 작성이 가능해진다. 기록이 없거나 시작 기록 저장에 실패한 경우에는 서버가 작성 요청을 거절한다. 브라우저 수강평 집중 재검증은 `LMS_TEST_BROWSER_FOCUS=reviews`로 실행할 수 있으며, 전체 회귀는 이 값을 생략한다.
