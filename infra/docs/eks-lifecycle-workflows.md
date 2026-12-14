# EKS 종료·재기동 GitHub Actions 파이프라인 (3단계 구현 구조)

이 문서는 Papers EKS 클러스터의 **계획 종료(`eks-stop.yaml`)**와 **복구 재기동(`eks-start.yaml`)** 오케스트레이션 구조, 동시 실행 방지, 지정 PVC 백업, 명시적 복구 분기, 최소 IAM 권한을 설명한다.

- **워크플로**: [terraform.yaml](../../.github/workflows/terraform.yaml) · [eks-stop.yaml](../../.github/workflows/eks-stop.yaml) · [eks-start.yaml](../../.github/workflows/eks-start.yaml)
- **클러스터 선언**: [schedule.yaml](../argocd/applications/velero/general/resources/schedule.yaml) · [root-app.yaml](../argocd/root-app.yaml)
- **IAM 정의**: [oidc-roles.tf](../terraform/bootstrap-cicd/oidc-roles.tf) · [velero.tf](../terraform/foundation/velero.tf)

---

## 1. 설계 원칙

1. **별도 Python/shell 스크립트·내부 복구 Job 전부 제거 — 순수 GitHub Actions 워크플로 통합**:
   - 기존 `infra/operations/codebuild/*.py`와 클러스터 내부 `papers-restore-check` Job(`restore-check.sh`, 전용 RBAC, 전용 IAM 역할·Pod Identity)을 모두 제거했다.
   - `terraform.yaml`에 `workflow_call` 트리거와 `outputs.plan_key`를 추가해 `eks-stop.yaml`·`eks-start.yaml`이 `uses: ./.github/workflows/terraform.yaml`로 `cluster`/`platform`의 `plan`·`apply`·`destroy`를 코드 중복 없이 재사용한다.
   - 백업·스냅샷 검증·복구·Argo CD 동기화 확인까지 모든 단계가 GitHub Actions UI 한 곳에서 투명하게 실행된다.
2. **동시 실행 방지 (교착 방지 포함)**:
   - `eks-stop.yaml`, `eks-start.yaml`, 그리고 수동 실행(`workflow_dispatch`)된 `terraform.yaml`(`cluster`/`platform`)은 모두 동일한 `concurrency` 그룹 `papers-eks-lifecycle`(`cancel-in-progress: false`)을 공유해 종료·재기동·수동 변경이 겹치지 않도록 막는다.
   - `terraform.yaml`이 `workflow_call`로 호출될 때는 호출자가 이미 `papers-eks-lifecycle` 잠금을 쥐고 있으므로, 교착(deadlock)을 막기 위해 호출 단위 그룹(`terraform-call-<run_id>-<root>-<action>`)을 사용한다.
3. **지정 PVC만 백업 (라벨 셀렉터)**:
   - [schedule.yaml](../argocd/applications/velero/general/resources/schedule.yaml)과 `eks-stop.yaml`은 모두 `papers.io/velero-backup=required` 라벨이 붙은 PVC만 선택한다.
   - Qdrant·Prometheus 등 보존이 필요한 PVC에만 이 라벨을 부여해 임시/캐시 PVC의 불필요한 스냅샷과 오탐 차단을 방지한다.
4. **복구 완료 전 앱 기동 원천 차단 (`fresh` vs `restore`)**:
   - `platform` Terraform은 LBC·Argo CD·Velero Helm 릴리스만 설치하고 `root-app.yaml`은 바로 적용하지 않는다.
   - `eks-start.yaml`의 마지막 Job(`restore-and-start`)이 먼저 Velero `Restore` 완료를 확인한 뒤에야 `kubectl apply -f infra/argocd/root-app.yaml`을 실행한다. 복구 실패·만료·누락 시 업무 워크로드가 빈 PVC로 켜지는 사고를 구조적으로 차단한다.

---

## 2. 종료 파이프라인 (`eks-stop.yaml`)

```mermaid
flowchart LR
    A["1. disconnect-edge\n(ubuntu-latest)\nCloudFront eks-stopped 전환\nVPC Origin 삭제"]
    B["2. backup-and-check\n(Private VPC 러너, 4개 Step)\n2-1 Gateway/NLB 정리 → 2-2 PVC 수집\n2-3 Velero 백업 → 2-4 스냅샷 검증"]
    C["3. destroy-platform\n(terraform.yaml workflow_call)"]
    D["4. destroy-cluster\n(terraform.yaml workflow_call)"]
    E["5. cleanup-ebs\n(ubuntu-latest)\nEKS 삭제 확인 → 스냅샷 재검증\n분리된 원본 EBS 삭제"]
    A --> B --> C --> D --> E
```

| Job | 러너 / OIDC 역할 | 핵심 안전 검증 |
|---|---|---|
| `1. disconnect-edge` | `ubuntu-latest` / `papers-gha-tf-destroy` | `confirm_stop == "stop"` 확인, CloudFront 기본 동작을 `eks-stopped`(즉시 502 → `/maintenance/index.html` 503)로 전환 후 기존 VPC Origin 삭제 |
| `2. backup-and-check` | Private VPC `papers-gha-runner` / `papers-gha-tf-destroy` | **4개 Step으로 분리**: `2-1` Argo CD `root`/`istio-ingress` 자동 동기화 중지 + `papers-gateway`/NLB 정리 확인 → `2-2` 라벨 PVC `Bound`/`ebs.csi.aws.com` 수집 및 BSL `Available` 확인 → `2-3` Velero 백업 `Completed` 대기 및 인벤토리 불변 확인 → `2-4` S3 `volumeinfo` + `ec2 describe-snapshots` 교차 검증 후 `metadata/cleanup/<run_id>.json`, `metadata/recovery/latest.json`, SSM `/papers/recovery/last-backup` 기록 |
| `3. destroy-platform` | `terraform.yaml` (`platform`/`destroy`) | `backup-and-check` 성공 시에만 실행 |
| `4. destroy-cluster` | `terraform.yaml` (`cluster`/`destroy`, `ubuntu-latest`) | `platform` 제거 완료 후 EKS·노드·**NAT Gateway·EIP** 함께 삭제 (유휴 비용 \$0) |
| `5. cleanup-ebs` | `ubuntu-latest` / `papers-gha-tf-destroy` | `aws eks describe-cluster`의 `ResourceNotFoundException` 확인, 종료 실행 매핑의 모든 스냅샷 재검증, 원본 EBS가 `available` + `Attachments == []`일 때만 `delete-volume` 실행 |

---

## 3. 재기동 파이프라인 (`eks-start.yaml`)

```mermaid
flowchart LR
    A["1. prepare-recovery\n(ubuntu-latest)\nmode/target_backup 사전 검증\noutputs.target_backup 전달"]
    B["2~3. cluster\nplan → apply\n(terraform.yaml)"]
    C["4~5. platform\nplan → apply\n(terraform.yaml)"]
    D["6. restore-and-start\n(Private VPC 러너)\ngp3·SnapshotClass 적용 → Velero Restore\nroot-app.yaml 적용 → Synced·Healthy 확인"]
    E["7. connect-edge\n(ubuntu-latest)\n사설 NLB 조회 → CloudFront VPC Origin 연결\n기본 동작 vpc-nlb 전환"]
    A --> B --> C --> D --> E
```

| Job | 러너 / OIDC 역할 | 핵심 안전 검증 |
|---|---|---|
| `1. prepare-recovery` | `ubuntu-latest` / `papers-gha-tf-apply` | `fresh`: S3 `backups/` 비어 있음 확인(기존 백업 있으면 거부). `restore`: 지정 `target_backup`(미입력 시 `metadata/recovery/latest.json`)의 `velero-backup.json` 존재·`Completed`·미만료 확인 후 `outputs.target_backup` 반환 |
| `2~3. cluster plan → apply` | `terraform.yaml` (`cluster`, `ubuntu-latest`) | **NAT Gateway·EIP** + EKS·노드 함께 생성 (`plan_key` 그대로 `apply` 전달) |
| `4~5. platform plan → apply` | `terraform.yaml` (`platform`) | LBC·Argo CD·Velero Helm 릴리스 설치 (아직 `root-app` 미적용 → 업무 앱 0개) |
| `6. restore-and-start` | Private VPC `papers-gha-runner` / `papers-gha-tf-apply` | `gp3` StorageClass·`VolumeSnapshotClass` 적용 → Velero BSL `Available` 대기 → `restore` 모드면 Velero `Restore/papers-restore` 실행 및 `Completed` 대기 → 완료 후 `kubectl apply -f infra/argocd/root-app.yaml` → Argo CD `root`의 `revision == github.sha`, `Synced`, `Healthy` 확인 |
| `7. connect-edge` | `ubuntu-latest` / `papers-gha-tf-apply` | Istio `Gateway/papers-gateway`가 생성한 사설 NLB `active` 확인 → CloudFront VPC Origin 생성/재사용 및 `Deployed` 대기 → CloudFront 기본 동작을 `vpc-nlb`로 전환 (`DefaultRootObject = ""`, `/maintenance/*` → S3 OAC, `502/503/504` → `/maintenance/index.html` 영구 유지) |

---

## 4. 최소 IAM 권한 요약

| 역할 | 추가된 최소 권한 | 용도 |
|---|---|---|
| `papers-gha-tf-destroy` | Velero S3 `GetObject`/`PutObject`(`backups/*`, `metadata/*`), `ec2:DeleteVolume`, `ssm:PutParameter`(`/papers/recovery/*`) | 종료 백업 검증·매핑 기록 및 분리된 원본 EBS 정리 |
| `papers-gha-tf-apply` | Velero S3 `GetObject`(`backups/*`, `metadata/*`) | 재기동 전 백업 메타데이터 사전 검증 |

*(기존 `papers-velero-restore-check` IAM 역할 및 Pod Identity 연결은 복구 게이트가 워크플로로 통합되면서 제거되었다.)*

---

## 5. 적용 및 실행 순서

1. 이 변경을 `main`에 머지한 뒤, GitHub Actions `Terraform` 워크플로에서 **`bootstrap` (`plan → apply`)**과 **`foundation` (`plan → apply`)**을 실행해 IAM 변경을 반영한다.
2. **4단계 격리 시험**에서 `papers.io/velero-backup=required` 라벨이 붙은 테스트 PVC와 비대상 PVC를 함께 두고 `EKS Stop` → `EKS Start(mode=restore)` 전체 사이클과 실패 시나리오(만료·잘못된 백업명·`fresh` 오실행 차단)를 실측한다.

---

## 6. 수동 재현용 5줄 Runbook (AI 없이 직접 종료할 때)

워크플로의 `jq` 검증은 무인 자동화 안전장치이며, 운영자가 직접 터미널에서 종료·백업을 재현할 때는 아래 5단계만으로 충분하다.

```bash
# 1) Argo CD 자동 동기화 중지 및 Istio Gateway(NLB) 제거
kubectl -n argocd patch application root --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
kubectl -n argocd patch application istio-ingress --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
kubectl -n istio-system delete gateway papers-gateway

# 2) 지정 PVC(papers.io/velero-backup=required) 수동 백업 실행
kubectl -n velero exec deployment/velero -- /velero backup create manual-stop --from-schedule pvc-data

# 3) Velero 백업 Completed 및 AWS EBS 스냅샷 completed 확인
kubectl -n velero get backup manual-stop
aws ec2 describe-snapshots --region ap-northeast-1 --owner-ids self --filters Name=status,Values=completed --output table

# 4) GitHub Actions Terraform 워크플로에서 platform destroy -> cluster destroy 실행

# 5) (선택) 클러스터 삭제 후 available 상태로 남은 원본 EBS 볼륨 삭제
aws ec2 describe-volumes --region ap-northeast-1 --filters Name=status,Values=available --output table
```
