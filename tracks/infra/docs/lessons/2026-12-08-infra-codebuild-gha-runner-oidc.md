# CodeBuild 기반 GitHub Actions 러너 + OIDC로 네트워크 격리와 권한 통제를 분리한다

- **날짜**: 2026-12-08
- **관련 문서**: [ADR-20261208](../adr/ADR-20261208-codebuild-and-eks-api-access.md), [v8 아키텍처](../architecture-v8.md)

---

## 1. 기존 상황과 겪었던 문제

1단계 실행 기반을 구축·검증하는 동안 아래 구조로 운영했다.

- **단독 AWS CodeBuild 3프로젝트** (`papers-terraform-plan`, `apply`, `destroy`) + 프로젝트별 IAM 역할 + `buildspec-{plan,apply,destroy}.yml` + `saved-plan.py`
- **`bootstrap-*` 및 `foundation` 로컬 실행**: CodeBuild 실행 역할의 권한 상승을 막기 위해 `bootstrap-storage`, `bootstrap-identity`, `bootstrap-cicd`(및 영구 IAM을 포함한 `foundation`)를 로컬 터미널에서 수동으로 `terraform init/plan/apply` 실행
- **클러스터 종료·복구 오케스트레이션**: `foundation`에 별도 **AWS Step Functions** 상태 기계(`eks-stop-workflow.tf`, `eks-start-workflow.tf`)를 두고 CodeBuild를 호출하는 설계

이 구조는 동작은 했지만 2단계(EKS 구축) 직전에 다음과 같은 구조적 불편과 한계가 드러났다.

1. **GHA vs CodeBuild 딜레마**:
   - 일반 GitHub Actions(GHA)는 PR 리뷰·plan 확인·수동 승인 UX가 압도적으로 편하지만, GitHub 기본 러너가 퍼블릭 인터넷에 있어 **Private EKS API에 직접 접속할 수 없다.**
   - 반대로 단독 CodeBuild는 Private VPC 접속과 Step Functions 연동은 되지만, AWS 콘솔에서 매번 40자리 SHA와 환경변수를 override해야 하고, `buildspec`·`saved-plan.py`·Step Functions 상태 기계까지 별도 유지해야 한다.
2. **`bootstrap` / `foundation`의 로컬 실행 반복 (닭과 달걀 문제의 잔재)**:
   - Day 0 이후에도 `bootstrap-cicd`의 정책을 고치거나 `foundation`에 보안 그룹·ECR·IAM을 추가할 때마다 로컬 PC에서 관리자 자격 증명으로 `terraform apply`를 쳐야 하는 번거로움이 남았다.
3. **IAM 권한 설계의 경직성**:
   - CodeBuild 프로젝트 단위로 서비스 역할이 고정되다 보니, `foundation`·`cluster`·`platform` 각각의 최소 권한과 `iam:PassRole`·권한 상승 방지를 프로젝트 수만큼 나누거나 한 역할에 합쳐야 하는 고민이 생겼다.

---

## 2. 핵심 전환: CodeBuild 기반 GitHub Actions 러너 + GitHub OIDC

AWS가 공식 지원하는 **CodeBuild-hosted GitHub Actions Runner**를 도입하면, GitHub Actions 워크플로우의 `runs-on`에 CodeBuild 프로젝트를 지정했을 때 GitHub Webhook(`WORKFLOW_JOB_QUEUED`)을 받아 **우리 Private VPC 안에 일회성(ephemeral) GHA 러너를 즉시 띄우고 job 종료 시 자동 삭제**한다.

여기에 **GitHub OIDC (`sts:AssumeRoleWithWebIdentity`)**를 결합해 **네트워크 경계**와 **권한 경계**를 완전히 분리했다.

```text
GitHub Actions (workflow_dispatch / PR)
  ├─ [bootstrap-* / foundation] → ubuntu-latest (공용 러너)
  │                                └─ GitHub OIDC → 최소 권한 역할 Assume (bootstrap / plan / apply)
  └─ [cluster / platform / 종료·복구] → CodeBuild GHA 러너 (Private VPC, 기본 역할은 ENI+로그만)
                                         └─ GitHub OIDC → 최소 권한 역할 Assume (plan / apply / destroy)
                                              └─ Private EKS API 직접 접속
```

---

## 3. 기존 방식 vs 전환 후 비교 (장단점)

| 항목 | 기존 (단독 CodeBuild 3프로젝트 + Step Functions + 로컬 bootstrap) | 전환 후 (CodeBuild GHA 러너 1개 + GitHub OIDC + GHA workflow) |
|---|---|---|
| **Private EKS API 접속** | CodeBuild `vpc_config`로 가능 | CodeBuild GHA 러너 `vpc_config`로 **동일하게 가능** (Self-hosted Runner 서버/ARC/Bastion 불필요) |
| **유휴 비용** | 0원 (빌드 시만 과금) | **0원** (ephemeral 러너, job 종료 시 즉시 삭제) |
| **실행·리뷰 UX** | AWS 콘솔에서 SHA·변수 수동 override | GitHub Actions UI에서 `workflow_dispatch`, PR plan, `concurrency` 잠금 한 곳에서 처리 |
| **오케스트레이션 복잡도** | Step Functions 상태 기계 + buildspec 3개 + `saved-plan.py` 이중 유지 | **GHA 워크플로우 하나로 통합** (Step Functions·단독 buildspec 제거) |
| **`bootstrap`·`foundation` 관리** | 로컬 터미널 수동 `terraform apply` 반복 | Day 0 이후 **전 root를 S3 state/plan + GHA `workflow_dispatch`로 통일** |
| **트레이드오프 (단점)** | AWS 내부 완결(GitHub 장애에 독립적) | ① 일회성 러너 Cold Start(약 15~60초)<br>② Private Subnet의 NAT Gateway 아웃바운드 비용<br>③ GitHub Actions 장애 시 자동화 의존(비상 시 `public_access_cidrs` 로컬 경로로 대응) |

---

## 4. 권한 문제와 닭과 달걀 문제가 어떻게 해결되었는가

### A. 권한 문제 해결 (러너 무권한 + OIDC 역할 분리)
- **이전의 위험**: Self-hosted 러너나 CodeBuild 프로젝트 서비스 역할에 직접 AWS 인프라 권한을 붙이면, 그 러너에서 실행되는 모든 워크플로우/PR 코드가 동일한 IAM 권한을 상속받는 위험이 있다.
- **해결 방식**:
  1. **CodeBuild 러너 자체는 "무권한(ENI + CloudWatch Logs만)"**으로 고정한다. 러너 컨테이너가 탈취되거나 PR 코드가 돌아도 기본 역할로는 어떤 AWS 인프라 자원도 변경할 수 없다.
  2. 실제 AWS 권한은 러너 내부에서 `aws-actions/configure-aws-credentials`가 발급받은 GitHub OIDC JWT로 **`sts:AssumeRoleWithWebIdentity`**를 호출해 얻는다.
  3. AWS SDK/Terraform은 컨테이너 기본 역할보다 환경변수의 OIDC 임시 자격 증명을 우선 사용하므로, **같은 러너 1개를 쓰면서도** `plan`(읽기 전용) / `apply`(`main` `workflow_dispatch` 전용) / `destroy`(`main` `workflow_dispatch` 전용) / `bootstrap` 역할을 OIDC `sub` 조건으로 엄격히 분리할 수 있다.
  4. 운영 중 `foundation` 수정이 필요한 경우에도 OIDC `apply` 역할에 `papers-user*`·`papers-gha-*`·`bootstrap-*` state 변경을 명시적으로 Deny(권한 상승 차단)하면 안전하게 파이프라인에서 관리할 수 있다.

### B. 닭과 달걀 문제 해결 (Day 0 vs Day 1 분리)
- **현실적 한계 인정**: AWS 계정이 완전히 비어 있는 Day 0(최초 1회)에 S3 state 버킷과 GitHub OIDC 공급자를 만드는 과정은 피할 수 없다.
- **해결 방식**: 이미 Day 0 기반이 올라간 Day 1부터는 `bootstrap-*`과 `foundation`을 **공용 러너(`ubuntu-latest`) + `workflow_dispatch` + OIDC**로 실행한다.
  - VPC나 CodeBuild 러너 자체가 고장 나거나 수정 중이어도 `bootstrap-*`와 `foundation`은 공용 러너에서 독립적으로 복구·적용할 수 있다.
  - 모든 root의 `tfstate`와 `tfplan`이 S3 한 체계로 통일되고, 로컬 PC에 관리자 키를 두고 `terraform apply`를 치는 운영 습관을 없앨 수 있다.

---

## 5. 재발 방지 및 향후 설계 원칙

1. **네트워크 경계와 권한 경계를 섞지 않는다**: Private VPC 접속을 위해 러너를 AWS 내부에 두더라도, 러너의 기본 IAM 역할에는 인프라 권한을 주지 않고 OIDC로 작업별 최소 권한을 Assume한다.
2. **수동 계획 작업에 과도한 오케스트레이터를 얹지 않는다**: 정기 자동화나 초단위 재시도가 필수가 아닌 수동 계획 종료·복구라면, Step Functions와 별도 buildspec을 이중 유지하기 전에 GHA `workflow_dispatch` + `concurrency` + CodeBuild 러너 조합으로 단순화할 수 있는지 먼저 검토한다.
3. **도구 채택 이유는 "진짜 대체 불가능한 제약"으로만 고정한다**: CodeBuild를 유지하는 진짜 이유는 "Private VPC 내부 일회성 컴퓨트" 하나이며, 이를 GHA 러너로 연결하면 양쪽의 장점만 취할 수 있다.
