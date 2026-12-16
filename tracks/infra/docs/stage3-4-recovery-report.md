# 3·4단계 EKS 종료·복구 파이프라인 구축 및 전체 사이클 실증 보고서

- **작성일**: 2026-12-10 (KST)
- **기준 리전 / 계정**: `us-east-1` (N. Virginia) / AWS `973042980684`
- **기준 커밋**: `main` `181e824` ([PR #28](https://github.com/hwaryongsunjeong/Papers/pull/28)~[#37](https://github.com/hwaryongsunjeong/Papers/pull/37))
- **관련 문서**: [STATUS](STATUS.md) · [EKS 종료·재기동 파이프라인](../../../infra/docs/eks-lifecycle-workflows.md) · [교훈: NAT 수명 이동과 러너 분리](lessons/2026-12-09-infra-nat-gateway-lifecycle-and-runner-split.md) · [2단계 보고서](stage2-verification-report.md)

---

## 1. 3·4단계 핵심 구현 및 비용 최적화 요약

1. **순수 GitHub Actions Reusable Workflow 통합 ([PR #28](https://github.com/hwaryongsunjeong/Papers/pull/28), [#33](https://github.com/hwaryongsunjeong/Papers/pull/33), [#35](https://github.com/hwaryongsunjeong/Papers/pull/35), [#36](https://github.com/hwaryongsunjeong/Papers/pull/36))**:
   - 구 Python 스크립트(`infra/operations/codebuild/*.py`)와 클러스터 내부 `papers-restore-check` K8s Job·RBAC·IAM 역할·Pod Identity를 전부 제거하고, **`eks-stop.yaml` / `eks-start.yaml` + `terraform.yaml` (`workflow_call`)**로 통합했다.
   - `platform` Terraform은 LBC·Argo CD·Velero만 설치하고, `eks-start.yaml`의 `restore-and-start` Job이 Velero 복구 완료를 확인한 뒤에야 `infra/argocd/root-app.yaml`을 적용해 빈 PVC 기동 사고를 구조적으로 차단했다.
2. **NAT Gateway 수명 이동 및 러너 최소화 ([PR #31](https://github.com/hwaryongsunjeong/Papers/pull/31), [#32](https://github.com/hwaryongsunjeong/Papers/pull/32))**:
   - 전체 워크플로 전수 조사 결과 `cluster`는 AWS API만 호출하므로 `ubuntu-latest`로 전환하고, `aws_eip.nat`·`aws_nat_gateway.main`·`aws_route.private_nat`을 `foundation` → `cluster`로 이동했다.
   - 결과: 클러스터 종료 시 **NAT Gateway + EIP까지 함께 삭제(유휴 비용 \$0, 160시간/월 기준 월 \$45 → ~\$10 절감)**.
3. **무료 S3 Gateway VPC Endpoint 추가 ([PR #34](https://github.com/hwaryongsunjeong/Papers/pull/34))**:
   - `foundation/network.tf`에 `aws_vpc_endpoint.s3` (`Gateway`, Private Route Table 연결)를 추가해 Private 서브넷 → S3 트래픽(Velero, ECR 레이어, Loki/Tempo, 업무 S3)이 NAT Gateway 데이터 처리비(\$0.062/GB) 없이 AWS 내부망으로 직결되도록 구성했다([run #48326330791](https://github.com/hwaryongsunjeong/Papers/actions/runs/48326330791)).

---

## 2. 4단계 전체 사이클 실증 결과

### 2-1. 라벨 필터 검증 (백업 대상 vs 비대상 분리)
`recovery-test` 네임스페이스에 1 GiB `gp3` PVC 2개를 생성해 종료·복구 사이클을 시험했다.

| PVC | 라벨 | 원본 PV / EBS | 기록 데이터 | 백업·복구 결과 |
|---|---|---|---|---|
| `required-pvc` | `papers.io/velero-backup: required` | `pvc-abee1b6b-71d8-4373-b4fb-a0b5082d9594` / `vol-0ef447f89ccf7193a` | `papers-stage4-recovery-sentinel-20261209` | **백업·스냅샷·복원 100% 일치** (새 PV `pvc-9260a0ac-c0f1-40d0-be77-4dd83fbb712e`) |
| `ephemeral-pvc` | *(없음)* | `pvc-852877cf-b559-48e4-9b3a-368195a1bc0e` / `vol-0499ae1df7475738c` | `ephemeral-do-not-backup` | **백업·복원 대상에서 정상 제외** |

### 2-2. 종료 실증 및 유휴 자원 0 확인
- **백업·Platform 삭제** ([run #48330114370](https://github.com/hwaryongsunjeong/Papers/actions/runs/48330114370)):
  - `1. 사전 검사 및 지정 PVC 백업`: **2m 10s** — `pvc-data-48330114370` 완료, `snap-035faee32da390984` EC2 실상태 검증, S3 `metadata/recovery/latest.json` 및 `metadata/cleanup/48330114370.json` 기록.
  - `2. Platform 제거`: **53s** — LBC·Argo CD·Velero Helm 릴리스 제거.
- **Cluster(EKS + 노드 + NAT Gateway + EIP) 삭제** ([run #48334288731](https://github.com/hwaryongsunjeong/Papers/actions/runs/48334288731), `ubuntu-latest`): **7m 51s**.
- **종료 후 AWS 실측 상태**:
  - `aws eks list-clusters`: **`[]` (0개)**
  - `aws ec2 describe-nat-gateways` (`pending`/`available`): **0개** (유휴 NAT 비용 **\$0** 달성)

### 2-3. 안전장치 실패 시험 (클러스터 생성 전 사전 차단)

| 시험 케이스 | Run ID | 결과 | 소요 시간 |
|---|---|---|---|
| S3에 백업이 존재하는 상태에서 `EKS Start (mode=fresh)` 실행 | [#48336342974](https://github.com/hwaryongsunjeong/Papers/actions/runs/48336342974) | **정상 거부** (클러스터 미생성) | **13s** |
| 존재하지 않는 백업명으로 `EKS Start (mode=restore)` 실행 | [#48336436688](https://github.com/hwaryongsunjeong/Papers/actions/runs/48336436688) | **정상 차단** (클러스터 미생성) | **7s** |

### 2-4. 전체 재기동·복구 실증 및 단계별 RTO 실측 ([run #48336712662](https://github.com/hwaryongsunjeong/Papers/actions/runs/48336712662))

**총 복구 소요 시간(RTO): 18분 50초** (클러스터 0개·NAT 0개 상태에서 완전 무인 복구 완료)

| 단계 | 러너 | 소요 시간 | 비고 |
|---|---|---|---|
| `1. 기동 모드 및 복구 지점 사전 검증` | `ubuntu-latest` | **12s** | `latest.json` → `pvc-data-48330114370` 검증 |
| `2. Cluster Plan` | `ubuntu-latest` | **28s** | 저장 plan S3 업로드 |
| `3. Cluster Apply` | `ubuntu-latest` | **11m 54s** | NAT Gateway·EIP·EKS 1.36·`t4g.xlarge`·애드온 생성 |
| `4. Platform Plan` | Private VPC 러너 | **54s** | 방금 생성된 NAT + S3 Gateway 경유 |
| `5. Platform Apply` | Private VPC 러너 | **1m 56s** | LBC·Argo CD·Velero Helm 설치 |
| `6. Velero PVC 복구 및 Argo CD 기동 검증` | Private VPC 러너 | **54s** | `Restore/papers-restore` 완료 → `root-app.yaml` 적용 → 전체 `Synced`/`Healthy` |

- **데이터 복원 검증**: 새 클러스터의 `recovery-test/required-pvc`에 `stage4-reader` 파드를 마운트해 `/data/sentinel.txt` = `papers-stage4-recovery-sentinel-20261209` **100% 일치** 및 `ephemeral-pvc` 미복원 확인 후 테스트 네임스페이스·Restore·백업(`DeleteBackupRequest`) 정리 완료.

---

## 3. 실증 과정에서 발견·해결한 이슈

1. **CodeBuild GHA 러너 라벨 규격 ([PR #33](https://github.com/hwaryongsunjeong/Papers/pull/33))**: AWS CodeBuild `WORKFLOW_JOB_QUEUED` 웹훅은 `codebuild-<project>-<run_id>-<run_attempt>` 정확한 형식만 인식하며 임의 접미사가 붙으면 무시됨.
2. **Velero `volumeinfo.json`의 `ReadyToUse` 미갱신 ([PR #34](https://github.com/hwaryongsunjeong/Papers/pull/34))**: Velero CSI 백업이 `Completed` + `result: succeeded`여도 정적 `volumeinfo.json`의 `ReadyToUse`가 `false`로 남을 수 있어, `aws ec2 describe-snapshots`(`OwnerId`·`State == completed`·`VolumeId`) 실상태 검증을 단일 진실 원천으로 유지.
3. **Reusable Workflow `concurrency` 충돌 ([PR #35](https://github.com/hwaryongsunjeong/Papers/pull/35))**: `workflow_call`로 호출된 `terraform.yaml`이 최상위 `concurrency`에서 호출자와 같은 그룹을 잡으면 교착 실패하므로, `jobs.terraform` 수준으로 이동하고 `github.workflow == 'Terraform'`으로 분기.
4. **Destroy 전용 변수·권한 보완 ([PR #32](https://github.com/hwaryongsunjeong/Papers/pull/32), [#36](https://github.com/hwaryongsunjeong/Papers/pull/36), [#37](https://github.com/hwaryongsunjeong/Papers/pull/37))**: EIP 해제(`ec2:DisassociateAddress`), `cluster destroy` 시 미사용 `eks_public_access_cidrs` 더미 `/32` 전달, `papers-gha-tf-destroy`의 refresh용 읽기 전용 `ListTags*` 권한 보완.
5. **잔여 테스트 EBS 볼륨 참고**: 4단계 첫 `EKS Stop`이 3단계에서 중단된 뒤 `cluster destroy`를 단독 실행해, 당시 분리된 1 GiB 테스트 볼륨 2개(`vol-0ef447f89ccf7193a`, `vol-0499ae1df7475738c`)가 `available`로 남아 있다. 다음 정상 `EKS Stop` 4단계(`cleanup-ebs`)에서는 자동 삭제되며, 위 2개 1 GiB 볼륨은 필요 시 콘솔에서 정리한다.
