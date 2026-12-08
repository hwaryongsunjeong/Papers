# ADR-20261208: CodeBuild 기반 GitHub Actions 러너·OIDC 전환 및 EKS API 접근 경계

- **상태**: `[확정]` (2026-12-08 개정)
- **트랙**: `infra`
- **관련 문서**: [v8 아키텍처](../architecture-v8.md), [인프라 STATUS](../STATUS.md), [전환 교훈](../lessons/2026-12-08-infra-codebuild-gha-runner-oidc.md)

## 배경

1단계 실행 기반 검증 이후 다음 세 가지 구조적 과제를 한 번에 해결할 필요가 있었다.

1. 모노레포 환경에서 GitHub Actions의 우수한 리뷰·승인 UX를 활용하면서도 **Private EKS API에 직접 접속**해야 하는 요구
2. `bootstrap-*`·`foundation`·`cluster`·`platform` 전 root의 `tfstate`·`tfplan` 실행과 권한 관리를 **로컬 수동 적용 없이 일관되게 통제**할 필요
3. 수동 계획 종료·재기동을 위해 별도 **Step Functions 상태 기계와 CodeBuild 3프로젝트·buildspec**을 이중 유지하는 복잡도

## 결정

### 1. 실행 아키텍처: CodeBuild 기반 GitHub Actions 러너 + GitHub OIDC `[확정]`
- 단독 CodeBuild 3프로젝트(`buildspec-{plan,apply,destroy}.yml`)와 Step Functions 대신 **AWS CodeBuild-hosted GitHub Actions Runner**와 **GitHub Actions 워크플로우(`workflow_dispatch`)**로 통합한다.
- **러너 배치 분리**:
  - `bootstrap-*`, `foundation` (AWS API만 호출): GitHub 기본 러너(`ubuntu-latest`)에서 실행 → VPC·CodeBuild 러너 변경 시에도 독립 동작
  - `cluster`, `platform`, 클러스터 종료·재기동 (Private EKS API 접속 필요): **Private VPC에 연결된 CodeBuild 기반 GHA 러너 1개**(`runs-on: codebuild-...`)에서 일회성(ephemeral) 실행
- **네트워크 격리와 권한 통제의 완전 분리**:
  - CodeBuild 러너 컨테이너의 서비스 역할에는 **VPC ENI + CloudWatch Logs 권한만** 부여한다(인프라 생성·변경·삭제 권한 0).
  - 실제 Terraform·AWS CLI 권한은 러너 내부에서 **GitHub OIDC(`sts:AssumeRoleWithWebIdentity`)**로 작업별 최소 권한 역할(`plan` / `apply` / `destroy` / `bootstrap`)을 Assume해 사용한다.
- **종료·복구 오케스트레이션**:
  - 수동 계획 종료·재기동은 별도 Step Functions 대신 GHA `workflow_dispatch` + `concurrency` 그룹(동시 실행 방지) + Private VPC CodeBuild 러너로 구현한다.

### 2. EKS API 엔드포인트 이중 접근 정책 `[확정]`
- **VPC 내부 자동화·워크로드(노드, Pod, CodeBuild GHA 러너)**: `endpoint_private_access = true`로 **Private EKS API에 직접 접속**한다.
- **운영자 `kubectl` 접근**: 별도 Bastion/VPN 대신 `endpoint_public_access = true`를 사용하되, **`public_access_cidrs`로 승인된 고정 IP(`/32`)만 제한 허용**한다.
  - `0.0.0.0/0` 공개는 금지한다.
  - 허용 IP 목록은 저장소에 하드코딩하지 않고 외부 Terraform 입력 변수로 주입한다.
  - 네트워크 CIDR 제한 위에 EKS Access Entry(`eks-admin`, `eks-developer`) IAM 역할 인증을 이중으로 적용한다.

### 3. Root 간 출력 전달 및 State 통일 `[확정]`
- 비민감 root 간 출력 전달은 **SSM Parameter Store**(`/papers/...`)를 사용하고, 민감 값은 **Secrets Manager**(또는 KMS SecureString) + ESO로 분리한다.
- Day 0에 이미 준비된 S3 state/plan 버킷과 GitHub OIDC 공급자를 기반으로, `bootstrap-*`·`foundation`·`cluster`·`platform` 전 root의 `tfstate`·`tfplan`을 S3 + GHA `workflow_dispatch` 체계로 통일한다.

## 결과 및 트레이드오프

- **장점**:
  - Private EKS API 직접 접속을 유지하면서도 Self-hosted Runner 서버·Bastion·VPN·Step Functions·별도 buildspec 3종 운영 부담을 모두 제거한다.
  - 러너 자체는 무권한(ENI+로그)으로 두고, GitHub OIDC `sub` 조건으로만 역할별 최소 권한을 열어 권한 상승 위험을 구조적으로 낮춘다.
  - `bootstrap-*`과 `foundation`까지 모두 S3 state/plan + `workflow_dispatch`로 일원화된다.
- **주의 사항**:
  - CodeBuild 일회성 러너의 Cold Start(약 15~60초)와 Private Subnet의 NAT Gateway 아웃바운드 비용을 인지한다.
  - GitHub Actions 장애 시 자동화 파이프라인이 영향을 받으므로, 비상 시 운영자가 로컬에서 `public_access_cidrs` 경유로 대응할 수 있는 수동 경로를 유지한다.
  - 운영자 로컬 IP 변경 시 `public_access_cidrs` 입력값을 갱신한다.
