# EKS 설치·종료·재기동

[v8 인프라 아키텍처](architecture-v8.md#비용-절감과-복구)의 운영 설계다. 아래 v8 절차와 기존 구현 기록을 구분한다.

## v8 운영 절차

| 단계 | 확인 사항 |
|---|---|
| 첫 설치 | AWS N. Virginia(`us-east-1`)에서 검토한 `main`의 저장 plan으로 cluster → platform을 적용한다. Terraform이 관리형 애드온과 Helm을 설치하고 Argo CD가 선언을 동기화한다. |
| 백업 | 담당자가 Step Functions를 수동 실행하고 Velero 백업을 7일 보관한다. 평상시 예약 백업은 사용하지 않는다. 애플리케이션 쓰기와 소비 작업을 정리한 후 Qdrant 등 목록에 지정한 PVC만 Velero·EBS CSI로 백업한다. Secret 원본은 EKS 밖에서 관리한다. |
| 종료 | 필수 PVC별 CSI 결과와 Backup `Completed` 상태를 확인한다. 클러스터가 만든 외부 자원과 종료 대상 볼륨을 정리한 뒤 platform → cluster를 내린다. 상태·잠금과 영구 AWS 자원은 보존한다. |
| 재기동 | 같은 소스 revision으로 cluster → platform을 복원하고 백업의 가용성과 대상 일치를 확인한다. 빈 PVC는 최초 설치에서만 허용한다. 복구 시 백업이 없거나 만료됐거나 확인할 수 없으면 중단한다. PVC 복원·색인 재처리와 정합성 확인 후 트래픽을 연다. |

복구 대상 목록의 초기 항목은 Qdrant와 Prometheus다. 재기동 후 종료 전 지표와 신규 샘플 유입을 확인한다. 대상 PVC의 이름 또는 라벨을 Git에서 관리하고, 새 PVC 추가 시 원본에서 복구할 수 있는지와 걸리는 시간을 확인한다. Velero 필터와 종료 전 검증기는 같은 대상 목록을 참조하도록 구현한다. Loki·Tempo 데이터는 S3에 보존하며 종료 전 버퍼 처리와 재기동 후 과거 데이터 조회를 검증한다. 기존 코드와의 차이, 복구 실험과 측정 기준은 [EKS 복구 전환 설계](eks-recovery-v8-gap.md)를 참고한다.

## OUTDATED — 기존 종료·복구 구현 기록

> 아래는 기존 매니페스트와 자동화의 동작을 읽고 정리한 기록이다. 현재 코드의 전체 네임스페이스 PVC 선택과 백업 없음에 대한 빈 PVC 기동은 v8 전환 대상이다. 현재 자동 백업 중지와 7일 TTL은 v8 초기 운영에도 이어간다.

## 수명과 관리 경계

| 범위 | 관리 대상 |
| --- | --- |
| foundation Terraform | VPC, 영구 IAM, Velero 백업 버킷과 클러스터 밖에서 실행할 Step Functions. cluster destroy 이후에도 유지 |
| cluster Terraform | EKS, 노드, 접근 연결과 EKS 관리형 애드온 |
| platform Terraform | AWS Load Balancer Controller·Argo CD·Velero Helm release 및 root Application. EKS 생성 후 적용하고 EKS 삭제 전에 제거 |
| Argo CD | Restore Application, VolumeSnapshotClass, ESO, Istio 및 업무 리소스. PVC는 Kubernetes가 관리 |
| 외부 원본 | Terraform state·plan 버킷, RDS, 업무 S3, Parameter Store 비밀값. cluster 종료 대상이 아님 |

EKS 1.36, CPU ARM64 `t4g.xlarge` Standard 1대, `us-east-1c`, gp3 40 GiB와 GPU x86_64를 기준으로 한다. API 접근은 private 및 IP 허용 public endpoint를 사용한다. CloudFront → 공유 NLB → Istio 경로와 namespace는 아키텍처 요약 및 [결정 기록](lessons/2026-12-03-infra-eks-gitops-design-decisions.md)을 따른다.

## 초기 설치

담당자가 CodeBuild plan을 확인하고 저장 plan을 수동 apply한다. Terraform은 EBS CSI, Pod Identity Agent, Snapshot Controller 등 승인된 관리형 애드온과 Helm release를 준비한다. Terraform이 `infra/argocd/root-app.yaml`을 읽어 root Application을 생성하고 삭제를 추적하며 `ignore_changes = all`을 사용한다. 생성 후 Git의 root 선언은 `root-definition` Application이 동기화한다. root는 `develop`의 `infra/argocd/applications/`를 사용한다. root는 self-heal을 켜고 prune을 끈다. 일반 자식은 자동 동기화를 사용하며 self-heal과 prune은 끈다. root 정의를 동기화하는 `root-definition`의 self-heal은 켠다. root 객체 health는 자기 참조 대기를 피하도록 제외하며 실제 bootstrap 및 삭제 동작은 미검증이다.

Kubernetes·Helm provider의 클러스터 생성 전 초기화 의존성을 피하기 위해 cluster와 platform state를 분리한다. 최초 생성은 foundation 준비 후 cluster를 먼저 적용하고 platform을 적용한다. 종료는 platform을 먼저 삭제한 뒤 cluster를 삭제한다. 재기동 자동화도 이 순서를 따라야 한다.

## 종료

1. 담당자가 Step Functions를 수동 실행한다. 자동 정기 백업은 사용하지 않는다.
2. Velero Schedule `pvc-data`의 백업 설정을 바탕으로 수동 백업을 생성한다. 전체 namespace의 PVC와 연관 PV·CSI 볼륨 데이터를 대상으로 하고 Secret은 제외한다. 보관 기간은 7일이다.
3. 실행한 백업의 완료와 필수 볼륨 작업을 확인한다. 실패 또는 불완전한 경우 종료를 중단한다. 쓰기 중지·애플리케이션 정상 종료 자동화는 후속 개선으로 보류한다.
4. `platform`, `cluster` 순서로 destroy plan을 생성해 로그에 남기고 각각 동일 실행에서 그 plan을 적용한다. foundation과 data는 건드리지 않는다. 두 workflow는 Velero 버킷의 `metadata/papers-lifecycle.lock`을 조건부 생성해 동시에 실행되지 않도록 한다. 실행 실패 시 소유한 ETag와 일치할 때만 잠금을 삭제한다. 이 동작은 실제 AWS에서 미검증이다.

저장소 buildspec에 별도 `papers-terraform-destroy` 프로젝트 분기를 추가했다. `BACKUP_ONLY=true`는 Velero 백업을 생성하고 Backup phase 및 PVC별 CSI 볼륨 결과를 확인한다. destroy는 `TF_ROOT=platform` 또는 `cluster`와 `IS_DESTROY=true`가 필요하며, 같은 빌드에서 plan을 출력하고 적용한다. 종료 Step Functions는 foundation 적용 시 생성되며 담당자가 수동 실행한다. 프로젝트·서비스 역할 설정과 실제 AWS 백업·종료 검증은 아직 준비되지 않았다. 자동 적용은 현재 AWS 변경자가 없는 운영 조건에 따른 결정이며 향후 승인 단계를 추가할 수 있다.

## 재기동

1. 담당자가 Step Functions를 수동 실행한다. 기존 plan·apply CodeBuild를 사용해 cluster를 plan·apply하고, 같은 소스 SHA로 platform을 plan·apply한다. 각 plan 빌드 ID로 저장 plan을 선택한다. 이후 별도 apply 프로젝트 실행에서 Argo CD root health와 복원 Job 완료를 읽기 전용으로 확인한다. 실제 AWS에서 전체 경로는 아직 미검증이다.
2. Velero와 backup storage location이 준비되고 S3에 저장된 Backup CR 메타데이터의 동기화를 기다린다. 조회 실패는 중단한다.
3. Argo CD가 실행하는 Job이 백업 여부를 확인한다. 사용 가능한 백업이 있으면 Job이 `spec.scheduleName: pvc-data`인 Restore를 요청하고 완료를 기다린다. 백업이 없다는 조회에 성공하면 Restore 없이 새 PVC를 사용한다. 조회·복원 오류는 실패로 처리해 데이터 앱의 다음 sync wave를 중단한다. Step Functions가 Argo CD 설정을 직접 변경하지 않는다. Job 초안은 같은 클러스터에서 반복 복원을 방지하기 위해 완료 상태를 유지한다. 실패 후 재실행과 삭제 정책은 실제 운영 절차 및 검증이 필요하다.
4. 복원이 완료된 뒤 데이터 앱을 자동 동기화한다. 부모의 자식 Application health 전파와 복원 전 데이터 앱의 자동 동기화 차단은 별도 설계 대상이다. ESO는 원본에서 Secret을 재생성한다.

## 구현 전 확인

- Velero v1.18.2의 CLI 구현은 Schedule의 paused 상태와 무관하게 해당 template로 수동 Backup을 만들고 schedule-name label을 부여한다. 실제 클러스터와 S3에서의 복원 선택은 아직 미검증이다. 스토리지 접근 오류와 성공적인 빈 목록은 Job에서 구분한다.
- Velero v1.18.2의 backup sync는 개별 백업 metadata 조회가 실패해도 계속 진행하고 `lastSyncedTime`을 갱신할 수 있다. 따라서 BSL의 `Available` 또는 `lastSyncedTime`만으로 빈 백업 목록을 확정하지 않는다. S3 `backups/`에 저장된 각 백업의 `velero-backup.json`과 동기화된 Backup CR을 대조하고 S3 조회 오류·metadata 손상·동기화 불일치는 중단하는 방안을 구현한다. 버전별 저장 형식과 페이지네이션을 확인해야 한다. [Velero sync 구현](https://raw.githubusercontent.com/vmware-tanzu/velero/v1.18.2/pkg/controller/backup_sync_controller.go), [object key 구조](https://raw.githubusercontent.com/vmware-tanzu/velero/v1.18.2/pkg/persistence/object_store_layout.go)
- Velero v1.18.2 CLI의 `backup create --wait`는 `Failed`·`PartiallyFailed` 등 종료 상태도 출력 후 정상 반환할 수 있다. 종료 자동화는 명령 종료 코드만 믿지 않고 해당 Backup의 `status.phase`가 `Completed`인지와 필수 볼륨 결과를 명시적으로 확인한다. [CLI 구현](https://raw.githubusercontent.com/vmware-tanzu/velero/v1.18.2/pkg/cmd/cli/backup/create.go)
- 동일한 Restore 선언의 최초 설치 분기와 클러스터 재생성 후 재실행, 실패 재시도 및 app-of-apps health를 확인한다. root self-heal이 임시 차단을 되돌리지 않아야 한다.
- snapshot 백업 시 PVC/PV 리소스 필터가 CSI 관련 리소스를 포함하고 복원 대상에 대응하는지 확인한다. 종료 전 정합성 확보를 보류했으므로 애플리케이션 일관성은 보장되지 않는다.
- 종료 시 Helm release의 Kubernetes API 접근과 finalizer, controller가 만든 NLB 정리, EBS 및 백업의 수명과 Terraform state 순서를 검토한다.
- 담당자는 백업 확인 후 원본 EBS를 삭제하고 복원 시 새 볼륨을 만들기로 했다. 종료 흐름은 같은 백업의 스냅샷 소유·완료·원본 일치와 클러스터 삭제 및 볼륨 분리를 확인하고 원본을 삭제하도록 구성했다. LoadBalancer Service 또는 Ingress가 있으면 정리 경로가 없어 삭제 전에 중단한다. 실제 AWS 검증은 남아 있다.
- AWS 루트 사용자는 IAM 역할을 AssumeRole할 수 없으므로 별도 `papers-eks-admin` IAM 사용자만 `eks-admin-role`을 AssumeRole하도록 선언한다. 비밀번호와 액세스 키는 Terraform 코드에 만들지 않는다. 실제 로그인·역할 전환은 미검증이다.
- Step Functions의 실행 IAM, CodeBuild의 AWS·Kubernetes 권한, API 네트워크 경로와 배포된 SHA 고정을 정한다. 담당자 승인으로 plan 역할에는 Helm release 조회를 위해 `argocd`, `velero`, `kube-system`의 Secret get·list RBAC를 선언했다. 실제 권한과 Helm 조회는 미검증이다. 직접 EKS 연동은 public endpoint 제약이 있으므로 기존 CodeBuild VPC 경로를 포함해 검토한다.
- 실행을 강제 중지하거나 잠금 해제 API가 실패하면 잠금이 남을 수 있다. 실행 이력 및 연결된 CodeBuild가 모두 종료됐는지 먼저 확인한 뒤 잠금 소유자·ETag를 대조해 수동 해제한다. 아직 자동 만료나 강제 해제 기능은 없다.
- ESO 외 Secret의 원본과 복구 경로, Route 53·CloudFront 인증서와 ingress 설정은 별도 설계한다.
