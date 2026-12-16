# 보호자 동의 · 기준 정보

## API

- POST `/v1/learners/:id/consent`: `{request_id: UUID, granted: boolean, expected_version: number}`. 공개 학습자 조회의 `consent.version`을 사용한다. 성공은 200 + 마스킹된 학습자 프로필이다. `LMS_WEB_ORIGIN`과 같은 Origin 헤더가 필요하다.
- 같은 요청 ID·내용은 중복 기록하지 않는다. 다른 내용 또는 오래된 버전은 409다. 동의·이력·Outbox 실패는 모두 롤백한다.
- 내부 GET `/internal/v1/learners/:id/consent`: `{user_id, guardian_email, granted, version, updated_at}`. 공개 API 포트에는 없다. Document 발송 직전 확인에 사용하며 조회 실패를 미동의로 해석하면 안 된다.

## 적용 · 실행

LMS migration 005와 Document v2 migration 007까지 적용하고 공유 schemas/server 및 각 앱을 빌드한다. 이전 migration이 적용된 DB에서는 새 migration만 추가된다. 실제 운영 적용은 PR 리뷰 및 배포 절차를 따른다.

```sh
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api sync:references
pnpm --filter @papers/lms-api start:publisher
pnpm --filter @papers/document start:lms-consumer
```

기준 정보 CLI는 최초 시드 이후 실행한다. 재실행 시 내용이 같으면 이벤트를 만들지 않는다. 기존 발행된 이벤트를 강제로 재발행하거나 Document 사본을 초기화하지 않는다. 복구는 기존 Outbox/큐 재처리 절차를 따른다. 현재 카탈로그를 바꾸는 운영 명령 뒤에는 다시 실행해야 한다. 동의 API는 변경 시 자동으로 이벤트를 기록한다. 로컬 런처도 migration/seed 뒤 최초 스냅샷을 생성한다. 워커는 별도 실행한다.

SNS 기본 큐 필터에 `message_type: ["learning_log", "reference"]`를 설정한다. 상세 큐는 `learning_detail`만 받는다. raw message delivery 및 DLQ 설정은 [전달 안내](../document/LMS_DELIVERY.md)를 따른다.

## 내부 리스너

```sh
pnpm --filter @papers/lms-api start:internal
```

- `LMS_DOCUMENT_TOKEN`: 서버 전용 32자 이상 키. `Authorization: Bearer ...`로 전달한다. 브라우저 환경변수/로그/저장소에 넣지 않는다.
- `LMS_INTERNAL_HOST` 기본 127.0.0.1, `LMS_INTERNAL_PORT` 기본 4031.
- `LMS_DB_*`: learner·guardian_consent SELECT만 허용한 전용 계정. 공개 API와 별도 프로세스 환경으로 주입한다.
- 운영 사설 네트워크와 TLS/키 회전은 인프라·보안 담당과 연결한다. 실제 SES 발송 및 발송 직전 경합 처리는 이번 구현에 포함하지 않는다.

## DB 권한

- 공개 LMS API: 기존 학습 쓰기 권한 외 guardian_consent UPDATE, guardian_consent_history SELECT/INSERT, lms_reference_state SELECT/INSERT/UPDATE, lms_outbox INSERT. learner 및 카탈로그 SELECT. 학습자 이름은 잠금 없이 읽고 변경 대상인 guardian_consent만 잠근다.
- 스냅샷 CLI: 원본 SELECT, 동의 잠금 읽기용 guardian_consent UPDATE와 lms_reference_state SELECT/INSERT/UPDATE, lms_outbox INSERT. 동의 API와 같은 잠금 순서로 실행한다.
- Document 수신기: 기존 세 테이블에 더해 document_lms_reference SELECT/INSERT/UPDATE. LMS DB 접근 권한 없음.

## 범위

학습자·강좌·섹션·콘텐츠·문항/보기를 엔터티별 스냅샷으로 저장한다. 아직 없는 개념 구간·감정 분석 항목 및 삭제 동기화는 후속이다. Document의 대시보드 집계·보고서 생성·메일 전송 기능은 이 사본과 내부 API를 사용하는 별도 작업이다.

`test:integration`은 실제 MySQL/HTTP 동의 API·내부 인증을 검사한다. `test:delivery`는 LocalStack SNS/SQS 기준 정보 전달도 검사한다. `LMS_TEST_PLAYWRIGHT_MODULE`을 지정하면 빌드된 프론트의 동의 저장·실패·충돌·학습자 전환까지 Chrome에서 확인한다.
