# 새 AWS 실행 기반

이 문서는 새 `papers` 환경의 Terraform 실행 기반과 코드 의존성을 설명한다. 대상은 AWS N. Virginia(`us-east-1`) 리전이며(state·plan 버킷은 `ap-northeast-1`), 이전 `paperbird` 환경은 삭제됐다. 실제 복구 자동화와 애플리케이션 배포는 후속 단계다.

## 구성 순서와 관계

1. [bootstrap-storage](../terraform/bootstrap-storage/README.md)는 state와 저장 plan에 각각 별도 S3 버킷을 만든다. 두 버킷은 클러스터 종료 시에도 유지한다.
2. [bootstrap-identity](../terraform/bootstrap-identity/README.md)는 운영자 네 명과 AWS 읽기 전용 정책 연결을 관리한다. 콘솔 초기 비밀번호는 담당자가 직접 설정한다.
3. [bootstrap-cicd](../terraform/bootstrap-cicd/README.md)는 GitHub 연결, CodeBuild plan·apply·destroy 프로젝트, 각각의 IAM 역할과 로그 그룹을 만든다. 이 root의 state는 S3의 `bootstrap-cicd/terraform.tfstate`에 보관한다.
4. [CodeBuild 실행기](../operations/codebuild/README.md)는 `main`의 소스를 확인해 Terraform plan을 저장한다. apply는 지정된 plan의 메타데이터와 해시를 확인한 후 실행한다. 실행 확인은 별도 `execution-check` root로 수행한다. AWS 리소스 생성·변경에는 리소스별 IAM 정책이 추가로 필요하다.
5. `foundation`의 웹 ECR과 GitHub OIDC는 다른 foundation 자원을 제외하고 우선 생성했다. `foundation`은 이후 VPC·ECR·클러스터 IAM 등 유지할 기반을 소유한다. EKS와 플랫폼은 별도 `cluster`, `platform` root가 소유한다. 현재 기존 코드는 목표 아키텍처에 맞는지 후속 검토가 필요하다.

## 운영자 접근

`papers-user1`~`papers-user4`의 AWS 기본 권한은 `ReadOnlyAccess`다. foundation의 EKS 조회 역할은 네 사용자의 ARN을 신뢰 정책에 직접 지정한다. 사용자에게 별도 역할 전환 정책은 붙이지 않는다. 클러스터의 모든 리소스와 Secret을 조회할 수 있지만 변경할 수는 없다. `papers-user1`은 별도의 EKS 관리자 역할로도 전환할 수 있다. 해당 역할에는 계정 전체 관리자 권한이 없으며 MFA 조건은 설정하지 않는다. Kubernetes 접근 설정은 EKS와 Argo CD가 실제로 배포된 뒤 사용할 수 있다.

## 현재 적용 상태와 남은 일

- state·plan S3 버킷, 네 IAM 사용자, CodeBuild 세 프로젝트·실행 역할과 웹 ECR·GitHub OIDC를 Terraform으로 생성했다.
- GitHub 앱 승인 후 연결이 `AVAILABLE` 상태인 것을 확인했다.
- CodeBuild에는 실행 확인용 state 접근을 적용했다. AWS 리소스별 조회·변경 권한은 아직 부여하지 않아 기본 역할만으로 foundation을 생성할 수 없다.
- 초기 IAM과 저장소 state를 각각 S3의 `bootstrap-identity/terraform.tfstate`, `bootstrap-storage/terraform.tfstate`에 복사했다. 기존 로컬 원본도 보존한다. 이관 후 리소스 내용은 같고 원격 lineage·serial은 새 값으로 바뀌었다. 두 root의 원격 state로 실행한 plan은 변경 없음이었다. 로컬 state를 다시 사용하거나 덮어쓰지 않는다.
- `main`의 `execution-check`를 CodeBuild로 plan·apply했고, 같은 설정의 다음 plan은 변경 없음이었다. 이 확인은 별도 S3 state를 사용하며 AWS 업무 리소스를 만들지 않는다. 웹 이미지 게시 경로는 웹 검사 통과 및 게시 확인이 남아 있다.
- EKS 관리자 역할과 조회 권한은 코드에 반영했으며 클러스터 생성·접근 검증은 아직 하지 않았다.

각 root의 README에 Terraform 실행 명령, 입력과 순서를 정리했다. state·plan 파일에는 민감한 정보가 포함될 수 있으므로 Git에 추가하지 않는다.

## 웹 ECR 선행 적용

1단계에서는 foundation 전체가 아니라 `aws_iam_role_policy.github_web_ecr_push`와 그 의존성만 `-target`으로 계획해 웹 ECR·OIDC 공급자·게시 역할·정책 네 개를 생성했다. foundation state는 S3에 유지한다. `-target`은 이번 선행 적용을 위한 예외이며, 나머지 foundation을 작업할 때는 대상 제한 없는 전체 plan으로 차이를 다시 확인해야 한다.
