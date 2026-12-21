# Document 자동 보고서 경보

2026-12-21 · 제안 · 배포 설정은 팀장 확인 후 반영

## 배경과 적용 순서

#273의 자동 보고서 워커는 60초마다 강좌와 학습 큐 상태를 읽는다. 이 결과를 재사용해 기존 Prometheus와 Alertmanager의 Discord 수신 경로를 사용한다. 새 웹훅이나 외부 통신 권한을 추가하지 않는다.

1. Document 코드가 포함된 이미지로 먼저 배포한다. 기본 상태에서는 메트릭 서버를 열지 않는다.
2. Document 리소스에 Istio 정책, PodMonitor, PrometheusRule과 환경 설정을 반영한다. 포트 9464는 observability 네임스페이스에서 Pod로 직접 수집하고 Service와 HTTPRoute에는 추가하지 않는다. 기존 4020 요청에는 정책을 적용하지 않는다.
3. Prometheus Targets에서 30초 수집을 확인한다. 정상 갱신과 두 큐의 상태를 [운영 조회](../../../fullstack/docs/operations/checks/README.md)와 대조한다. 별도 승인된 시험 환경에서 경보 발생과 해제 전달을 확인한다. 운영에 실패를 주입하지 않는다.

## 초기 경보 기준

- DocumentReportMonitorSilent는 원하는 복제본이 있는데 최근 180초 내 성공한 표본이 없는 상태가 5분 지속되면 경고한다.
- DocumentReportQueueBlocked는 큐가 가득 찼거나 지연된 상태가 2분 지속되면 경고한다. 복제본별 값은 합산하지 않는다.
- DocumentReportJobFailed는 워커가 최종 실패를 기록한 뒤 5분간 경고한다. 재시도는 제외한다. 지표는 프로세스 메모리에 있으므로 수집 전 재시작하면 실패를 놓칠 수 있다. 장애 조사에는 작업 로그와 DB 이력을 함께 사용한다.

지표에는 큐 구분과 숫자만 포함한다. 수집 실패는 API와 작업 처리를 중단시키지 않는다. 롤백 시 경보 규칙과 PodMonitor를 제거하고 환경 설정과 포트 선언을 되돌린다. 이전 Pod가 모두 종료된 후 9464 제한 정책을 제거한다. DB 변경은 없다.
