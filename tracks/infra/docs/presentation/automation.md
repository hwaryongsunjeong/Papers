# Papers 인프라 자동화와 팀 공유 보고서

## 발표 요약

반복되는 기동·복구·배포를 자동화하고, 실행 결과와 장애·비용을 Discord와 Grafana에서 팀이 확인할 수 있도록 했다. 자동화의 목적은 명령을 줄이는 것과 함께 복구 순서를 일정하게 유지하고, 문제가 생겼을 때 담당자가 원인과 다음 조치를 찾을 수 있게 하는 것이다.

## 기동과 종료, 복구 자동화

기동 작업은 사전 확인, Terraform의 클러스터와 플랫폼 적용, Velero 복원과 Argo CD 동기화, VPC Origin 준비, CloudFront 서비스 경로 전환 순서로 진행한다. 완료 후 GitHub Actions는 단계별 결과와 전체 경과 시간, 복구 모드, 실행자, 서비스 주소와 실행 링크를 Discord에 전달한다. Webhook이 설정되지 않은 경우 알림은 건너뛴다.

종료 작업은 확인 입력 후 점검 경로 전환, 동기화 중지, GPU와 NLB 정리, 필수 볼륨 백업, EBS 스냅샷 검증, 플랫폼과 클러스터 제거를 순서대로 실행한다. 이 순서는 삭제 전에 복구 가능한 데이터를 확보하기 위한 것이다. 시작 작업의 Discord 알림과 달리 종료 작업에 동일한 결과 알림이 있다고 확인되지는 않았다.

운영 보고서에는 평일 오전 8시 30분 KST에 EventBridge Scheduler와 Lambda가 기동 워크플로를 트리거하는 구성도 기록돼 있다. 복구 단계별 시간은 별도 보고서에 기록해 병목을 파악하고, 전체 시간은 기동 결과 알림에 포함했다.

## 배포와 이미지 관리

앱 변경이 `main`에 반영되면 GitHub Actions가 ARM64 컨테이너 이미지를 빌드하고 ECR에 게시한다. 이미지 취약점을 검사하고 배포 선언을 갱신하면 Argo CD가 Git에 기록된 상태를 클러스터에 동기화한다. GitHub OIDC로 AWS 역할을 사용해 장기 액세스 키를 배포 과정에 둘 필요를 줄였다. 각 단계 결과와 변경 이력을 Actions와 Git에서 추적할 수 있다.

## Discord로 전달되는 정보

| 전달 내용 | 절차와 용도 |
|---|---|
| 기동·복구 결과 | GitHub Actions가 단계별 성공·실패와 총 소요 시간을 모아 Discord Embed로 전달한다. 팀은 메시지의 실행 링크에서 상세 로그를 확인한다. |
| 컨테이너와 워크로드 경고 | Prometheus가 조건을 평가하고 Alertmanager가 경고를 묶어 Discord로 보낸다. 해결 알림도 전송하도록 설정했다. Webhook은 Secrets Manager와 External Secrets를 통해 제공한다. |
| 큐 실패 | 운영 보고서에 Grafana의 CloudWatch 경고가 DLQ 메시지를 감지하고 Discord로 전달하는 경로가 기록돼 있다. 담당자는 runbook을 따라 원인과 재처리 여부를 확인한다. |
| 일일 비용 | 운영 완료 기록에 따르면 매일 09:00 KST Scheduler → Lambda → Cost Explorer 순서로 전일 비용, 서비스별 상위 비용, 당월 누적, 월말 예상치를 조회해 Discord에 전달한다. 수동 테스트 수신이 기록돼 있으며 구현 소스는 저장소에서 확인되지 않았다. |

반복 알림이 오히려 중요한 장애를 가리지 않도록 단일 노드에서 오탐이 나는 일부 경고를 비활성화하고 Alertmanager의 그룹화·반복 간격을 설정했다. CloudTrail 보안 감사의 Discord 자동화는 취소 기록이 있어 완료 항목에서 제외했다.

## 팀이 상황을 이해하고 대응하도록 한 노력

Grafana에서 Prometheus 지표와 Loki 로그, Tempo 트레이스를 함께 확인할 수 있게 했다. 트레이스에서 관련 로그로 이동하는 설정을 통해 알림 이후의 원인 분석을 돕는다. 비용 브리핑은 팀이 사용량 변화를 공유하는 출발점이고, 알림은 추가 확인이 필요한 신호다.

시나리오별 운영 인계서에는 접속 주소, 기동·종료와 새 서비스 배포 절차를 정리했다. DLQ runbook에는 실패 메시지를 조사하고 재처리하는 절차를 남겼다. 복구 시간과 장애 대응 보고서는 수행한 작업과 한계를 기록해 다른 팀원이 같은 상황에서 근거를 찾을 수 있게 한다.

## 근거

- [EKS Start](../../../../.github/workflows/eks-start.yaml), [EKS Stop](../../../../.github/workflows/eks-stop.yaml), [복구 시간 보고서](../dr-rto-rpo-report.md)
- [Alertmanager와 Grafana 설정](../../../../infra/argocd/applications/observability/values/kube-prometheus-stack.yaml), [운영 및 장애 대응](../operations-and-incident-report.md), [비용 브리핑 기록](../development-roadmap.md)
- [운영 인계서](../runbook/operations-handover.md), [DLQ 재처리 runbook](../runbook/sqs-dlq-redrive.md)
