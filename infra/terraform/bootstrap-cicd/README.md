# Terraform CodeBuild 실행 기반

이 root는 EKS 밖에서 유지할 GitHub 연결, CodeBuild 프로젝트 세 개, 프로젝트별 서비스 역할과 로그 그룹을 소유한다. AWS 자원은 Terraform으로 생성하며, GitHub 앱 설치 승인은 담당자가 AWS 콘솔에서 완료한다. 클러스터 종료 시 이 root는 삭제하지 않는다.

## 코드 관계

```text
bootstrap-storage의 state·plan 버킷
  └─ bootstrap-cicd
       ├─ papers-github-source 연결 → 담당자의 GitHub 앱 승인
       ├─ papers-terraform-plan    → plan 전용 역할
       ├─ papers-terraform-apply   → apply 전용 역할
       └─ papers-terraform-destroy → destroy 전용 역할
            └─ main의 infra/operations/codebuild/buildspec.yml → run.sh
```

| 파일 | 역할 |
|---|---|
| `versions.tf`, `.terraform.lock.hcl` | Terraform 1.17.2·AWS provider 6.74.0 고정 |
| `providers.tf`, `variables.tf` | 도쿄 리전·계정 확인과 실행 입력 |
| `main.tf` | 연결·역할·공통 및 역할별 저장소 권한·CodeBuild·로그 그룹 |
| `outputs.tf` | 콘솔에서 승인할 연결 ARN, 프로젝트 이름과 역할 ARN |
| `backend.tf` | 이 root의 state를 S3에 보관하는 backend |

서비스 역할 이름도 프로젝트와 같은 `papers-terraform-plan`, `papers-terraform-apply`, `papers-terraform-destroy`다. `cluster/access.tf`의 EKS access entry는 이 이름의 plan·apply 역할 ARN을 참조한다.

## 기본 권한과 미완성 범위

공통 정책은 모든 역할에 연결하며 state, 잠금, 진단 로그와 GitHub 접근 및 명시적 거부를 관리한다. 저장 plan 접근은 `plan`, `apply`, `destroy` 역할별 정책으로 분리한다.

기본 정책은 `foundation`, `cluster`, `platform`, `execution-check`의 state·잠금, 저장 plan, 비공개 진단 로그와 승인된 GitHub 연결에만 접근한다. state 객체·버전과 버킷 삭제는 거부한다. bootstrap state에는 접근하지 못한다. plan 역할은 조건부 쓰기로 새 plan을 저장하고 읽지 못한다. apply 역할은 plan의 현재·지정 버전을 읽고 쓰지 못한다. destroy 역할에는 plan 버킷 및 실행 확인용 state 접근을 주지 않는다. 로그 보관 기간은 14일이다.

**기본값만 적용하면 CodeBuild 실행 기반만 생성되며 인프라 plan/apply의 성공은 보장되지 않는다.** `project_resource_policies`에 각 역할의 조회·생성·변경·삭제 권한을 별도로 검토해 전달해야 한다. 이 입력은 AWS IAM 정책 JSON이며 `plan`, `apply`, `destroy`별로 분리한다. 전체 관리자 정책이나 검토되지 않은 광범위 정책을 기본값으로 넣지 않는다. 정책을 입력한 경우에도 기본 정책의 명시적 거부는 유지된다.

리소스별 정책에는 다음 의존성을 고려한다.

- plan은 해당 root가 조회하는 AWS API를 사용할 수 있어야 한다. provider의 계정·리전 확인만으로 자원 조회 권한이 생기지 않는다.
- apply는 해당 root가 실제로 생성·변경하는 자원과 필요한 `iam:PassRole` 대상·서비스를 제한해서 허용한다. `foundation`의 IAM 생성 권한을 확대할 때는 실행 역할 자체의 권한 상승 가능성도 검토한다.
- destroy는 승인된 `cluster`·`platform` 삭제와 복구 실행에 필요한 권한만 부여한다. 기존 백업·복구 스크립트의 S3·EKS·EC2 권한 및 Kubernetes 권한은 이 기본 정책에 포함하지 않았다.
- VPC 연결을 켜면 서브넷·보안 그룹 범위를 제한한 ENI 생성·조회·삭제 권한이 추가로 필요하다. 이 권한도 `project_resource_policies`로 부여한다.

사용자의 빌드 시작 권한은 이 root가 부여하지 않는다. CodeBuild 실행자는 소스·서비스 역할·환경 변수를 override할 수 있는 권한과 영향을 별도로 검토해야 한다. 스크립트의 환경 검사만으로 IAM 격리가 성립하지 않는다.

## 처음 구성하는 순서

1. [bootstrap-storage](../bootstrap-storage/README.md)로 state·plan 버킷을 먼저 만든다.
2. `backend.tf`는 `bootstrap-cicd/terraform.tfstate` key를 사용한다. 다른 root의 state를 덮어쓰지 않는다.
3. `expected_account_id`, `state_bucket_name`, `plan_bucket_name`과 검토된 `project_resource_policies`를 준비한다. `terraform_variables`에는 후속 root의 비밀이 아닌 입력만 넣는다. 비밀번호·액세스 키는 넣지 않는다.
4. 적용 권한이 있는 담당자의 자격 증명으로 다음 명령을 실행한다. 기존 state가 있다면 동일 backend를 계속 사용한다.

```bash
terraform -chdir=infra/terraform/bootstrap-cicd init -lockfile=readonly \
  -backend-config='bucket=<state 버킷 이름>' \
  -backend-config='allowed_account_ids=["<계정 ID>"]'
terraform -chdir=infra/terraform/bootstrap-cicd plan -out=/tmp/papers-bootstrap-cicd.tfplan
```

변경 목록을 확인하고 같은 저장 plan을 적용한다. plan은 민감한 정보가 담길 수 있으므로 파일 권한을 제한하고 Git에 넣지 않는다.

```bash
terraform -chdir=infra/terraform/bootstrap-cicd apply /tmp/papers-bootstrap-cicd.tfplan
```

5. 출력된 GitHub 연결을 도쿄 리전 **Developer Tools → Connections**에서 열고 GitHub 앱 설치·저장소 승인을 완료한다. 연결이 `AVAILABLE`이 되기 전에는 빌드를 시작하지 않는다. 기존 연결이 있다면 동일 이름으로 중복 생성하지 말고 소유권을 확인해 Terraform으로 import한다.
6. 실행 코드 PR을 `main`에 반영한 뒤 [실행기 README](../../operations/codebuild/README.md)에 따라 전체 main SHA, `TF_ROOT`, 저장 plan ID를 지정해 실행한다. 프로젝트의 기본 `TF_ROOT=example`은 실수로 실행하는 것을 막으며 실제 작업에는 유효한 root가 필요하다.

## private EKS API에 연결하는 순서

처음에는 `vpc_config=null`로 VPC 외부에서 실행해 foundation을 준비한다. foundation 생성 후 Papers VPC·private subnet·CodeBuild 보안 그룹 ID를 `vpc_config`에 넣고, ENI 권한과 GitHub·Terraform 배포 사이트·AWS API로 나가는 네트워크 경로를 함께 준비한다. 이후 CodeBuild 프로젝트의 VPC 연결 변경을 Terraform으로 적용한다. 이 단계 전에는 private EKS API를 사용하는 cluster·platform 작업을 실행하지 않는다.

후속 EKS access entry와 Kubernetes RBAC가 CodeBuild 역할에 필요한 클러스터 접근 권한을 부여해야 한다. AWS 서비스 역할이 있다는 사실만으로 Kubernetes 접근 권한이 생기지 않는다.

## 근거와 검증 상태

CodeBuild 프로젝트의 연결 인증 블록은 [AWS provider 문서](https://registry.terraform.io/providers/hashicorp/aws/6.74.0/docs/resources/codebuild_project)를 따른다. GitHub 연결은 [Terraform으로 생성한 뒤 콘솔에서 승인을 완료](https://registry.terraform.io/providers/hashicorp/aws/6.74.0/docs/resources/codeconnections_connection)해야 한다. 연결 사용 권한은 [AWS CodeConnections IAM 안내](https://docs.aws.amazon.com/dtconsole/latest/userguide/security-iam.html)를 참고한다.

CodeBuild 프로젝트와 기본 실행 역할을 Terraform으로 생성했고 GitHub 연결은 승인되어 AVAILABLE이다. 리소스별 권한, VPC 네트워크, EKS 접근 연결과 실제 빌드 확인은 남아 있다.
