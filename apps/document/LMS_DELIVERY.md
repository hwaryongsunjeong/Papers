# LMS → Document 이벤트 전달

## 실행 순서

공유 schemas/server 및 두 서비스를 빌드한다. LMS migration 006과 Document v2 migration 008을 해당 서비스 DB에 적용한다. API와 독립된 워커 두 개를 실행한다.

```sh
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api start:publisher
pnpm --filter @papers/document start:lms-consumer
```

명령마다 해당 서비스의 DB 환경변수와 AWS 설정을 먼저 주입한다. 운영 IAM 자격 증명은 SDK 기본 공급 체인(워크로드 역할 등)을 사용하며 키를 저장소에 넣지 않는다. worker는 `.env`를 직접 읽지 않는다.

| 워커            | 필수 설정                                                                                    | 로컬 검증용 선택 설정   |
| --------------- | -------------------------------------------------------------------------------------------- | ----------------------- |
| LMS 발행기      | `LMS_DB_*`, `AWS_REGION`, `LMS_EVENTS_TOPIC_ARN`                                             | `LMS_SNS_ENDPOINT`      |
| Document 수신기 | `DOCUMENT_DB_*`, `AWS_REGION`, `DOCUMENT_LMS_LOG_QUEUE_URL`, `DOCUMENT_LMS_DETAIL_QUEUE_URL` | `DOCUMENT_SQS_ENDPOINT` |

큐 URL 두 개는 서로 달라야 한다. 기존 로컬 런처는 이 워커를 자동 실행하지 않는다. 서비스 종료 신호는 새 작업을 멈추고 진행 중 작업을 정리한다.

## 권한·운영 인계

- LMS 발행 DB 계정: `lms_outbox` SELECT/UPDATE와 `learning_log` SELECT. 카탈로그나 Document DB 쓰기 권한은 필요 없다.
- Document 수신 DB 계정: `document_inbox`, `document_learning_log`, `document_learning_detail`, `document_lms_reference`, `document_lms_review` SELECT/INSERT/UPDATE. LMS DB 접근 권한은 없다.
- LMS AWS 역할: 지정 SNS 토픽의 Publish 및 암호화 설정에 필요한 KMS 권한.
- Document AWS 역할: 지정된 두 SQS 큐의 ReceiveMessage/DeleteMessage 및 암호화 설정에 필요한 KMS 권한.
- SNS 속성: type(String), version(Number), message_type(String). 로그는 learning_log, 재생/퀴즈 응답은 learning_detail, 기준 정보는 reference, 수강평은 review.
- SNS 구독은 raw message delivery=true. 로그 큐는 learning_log·reference·review, 상세 큐는 learning_detail 필터를 사용한다.
- 각 큐에 DLQ와 maxReceiveCount=5를 설정한다. 워커의 receive visibility는 60초이고 long poll은 10초다.
- 현재 저장소 infra에는 LMS 기본 큐만 있으며 상세 큐/DLQ·구독 필터·워크로드 설정은 추가해야 한다. 이 변경은 infra/공유 contracts를 수정하거나 AWS에 배포하지 않는다.

현재 수신기는 학습 로그·상세·기준 정보·수강평을 지원한다. 지원하지 않는 타입을 성공으로 지우지 않는다.

## 저장·재시도 규칙

발행기는 한 행씩 60초 임대를 선점하고 SNS 호출은 DB 트랜잭션 밖에서 한다. 수락 후 published_at을 기록한다. 실패는 같은 event_id로 2초~300초 지수 backoff한다. SNS 수락 직후 프로세스가 중단되면 중복 발행될 수 있으며 Document Inbox가 이를 제거한다. 로그의 occurred_at은 원본 learning_log.event_time으로 유지하고 기준 정보/수강평은 Outbox created_at을 사용한다. traceparent는 선택 계약이며 현재 원본에 없어서 임의로 만들지 않는다.

형식이 잘못된 Outbox는 blocked_at/INVALID_EVENT로 차단한다. 원인을 수정한 뒤 다음 명령을 실행한다. 이미 발행됐거나 아직 임대 중인 행은 변경하지 않는다. 시도 횟수는 보존한다.

```sh
pnpm --filter @papers/lms-api outbox:retry -- <event-uuid>
```

`attempts`, `available_at`, `leased_until`, `blocked_at`, `last_error_code`, `published_at`으로 상태를 확인한다. 워커 로그에는 payload·개인정보·인증키를 출력하지 않는다.

Document는 현재 지원 버전의 메시지를 검증하고 사본과 Inbox를 한 트랜잭션으로 기록한다. 처리 완료 후에만 SQS 메시지를 삭제한다. 삭제 응답을 잃으면 재전달 시 중복 확인 후 다시 삭제한다. event_id와 원본 log_id 모두 중복 제거하며 같은 키의 다른 내용은 오류로 남긴다. 상세 사본은 로그 도착 여부와 무관하게 저장한다.

SQS의 잘못된 메시지/DB 실패는 삭제하지 않아 재시도 후 DLQ로 이동한다. 원인 수정 후 **원래 event_id를 유지하여** redrive한다. 이미 커밋한 사실은 다시 쌓이지 않는다. 운영 DLQ redrive 권한·절차는 운영 담당이 관리한다.

## 검증

```sh
pnpm --filter @papers/schemas build
pnpm --filter @papers/server build
pnpm --filter @papers/lms-api build
pnpm --filter @papers/document build
pnpm --filter @papers/lms-api test:delivery
```

Docker가 필요하다. 테스트는 기존 LMS API 통합 환경에서 실제 학습 이벤트/퀴즈를 기록한 뒤, 일회용 MySQL의 서비스별 계정·스키마와 LocalStack `4.0.3` SNS/SQS를 사용한다. 별도 AWS 자격 증명 없이 로컬용 test 자격 증명만 명시적으로 전달한다. 종료 시 자기 컨테이너와 자식 프로세스를 정리하며 기존 로컬 DB/큐는 변경하지 않는다.

검증 범위: 실제 API → Outbox → SDK/발행 워커 → 구독 필터/큐 → 수신 워커 → Document 사본·Inbox, 상세 선도착, 동일 이벤트/원본 중복, 내용 충돌·롤백, 발행 실패 backoff, 임대 만료 재발행, 미지원 버전 DLQ 및 같은 ID 복구. 운영 AWS IAM/KMS/네트워크와 배포는 별도 검증이 필요하다.

수신 사본을 이용한 대시보드 집계·조회 API/프론트 연결은 후속이다. 사본 테이블을 공개 API로 노출하지 않는다.

기준 정보는 엔터티별 revision으로 과거 메시지의 덮어쓰기를 차단한다. 초기 스냅샷·동의 변경·내부 동의 API는 [동의·기준 정보 안내](../lms_api/CONSENT_REFERENCE.md)를 따른다.

수강평 사본은 review_id/source_version으로 갱신하고, 작성 당시 완강 여부·원본 작성 시각·학습자/강좌 식별자는 변경하지 않는다. [수강평 API·검증 안내](../lms_api/REVIEWS.md)를 참고한다.

## LMS 사본 복구

공유 패키지와 두 서비스를 빌드한 뒤 복구 API가 포함된 LMS 내부 리스너를 먼저 배포한다. Document 실행 환경에 `LMS_INTERNAL_URL`과 `LMS_DOCUMENT_TOKEN`을 설정한다. 적용 시에는 `DOCUMENT_DB_*`도 필요하다. 토큰은 명령줄에 넣지 않는다.

```sh
pnpm --filter @papers/document run recover:lms
pnpm --filter @papers/document run recover:lms -- --apply
pnpm --filter @papers/document run recover:lms -- --scope logs --after 2026-12-17T00:00:00.000Z --limit 100 --apply
```

- 기본값은 조회와 응답 검증만 수행하는 dry-run이다. pages, references, logs, details는 읽은 건수다. DB와의 차이 건수는 아니다.
- scope는 all(기본), reference, logs 중 하나다. all은 기준 정보를 먼저 처리한다. limit은 페이지 크기이며 1~500, 기본 100이다. after는 로그의 원본 수신 시각 기준이며 경계 시각을 제외한다. 지연된 커밋에 대비해 기간을 겹쳐 조회한다.
- 서명된 커서를 따라 마지막 페이지까지 자동 실행한다. 한 번 실행하고 종료하므로 스케줄러에서도 사용할 수 있다. HTTP 실패, 응답 오류, 원본 충돌은 0이 아닌 종료 코드로 알린다. 원인을 해소한 뒤 같은 범위로 재실행한다.
- 기존 Inbox와 큐는 건드리지 않는다. 사본이 유실됐으면 처리 이력이 있어도 다시 쓴다. 로그와 상세, 삭제 직전 사본과 삭제 기록은 각각 한 트랜잭션이다. 이미 커밋한 다른 항목은 유지한다. 같은 키·버전의 내용이 다르면 덮어쓰지 않는다.
- 시드 후 기준 정보 동기화가 필요하다. 보존된 LMS outbox만 조회하며 수강평과 ABSA 결과는 이 도구의 대상이 아니다. 즉시 집계 반영이 필요하면 복구 성공 후 `aggregate:learning`과 `aggregate:courses`를 실행한다.
- 로컬 재현은 Docker MySQL 8.4와 빌드된 두 서비스에서 `pnpm --filter @papers/lms-api run test:recovery`를 사용한다. 실제 발행기의 출력과 수신기 입력 사이에서 유실·중복·역전을 재현한다. AWS 호출은 없다.
