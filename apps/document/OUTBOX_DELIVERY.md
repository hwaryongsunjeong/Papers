# Document 변경 이벤트 발행

문서 생성·수정·검토 요청·승인·반려·삭제 트랜잭션에 기록한 `document_outbox`를 별도 워커가 `papers-document-events` SNS로 발행한다. 구독된 `papers-omoki-document-events` SQS의 소비·색인·DLQ 재처리는 오목이 담당이다.

## 실행

1. 공유 패키지와 Document를 빌드한다.
2. Document 전용 DB 설정으로 `pnpm --filter @papers/document migrate:v2`를 실행한다. `009_document_outbox_delivery.sql`은 기존 행/본문을 바꾸지 않고 상태 컬럼과 인덱스를 추가한다. 이전 마이그레이션은 변경하지 않는다.
3. `AWS_REGION`, `DOCUMENT_EVENTS_TOPIC_ARN`과 Document DB/TLS 설정을 주입한다. AWS SDK 기본 자격 체인을 사용한다. EKS에서는 인프라 담당이 워커 ServiceAccount/Pod Identity에 해당 SNS 토픽의 `sns:Publish`만 부여한다. 발행 워커에는 SQS 수신·삭제 권한이 필요 없다.
4. 별도 프로세스로 `pnpm --filter @papers/document start:publisher` (`node dist/events/main.js`)를 실행한다. HTTP API 프로세스에는 자동으로 포함하지 않는다. SIGTERM은 진행 중인 발행을 마친 뒤 DB와 SNS 연결을 닫는다.

`DOCUMENT_SNS_ENDPOINT`는 로컬 대역에만 사용한다. production에서 설정하면 시작을 거절한다. 토픽은 표준 SNS이며 FIFO 토픽은 지원하지 않는다.

DB 최소 권한: `document_outbox`의 SELECT/UPDATE. 마이그레이션 DDL 권한은 실행 계정과 분리하는 것을 권장한다. API는 기존 INSERT 권한을 계속 사용한다. 본문, 계정 이메일, 세션/시크릿은 메시지와 워커 로그에 넣지 않는다.

## 전달 의미와 장애 복구

- 공유 Zod `documentChangedEventSchema`로 기존 계약 v1을 검증한다. `producer=document`, 본문 없는 payload, `type`(String)/`version`(Number) SNS 속성을 사용한다. LMS 전용 `message_type`은 넣지 않는다.
- 이 워커는 `document.document.changed` 행만 선택한다. 향후 내보내기/메일 Outbox와 혼동하지 않는다.
- `FOR UPDATE SKIP LOCKED`와 60초 lease로 동시 선점을 방지한다. DB 트랜잭션은 SNS 호출 전에 끝낸다. 요청 제한은 10초, SDK 자체 시도는 1회다.
- SNS MessageId 확인 후 `published_at`을 기록한다. 이는 **SNS 접수**이며 색인 완료를 뜻하지 않는다.
- SNS 실패는 2초부터 최대 300초 backoff로 재시도한다. 횟수·최근 오류 코드를 남기며 원본은 보존한다. 접수 후 DB 갱신 실패/프로세스 종료는 lease 만료 후 동일 event_id와 원래 발생 시각으로 재전달한다.
- 중복·역순은 가능한 전달 방식이다. 소비자는 event_id 및 문서 version으로 처리한다. 최신 본문은 기존 내부 API에서 조회한다.
- Zod 검증 실패, 삭제 플래그 모순, aggregate_id 불일치는 `blocked_at`/`INVALID_EVENT`로 격리한다. 큐에 도달하지 않은 오류이므로 소비자 DLQ와 별개다.
- 미발행 건만 수동 재예약: `pnpm --filter @papers/document outbox:retry -- <event-uuid>`. 살아 있는 lease나 이미 발행된 행은 변경하지 않는다. 잘못된 payload는 원인/계약을 먼저 해결한다. 성공한 이벤트의 published_at을 지워 강제로 재발행하지 않는다.
- 운영자는 미발행 최장 대기 시간, blocked 수, attempts/last_error_code와 SQS/DLQ를 확인한다. 자동 삭제/보관 기간과 알람 배포는 이번 변경에 포함하지 않는다.

## 검증 도구

- `node apps/document/scripts/check-outbox-delivery.mjs`: 마이그레이션된 Document DB에서 격리 Outbox 행으로 동시 실행·재시도·invalid 격리·lease 만료·SNS 성공 뒤 DB 실패를 확인한다. SNS는 호출하지 않고 생성한 행만 정리한다.
- `node tracks/fullstack/scripts/aws-document-outbox-smoke.mjs`: 사전에 안전하게 주입한 Identity/Document DB 설정과 `DOCUMENT_EVENTS_TOPIC_ARN`을 사용한다. 공개 HTTPS API로 임시 LEAD와 문서를 검증하며, 지정한 문서의 Outbox만 실제 발행한다. 기존 미발행 건은 배출하지 않는다. 시크릿을 파일/출력에 저장하지 않는다.
- 확정 문서는 API 삭제 금지이므로 삭제 API는 별도 draft 문서로 확인한다. 확정된 검증 문서는 해당 ID·작성자·검증 제목을 확인한 운영자용 정리 함수로 soft-delete하고 같은 트랜잭션에 삭제 이벤트를 기록한다. 임시 계정은 비활성화하고 세션은 폐기한다.
- 수신은 실행 중인 오목이 소비자 로그와 SNS/SQS 지표로 확인한다. 큐를 비우거나 소비자를 중지하거나 다른 메시지를 acknowledge하지 않는다.

실제 AWS 실행 결과와 인프라 인계는 `tracks/fullstack/docs/STATUS.md`의 이번 작업 기록을 따른다. 상시 워커 배포/Pod Identity 구성은 별도 인프라 작업이다.
