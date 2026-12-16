# LMS Outbox 발행과 Document 학습 로그 수신

- 날짜: 2026-12-16
- 상태: 사용자 요청 범위 구현. PR #142의 학습 저장 변경 위 후속 브랜치.

LMS 원본 변경과 함께 저장된 Outbox를 SNS로 발행하고 Document가 로그/상세 SQS 큐를 각각 소비한다. 기존 계약의 봉투, message_type 필터, 최소 한 번 전달, Inbox와 log_id 중복 제거를 적용한다. AWS 서비스 연동에는 공식 AWS SDK v3의 SNS/SQS 클라이언트를 서비스별로 추가한다. 새 인프라 서비스나 운영 리소스는 생성하지 않는다.

LMS migration 004는 발행 시도·다음 재시도 시각·임대 토큰/만료·차단 사유를 추가한다. 행을 FOR UPDATE SKIP LOCKED로 짧게 선점하고 네트워크 호출은 트랜잭션 밖에서 수행한다. SNS 수락 후에만 published_at을 기록한다. 임대는 60초, SNS 요청은 10초 제한이다. 실패는 2초부터 최대 300초까지 지수 backoff를 적용한다. 프로세스 중단/발행 후 DB 갱신 실패는 임대 만료 후 같은 event_id로 재발행한다. payload 검증 실패는 해당 행만 차단하고 다른 행을 계속 처리한다. 수정 후 outbox:retry 명령으로 미발행·비임대 행을 다시 예약할 수 있다.

Document migration 006은 document_inbox 및 학습 로그/상세 사본을 추가한다. Inbox(event_id,Document_Service), log_id 각각에 고유성과 정규화 내용 해시를 적용한다. 동일한 내용은 중복으로 처리하지만 같은 키로 다른 내용이 오면 롤백한다. 모르는 필드는 무시하고 지원하지 않는 버전/타입은 처리하지 않는다. 사본·Inbox 커밋 후에만 SQS 삭제를 요청한다. 실패하면 메시지를 남겨 브로커의 재시도/DLQ 정책을 따른다. 상세는 로그보다 먼저 도착할 수 있으므로 로그 FK를 두지 않는다.

두 큐는 별도 poll loop로 처리한다. 학습자의 실시간 요청 경로와 분리한 CLI 워커로 실행하며 기존 API 프로세스에서 자동 실행하지 않는다. LMS 워커는 LMS Outbox/로그만, Document 워커는 Document 사본/Inbox만 접근한다. 실행 설정·운영 인계·검증은 서비스 문서에 기록한다.

운영 상세 큐/DLQ·구독 필터·IAM/KMS 권한·워크로드 배포는 인프라 트랙 후속이다. 이번 작업에서는 일회용 MySQL과 LocalStack SNS/SQS를 구성해 프로세스/SDK/DB 통합을 검증한다. 실제 AWS 계정 연결·부하/장애 복구 실측 또는 대시보드 CQRS 집계 완료를 뜻하지 않는다. 원본 기록 수신까지이며 공개 학습 데이터 API는 추가하지 않는다.
