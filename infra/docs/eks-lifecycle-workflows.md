# EKS 종료·재기동 GitHub Actions 파이프라인 (3단계 구현 구조)

이 문서는 Papers EKS 클러스터의 **계획 종료(`eks-stop.yaml`)**와 **복구 재기동(`eks-start.yaml`)** 오케스트레이션 구조, 동시 실행 방지, 지정 PVC 백업, 명시적 복구 분기, 최소 IAM 권한을 설명한다.

- **워크플로**: [terraform.yaml](../../.github/workflows/terraform.yaml) · [eks-stop.yaml](../../.github/workflows/eks-stop.yaml) · [eks-start.yaml](../../.github/workflows/eks-start.yaml)
- **클러스터 복구 선언**: [schedule.yaml](../argocd/applications/velero/general/resources/schedule.yaml) · [restore-check.sh](../argocd/applications/velero/restore/resources/restore-check.sh)
- **IAM 정의**: [oidc-roles.tf](../terraform/bootstrap-cicd/oidc-roles.tf) · [velero.tf](../terraform/foundation/velero.tf)

---

## 1. 설계 원칙

1. **별도 Python/shell 래퍼 제거 — 순수 GitHub Actions 워크플로 통합**:
   - 기존 `infra/operations/codebuild/*.py`를 제거하고, 모든 단계를 GitHub Actions 워크플로의 job과 인라인 step으로 구성해 GitHub UI에서 단계별 상태와 로그를 바로 추적한다.
   - `terraform.yaml`에 `workflow_call` 트리거와 `outputs.plan_key`를 추가해 `eks-stop.yaml`·`eks-start.yaml`이 `uses: ./.github/workflows/terraform.yaml`로 `cluster`/`platform`의 `plan`·`apply`·`destroy`를 코드 중복 없이 재사용한다.
2. **동시 실행 방지 (교착 방지 포함)**:
   - `eks-stop.yaml`, `eks-start.yaml`, 그리고 수동 실행(`workflow_dispatch`)된 `terraform.yaml`(`cluster`/`platform`)은 모두 동일한 `concurrency` 그룹 `papers-eks-lifecycle`(`cancel-in-progress: false`)을 공유해 종료·재기동·수동 변경이 겹치지 않도록 막는다.
   - `terraform.yaml`이 `workflow_call`로 호출될 때는 호출자가 이미 `papers-eks-lifecycle` 잠금을 쥐고 있으므로, 교착(deadlock)을 막기 위해 호출 단위 그룹(`terraform-call-<run_id>-<root>-<action>`)을 사용한다.
3. **지정 PVC만 백업 (라벨 셀렉터)**:
   - [schedule.yaml](../argocd/applications/velero/general/resources/schedule.yaml)과 `eks-stop.yaml`은 모두 `papers.io/velero-backup=required` 라벨이 붙은 PVC만 선택한다.
   - Qdrant·Prometheus 등 보존이 필요한 PVC에만 이 라벨을 부여해 임시/캐시 PVC의 불필요한 스냅샷과 오탐 차단을 방지한다.
4. **최초 설치(`fresh`) vs 복구 재기동(`restore`) 명시적 분기**:
   - 클러스터 밖 SSM 파라미터(`/papers/recovery/mode`, `/papers/recovery/target-backup`)로 기동 의도를 고정한다.
   - `restore` 모드에서 지정 백업이 누락·미완료·만료되었거나 조회에 실패하면 **빈 PVC로 우회하지 않고 즉시 중단**한다.

---

## 2. 종료 파이프라인 (`eks-stop.yaml`)

```mermaid
flowchart LR
    A["1. backup-and-check\n(Private VPC 러너)\nLB/Ingress 차단 → 라벨 PVC 백업\nS3·EBS 스냅샷 검증 → 매핑 기록"]
    B["2. destroy-platform\n(terraform.yaml workflow_call)"]
    C["3. destroy-cluster\n(terraform.yaml workflow_call)"]
    D["4. cleanup-ebs\n(ubuntu-latest)\nEKS 삭제 확인 → 스냅샷 재검증\n분리된 원본 EBS 삭제"]
    A --> B --> C --> D
```

| Job | 러너 / OIDC 역할 | 핵심 안전 검증 |
|---|---|---|
| `1. backup-and-check` | Private VPC `papers-gha-runner` / `papers-gha-tf-destroy` | `confirm_stop == "stop"` 확인, `LoadBalancer` Service·`Ingress` 0개 확인, 라벨 PVC 전부 `Bound` + `ebs.csi.aws.com` 확인, Velero 백업 `Completed` 대기, 백업 전후 PVC 인벤토리 불변 확인, S3 `volumeinfo` + `aws ec2 describe-snapshots`(`OwnerId`·`completed`·`VolumeId`) 교차 검증 후 `metadata/cleanup/<run_id>.json`, `metadata/recovery/latest.json`, SSM `/papers/recovery/last-backup` 기록 |
| `2. destroy-platform` | `terraform.yaml` (`platform`/`destroy`) | `backup-and-check` 성공 시에만 실행 |
| `3. destroy-cluster` | `terraform.yaml` (`cluster`/`destroy`) | `platform` 제거 완료 후 실행 |
| `4. cleanup-ebs` | `ubuntu-latest` / `papers-gha-tf-destroy` | `aws eks describe-cluster`의 `ResourceNotFoundException` 확인, 종료 실행 매핑의 모든 스냅샷 재검증, 원본 EBS가 `available` + `Attachments == []`일 때만 `delete-volume` 실행 |

---

## 3. 재기동 파이프라인 (`eks-start.yaml`)

```mermaid
flowchart LR
    A["1. prepare-recovery\n(ubuntu-latest)\nmode/target_backup 사전 검증\nSSM /papers/recovery/* 기록"]
    B["2~3. cluster\nplan → apply\n(terraform.yaml)"]
    C["4~5. platform\nplan → apply\n(terraform.yaml)"]
    D["6. verify-start\n(Private VPC 러너)\nArgo CD root SHA·Synced·Healthy\n+ papers-restore-check Complete"]
    A --> B --> C --> D
```

| Job | 러너 / OIDC 역할 | 핵심 안전 검증 |
|---|---|---|
| `1. prepare-recovery` | `ubuntu-latest` / `papers-gha-tf-apply` | `fresh`: S3 `backups/` 비어 있음 확인(기존 백업 있으면 거부). `restore`: 지정 `target_backup`(미입력 시 `metadata/recovery/latest.json`)의 `velero-backup.json` 존재·`Completed`·미만료 확인 후 SSM `/papers/recovery/{mode,target-backup}` 기록 |
| `2~3. cluster plan → apply` | `terraform.yaml` (`cluster`) | `plan`에서 저장한 `plan_key`를 그대로 `apply`로 전달 |
| `4~5. platform plan → apply` | `terraform.yaml` (`platform`) | LBC·Argo CD·Velero·`root` Application 생성 |
| `6. verify-start` | Private VPC `papers-gha-runner` / `papers-gha-tf-apply` | Argo CD `root`의 `revision == github.sha`, `Synced`, `Healthy` 확인(`Degraded` 시 즉시 실패) 및 `Job/papers-restore-check` `Complete` 확인 |

### 클러스터 내부 복구 게이트 (`papers-restore-check`, sync-wave `-10`)
- `platform` 적용 후 Argo CD가 `cluster-baseline`(`-25`) → `velero-config`(`-20`) → `velero-restore-check`(`-10`) → 업무 워크로드(`0`) 순으로 동기화한다.
- `papers-restore-check` Job은 Pod Identity(`papers-velero-restore-check`)로 SSM `/papers/recovery/{mode,target-backup}`을 읽고, `restore` 모드에서는 지정 백업이 Velero에 동기화될 때까지 기다린 뒤 `Restore/papers-restore` 완료를 확인하고 나서야 `wave 0` 워크로드 기동을 허용한다.

---

## 4. 최소 IAM 권한 요약

| 역할 | 추가된 최소 권한 | 용도 |
|---|---|---|
| `papers-gha-tf-destroy` | Velero S3 `GetObject`/`PutObject`(`backups/*`, `metadata/*`), `ec2:DeleteVolume`, `ssm:PutParameter`(`/papers/recovery/*`) | 종료 백업 검증·매핑 기록 및 분리된 원본 EBS 정리 |
| `papers-gha-tf-apply` | Velero S3 `GetObject`(`backups/*`, `metadata/*`) *(SSM 권한은 기존 `/papers/*`에 포함)* | 재기동 전 백업 메타데이터 사전 검증 |
| `papers-velero-restore-check` | `ssm:GetParameter`(`/papers/recovery/*`) | 클러스터 내부 복구 게이트의 `fresh`/`restore` 및 `target-backup` 조회 |

---

## 5. 적용 및 실행 순서

1. 이 변경을 `main`에 머지한 뒤, GitHub Actions `Terraform` 워크플로에서 **`bootstrap` (`plan → apply`)**과 **`foundation` (`plan → apply`)**을 먼저 적용해 추가된 최소 IAM 정책을 반영한다.
2. **4단계 격리 시험**에서 `papers.io/velero-backup=required` 라벨이 붙은 테스트 PVC와 비대상 PVC를 함께 두고 `EKS Stop` → `EKS Start(mode=restore)` 전체 사이클과 실패 시나리오(만료·잘못된 백업명·`fresh` 오실행 차단)를 실측한다.
