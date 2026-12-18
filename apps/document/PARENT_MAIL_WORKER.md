# 학부모 메일 예약 실행·SES 워커

## 구현과 실행

018은 017 메일 요청에 처리 횟수·재시도 시각·lease·dispatch 세대·발송 시작 기록·SES 접수 ID·최종 동의 확인 기록을 추가한다. 009 Outbox 전달 필드도 필요하다. 기존 017/공개 상태 계약은 유지한다.

```sh
# 별도 Outbox 프로세스. 기본 document.document.changed 모드는 그대로다.
DOCUMENT_OUTBOX_EVENT_TYPE=parent-mail pnpm --filter @papers/document start:publisher
# Nest application context + due scheduler + SQS consumer (메일 전용 큐)
pnpm --filter @papers/document start:parent-mail-worker
```

- publisher: `AWS_REGION`, `DOCUMENT_EVENTS_TOPIC_ARN`, Document DB 환경.
- worker: `DOCUMENT_PARENT_MAIL_WORKER_ENABLED=true`, `AWS_REGION`, `DOCUMENT_PARENT_MAIL_QUEUE_URL`, `DOCUMENT_PARENT_MAIL_DLQ_URL`, `DOCUMENT_PARENT_MAIL_FROM`, `DOCUMENT_PARENT_MAIL_SES_CONFIGURATION_SET=papers-parent-mail`, `IDENTITY_INTERNAL_URL`, `LMS_INTERNAL_URL`, `LMS_DOCUMENT_TOKEN`, Document DB 환경. Chromium은 기존 내보내기와 같은 `DOCUMENT_EXPORT_CHROMIUM_PATH`(기본 `/usr/bin/chromium`)를 사용한다.
- worker API 포트는 없다. 내보내기 큐와 메일 큐는 분리한다. 메일 큐 구독은 `document.parent_mail.requested`, `document.parent_mail.cancelled`, `document.parent_mail.dispatch` 세 타입을 raw delivery로 받는다. SNS 소스 제한 큐 정책, redrive/DLQ가 필요하다. startup에서 지정 DLQ가 실제 redrive 대상인지 확인한다.
- SQS Receive/Delete/GetQueueAttributes, 실패 메타데이터 DLQ SendMessage, SES SendEmail, Identity 내부 접근, LMS 내부 토큰·네트워크 접근이 필요하다. API와 같은 Document DB를 쓰며 다른 서비스 DB는 조회하지 않는다.
- 기존 API 접수 플래그는 워커·발행·구독·발신 주소가 준비된 뒤 켠다. 이 커밋은 운영 DDL·IAM·SNS 구독·Secret·Deployment를 변경하지 않는다.

## 예약과 중복 수신

DB scheduled_at/available_at이 실행 시각의 기준이다. 스케줄러가 도래한 queued/scheduled 또는 lease가 만료된 processing을 조회한다. document → mail 잠금 순서로 상태를 다시 검사한 뒤, dispatch 세대 증가와 `document.parent_mail.dispatch` Outbox INSERT를 한 트랜잭션으로 커밋한다. 30일 예약을 SQS의 지연 시간으로 표현하지 않는다.

기본값: batch 20, 정상 long poll 10초, dispatch 복구 간격 10분, 처리 lease 180초, 큐 visibility 240초, 최대 처리 3회. 같은 예약을 여러 스케줄러가 보아도 잠금/dispatch_after로 한 번만 기록한다. 오래된 세대 메시지는 ACK하고 실행하지 않는다. 요청·취소 알림은 관찰만 하며 dispatch만 실행한다. 취소 상태가 먼저 커밋됐으면 발송하지 않는다.

실패가 명확히 발송 이전이거나 SES가 명시적으로 거절한 경우에만 30초·60초 후 재시도한다. 재시도는 API에 queued 및 이력 retry_scheduled로 표시하고 새 dispatch 세대로 실행한다. 최종 failed 결과는 메타데이터 메시지를 DLQ에 쓴 뒤 ACK한다. DLQ 전송이 실패하면 원본을 ACK하지 않고 재수신 때 다시 보존한다(중복 DLQ 기록 가능). 동의 거부/주소 변경 같은 blocked는 사용자 조치 대상이며 일반 실패 DLQ로 보내지 않는다. 잘못된 메시지는 ACK하지 않아 큐 redrive 정책으로 이동한다.

## 발송 직전 확인과 취소 경계

1. 요청자의 활성·서비스팀 STAFF/LEAD 권한, 문서 삭제/부서/종류/확정/버전을 검사한다.
2. 저장된 학부모 보고서 스냅샷으로 PDF를 생성한다. 웹 입력 본문이나 임의 URL을 메일에 넣지 않는다.
3. 요청자 권한을 다시 확인하고 document/mail을 잠근다. lease와 원문을 확인한 뒤 LMS 내부 `/internal/v1/learners/:id/consent`를 Bearer 토큰, no-store, redirect 금지, 5초 제한으로 조회한다.
4. 응답 학습자 ID·스키마·동의 버전을 검사한다. 미동의는 blocked/CONSENT_DENIED, 주소 변경은 blocked/RECIPIENT_CHANGED, 통신·인증·형식·과거 버전 응답은 CONSENT_UNAVAILABLE 재시도로 구분한다. 동의 사본은 최종 발송 허가로 사용하지 않는다.
5. 최종 동의 버전/확인 시각과 **send_started_at**을 먼저 커밋한 뒤 SES를 한 번 호출한다. processing 이후 API 취소는 거절한다.

LMS와 SES 사이에 분산 트랜잭션은 없다. 위 검사는 최종 조회 시점의 동의를 기준으로 하며, 조회 응답 이후 SES 접수까지의 극히 짧은 철회 경합을 원자적으로 막았다고 주장하지 않는다. 더 강한 보장이 필요하면 LMS 동의 예약/철회 프로토콜의 별도 계약이 필요하다.

## 응답 유실과 발송 결과

SES SDK `maxAttempts=1`로 SDK 내부 자동 재발송을 막는다. SES MessageId를 받으면 sent/접수 시각/ID와 이력을 커밋한다. sent는 메일함 도착 확인이 아니라 SES 접수다. 명시적인 throttling 등 거절은 안전한 제한 재시도, 영구 거절은 SEND_FAILED로 처리한다.

타임아웃·소켓 끊김·불명확한 응답, 발송 시작 이후 프로세스 중단, SES 접수 이후 DB 기록 실패는 DELIVERY_UNKNOWN으로 보존한다. send_started_at이 있는 만료 작업을 다른 워커가 자동 재발송하지 않는다. 발송 시작 커밋 응답만 유실된 경우도 보수적으로 불명확 상태로 남기므로 실제로 안 보낸 건이 포함될 수 있다. 정확히 한 번 전달을 보장하는 대신 중복 위험이 있는 자동 재전송을 차단한다. 기존 API도 DELIVERY_UNKNOWN에 새 요청을 허용하지 않는다. 유효한 SES 이벤트가 도착하면 같은 트랜잭션에서 sent로 전환하고 이력을 남긴다. 이벤트가 먼저 도착한 경우에는 스케줄러가 미확정 건을 다시 대조한다.

## SES 전달 결과 수신

배포 순서는 022 마이그레이션 → 웹 → Document API·워커다. 워커는 구성 세트 이름이 없으면 기동하지 않는다. 샌드박스와 접수 플래그는 별도로 유지한다.

기존 큐에서 Send, Delivery, DeliveryDelay, Bounce, Reject, Complaint를 수신한다. 메일 태그와 SES 메시지 ID로 연결하고 중복을 제거한다. 주소·헤더·진단 원문은 이벤트 테이블이나 로그에 남기지 않는다. 지연보다 전달을, 전달보다 반송·거부를, 그보다 신고를 우선한다. 같은 순위에서는 최신 결과를 쓴다.

DLQ는 작업 이벤트와 공유한다. 태그 없는 테스트 발송이나 구성 세트 확인 메시지는 자동으로 연결할 수 없다. 일괄 재처리하지 말고 원인과 태그를 확인한 뒤 유효한 이벤트만 재처리한다.

## 메일 형식과 안전한 검증

기본 메일은 고정 한국어 텍스트, `[Papers] <저장된 문서 제목>` 제목, PDF 첨부 한 개다. 제목은 RFC 2047 인코딩, 본문/첨부는 base64와 CRLF로 만든다. 수신자는 요청 스냅샷의 주소 하나이며 Cc/Bcc를 추가하지 않는다. PDF는 최대 5MiB, 파일명은 문서 UUID 기반이다. 추적 태그는 메일 UUID만 넣는다. 사용자 HTML을 실행하거나 S3 서명 링크를 본문에 넣지 않는다.

실행 경로는 example.com/net/org 및 .invalid/.test/.localhost/.local 같은 더미 목적지의 발송을 거절한다. 따라서 LMS 시드 주소를 실제로 보내지 않는다. 테스트는 가짜 AWS 자격증명과 loopback endpoint를 명시한 SES SDK 클라이언트로 로컬 메일함에 MIME을 기록한다. 운영 진입점에는 SES endpoint override가 없다. 실제 발신 주소 검증·SES 권한/발송 한도·실패 알림/전달 결과 수신은 배포 준비에서 확인한다.

## 재현 가능한 검증

공유 schemas/server·Document 빌드 후 `PARENT_MAIL_TEST_DB=1 node apps/document/scripts/check-parent-mail-api.mjs`를 실행한다. 017 API 시나리오에 이어 018 워커를 검증한다. 실제 RDS 사용 시 기존 문서의 TLS/격리 테이블 규칙을 따른다. `DOCUMENT_EXPORT_CHROMIUM_PATH`를 실제 브라우저 경로로 지정하고, 선택적으로 `PARENT_MAIL_TEST_OUTPUT`을 지정하면 mail.eml/attachment.pdf를 저장한다.

검증 대상: 예약 시각 전 미실행/도래 후 실행, 스케줄러 중복·Outbox 롤백, API/스케줄러/발행/소비/현재 동의 HTTP/실제 PDF/SES SDK HTTP-MIME 연결, 취소, 렌더링 중 동의 철회·원문 변경, 주소 변경·요청자 비활성, Identity/LMS 장애, 재시도 상한·DLQ→ACK 순서, throttle 재시도, 소켓 응답 유실, 발송 시작 DB 커밋 응답 유실, SES 접수 뒤 DB 실패, lease 복구·fencing. 운영 SES/SNS/SQS와 실제 보호자 메일함에는 전송하지 않는다.

AWS 참고: [SES 발송 오류](https://docs.aws.amazon.com/ses/latest/dg/troubleshoot-error-messages.html), [SES v2 SendEmail 계약](https://docs.aws.amazon.com/goto/WebAPI/sesv2-2019-09-27/SendEmail).

### 2026-12-17 실행 결과

공유 스키마 23개 파일/80개 테스트, Document 20개 파일/56개 테스트와 타입·린트·빌드를 통과했다. 실제 RDS의 임시 격리 테이블에서 위 API·워커 시나리오를 통과한 뒤 테이블을 삭제했다. Identity/LMS는 HTTP 대역, SNS/큐는 대역, SES는 실제 SDK를 사용한 로컬 HTTP 수신함이다. 운영 테이블/데이터와 실제 이메일 수신자는 변경하지 않았다.

생성 MIME을 별도로 파싱해 수신자 1명·Cc/Bcc 없음·PDF 첨부 1개·저장 파일과 첨부 바이트 일치를 확인했다. PDF는 76,642바이트/1페이지이며 한국어 제목·학습 기간·학습자·평균 점수 95점이 추출됐다. AWS SES 접수/최종 전달, 실제 SNS/SQS 구독과 운영 배포는 이 검증 결과에 포함하지 않는다.
