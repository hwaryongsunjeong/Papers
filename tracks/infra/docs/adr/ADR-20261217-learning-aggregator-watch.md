# ADR-20261217: 학습로그 집계 워커 상시 실행

- 상태: 사용자 실행 요청 승인, main 반영 대기
- 범위: infra, Document 학습 집계 Deployment

## 결정

기존 document-learning-aggregator를 replicas=1로 활성화한다. 검증된 Document 이미지의
`node dist/dashboard/main.js --watch`를 그대로 사용한다. CPU 노드의 예약 여유 75m 안에
배치하도록 requests=50m, memory=128Mi로 설정하고 기존 limits=500m/512Mi를 유지한다.
Recreate와 DB advisory lock으로 중복 집계를 막는다. DB TLS/계정은 기존 Document 설정을 재사용하고 AWS 메시징 권한은 부여하지 않는다.

매일 09:00 KST 이후 1분마다 실행 필요 여부를 확인한다. 같은 날짜 집계가 있으면 건너뛴다.
지표는 전날 24시까지의 d7/d30 스냅샷이며 오늘 발생한 이벤트를 실시간 집계로 표시하지 않는다.
학기 시작/종료일은 미확정이므로 임의로 설정하지 않는다. 오류 시 이전 스냅샷을 유지한다.

## 검증

운영 이미지로 1회 재집계 후 d7/d30 응답을 원본 이벤트 SQL과 대조한다. 상시 Deployment가
기동하고 1분 뒤에도 정상인지 확인한다. 서버 응답 검증과 인증된 브라우저 화면 검증은 구분한다.
현재 프론트 LEARNING_API_READY=false와 프리뷰/운영 계약 차이는 워커 활성화만으로 해결되지 않는다.

## 롤백

replicas=0으로 중지한다. 마지막 정상 집계 및 원본 이벤트를 삭제하지 않는다.
