# 보호자 동의 · 기준 정보

## API

- POST `/v1/learners/:id/consent`: `{request_id: UUID, granted: boolean, expected_version: number}`. 공개 학습자 조회의 `consent.version`을 사용한다. 성공은 200 + 마스킹된 학습자 프로필이다. `LMS_WEB_ORIGIN`과 같은 Origin 헤더가 필요하다.
- 기록된 요청 ID와 내용이 같으면 현재 프로필을 반환한다. 기록된 ID의 대상·내용이 다르거나 새로운 요청의 버전이 오래됐으면 409다. 서로 다른 학습자가 같은 ID로 변경을 시도해도 한 건만 반영한다.
- 최신 버전에서 이미 저장된 값을 다시 보내면 변경 시각·버전·이력·기준 정보·Outbox가 그대로 유지된다. 변경이 없는 요청의 ID는 이력에 저장하지 않는다. 실제 변경은 동의·이력·기준 정보·Outbox를 함께 커밋하거나 롤백한다.
- 공개 응답은 보호자 이메일에서 @ 앞이 한 글자면 전부 가리고, 두 글자면 첫 글자만 남긴다. 그보다 길면 첫 글자와 마지막 글자만 남긴다. 원문은 공개 API로 반환하지 않는다.
- 내부 GET `/internal/v1/learners/:id/consent`: `{user_id, guardian_email, granted, version, updated_at}`. 공개 API 포트에는 없다. Document 발송 직전 확인에 사용하며 조회 실패를 미동의로 해석하면 안 된다.

## 적용 · 실행

공유 schemas/server 및 각 앱을 빌드한다. Document v2 023과 수신기·집계기를 먼저 적용한 뒤 LMS 007과 API·발행기·웹을 배포한다. 이전 migration이 적용된 DB에서는 새 migration만 추가된다. 실제 운영 적용은 PR 리뷰 및 배포 절차를 따른다.

```sh
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/lms-api sync:references
pnpm --filter @papers/lms-api start:publisher
pnpm --filter @papers/document start:lms-consumer
```

기준 정보 CLI는 최초 시드 이후 실행한다. 재실행 시 내용이 같으면 이벤트를 만들지 않는다. 기존 발행된 이벤트를 강제로 재발행하거나 Document 사본을 초기화하지 않는다. 복구 조회와 기존 Outbox/큐 재처리를 구분한다. 현재 카탈로그를 바꾸는 운영 명령 뒤에는 다시 실행해야 한다. 동의 API는 변경 시 자동으로 이벤트를 기록한다. 로컬 런처도 migration/seed 뒤 최초 스냅샷을 생성한다. 워커는 별도 실행한다.

SNS 기본 큐 필터에 `message_type: ["learning_log", "reference", "review"]`를 설정한다. 상세 큐는 `learning_detail`만 받는다. raw message delivery 및 DLQ 설정은 [전달 안내](../document/LMS_DELIVERY.md)를 따른다.

## 내부 리스너

```sh
pnpm --filter @papers/lms-api start:internal
```

- `LMS_DOCUMENT_TOKEN`: 서버 전용 32자 이상 키. `Authorization: Bearer ...`로 전달한다. 브라우저 환경변수/로그/저장소에 넣지 않는다.
- `LMS_INTERNAL_HOST` 기본 127.0.0.1, `LMS_INTERNAL_PORT` 기본 4031.
- `LMS_DB_*`: learner·guardian_consent·lms_reference_state·lms_outbox SELECT만 허용한 전용 계정. 공개 API와 별도 프로세스 환경으로 주입한다.
- 운영 사설 네트워크와 TLS/키 회전은 인프라·보안 담당과 연결한다. 실제 SES 발송 및 발송 직전 경합 처리는 이번 구현에 포함하지 않는다.

## 강좌 종료와 원본 삭제 반영

```sh
pnpm --filter @papers/lms-api retire:track -- integer-m1
pnpm --filter @papers/lms-api retire:track -- integer-m1 --restore
pnpm --filter @papers/lms-api sync:references
pnpm --filter @papers/lms-api sync:references -- --apply-removals
```

- 종료와 복원은 같은 상태에서 반복해도 추가 이벤트가 없다. 종료 시 신규 수강과 새 개선 기록을 막으며 기존 학습과 이력 조회는 계속된다.
- 동기화는 원본을 삭제하지 않는다. 사라진 항목이 있으면 종류·ID와 건수를 출력하고 `REMOVALS_PENDING`으로 전체 변경을 롤백한다. 대상 DB와 후보를 확인하고 원본 변경을 멈춘 상태에서만 마지막 명령을 실행한다. 적용 시점에 후보를 다시 계산한다.
- 학습자 누락은 `LEARNER_MISSING`으로 중단한다. 강좌가 하나도 남지 않았으면 삭제 적용을 `EMPTY_CATALOG`로 차단한다. 복구 후 다시 동기화한다.
- Document는 마지막 사본을 보존한다. 삭제가 최초 사본보다 먼저 도착하면 재시도한다. 반복 실패 시 원본 스냅샷 전달 여부를 확인한 뒤 DLQ를 재처리한다.
- 폐기 가능한 로컬 MySQL의 빈 `lms_lifecycle_test` DB에 migrate와 seed 후 `apps/lms_api`에서 `node scripts/check-reference-lifecycle.mjs`로 검증한다. 이 검사는 테스트 데이터를 변경한다.

## Document 복구 조회

내부 동의 조회와 같은 리스너와 인증을 쓴다. [쿼리와 응답](../../contracts/specs/lms.md#내부-api)은 공유 Zod로 검사한다.

- `GET /internal/v1/reference?entity=track&entity=section&limit=100`은 동기화된 최신 버전을 반환한다. 전체 복구 전 시드와 `sync:references` 완료를 확인한다. Document 복구 CLI는 replay=true로 삭제 직전 사본을 함께 조회한다. 직전 버전이 outbox에 없으면 복구를 중단한다.
- `GET /internal/v1/learning-logs?after=2026-12-01T00:00:00.000Z&include_detail=true`는 이벤트 수신 시각 기준으로 로그와 상세를 묶는다. 원본과 같은 해시를 유지하기 위해 outbox payload를 사용한다. 재생·제출 상세가 필요한데 누락되면 503으로 중단한다.
- 동일 필터에 next_cursor를 cursor로 전달하고 null에서 멈춘다. 토큰을 교체하면 첫 페이지부터 다시 조회한다. 시점이 고정된 스냅샷은 아니므로 겹치는 구간을 중복 제거하며 재조회한다.
- 발행을 마친 outbox도 복구 원본이다. 보관 범위 밖의 과거 이벤트는 이 조회로 복구할 수 없다. 공개 웹에서 호출하거나 본문·토큰·개인정보를 로그에 남기지 않는다.

## DB 권한

- 내부 LMS 리스너에는 learner, guardian_consent, lms_reference_state, lms_outbox SELECT가 필요하다. 복구 조회에는 쓰기 권한이 필요 없다.

- 공개 LMS API: 기존 학습 쓰기 권한 외 guardian_consent UPDATE, guardian_consent_history SELECT/INSERT, lms_reference_state SELECT/INSERT/UPDATE, lms_outbox INSERT. learner 및 카탈로그 SELECT. 학습자 이름은 잠금 없이 읽고 변경 대상인 guardian_consent만 잠근다.
- 종료·복원 CLI에는 track(retired_at) UPDATE와 track·category SELECT, lms_reference_state SELECT/INSERT/UPDATE 및 lms_outbox INSERT를 부여한다. 공개 API에는 track UPDATE를 부여하지 않는다.
- 스냅샷 CLI: 원본 SELECT, 동의 잠금 읽기용 guardian_consent UPDATE와 lms_reference_state SELECT/INSERT/UPDATE, lms_outbox INSERT. 동의 API와 같은 잠금 순서로 실행한다.
- Document 수신기: 기존 세 테이블에 더해 document_lms_reference SELECT/INSERT/UPDATE. LMS DB 접근 권한 없음.

## 범위

학습자·강좌·섹션·콘텐츠·문항/보기를 엔터티별 스냅샷으로 저장한다. 학습자 삭제와 개인정보 파기는 별도 설계 대상이다. Document의 대시보드 집계·보고서 생성·메일 전송 기능은 이 사본과 내부 API를 사용하는 별도 작업이다.

`test:integration`은 실제 MySQL/HTTP 동의 API·내부 인증을 검사한다. `test:delivery`는 LocalStack SNS/SQS 기준 정보 전달도 검사한다. `LMS_TEST_PLAYWRIGHT_MODULE`을 지정하면 빌드된 프론트의 동의 저장·실패·충돌·학습자 전환까지 Chrome에서 확인한다.
