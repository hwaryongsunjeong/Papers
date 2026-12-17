# AI Lab 결과 보고서 수신

AI Lab은 평가와 보고서 요청 원본을 소유한다. Document는 `ailab.report.requested` v1을 받아 LAB 부서의 확정 `lab_report`를 만든다. 다른 서비스 DB는 읽지 않는다.

## 구현 범위

- 공유 Zod: `labReportEventSchema`, `labReportDataSchema`, 상태/묶음 조회 계약. 실제 Python producer의 nullable `traceparent`, `author_name`, 예시 응답의 `error_code`/`score`를 수용한다. 지표 이름과 계산법을 재정의하지 않는다.
- 021 마이그레이션: `document_lab_report` 요청 상태/소유자/문서 ID/lease 및 `document_lab_report_inbox` 이벤트 해시/시도 횟수. 요청 ID와 실행·scope를 고유하게 보관한다.
- `pnpm --filter @papers/document start:lab-consumer`: 별도 실행 진입점. 기존 이미지로 실행할 수 있으나 배포 리소스를 추가하거나 기존 워커를 켜지는 않았다.
- Identity의 현재 활성 LAB 직원·팀장 여부를 다시 확인하고, 측정 지표와 예시 응답을 문서 블록·검색용 본문으로 만든다. 모의 평가는 본문에 표시한다. 새 점수나 AI 요약은 계산하지 않는다.
- 문서, 확정 상태 이력, `document.document.changed` Outbox, 요청 완료를 한 트랜잭션으로 저장한다. Outbox 실패 시 문서 생성도 롤백된다.

## API

| 경로                                      | 권한 / 동작                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /v2/lab-reports/:request_id`         | 활성 LAB 직원·팀장, 요청자 본인. 요청 ID·상태·문서 ID·누적 시도·최종 오류 코드  |
| `POST /v2/lab-reports/:request_id/cancel` | 위 권한 + 기존 Origin/CSRF 검증. 생성 완료는 409, 나머지는 취소. 반복 취소 가능 |
| `POST /internal/v2/lab-reports/status`    | 내부 리스너 전용 + AI Lab Bearer. `{request_ids}` 1~4개. 없는 요청은 pending    |

이벤트 도착 전 공개 조회·취소는 사용자 세션 쿠키로 AI Lab의 `GET /v1/runs/current`, `GET /v1/runs/:run_id/reports`를 호출해 소유권을 확인한다. 확인되지 않은 임의 UUID를 취소 행으로 선점할 수 없다. AI Lab 확인 장애는 503, 없는 요청은 404다. 이미 수신한 요청은 Document의 저장된 소유권으로 판단한다.

내부 상태 응답은 명세의 `items: [{request_id,status}]`와 현재 Python 호출자가 읽는 `statuses: {request_id:status}`를 함께 제공한다. 내부 경로를 공개 API 모듈에는 등록하지 않는다.

## 재시도·취소

- 동일 요청 완료·취소는 다시 문서를 만들지 않는다. 동일 이벤트 ID로 payload가 바뀌면 오류로 처리한다.
- 요청자·실행·scope는 최초 요청과 같아야 한다. 새 `event_id`로 재시도할 때 달라지는 `generated_at`은 허용한다.
- 60초 lease와 선점 토큰으로 중단된 작업을 회수한다. 다른 실행이 새로 선점하면 이전 실행은 결과를 저장하지 못한다.
- 일시 오류는 같은 이벤트를 최대 3회 처리한다. 현재 작성자 권한 상실은 즉시 failed. 실패 메시지는 DLQ에 넣은 뒤에만 ACK한다. DLQ 전송 실패 시 원본을 ACK하지 않는다.
- failed 요청은 새 이벤트 ID로 다시 처리할 수 있다. 이미 대체된 과거 이벤트는 새 작업을 되돌리지 않는다. 누적 시도 횟수는 유지한다.
- 취소와 완료는 요청 행 잠금으로 순서를 정한다. 취소가 먼저 커밋되면 작업 중이어도 문서를 만들지 않는다. 완료가 먼저면 취소는 409다.
- 잘못된 JSON/계약/ID 충돌은 ACK하지 않고 원본 큐의 DLQ 정책을 따른다. 유효한 요청으로 식별할 수 없는 메시지에는 요청 상태를 생성하지 않는다. DB 자체 장애나 malformed 이벤트의 DLQ는 운영 확인 대상이다.

## 연결 설정 및 AI 담당자 전달

Document API: 기존 DB·Identity 설정 + `DOCUMENT_AILAB_URL`(신뢰할 수 있는 AI Lab 내부 주소). 사용자 쿠키는 이 주소의 읽기 API에만 전달하며 리다이렉트하지 않는다.

Document 내부 API: `DOCUMENT_AILAB_TOKEN` 32자 이상. 기존 `DOCUMENT_INDEXER_TOKEN`/`DOCUMENT_RAG_TOKEN`과 달라야 한다. 미설정이면 해당 경로만 503이며 기존 내부 API 기동을 막지 않는다.

워커: Document DB, `IDENTITY_INTERNAL_URL`, `AWS_REGION`, `DOCUMENT_AILAB_QUEUE_URL`, `DOCUMENT_AILAB_DLQ_URL`. 기존 AI Lab 이벤트 전용 큐와 SNS raw delivery 구독을 연결한다. 워커는 큐의 RedrivePolicy 대상이 설정된 DLQ와 일치하고 maxReceiveCount가 4 이상인지 확인한다. 필요한 SQS 권한은 원본 ReceiveMessage/DeleteMessage/GetQueueAttributes, DLQ SendMessage/GetQueueAttributes다. 메시지 본문·응답 원문·인증 값은 애플리케이션 로그에 남기지 않는다.

**AI 담당자 후속:** `apps/ailab/api/app.py`의 `make_report_status_checker`는 현재 인증 헤더 없이 호출한다. Document 내부 주소 설정과 함께 `Authorization: Bearer <전용 런타임 키>`를 보내도록 연결해야 한다. 키는 채팅·Git에 넣지 않는다. AI Lab 소스는 이번 작업에서 수정하지 않았다. 외부 프론트 연결과 운영 배포는 별도다.

## 검증

`LAB_REPORT_TEST_DB=1 node apps/document/scripts/check-lab-reports.mjs`는 빌드된 코드를 사용한다. 실제 MySQL에 임의 접두사 테이블을 만들고 종료 시 삭제한다. 운영 테이블 마이그레이션을 실행하지 않는다. Identity/AI Lab은 로컬 HTTP 대역이며 실제 SNS/SQS 메시지를 보내지 않는다.

검증 대상: 확정 문서·본문·Outbox, 동시 6회 중복, 동일 ID 충돌, 요청 소유권·세션·CSRF, 내부 경로/토큰 분리, 이벤트 이전 취소·처리 중 취소, 3회 실패와 새 이벤트 재시도, Outbox 저장 실패 롤백, 만료 lease 회수·이전 실행의 저장 차단·대체된 이벤트 무시. SDK 전달 경계 단위 테스트는 DLQ 실패 시 ACK가 호출되지 않음을 확인한다.
