# 2단계 인프라 구축 및 검증 결과 보고서

- **작성일**: 2026-12-09 (KST)
- **기준 리전 / 계정**: `us-east-1` (N. Virginia) / AWS `973042980684`
- **기준 커밋**: `main` `bf4fa1f` ([PR #26](https://github.com/hwaryongsunjeong/Papers/pull/26))
- **관련 문서**: [STATUS](STATUS.md) · [v8 아키텍처](architecture-v8.md) · [ADR-20261208](adr/ADR-20261208-codebuild-and-eks-api-access.md) · [교훈: CodeBuild GHA 러너 + OIDC](lessons/2026-12-08-infra-codebuild-gha-runner-oidc.md) · [Argo CD 커스텀 헬스체크](../../../infra/docs/argocd-custom-health-checks.md)

---

## 1. 2단계 목표 및 수용 기준 달성 현황

2단계의 목표는 **실제 `foundation`/`cluster`/`platform` S3 state 위에 최소 EKS(1.36) + EBS CSI + Velero + Argo CD를 구축하고, Private VPC 실행 경로·RBAC 분리·합성 `gp3` PVC 백업/복구를 실증**하는 것이었다.

| # | 수용 기준 | 결과 | 핵심 근거 |
|---|---|---|---|
| 1 | `foundation` 출력을 SSM Parameter Store로 발행하고 `cluster`/`platform`이 state 직접 조회 없이 소비 | **통과** | `/papers/network/*`, `/papers/eks/iam/*`, `/papers/velero/*` SSM 연동 적용 |
| 2 | Private VPC CodeBuild 기반 GHA 러너(`papers-gha-runner`)가 Private EKS API에 직접 접속해 `cluster`/`platform` `plan`/`apply` 수행 | **통과** | `cluster` [run #48212124411](https://github.com/hwaryongsunjeong/Papers/actions/runs/48212124411), `platform` [run #48254115398](https://github.com/hwaryongsunjeong/Papers/actions/runs/48254115398) 성공 |
| 3 | 운영자 `kubectl` 접근(IP 제한 Public API)에서 관리자·개발자 RBAC 분리 검증 | **통과** | `papers-eks-admin`(관리자) 및 `eks-developer-role`(읽기 전용, 생성·삭제 차단) 실측 |
| 4 | Argo CD가 `main` 브랜치 선언을 전체 `Synced`/`Healthy`로 동기화 | **통과** | `root`, `cluster-baseline`, `velero-config`, `velero-restore-check` 전부 `Synced`/`Healthy` |
| 5 | 합성 `gp3` PVC 데이터 기록 → 수동 Velero 백업(S3 + EBS 스냅샷) → PVC 삭제 → 복구 → 데이터 100% 일치 확인 | **통과** | 백업 `stage2-smoke-20261209` + 스냅샷 `snap-075cb5bc7de31f81b` → 복구 후 센티넬 일치 확인 및 정리 완료 |

---

## 2. 2단계 핵심 아키텍처 전환 요약

1. **실행 기반 통합 ([PR #15](https://github.com/hwaryongsunjeong/Papers/pull/15))**:
   - 독립 CodeBuild 3프로젝트 및 구 Step Functions(`eks-start`/`eks-stop`)를 제거하고 **GitHub Actions(`.github/workflows/terraform.yaml`) + CodeBuild 기반 GHA 러너(`papers-gha-runner`) + GitHub OIDC 역할 분리**로 통합했다.
   - `bootstrap`/`foundation`은 `ubuntu-latest`, Private EKS API 접속이 필요한 `cluster`/`platform`은 `papers-gha-runner`(Private VPC, 일회성, ENI·Logs 최소 권한)에서 실행한다.
   - 실제 AWS 권한은 OIDC 역할 4개(`papers-gha-tf-plan`, `papers-gha-tf-apply`, `papers-gha-tf-destroy`, `papers-gha-bootstrap`)로 분리했다.
2. **운영자 인증·권한 정비 ([PR #25](https://github.com/hwaryongsunjeong/Papers/pull/25))**:
   - `papers-user1`~`4`에 `ReadOnlyAccess`, `SignInLocalDevelopmentAccess`(`aws login` 지원), 데이터 플레인 전용 정책(`papers-operator-data-plane`: SQS/SNS/RDS IAM 인증/SES/업무 S3 허용, `papers-tfstate-*`/`papers-tfplan-*`/`papers-velero-*` 명시적 거부)을 적용했다.
3. **Argo CD 및 Helm 구조 정리 ([PR #26](https://github.com/hwaryongsunjeong/Papers/pull/26))**:
   - Terraform `platform`용 Helm values를 `infra/terraform/platform/values/{argocd,velero}.yaml`로 이동했다.
   - 순환 구조였던 `root-definition`과 `infra/argocd/kustomization.yaml`을 제거하고 `platform` Terraform이 `root-app.yaml`을 직접 관리하도록 단순화했다.
   - `gp3` 기본 `StorageClass`와 개발자·`terraform-plan` RBAC을 `cluster-baseline`(wave `-25`) Application으로 통합했다.

---

## 3. Terraform 적용 이력

| Root | 실행 환경 | 주요 생성 리소스 | 적용 Run ID |
|---|---|---|---|
| `bootstrap-storage`, `bootstrap-identity`, `bootstrap-cicd` | 로컬 초기 적용 → GHA 관리 전환 | S3 state/plan 버킷, 운영자 IAM 4명, OIDC 역할 4개, `papers-gha-runner` | PR #15~#25 반영 |
| `foundation` | GHA `ubuntu-latest` | VPC `10.0.0.0/16`, 서브넷 9개, 1c NAT(`nat-0c655d26829e8ffd8`), CodeBuild SG, EKS IAM 역할, Velero 버킷(`papers-velero-973042980684`), SSM 파라미터 | [run #48203831682](https://github.com/hwaryongsunjeong/Papers/actions/runs/48203831682) |
| `cluster` | GHA `papers-gha-runner` (Private VPC) | EKS 1.36 `papers`, `t4g.xlarge` ARM64 노드 1대, VPC CNI·CoreDNS·kube-proxy·Pod Identity·EBS CSI 애드온, Access Entries, IP 제한 Public API | [run #48212124411](https://github.com/hwaryongsunjeong/Papers/actions/runs/48212124411) |
| `platform` | GHA `papers-gha-runner` (Private VPC) | `aws-load-balancer-controller`, `argocd`, `velero` Helm 릴리스 및 `root` Application | 1차 [run #48229087092](https://github.com/hwaryongsunjeong/Papers/actions/runs/48229087092)<br>PR #26 반영 [run #48254115398](https://github.com/hwaryongsunjeong/Papers/actions/runs/48254115398) |

---

## 4. 항목별 실측 검증 결과

### 4-1. 클러스터 애드온 및 시스템 파드
- 노드(도쿄 검증 당시): `ip-10-0-26-122.ap-northeast-1.compute.internal` (`v1.36.5-eks-9adbfea`, `t4g.xlarge` ARM64, `Ready`)
- `kube-system`: `aws-load-balancer-controller`(2/2), `ebs-csi-controller`(2/2), `ebs-csi-node`(1/1), `snapshot-controller`(2/2), `eks-pod-identity-agent`(1/1), `coredns`(2/2), `metrics-server`(2/2), `aws-node`(1/1), `kube-proxy`(1/1) 전원 `Running`
- `argocd`: `argocd-application-controller`, `argocd-server`, `argocd-repo-server`, `argocd-applicationset-controller`, `argocd-dex-server`, `argocd-notifications-controller`, `argocd-redis` 전원 `Running`
- `velero`: `velero` 파드 `1/1 Running`, `BackupStorageLocation/default` 상태 `Available`

### 4-2. Argo CD 동기화 및 `papers-restore-check`
- `sync-wave` 순서대로 전체 Application이 `Synced` / `Healthy`에 도달했다.
  - `cluster-baseline` (wave `-25`): `Synced` / `Healthy` → `gp3 (default)` StorageClass(`ebs.csi.aws.com`, `WaitForFirstConsumer`, `encrypted: true`) 및 RBAC 생성
  - `velero-config` (wave `-20`): `Synced` / `Healthy` → `VolumeSnapshotClass/papers-ebs-snapshots`, `Schedule/pvc-data`(`paused: true`), `papers-restore-check` RBAC 생성
  - `velero-restore-check` (wave `-10`): `Synced` / `Healthy` → `Job/papers-restore-check` `Complete (1/1, 15s)` (Pod Identity로 S3 조회 후 기존 백업 없음을 확인하고 정상 종료)
  - `root`: `Synced` / `Healthy`

### 4-3. 운영자 접근 제어 및 RBAC 분리
- 승인된 운영자 `/32` CIDR만 허용한 Public EKS API에 `papers-user1`(`aws login`)으로 접속해 두 역할을 교차 검증했다.
  - **`papers-eks-admin`**: `kubectl get nodes`, Helm/Argo CD/Velero 관리 작업 정상 수행
  - **`eks-developer-role` (`papers-developers` → `ClusterRole/papers-developer-read`)**:
    - `kubectl get pods -n argocd` → 성공
    - `kubectl auth can-i get secrets -n argocd` → `yes`
    - `kubectl auth can-i create pods -n default` → `no`
    - `kubectl auth can-i delete pods -n argocd` → `no`

### 4-4. 합성 `gp3` PVC Velero 백업 → 삭제 → 복구 실증

| 단계 | 실행 내용 | 실측 결과 |
|---|---|---|
| 1. 원본 생성 | `velero-smoke-test` 네임스페이스에 1 GiB `gp3` PVC(`smoke-pvc`)와 `smoke-pod` 생성 | PV `pvc-5dd0a0d1-82a6-4a74-9923-e3c07e393622` `Bound`, `/data/sentinel.txt` = `papers-stage2-velero-sentinel-20261209` |
| 2. 수동 백업 | Velero `Backup/stage2-smoke-20261209` 실행 (`snapshotVolumes: true`, `ttl: 24h`) | `phase: Completed`, `csiVolumeSnapshotsAttempted: 1`, `csiVolumeSnapshotsCompleted: 1` |
| 3. 백업 증적 | S3 오브젝트 및 AWS EC2 EBS 스냅샷 조회 | `s3://papers-velero-973042980684/backups/stage2-smoke-20261209/` 9개 오브젝트 확인, EBS 스냅샷 `snap-075cb5bc7de31f81b` (`completed`, 1 GiB) 확인 |
| 4. 원본 삭제 | `smoke-pod`, `smoke-pvc` 삭제 및 PV 삭제 대기 | PV `pvc-5dd0a0d1-82a6-4a74-9923-e3c07e393622` 완전 삭제 확인 |
| 5. 복구 및 검증 | Velero `Restore/stage2-smoke-restore-20261209` 실행 후 `smoke-reader` 파드 마운트 | `phase: Completed`, 새 PV `pvc-c4059a32-4380-4467-9d77-fbb4b8113337` (`gp3`) 바인딩, `/data/sentinel.txt` = `papers-stage2-velero-sentinel-20261209` (**100% 일치**) |
| 6. 자원 정리 | 테스트 네임스페이스·Restore 삭제, `DeleteBackupRequest`로 테스트 백업·스냅샷 삭제, 임시 kubeconfig 삭제 | 정리 완료 |

---

## 5. 주요 트러블슈팅 및 교훈

1. **최소 권한 IAM 누락 보완 ([PR #16](https://github.com/hwaryongsunjeong/Papers/pull/16)~[#23](https://github.com/hwaryongsunjeong/Papers/pull/23))**:
   - `s3:ListBucket` 누락 시 S3 `HeadBucket`이 403을 반환해 Terraform이 버킷 삭제를 오판할 수 있음을 확인하고 보완했다.
   - EKS 노드 그룹 생성 시 `PassRole`에 `eks.amazonaws.com` 추가, LaunchTemplate 검증용 `ec2:RunInstances` DryRun, `eks-nodegroup.amazonaws.com/*` Service-Linked Role 생성 권한을 최소 범위로 추가했다.
   - `data.aws_ssm_parameter.value`는 Terraform에서 sensitive로 취급되어 `for_each`에 바로 쓸 수 없으므로 비민감 네트워크 ID에 `nonsensitive()`를 적용했다.
2. **Helm 병렬 설치와 LBC 웹훅 경합 ([PR #24](https://github.com/hwaryongsunjeong/Papers/pull/24))**:
   - LBC 파드가 `Ready`가 되기 전에 `argocd`/`velero`가 동시에 설치되면서 `mservice.elbv2.k8s.aws` 웹훅 오류로 `failed` 릴리스가 남았다. `depends_on = [helm_release.load_balancer_controller]`, `cleanup_on_fail = true`, `replace = true`를 추가해 재발을 막았다.
3. **Argo CD `paused` Velero Schedule 헬스체크 교착 ([PR #26](https://github.com/hwaryongsunjeong/Papers/pull/26))**:
   - `Schedule/pvc-data`의 `spec.paused: true` 때문에 Velero가 `status.phase`를 채우지 않아 Argo CD 기본 헬스체크가 `Progressing`에 고정되고 하위 `sync-wave`가 막혔다. `velero.io_Schedule` 커스텀 헬스체크를 추가해 해결하고 [문서화](../../../infra/docs/argocd-custom-health-checks.md)했다.

---

## 6. 다음 단계 (3단계) 진입 전 참고

- 현재 클러스터(`cluster` + `platform`)와 `foundation`(1c NAT 포함)이 기동 중이다. 유휴 시간 비용 절감이 필요하면 GHA `Terraform` 워크플로의 `destroy`로 `platform` → `cluster` 순으로 내릴 수 있다.
- **3단계 목표**: 지정 백업(`Schedule/pvc-data` 트리거)·복구점 검증·최초 설치/복구 분기·점검 페이지·NLB 정리·종료/재기동 GHA 오케스트레이션 구현 및 실측.
