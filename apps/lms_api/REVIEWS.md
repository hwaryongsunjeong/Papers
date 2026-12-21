# 별점·수강평

## API

- GET `/v1/tracks/:track_id/reviews`: `sort=created_at:desc|rating:desc|rating:asc`, `limit=1..100`(기본 20), `cursor`. 응답 `{items,next_cursor}`.
- GET `/v1/learners/:user_id/reviews/:track_id`: `{review: Review|null, can_review: boolean}`. 없는 학습자/강좌는 404.
- PUT 같은 경로: `{rating: 1..5, text: string, request_id: UUID, expected_version: number}`. 처음 작성할 때 expected_version=0, 수정 시 기존 review.version을 전달한다. `LMS_WEB_ORIGIN`과 같은 Origin을 요구한다.
- 최초 201, 수정/같은 요청 재시도 200. 수강 기록 없으면 409 NOT_ENROLLED, 오래된 버전 409 VERSION_CONFLICT, 같은 요청 ID의 다른 내용 409 IDEMPOTENCY_CONFLICT. 본문 1~2000자, 정수 별점만 허용한다.
- 같은 학습자·강좌에 하나만 저장한다. 작성 당시 완강 여부는 수정해도 변하지 않는다. 삭제 API는 없다.
- 공개 Review에는 review_id/user_id/track_id/learner_name/rating/text/completed_at_review/version/created_at/updated_at만 포함한다. 감정 분석·이메일은 공개하지 않는다.

## 실행

공유 schemas/server, LMS API, Document를 빌드하고 LMS migration 008, Document v2 migration 008까지 적용한다. 기존 로컬 LMS 런처는 새 migration과 필요한 최소 쓰기 권한을 적용한다.

```sh
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api start:publisher
pnpm --filter @papers/document start:lms-consumer
```

기본 큐의 SNS message_type 필터를 `["learning_log","reference","review"]`로 설정한다. 상세 큐는 learning_detail이다. 기본 큐 이름은 기존 DOCUMENT_LMS_LOG_QUEUE_URL 설정을 유지한다. raw message delivery, IAM, DLQ와 재처리는 [전달 안내](../document/LMS_DELIVERY.md)를 따른다.

DB 권한: LMS API에 course_review/review_request SELECT·INSERT·UPDATE, 기존 learning_lock/enrollment 잠금 읽기 권한과 Outbox INSERT가 필요하다. 발행기 권한은 그대로다. Document 수신기에 document_lms_review SELECT·INSERT·UPDATE를 추가한다. 서비스 간 DB 접근은 금지한다.

## 감정 분석 워커

[설계 및 운영 순서](../../tracks/fullstack/docs/adr/ADR-20261218-lms-absa.md)를 따른다. 본문이 바뀐 수강평을 비동기로 분석하고 최신 결과만 기존 이벤트로 전달한다. 공개 version은 사용자 편집 시에만 증가한다. Document 사본의 source_version은 분석 결과 반영 시에도 증가한다.

- 워커 전용 설정은 `LMS_ABSA_ENABLED=true`, `LMS_ABSA_URL=http://lms-absa-gateway.lms.svc.cluster.local:4000/v1/chat/completions`, `LMS_ABSA_TOKEN`과 LMS DB 환경이다. 전용 토큰을 런타임에 주입한다. `pnpm --filter @papers/lms-api start:absa`를 별도로 실행해야 한다. 일반 API 시작으로는 실행되지 않는다.
- `absa-v3`는 난이도 단서가 있을 때 선수 지식·수준 적합성과 강의 구성·학습 성과를 구별하도록 안내한다. 시간이나 구성 단서가 있을 때는 강사의 화법과 수업 진행·배치를 구별하도록 안내한다. 난이도 문장의 두 번째 시도에는 짧은 원문 인용을 강조한다.
- v2부터 대조 표현이 있는 문장과 단일 평가의 지시문을 구분한다. 단어 일치만으로 항목이나 감정을 지정하지 않는다. 원문 근거 검증이 실패해 큐가 예약한 두 번째 시도에서만 반대 지시문을 쓴다. 세 번째 시도에는 첫 지시문으로 돌아간다. 기존의 재시도 횟수, 개인정보 가림, 동일 본문 버전 확인과 GPU 잠금은 유지한다.
- [전용 Gateway와 평가 Job 준비](../../tracks/infra/docs/adr/ADR-20261218-lms-absa-gateway.md)를 따른다. 공용 Gateway 키를 사용하지 않는다.
- 빌드 후 `node scripts/evaluate-absa.mjs --validate`로 데이터와 채점 로직을 검사한다. `--run`은 전용 URL과 토큰으로 합성 문장만 한 건씩 보낸다. 일반 API와 워커는 실행하지 않아도 된다.
- `--run --with-retries`는 워커와 같은 순서로 유효한 결과가 나올 때까지 최대 3회 시도한다. DB 대기 시간은 제외하고 재시도 호출 시간을 포함한다. 유효한 오답은 재시도하지 않는다. `--run --boundaries --with-retries`는 기존 238건과 별개로 난이도·전달력과 인접 항목을 구별하는 합성 문장 12건만 평가한다.
- [균형 평가](scripts/absa-cases.txt)는 13개 항목 × 긍정·부정 × 8건으로 208건이다. 별도 30건은 기존 18건과 복합 감정, 평가 없는 중립, 지시문과 혼동하기 쉬운 표현 등 12건을 포함한다. 정답은 사람이 검수하기 전의 합성 기준안이다.
- 기본 평가 스크립트는 큐 재시도를 제외하고 첫 응답만 채점한다. 세트별로 전체 감정 정확도, 항목·극성 쌍의 완전 일치율, micro F1, 정답 표본이 있는 라벨의 macro F1, 라벨별·항목별 정밀도·재현율·F1, 잘못된 응답 수와 p95 지연(ms)을 JSON으로 출력한다. 분모가 없는 정밀도와 재현율은 null이다. 잘못된 응답은 전체 감정·완전 일치 실패로 세고 정답 항목은 누락 처리한다. 인프라 장애 시 평가를 중단한다. 오분류는 stderr에 사례 번호와 라벨만 기록한다. 종료 코드 0은 품질 합격 판정이 아니다.
- `node scripts/check-absa.mjs`는 로컬의 비어 있는 전용 DB 두 개가 필요하다. LMS 이름은 `absa_lms_*`, Document 이름은 `absa_doc_*`로 시작하고 각 DB 호스트는 127.0.0.1이어야 한다. LMS 008 및 시드, Document 024까지 적용하고 두 서비스를 빌드한다. 실제 DB에 테스트 행을 생성하므로 실행 후 임시 DB를 폐기한다. 로컬 HTTP 대역과 Outbox 발행기를 사용하고 수신기에 직접 전달한다.

## 검증

- `test:integration`: 실제 HTTP/MySQL 작성·수정·동시 요청·수강 제한·평균/커서·완강 불변·분석 보존/초기화·롤백.
- `test:delivery`: 위 흐름과 격리 LocalStack SNS/SQS 발행/Document 저장, 중복·역순·충돌·롤백.
- 빌드된 LMS 웹과 `LMS_TEST_PLAYWRIGHT_MODULE`을 지정하면 Chrome 생성·수정·재시도·충돌·학습자 전환·모바일도 검사한다.

실제 AWS 배포나 운영 큐 발행은 검증에 포함되지 않는다. Document는 수강평 사본을 [강좌 분석](../document/COURSE_ANALYTICS.md)에 사용한다.

강좌 상세 첫 진입은 기존 명세대로 course_start를 저장해 수강 기록을 만든다. 이 저장이 성공하면 수강평 작성이 가능해진다. 기록이 없거나 시작 기록 저장에 실패한 경우에는 서버가 작성 요청을 거절한다. 브라우저 수강평 집중 재검증은 `LMS_TEST_BROWSER_FOCUS=reviews`로 실행할 수 있으며, 전체 회귀는 이 값을 생략한다.

## ABSA 운영 명령

LMS 008 이상과 LMS DB 접속 권한이 있는 운영 환경에서 현재 워커와 같은 빌드를 사용한다. CLI는 워커를 시작하거나 Qwen을 직접 호출하지 않는다.

```sh
node dist/absa/ops.js status
node dist/absa/ops.js retry failed
node dist/absa/ops.js retry absa-v0
```

- `status`는 대기 전체(pending), 예정 시각 도달(due), 최장 예정 시각 초과 초(overdue_seconds), 실패(failed)를 반환한다. 실패가 있거나 예정 시각을 15분 이상 초과하면 종료 코드 2, 실행 오류는 1, 정상이면 0이다. 최초 등록 후 경과 시간과는 다르다. 게이트웨이 장애 시 예정 시각이 연기되므로 unavailable 로그도 확인한다.
- `retry failed`는 실패한 건, `retry absa-v0`는 해당 이전 버전으로 완료된 건의 후보를 최대 50개 보여 준다. 버전은 현재 absa-v3보다 작은 정수 버전만 허용한다. 출력은 내부 검토용 UUID와 이벤트 버전이다.
- 원인을 해결하고 워커 가동을 확인한 뒤 `node dist/absa/ops.js retry failed --apply UUID:VERSION`에서 마지막 인자를 미리보기 값으로 바꾼다. 구버전도 조회와 동일한 버전을 지정한다. 공백으로 최대 50건까지 지정하며 한 건이라도 상태나 버전이 바뀌면 전체 취소된다.
- 적용 시 기존 분석과 항목을 비우고 대기 이벤트를 전달한다. 재분석 실패 시 이전 결과가 자동 복구되지 않는다. 동일 대상을 다시 적용하려면 새 미리보기가 필요하다. 집계 워커의 다음 갱신 이후 대시보드를 새로고침한다.
- 실행 중인 워커는 약 60초마다 `lms_absa_window` JSON을 출력한다. counts는 상태별 횟수, terminal_per_minute는 분당 완료와 최종 실패 합계, success_rate는 그중 완료 비율(0~1), mean_attempt_ms는 유휴 조회를 제외한 시도당 평균 처리 시간이다. 분모가 없으면 평균과 비율은 null이다. 창은 프로세스별이며 재시작 시 초기화된다. 로그가 없으면 워커 가동 여부와 DB 접속부터 확인한다.
