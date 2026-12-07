# EKS 비용 절감용 복구 전환 설계

기존 Terraform·CodeBuild·Argo CD 코드를 [v8 인프라 아키텍처](architecture-v8.md#비용-절감과-복구) 및 [복구 운영 설계](eks-recovery-design.md)와 대조했다. 아래의 개선 순서와 실험은 구현용 설계안이다. 기존 코드의 상태는 저장소를 읽어 확인했다.

## 기존 코드와 목표의 차이

| 영역 | 현재 저장소 동작 | v8 요구와 개선점 |
|---|---|---|
| 실행 주체와 순서 | 수동 실행한 Step Functions가 S3 조건부 쓰기로 잠근다. 종료는 백업 → platform 삭제 → cluster 삭제 → 원본 볼륨 정리다. 기동은 cluster → platform의 저장 plan을 적용한다. 최초 빌드는 `develop`에서 시작하고 실행 안에서는 결정된 SHA를 사용한다. | Step Functions·CodeBuild와 기존 상태 순서를 유지한다. 배포 기준은 `main`으로 통일하고 승인된 Git SHA와 Argo CD 실제 revision을 검사한다. foundation과 외부 영구 데이터는 유지한다. [종료 상태 기계](../../../infra/terraform/foundation/eks-stop-workflow.tf#L38) · [기동 상태 기계](../../../infra/terraform/foundation/eks-start-workflow.tf#L44) |
| 백업 범위 | 모든 네임스페이스에서 PVC를 읽고, 바인딩되지 않았거나 EBS CSI가 아닌 PVC가 있으면 종료한다. Velero의 `pvc-data` 설정으로 백업하고 PVC/PV 인벤토리와 CSI 결과를 대조한다. | Qdrant와 Prometheus를 시작 대상으로 삼고 Git에서 명시한 필수 PVC만 선택한다. Velero 선택, 스냅샷 검증, 정리 인벤토리, 복원 검증은 같은 목록을 사용한다. 비대상 PVC는 삭제·유지·재생성 정책을 각각 확인한다. [Velero 스케줄](../../../infra/argocd/applications/velero/general/resources/schedule.yaml) · [백업 검사](../../../infra/operations/codebuild/velero-backup.py#L23) |
| 쓰기 일관성 | 백업 전후 PVC 인벤토리는 비교한다. 애플리케이션 쓰기나 큐 소비를 멈추고 확인하는 단계는 없다. | 공개 요청을 정리하고 Qdrant 인덱서의 소비를 멈춘 뒤 백업 기준점을 남긴다. Prometheus TSDB도 재현 가능한 백업·복원 방식으로 확인한다. PVC가 같다는 사실과 애플리케이션 데이터의 일관성을 따로 검증한다. |
| 외부 진입 경로 | LoadBalancer Service 또는 Ingress가 하나라도 있으면 백업 단계에서 종료를 차단한다. | 사설 NLB와 CloudFront VPC origin이 있는 상태를 처리한다. CloudFront가 점검용 오류 페이지를 제공하도록 전환하고 완료를 확인한 뒤 origin 연결과 NLB 정리를 진행한다. LBC가 살아 있는 동안 소유 리소스를 정리하고 그 결과를 확인한 후 platform을 내린다. [기존 차단 조건](../../../infra/operations/codebuild/velero-backup.py#L69) · [CloudFront VPC origin 갱신](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html) |
| 백업과 복원 지점 | 원본 EBS·스냅샷 매핑을 백업 빌드별로 저장한다. 복원 Job은 S3와 Velero의 최신 완료 백업을 비교하고 스케줄 이름으로 Restore를 요청한다. S3 백업 목록이 비어 있으면 새 PVC로 시작할 수 있다. | 최초 설치와 복구 시작을 명시적으로 구분한다. 클러스터 밖의 실행 기록에 승인된 백업 이름, 만료, 필수 볼륨과 기준점을 고정한다. 복원 시 같은 백업 이름을 사용하고 조회 오류, 누락·만료, 대상 불일치 시 중단한다. [정리 매핑](../../../infra/operations/codebuild/velero-backup.py#L106) · [Restore Job](../../../infra/argocd/applications/velero/restore/resources/restore-check.sh#L28) |
| 원본 볼륨 정리 | EKS 삭제와 볼륨 분리, 스냅샷 소유·완료·원본 일치 확인 후 매핑에 든 원본만 삭제한다. | 기존 삭제 안전 검사를 유지한다. 필수 백업의 모든 스냅샷을 확인하고 비대상 볼륨 처리도 사전에 정한다. 정리에는 종료 실행에서 기록한 매핑만 사용한다. [원본 볼륨 정리 코드](../../../infra/operations/codebuild/ebs_cleanup.py#L37) |
| 기동 완료 | root Application의 revision·Synced·Healthy와 복원 Job의 완료를 확인한다. | 그 조건에 더해 각 PVC·앱 데이터, Qdrant 버전·권한 재처리, Prometheus 과거 조회, CloudFront 경유 실제 요청을 검증한다. 유지보수에서 서비스로 전환하는 것은 이 확인이 끝난 뒤다. [기존 기동 검사](../../../infra/operations/codebuild/verify-start.py#L23) |

## 구현 시 적용할 흐름

**종료.** 실행 잠금을 획득하고 계정·리전·환경·소스 SHA·필수 PVC를 기록한다. 사용자 경로를 유지보수 응답으로 돌리고 실행 중인 쓰기와 큐 소비를 정리한다. Qdrant에서 재색인할 기준점을 남기고 Prometheus 마지막 수집 시점을 기록한다. 대상 PVC 백업을 확인한 뒤에만 검증된 백업과 스냅샷 ID를 실행 기록에 남긴다. CloudFront 배포가 이전 origin을 참조하지 않는 상태와 LBC의 NLB 정리를 확인하고 platform → cluster를 내린다. EBS 정리 전에는 스냅샷과 분리 상태를 다시 확인한다.

**재기동.** 검토한 소스 SHA와 지정된 복구 지점을 입력으로 사용한다. EKS와 플랫폼을 생성하고 Velero에서 해당 백업과 스냅샷을 검증한다. 복원된 PVC 정의를 확인한 뒤 StatefulSet을 활성화한다. `WaitForFirstConsumer` 구성에서는 소비 Pod가 배치되어야 PVC가 Bound될 수 있으므로, Pod 시작 전에는 복원된 PVC 정의와 스냅샷 참조를, 시작 후에는 실제 마운트와 데이터를 확인한다. Qdrant를 Document 원본과 대조하고 백업 이후 변경·삭제·권한 변경을 재처리한다. 이미 소비된 메시지는 SQS에서 다시 받을 수 있다고 가정하지 않는다. Prometheus 과거 메트릭 직접 조회와 Grafana 조회, 새 샘플 유입을 확인한다. 마지막으로 사설 NLB와 VPC origin을 준비해 외부 경로를 시험한 뒤 유지보수 상태를 해제한다.

**부분 실패.** 백업 미완료는 삭제로 이어지지 않으며, origin 연결·삭제 실패 시 플랫폼 삭제를 보류한다. 기동 중 실패하면 유지보수 상태를 유지하고 마지막으로 검증된 단계와 백업을 대조한다. 실패하거나 만료된 백업을 빈 PVC 초기화로 우회하지 않는다. 재실행에서 이미 복원된 데이터는 같은 복구 지점인지 확인한다. 잠금 해제는 기존 ETag 확인을 유지하고 진행 중인 CodeBuild 실행이 끝났는지도 확인한다. 기존 저장 plan 검증과 파괴 범위 제한도 유지한다.

## 격리 환경 실험 계획

별도 테스트 state·백업 경로·클러스터·CloudFront 배포와 합성 데이터로 진행한다. 현재 스크립트의 `papers` 이름, production root 입력이나 AWS 프로젝트 의존성부터 분리해 실제 운영 자원을 건드리지 않는 테스트 실행 경로를 확보한다. 클러스터를 실제로 내렸다 올리는 시험은 로컬 모의 검사로 확인할 수 없는 EBS, CSI, VPC origin, IAM과 앱의 결합 동작을 증명한다.

| 검증 | 합격 기준 |
|---|---|
| 최초 설치 | 명시한 최초 설치에서 빈 PVC로 기동한다. 같은 빈 백업 저장소로 복구 재기동을 요청하면 중단한다. |
| 백업 선택과 중단 | Qdrant·Prometheus PVC와 비대상 PVC를 함께 둔다. 필수 대상만 백업되는지, 하나라도 스냅샷 누락·실패·미완료시 삭제를 시작하지 않는지 확인한다. |
| 종료 후 복구 | Qdrant에 알려진 문서와 권한을 만들고, Prometheus에 식별 가능한 지표를 수집한 뒤 종료한다. 지정 백업으로 새 클러스터와 새 볼륨을 복원하고 동일 문서·역할의 검색 결과와 종료 전 시각의 PromQL 값을 확인한다. |
| 이벤트와 외부 접속 | 백업 기준점 이후 문서 변경·삭제·권한 변경을 재처리한다. 복구 전에는 CloudFront 점검용 오류 페이지를 확인하고, 복구 후에는 새 사설 NLB 경유로 Papers·LMS와 관리 화면 접근을 검증한다. |
| 실패·재실행 | 백업 만료, 읽기 실패, 잘못된 백업 이름, 중간 origin 실패와 중복 실행을 시험한다. 승인 없는 빈 초기화, 원본 오삭제, 조기 트래픽 공개가 없어야 한다. |
| 비용·시간 | 재기동 요청부터 외부 접속·검색·과거 지표 조회가 복구될 때까지 걸린 시간을 잰다. 전체 서비스 중단 시간과 EKS 생성·PVC 복원·색인 재처리·CloudFront 반영의 단계별 소요 시간도 따로 남긴다. 종료 중 유지 자원과 백업·복구 비용을 함께 기록한다. |

허용 복구 시간(RTO)은 **첫 격리 복구 실측 후** 정한다. 데이터 복구 지점은 Qdrant 색인 기준점과 Prometheus의 마지막 복원 샘플 시각으로 확인한다. 종료 중 수집하지 못한 메트릭에는 예상된 시간 공백이 생긴다. 평상시 자동 백업을 사용하지 않으므로 예기치 않은 장애에서는 마지막 성공 백업 이후 메트릭이 유실될 수 있다.

## Prometheus 저장 방식

초기에는 **Prometheus 단일 인스턴스 + gp3 PVC**를 권장한다. Prometheus가 자체 TSDB로 28일 목표를 유지하고, 계획 종료 시 해당 PVC를 Velero·EBS CSI 백업 목록에 포함한다. 쓰기를 정리한 상태의 일관성 있는 백업 경로를 실험하고, 재기동 후 종료 전 메트릭이 조회되는지 확인한다. 백업 7일 TTL은 **복원할 수 있는 스냅샷의 수명**, 28일은 **메트릭 조회 보존 목표**다. 7일보다 긴 종료에서는 보존할 복구 지점을 따로 확보해야 한다. TSDB 크기·WAL·컴팩션 여유, 백업 비용과 복원 시간을 실측한다. [Prometheus 저장소](https://prometheus.io/docs/prometheus/latest/storage/)

| 선택 | 적용 시점과 비용 |
|---|---|
| Prometheus + gp3 | 단일 클러스터에서 과거 데이터를 재기동 후 복원해 조회하는 현재 범위에 적합하다. PVC 크기와 복구 시간으로 운영 가능성을 판단한다. |
| AWS Managed Service for Prometheus | EKS 전체가 내려가도 메트릭을 외부에서 조회해야 하거나 볼륨 복원 시간이 부담될 때 후보로 둔다. remote write, IAM, Grafana 접근 및 수집·저장·쿼리 비용을 함께 비교한다. [AWS 수집 방식](https://docs.aws.amazon.com/prometheus/latest/userguide/AMP-ingest-methods.html) |
| Grafana Mimir | 여러 클러스터의 중앙화, 더 긴 보존, 자체 운영과 규모 확장이 필요해지면 검토한다. 단일 프로세스 모드도 remote write와 저장소·보존·조회 운영을 추가한다. 같은 EKS에 배치하면 EKS가 내려간 동안 Mimir 쿼리 서비스도 함께 중단된다. [Mimir 아키텍처](https://grafana.com/docs/mimir/latest/get-started/about-grafana-mimir-architecture/) · [배포 모드](https://grafana.com/docs/mimir/latest/references/architecture/deployment-modes/) |

Loki와 Tempo는 S3에 로그·트레이스를 보존한다. 계획 종료 전에 버퍼와 WAL 처리 및 S3 반영을 확인하고 재기동 후 종료 전 데이터가 조회되는지 검증한다. 로컬 WAL 복원이 필요한지는 선택한 배포 방식과 실험 결과에 따라 정한다.
