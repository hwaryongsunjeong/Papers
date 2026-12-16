# 초기 IAM 사용자 (`bootstrap-identity`)

> **한 줄 요약**: AWS 콘솔에 로그인해 인프라를 조회·운영하는 **팀원 IAM 계정 4개(`papers-user1`~`4`, 기본 `ReadOnlyAccess`)**를 관리하는 기반입니다. 서비스 앱 계정이 아니라 인프라 운영자 계정 전용입니다.

이 root의 목표는 `papers-user1`부터 `papers-user4`까지 네 사용자를 관리하고 모두 AWS 관리형 `ReadOnlyAccess` 정책에 연결하는 것이다. 기존 `papers-user`는 `papers-user1`로 이름을 변경하도록 선언한다. 기존 Terraform 주소 `aws_iam_user.papers_user`, `aws_iam_user_policy_attachment.read_only`를 유지하여 실제 state의 소유권을 이어간다. `papers-user2`~`papers-user4`는 `additional_users`와 `additional_read_only`가 이름별로 관리한다. 모든 사용자에 삭제 보호를 설정한다.

기존 state로 계획을 확인하고 네 사용자를 AWS에 생성했다. 기존 사용자는 이름을 직접 변경했으며 사용자 삭제는 없었다. 이름 변경에 따라 읽기 전용 정책 연결은 교체됐다. 이후 변경에서 사용자 교체·삭제가 나타나면 보호를 해제하거나 state를 초기화하지 말고 원인을 확인한다.

`versions.tf`와 `.terraform.lock.hcl`은 Terraform·provider 버전을 고정한다. `variables.tf`는 12자리 계정 ID를 확인하고 `providers.tf`는 `us-east-1` 리전 및 해당 계정으로 실행을 제한한다. `main.tf`는 사용자와 정책 연결만 관리한다.

## 기존 state 보존

현재 state는 S3의 `bootstrap-identity/terraform.tfstate`이며 기존 로컬 원본은 저장소 루트 기준 `.omx/terraform/bootstrap-identity/terraform.tfstate`에 보존한다. 이 파일은 기존 사용자의 소유권 정보이므로 삭제·덮어쓰기하거나 빈 state로 재생성하지 않는다. 로컬 원본은 접근 제한된 암호화 저장소에 보관한다. state와 저장 plan을 Git에 넣지 않는다.

네 사용자 모두 콘솔 로그인만 사용하며 액세스 키를 생성하지 않는다. Terraform은 콘솔 로그인 프로필을 관리하지 않는다. 사용자가 실제로 준비된 뒤 담당자가 IAM 콘솔에서 각 사용자의 콘솔 액세스를 활성화하고 초기 비밀번호를 직접 설정한다. 첫 로그인 시 변경을 설정한다면 계정의 비밀번호 정책에서 사용자가 자기 비밀번호를 변경할 수 있는지도 함께 확인한다. 비밀번호는 Terraform 설정·state·Git에 넣지 않는다.

## 같은 state로 실행

Terraform 1.17.3와 AWS 실행 자격 증명을 준비하고 S3 backend를 초기화한 뒤 plan을 확인한다. 기존 로컬 원본을 지정해 실행하지 않는다.

```bash
terraform -chdir=infra/terraform/bootstrap-identity init -reconfigure -lockfile=readonly \
  -backend-config='bucket=<state 버킷 이름>' \
  -backend-config='allowed_account_ids=["<계정 ID>"]'
TF_VAR_expected_account_id='<계정 ID>' terraform -chdir=infra/terraform/bootstrap-identity plan
```

사용자 교체·삭제가 보이면 보호를 해제하거나 state를 초기화하지 않고 원인을 확인한다. 다른 환경의 최초 준비 및 이관은 [bootstrap-storage 절차](../bootstrap-storage/README.md)를 참고한다.
