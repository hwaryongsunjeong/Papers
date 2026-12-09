# CodeBuild 기반 GitHub Actions 러너 및 OIDC 역할 (`bootstrap-cicd`)

> **한 줄 요약**: GitHub Actions가 AWS 인프라를 자동으로 `plan`/`apply`/`destroy`할 수 있게 해 주는 **실행 엔진(Private VPC CodeBuild GHA 러너 1개)**과 **작업별 최소 권한 열쇠(GitHub OIDC 역할 4개)**를 관리하는 기반입니다.

이 root는 EKS 밖에서 유지할 GitHub 연결(`papers-github-source`), **CodeBuild 기반 GitHub Actions 러너(`papers-gha-runner`)**, 그리고 **GitHub OIDC Terraform 실행 역할 4개**를 관리한다. 상세 결정 근거는 [ADR-20261208](../../../tracks/infra/docs/adr/ADR-20261208-codebuild-and-eks-api-access.md)을 따른다.

## 구성과 권한 경계

```text
GitHub Actions (.github/workflows/terraform.yaml, main workflow_dispatch)
  ├─ bootstrap-* / foundation → ubuntu-latest (공용 러너)
  │                              └─ OIDC AssumeRole: papers-gha-bootstrap / papers-gha-tf-{plan,apply,destroy}
  └─ cluster / platform       → CodeBuild GHA 러너 (papers-gha-runner, Private VPC)
                                 ├─ 러너 기본 역할(papers-codebuild-gha-runner): ENI·로그만 허용 (인프라 권한 0)
                                 └─ OIDC AssumeRole: papers-gha-tf-{plan,apply,destroy} → Private EKS API 직접 접속
```

| 파일 | 역할 |
|---|---|
| `main.tf` | CodeConnections, `/papers/codebuild/gha-runner` 로그 그룹, ENI 전용 러너 역할, `papers-gha-runner` 프로젝트 및 `WORKFLOW_JOB_QUEUED` 웹훅 |
| `oidc-roles.tf` | GitHub OIDC 신뢰 기반 역할 4개(`papers-gha-tf-plan`, `apply`, `destroy`, `bootstrap`)와 최소 권한·권한 상승 방지 Deny 정책 |
| `variables.tf`, `outputs.tf` | 계정·버킷·선택적 `vpc_config` 입력과 역할 ARN 출력 |
| `backend.tf`, `versions.tf` | `bootstrap-cicd/terraform.tfstate` 원격 backend 및 Terraform `1.17.3`·AWS `6.74.0` 고정 |

### 왜 CodeBuild 러너 역할에 ENI 권한이 필요한가?

- AWS CodeBuild 컨테이너는 기본으로 AWS 공용 네트워크에서 실행되므로, 우리 VPC 내부의 **Private EKS API**에 직접 닿을 수 없다.
- `vpc_config`로 Private Subnet에 연결하면 CodeBuild가 job 시작 시 우리 Private Subnet에 **가상 네트워크 카드(ENI, Elastic Network Interface)**를 하나 붙여 사설 IP를 받고, job 종료 후 반납(삭제)한다.
- 따라서 러너 기본 역할(`papers-codebuild-gha-runner`)에는 인프라 변경 권한 없이 오직 이 **네트워크 카드 장착·해제(ENI)와 로그·GitHub 연결 권한만** 부여한다.

## 실행 순서

1. 최초 전환 시(로컬 1회) `bootstrap-cicd`를 적용해 기존 단독 CodeBuild 3프로젝트를 `papers-gha-runner` + OIDC 역할 4개로 전환한다.
2. 이후 모든 root(`bootstrap-*`, `foundation`, `cluster`, `platform`)의 `plan` → 저장 plan `apply` → `destroy`는 GitHub Actions의 **Terraform** 워크플로우(`workflow_dispatch`, `main`)로 실행한다.
3. `foundation`으로 VPC·Private Subnet·CodeBuild 보안 그룹을 생성한 뒤 `vpc_config`를 활성화하면 `cluster`·`platform` job이 Private VPC 내부에서 Private EKS API로 직접 접속한다.
