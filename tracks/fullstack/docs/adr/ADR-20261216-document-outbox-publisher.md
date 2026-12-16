# Document 변경 Outbox 발행 워커

- 날짜: 2026-12-16
- 요청: Document 변경 이벤트 Outbox 발행 구현, 실제 전달 검증 후 커밋.
- 범위: fullstack 앱/공유 Zod/운영 안내. 오목이 구현·공통 계약 문서·인프라 배포 설정은 변경하지 않는다.

## 결정

기존 이벤트 명세 `document.document.changed` v1 및 오목이의 `producer=document`와 호환되는 공유 Zod를 추가한다. 본문 없는 메타데이터를 엄격히 검사하고 기존 문서 트랜잭션의 Outbox를 SNS로 전달한다. API와 별도 실행하며 LMS 발행기와 같은 60초 lease, 10초 요청 제한, 지수 backoff(최대 300초)를 기본값으로 사용한다.

마이그레이션 009로 attempts/available_at/lease_token/leased_until/blocked_at/last_error_code와 조회 인덱스를 추가한다. 기존 데이터·마이그레이션은 변경하지 않는다. 사용자의 발행 구현·실제 검증 요청에 필요한 추가적 상태 스키마이며 외부 API 계약은 바꾸지 않는다.

네트워크 전송 중 DB 잠금을 잡지 않는다. SNS 접수와 DB 완료 기록 사이 장애는 동일 event_id의 중복 발행으로 복구하고, 소비자는 기존 version/Inbox 규칙을 따른다. 잘못된 데이터는 큐 전송 전 격리하며 소비자 DLQ와 구분한다. leased/published 건의 임의 재예약은 막는다.

## 운영 경계

기존 AWS SNS/SQS/DLQ를 재사용한다. 검증은 지정한 임시 문서만 발행하며 이전 Outbox backlog를 일괄 발행하지 않는다. 실행 중인 오목이 소비자는 변경하지 않는다. 색인 내부 DB에 직접 접근하지 않고 소비자 로그/브로커 지표로 전달을 확인한다. 검증용 확정 문서의 정리만 ID·작성자·제목 제한을 둔 운영 함수로 수행하며 제품의 확정 문서 수정/삭제 금지 정책은 보존한다.

상시 EKS 워커·Pod Identity 및 운영 알람은 인프라 담당에게 인계한다. 코드 완료/실제 전달 확인과 상시 배포 완료를 구분한다. 이번 브랜치는 선행 AWS 연결 PR #151 위에서 진행했으며 아직 열린 선행 PR의 merge 순서를 유지한다.
