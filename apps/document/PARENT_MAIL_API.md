# 학부모 메일 접수·예약·취소 API

이 문서는 API·DB 영속 접수·이력·Outbox 계약을 설명한다. 후속 구현으로 예약 스케줄러·SES 워커·메일 이벤트 발행 모드가 추가됐다([실행·검증 안내](PARENT_MAIL_WORKER.md)). 프론트와 운영 활성화는 별도다. `DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED` 기본값은 비활성이다. 발송 실행 경로를 준비한 뒤 `true`로 켠다. 상태·이력 조회와 기존 요청 취소는 비활성 상태에서도 가능하다.

## 권한과 대상

- 활성 서비스팀 STAFF/LEAD만 호출한다. ADMIN/LAB은 확정 문서 자체 조회 권한이 있어도 보호자 메일 정보에는 접근하지 못한다. 기존 Identity 세션, 쓰기 Origin/CSRF, 비밀번호 변경 요구를 적용한다.
- 신규 접수·확인 조회는 삭제되지 않은 서비스팀의 확정 `lms_parent` 문서만 허용한다. 학습자 ID는 서버의 검증된 report_data에서 읽으며 브라우저가 수신자·학습자·제목·본문·첨부를 지정하지 못한다.
- 수신자와 예약 동의는 Document가 수신한 LMS 학습자 기준 정보 사본을 사용한다. 미동의는 `CONSENT_DENIED`, 없거나 해석할 수 없는 사본은 `CONSENT_UNAVAILABLE`이다. 사본은 원본의 실시간 동의를 보증하지 않는다.
- 같은 서비스팀은 요청 목록·상태·이력을 조회할 수 있고 요청자 또는 서비스팀 LEAD만 queued/scheduled 요청을 취소한다. processing 이후에는 취소할 수 없다.
- 원문 논리 삭제 이후에도 서비스팀은 기존 요청 조회·취소를 할 수 있다. 삭제된 원문으로 새 요청은 만들지 못한다. 실제 워커는 삭제/변경/권한 회수를 발송 전에 다시 검사해야 한다.

## HTTP 계약

응답은 `Cache-Control: private, no-store`. 공유 계약은 `packages/schemas/src/document/v2/parent-mail.ts`다.

| 메서드 | 경로                                     | 설명                                                           |
| ------ | ---------------------------------------- | -------------------------------------------------------------- |
| GET    | `/v2/documents/:id/parent-mails/preview` | 제목·학습자·보호자 전체 주소·동의 사본·revision·접수 활성 여부 |
| POST   | `/v2/documents/:id/parent-mails`         | 즉시/예약 접수, 202                                            |
| GET    | `/v2/documents/:id/parent-mails`         | 문서별 발송 요청 목록, status/limit/cursor                     |
| GET    | `/v2/parent-mails/:id`                   | 현재 상태, 버전, 취소 가능 여부                                |
| POST   | `/v2/parent-mails/:id/cancel`            | 발송 시작 전 취소, 200                                         |
| GET    | `/v2/parent-mails/:id/history`           | 요청별 변경 이력, limit/cursor                                 |

전체 이메일은 확인 조회에서만 반환한다. 목록·상태·이력에는 전체 주소·보고서 스냅샷·요청 해시·SES 식별자·내부 오류를 노출하지 않는다. 목록은 생성 시각/ID 내림차순, 이력은 이력 ID 내림차순이다. cursor는 문서/상태 필터 또는 요청 ID에 묶이며 다른 범위에 재사용하면 400이다.

POST 예시:

```json
{
  "request_id": "10000000-0000-4000-8000-000000000001",
  "expected_version": 1,
  "expected_recipient_revision": 7,
  "scheduled_at": "2026-12-20T03:00:00.000Z"
}
```

- preview의 source_version/reference_revision을 전달한다. 보호자 사본이 변경되었으면 409 `RECIPIENT_CHANGED`이며 새 확인을 요구한다.
- scheduled_at 생략은 queued, 지정은 scheduled이다. UTC `Z`와 밀리초 3자리를 사용한다. 기본 예약 범위는 DB 현재 시각 이후 30일 이내다. UI는 사용자가 선택한 현지 시간을 UTC로 변환해야 한다. 예약 시각 수정은 기존 요청 취소 후 새 request_id로 접수한다.
- 같은 사용자·request_id·입력은 기존 요청을 반환하고 이력/Outbox를 추가하지 않는다. 같은 키의 다른 입력은 409다. 동일 요청 재시도는 예약 시각이 지난 뒤에도 기존 상태를 반환한다.
- 같은 문서 버전의 queued/scheduled/processing/sent 또는 DELIVERY_UNKNOWN 결과가 있으면 다른 사용자/요청 ID도 409 `MAIL_ALREADY_REQUESTED`다. 취소되었거나 결과가 명확한 failed/blocked 이후에만 새 요청을 만들 수 있다. 임의 재발송/오류가 불명확한 경우의 자동 중복 발송은 허용하지 않는다.
- `sent`는 후속 워커의 SES 접수 성공 기록이며 실제 수신함 도착을 뜻하지 않는다.

취소 입력은 `{ "expected_version": 1 }`이다. 현재 버전과 다르면 409 `VERSION_CONFLICT`, processing/종료 상태는 409 `MAIL_NOT_CANCELLABLE`. 이미 취소된 요청을 같은 권한으로 다시 취소하면 기존 cancelled 상태를 반환하며 이력을 중복 추가하지 않는다. 새로운 요청을 취소하는 권한으로 확장되지는 않는다.

상태: queued / scheduled / processing / sent / failed / blocked / cancelled. sent는 sent_at, cancelled는 cancelled_at, failed/blocked는 제한된 error_code를 반환한다. 목록과 단건의 sent 응답에는 결과가 있을 때만 `delivery`가 포함된다. `status`는 delayed, delivered, bounced, rejected, complained 중 하나이고 `detail`은 유형 코드 또는 null, `occurred_at`은 UTC 발생 시각이다. 이력 API에는 전달 이벤트를 추가하지 않는다. 모든 상태에 version/can_cancel이 있다. 문서 변경·Identity 장애 등을 확인하지 못한 상태에서 보냈다고 표시하지 않는다.

주요 오류: 400 입력/cursor 오류, 401 세션 없음, 403 권한/CSRF/비밀번호 변경, 404 문서/요청 없음, 409 버전/수신자/동의/중복/취소 경합, 422 보고서 종류/예약 범위, 503 접수 비활성/동의 사본 불명/보고서 정보 불명/Identity 또는 DB 장애.

## 저장·Outbox·후속 워커 계약

017이 `document_parent_mail`, `document_parent_mail_history`를 추가한다. 001 문서/Outbox, 007 기준 정보에 의존한다. 내보내기 015/016 테이블에 직접 의존하지 않는다. 메일에는 요청 당시 보고서·수신자·동의 revision 스냅샷을 저장하며, 짧게 유효한 다운로드 URL을 보관하지 않는다.

접수/최초 이력/`document.parent_mail.requested` Outbox, 취소/취소 이력/`document.parent_mail.cancelled` Outbox는 각각 한 트랜잭션이다. 이벤트는 요청/문서 ID·버전·not_before 등 라우팅 정보만 담고 본문·학습자·이메일·동의 원문은 싣지 않는다. Document publisher의 기본 changed 모드는 이 두 타입을 처리하지 않는다. 새 `DOCUMENT_OUTBOX_EVENT_TYPE=parent-mail` 모드가 요청/취소/dispatch를 발행한다.

실행기는 다음 규칙을 지킨다(구체 구현과 응답 유실 정책은 워커 문서 참조).

1. API와 같은 **document → document_parent_mail** 잠금 순서로 due 여부와 queued/scheduled를 재확인한 뒤 processing 전환·version 증가·이력을 원자적으로 저장한다. 취소가 먼저 커밋됐으면 보내지 않는다. 오래된 requested 이벤트만 보고 cancelled를 다시 처리하지 않는다.
2. 30일 예약을 SQS DelaySeconds만으로 구현하지 않는다. DB scheduled_at이 예약 원본이며 due 스케줄러와 멱등 dispatch를 별도로 구현한다. 큐 ACK, lease, 재시도/재처리·DLQ 정책도 실행기 범위다.
3. 요청자 활성/서비스팀 권한, 원문 삭제/버전/종류/확정을 확인하고 발송 직전 LMS 내부 `/internal/v1/learners/:id/consent`를 호출한다. 없거나 거부된 동의는 blocked, 통신 장애는 제한 재시도 후 실패로 구분한다. 수신 주소가 요청 스냅샷과 달라졌으면 RECIPIENT_CHANGED로 차단하고 새 확인을 요구한다.
4. 스냅샷으로 첨부를 생성하고 SES 결과를 저장한다. SES 응답 유실처럼 수신 여부가 불명확하면 DELIVERY_UNKNOWN으로 보존하고 무조건 재전송하지 않는다. 전송 시작 이후 취소 요청을 성공으로 표시하지 않는다.
5. 더미 보호자 주소로 실제 발송하지 않는다. 본문/첨부 형식, 발신 주소, 실패 알림, 보관 기간은 발송 단계에서 확정한다. 이 API 구현은 해당 내용을 임의로 결정하지 않는다.

## 검증

공유 스키마·서버·Document 빌드 후 `PARENT_MAIL_TEST_DB=1 node apps/document/scripts/check-parent-mail-api.mjs`. Document DB 환경을 주입하며 자격증명은 파일/로그에 남기지 않는다. 실제 DB에 무작위 접두어 테이블 5개만 생성/삭제하고 운영 테이블/마이그레이션 이력은 변경하지 않는다. RDS는 인증서 검증/TLS를 유지한다.

실제 Nest/MySQL과 Identity 응답 대역을 사용한다. 역할/CSRF/보고서/동의/수신자 검증, UTC 예약, 동시 6회 멱등 접수, 주소 비노출, 생성·취소의 이력/Outbox 실패 롤백, 중복 취소, 페이지 커서, 처리 시작과 취소 경합, 원문 삭제 뒤 취소, sent/DELIVERY_UNKNOWN 중복 방지와 상태 제약을 검사한다. 메일/SNS/SES 전송은 수행하지 않는다.

### 검증 결과 (2026-12-17)

- 공유 스키마 테스트 23파일/79개, Document 테스트 17파일/51개 통과. 두 패키지 타입·린트·빌드 및 변경 파일 포맷 검사 통과.
- 실제 RDS 인증서 검증/TLS, 임시 테이블 5개와 Nest HTTP로 위 통합 시나리오 통과(종료 코드 0). Identity 세션만 대역이며 DB 잠금·동시 요청·트랜잭션·페이지 조회는 실제 실행했다.
- 통합 로그의 `Request failed Error UNCLASSIFIED` 세 줄은 취소 Outbox, 생성 Outbox, 생성 이력의 의도적인 저장 실패 주입이다. 각 실패에서 원자적 롤백을 확인했다.
- 임시 테이블을 모두 삭제했다. 운영 017 적용, 기존 데이터 변경, SES/SNS 전송, 프론트 연결, 운영 접수 활성화·배포는 실행하지 않았다.
