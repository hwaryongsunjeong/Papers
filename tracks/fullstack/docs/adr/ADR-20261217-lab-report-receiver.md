# Document AI Lab 보고서 수신

- 날짜: 2026-12-17
- 범위: fullstack, 후속 Document 백엔드 작업. 사용자 요청에 따라 이전 브랜치만 push하고 다음 구현 진행. 운영 적용·배포·PR은 제외.
- 근거: `contracts/specs/events.md`의 `ailab.report.requested`, `contracts/specs/document.md`의 보고서 상태·취소·내부 묶음 조회. AI Lab의 실제 repository/publisher/status checker를 대조했다.

요청 상태/문서 연결은 Document가 소유한다. 021의 요청 행을 잠그고 lease 토큰으로 완료/취소를 직렬화한다. 요청 ID·실행/scope는 고유하며 완료된 요청은 삭제된 문서여도 재생성하지 않는다. 문서·확정 이력·변경 Outbox·완료 상태를 같은 트랜잭션에 저장한다.

이벤트 ID에는 해시와 시도 횟수를 보관한다. 같은 ID의 데이터 변조는 거부하되, AI Lab 재시도가 generated_at을 새로 만드는 실제 동작을 지원하기 위해 새 이벤트의 전체 payload가 이전 이벤트와 같도록 요구하지 않는다. 요청자/실행/scope만 불변이다. 최대 3회 처리 후 DLQ 전송 성공 뒤 ACK한다. 이미 대체된 이벤트 재전달은 진행 중 상태를 되돌리지 않는다.

이벤트 전 취소의 소유권은 AI Lab의 사용자용 읽기 API로 확인한다. 임의 UUID와 LAB 역할만으로 취소 행을 만들지 않는다. 다른 서비스 DB 직접 접근은 하지 않는다.

내부 상태 조회는 기존 RAG/indexer와 구분되는 서비스 토큰을 사용한다. 실제 AI Lab 호출자가 기대하는 statuses 맵과 명세의 items를 함께 반환한다. 무인증 호출을 허용하는 우회는 만들지 않는다. AI 담당자가 내부 토큰 전달을 추가해야 하며 해당 트랙 소스는 변경하지 않는다.

환경 변수 이름·60초 lease·3회 재시도는 기존 Document 워커의 제한적 재시도 방식에 맞춘 구현 설정이다. 실환경 큐·구독·DLQ·IAM·네트워크 정책 확인과 021 적용은 운영 연결 단계에 남긴다.
