# Terraform state와 저장 plan 준비 (`bootstrap-storage`)

> **한 줄 요약**: 모든 Terraform이 공유하는 **원격 상태 저장소(`papers-tfstate-*` 버킷)**와 **검토용 저장 plan 저장소(`papers-tfplan-*` 버킷)**를 만드는 가장 바닥(1번) 기반입니다. EKS를 껐다 켜도 절대 지우지 않습니다.

이 root는 도쿄 리전의 Terraform 실행 저장소만 소유한다. 현재 state는 S3의 `bootstrap-storage/terraform.tfstate`에 있고, 기존 로컬 원본은 보존한다. 아래 최초 생성과 이관은 새 환경을 준비할 때 사용하는 절차다. AWS 리소스를 콘솔로 미리 만들지 않고 Terraform으로 준비한다. CodeBuild·실행 역할은 다른 실행 기반 구성에서 소유하며, 이 root의 출력 버킷 이름을 입력받는다. EKS 종료·재생성 시 이 root를 destroy하지 않는다.

## 파일과 의존성

| 파일 | 역할 |
|---|---|
| `versions.tf`, `.terraform.lock.hcl` | Terraform 1.17.3와 AWS provider 6.74.0 고정 |
| `variables.tf`, `providers.tf` | 12자리 계정 확인과 도쿄 리전 제한 |
| `main.tf` | state·plan 버킷, 암호화·버전 관리·공개 차단·TLS 강제 |
| `outputs.tf` | 후속 실행 기반에 전달할 버킷 이름 |
| `backend.tf` | 이 root의 원격 S3 backend; 예시 파일은 최초 이관용 |

버킷은 `papers-tfstate-<계정 ID>-prod`, `papers-tfplan-<계정 ID>-prod`다. state 버킷에는 만료 정책을 두지 않는다. plan 버킷은 현재 버전 15일, 비최신 버전 1일 후 만료하며 미완료 멀티파트 업로드는 1일 후 정리한다. S3 수명 주기 삭제는 즉시 실행을 보장하지 않는다. plan 이전 버전은 덮어쓴 시점에 따라 생성 후 15일 이전에 만료될 수 있다.

두 버킷은 삭제 보호를 설정하며 비어 있지 않은 버킷의 강제 삭제도 허용하지 않는다. 애플리케이션 백업·관측 데이터는 여기에 저장하지 않는다. S3 버전 관리는 Terraform state 복구용이며 클러스터의 주기적 자동 백업을 추가하지 않는다. 실행 역할별 IAM 권한은 후속 실행 기반에서 부여한다.

## 최초 준비 순서

아래 명령은 저장소 루트에서 Terraform 1.17.3와 AWS 실행 자격 증명을 준비한 담당자가 실행한다. 실제 AWS 생성은 검토한 plan을 적용하는 단계에서만 발생한다. 계정 ID는 `TF_VAR_expected_account_id` 환경변수로 제공한다. 비밀번호·액세스 키는 파일이나 명령에 직접 넣지 않는다.

```bash
set -euo pipefail
export PAPERS_REPO="$PWD"
export TF_VAR_expected_account_id='<대상 AWS 계정 ID>'
umask 077
mkdir -p "$PAPERS_REPO/.omx/terraform/bootstrap-storage"
terraform -chdir=infra/terraform/bootstrap-storage init -lockfile=readonly
terraform -chdir=infra/terraform/bootstrap-storage plan \
  -state="$PAPERS_REPO/.omx/terraform/bootstrap-storage/terraform.tfstate" \
  -out="$PAPERS_REPO/.omx/terraform/bootstrap-storage/create.tfplan"
```

plan의 대상 계정과 버킷 이름을 확인한 뒤 같은 plan을 적용한다.

```bash
set -euo pipefail
terraform -chdir=infra/terraform/bootstrap-storage apply \
  -state="$PAPERS_REPO/.omx/terraform/bootstrap-storage/terraform.tfstate" \
  "$PAPERS_REPO/.omx/terraform/bootstrap-storage/create.tfplan"
```

이미 local state가 있다면 동일 경로를 계속 사용한다. 빈 state로 다시 실행하거나 기존 버킷을 수동으로 재생성하지 않는다. 원격 이관 전까지 local state와 `.backup`을 접근 제한된 암호화 저장소에 별도로 보관한다. `.omx`와 plan은 Git에 넣지 않는다.

## 두 bootstrap root의 state 이관

버킷이 생성된 뒤 `bootstrap-storage`와 이미 존재하는 `bootstrap-identity`의 state를 각각 이관한다. 기존 `bootstrap-identity` state는 실제 `papers-user`를 관리하므로 삭제·초기화·덮어쓰기하지 않는다. 아래 절차는 원본을 복사한 격리 작업 디렉토리에서 수행한다. 동일 root의 실행을 모두 멈춘 뒤 root별로 한 번씩 진행한다.

```bash
set -euo pipefail
export PAPERS_BOOTSTRAP_ROOT=bootstrap-storage
# 위 작업이 끝난 뒤 bootstrap-identity로 바꿔 같은 절차를 반복한다.
export PAPERS_STATE_BUCKET="papers-tfstate-${TF_VAR_expected_account_id}-prod"
export PAPERS_MIGRATION_DIR="$(mktemp -d)"
chmod 700 "$PAPERS_MIGRATION_DIR"
cp "$PAPERS_REPO/infra/terraform/$PAPERS_BOOTSTRAP_ROOT/"*.tf "$PAPERS_MIGRATION_DIR/"
cp "$PAPERS_REPO/infra/terraform/$PAPERS_BOOTSTRAP_ROOT/.terraform.lock.hcl" "$PAPERS_MIGRATION_DIR/"
cp "$PAPERS_REPO/.omx/terraform/$PAPERS_BOOTSTRAP_ROOT/terraform.tfstate" "$PAPERS_MIGRATION_DIR/terraform.tfstate"
terraform -chdir="$PAPERS_MIGRATION_DIR" init -lockfile=readonly
cp "$PAPERS_REPO/infra/terraform/$PAPERS_BOOTSTRAP_ROOT/remote-backend.tf.example" "$PAPERS_MIGRATION_DIR/backend.tf"
terraform -chdir="$PAPERS_MIGRATION_DIR" init -migrate-state -lockfile=readonly \
  -backend-config="bucket=$PAPERS_STATE_BUCKET" \
  -backend-config="allowed_account_ids=[\"$TF_VAR_expected_account_id\"]"
terraform -chdir="$PAPERS_MIGRATION_DIR" plan
```

이관 확인에 응답하기 전 목적지 key가 해당 root인지 확인한다. 대상에 기존 state가 있다면 이관을 멈추고 어느 state가 최신인지 확인한다. `-force-copy`를 사용하지 않는다. 이관 뒤 plan에 새 IAM 사용자·버킷 생성이나 삭제가 보이면 적용하지 않고 state 경로와 소유권을 확인한다.

이 환경에서는 두 root의 backend 설정을 `backend.tf`로 활성화했다. 다른 환경에서는 이관 후 각 예시를 활성화한다. 이후 실행은 해당 root에서 같은 bucket·계정 확인 옵션으로 `init`하고, local `-state` 옵션을 제거한다. 원격 state의 리소스와 기존 state의 lineage·serial 및 버킷 버전을 확인할 때까지 원본 local state를 유지하고, 이후에도 접근 제한된 암호화 보관본을 유지한다. 격리 디렉토리에는 state와 provider 캐시가 있으므로 민감 파일로 취급한다.

후속 root는 같은 state 버킷에서 `foundation/terraform.tfstate`, `cluster/terraform.tfstate`, `platform/terraform.tfstate`를 사용한다. plan은 별도 plan 버킷의 `<root>/<실행 ID>.tfplan`에 저장한다. CodeBuild가 backend를 초기화하려면 해당 state와 `.tflock` 객체 권한이 먼저 준비되어야 한다.
