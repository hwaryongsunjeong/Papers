# ADR-20261208: CodeBuild 실행기 채택 근거 및 EKS API 접근 경계

- **상태**: `[확정]` (2026-12-08)
- **트랙**: `infra`
- **관련 문서**: [v8 아키텍처](../architecture-v8.md), [인프라 STATUS](../STATUS.md)

## 배경

1단계 실행 기반 검증을 마친 시점에서 다음 두 가지 핵심 운영 결정을 명확히 고정할 필요가 있었다.

1. 모노레포 환경에서 GitHub Actions 대신 **AWS CodeBuild**를 Terraform 실행기로 유지하는 실질적 근거
2. 자동화 실행기(CodeBuild)와 운영자(`kubectl`) 각각의 **EKS API 엔드포인트 접근 경로 및 보안 경계**

## 결정

### 1. Terraform 실행기로 AWS CodeBuild 유지
CodeBuild를 Terraform 실행기(`papers-terraform-plan`, `apply`, `destroy`)로 사용하는 공식 근거를 다음 두 가지로 확정한다.

1. **Private EKS API 직접 접속**: CodeBuild에 `vpc_config`(VPC·Private Subnet·보안 그룹)를 연결해 별도 Self-hosted Runner 없이 VPC 내부에서 Private EKS API에 직접 접속한다.
2. **Step Functions 복구 자동화 네이티브 연동**: 클러스터 계획 종료·재기동 Step Functions가 별도 외부 토큰 관리 없이 AWS 네이티브 API로 CodeBuild를 직접 호출한다.

### 2. EKS API 엔드포인트 이중 접근 정책
- **VPC 내부 자동화·워크로드(노드, Pod, CodeBuild)**: `endpoint_private_access = true`로 **Private EKS API에 직접 접속**한다.
- **운영자 `kubectl` 접근**: 별도 Bastion/VPN 대신 `endpoint_public_access = true`를 사용하되, **`public_access_cidrs`로 승인된 고정 IP(`/32`)만 제한 허용**한다.
  - `0.0.0.0/0` 공개는 금지한다.
  - 허용 IP 목록은 저장소에 하드코딩하지 않고 외부 Terraform 입력 변수로 주입한다.
  - 네트워크 CIDR 제한 위에 EKS Access Entry(`eks-admin`, `eks-developer`) IAM 역할 인증을 이중으로 적용한다.

### 3. Root 간 출력 전달 및 Bootstrap 유지
- 비민감 root 간 출력 전달은 **SSM Parameter Store**(`/papers/prod/<root>/<key>` 경로 규칙)를 사용하고, 민감 값은 **Secrets Manager**(또는 KMS SecureString) + ESO로 분리한다.
- `bootstrap-storage`, `bootstrap-identity`, `bootstrap-cicd`는 현재 Terraform + S3 원격 state 구조를 유지한다.

## 결과 및 트레이드오프

- **장점**:
  - Private EKS API 접근을 위한 별도 Bastion·VPN·Self-hosted Runner 운영 비용과 공격면을 제거한다.
  - Step Functions → CodeBuild → Private EKS로 이어지는 종료·복구 자동화 경로가 AWS 내부에서 단순하고 일관되게 닫힌다.
- **주의 사항**:
  - 운영자 로컬 IP가 변경되면 `public_access_cidrs` 입력값을 갱신해야 한다.
  - `cluster`·`platform` 단계에서 CodeBuild를 Private Subnet에 연결할 때 NAT/VPC 엔드포인트 등 아웃바운드 경로와 ENI 권한을 함께 구성해야 한다.
