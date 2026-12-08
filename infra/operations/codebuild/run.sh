#!/usr/bin/env bash
# CodeBuild 전용 실행기. 프로젝트의 고정 설정과 main 소스로만 실행한다.
set -euo pipefail
umask 077

readonly TERRAFORM_VERSION=1.17.2
readonly TERRAFORM_PLATFORM=linux_amd64
export TERRAFORM_VERSION TERRAFORM_PLATFORM
readonly EXPECTED_REGION=ap-northeast-1

fail() {
  echo "$1" >&2
  exit 1
}

validate_request() {
  : "${CODEBUILD_RESOLVED_SOURCE_VERSION:?}" "${CODEBUILD_SRC_DIR:?}"
  : "${TF_ROOT:?}" "${EXPECTED_ACCOUNT_ID:?}" "${STATE_BUCKET:?}"
  : "${PLAN_BUCKET:?}" "${CODEBUILD_BUILD_ID:?}"
  APPROVED_COMMIT="$CODEBUILD_RESOLVED_SOURCE_VERSION"
  [[ "$APPROVED_COMMIT" =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid commit'
  [[ "$EXPECTED_ACCOUNT_ID" =~ ^[0-9]{12}$ ]] || fail 'Invalid account'
  [[ "$STATE_BUCKET" != "$PLAN_BUCKET" ]] || fail 'Plan and state buckets must differ'
  [[ "$CODEBUILD_BUILD_ID" =~ ^[a-zA-Z0-9_-]+:[0-9a-f-]{36}$ ]] || fail 'Invalid build ID'
  # 프로젝트 이름으로 작업을 정하고, apply에는 저장된 plan 파일명만 허용한다.
  case "$TF_ROOT" in foundation|cluster|platform|execution-check) ;; *) echo 'Invalid Terraform root' >&2; exit 1 ;; esac
  # 실행 확인 root는 plan/apply만 사용하며 복구·삭제 경로와 섞지 않는다.
  if [[ "$TF_ROOT" == execution-check ]]; then
    [[ "${CODEBUILD_BUILD_ID%%:*}" != papers-terraform-destroy ]] || fail 'Execution check does not support destroy'
    [[ "${IS_DESTROY:-false}" == false &&
       "${BACKUP_ONLY:-false}" == false &&
       "${CLEANUP_VOLUMES:-false}" == false &&
       "${VERIFY_START:-false}" == false ]] || fail 'Execution check does not support recovery flags'
  fi
  case "${CODEBUILD_BUILD_ID%%:*}" in
    papers-terraform-plan)
      action=plan
      ;;
    papers-terraform-apply)
      if [[ "${VERIFY_START:-false}" == true ]]; then
        action=verify
        [[ "$TF_ROOT" == platform ]] || fail 'Start verification requires platform root'
      else
        action=apply
        : "${PLAN_KEY:?}"
        [[ "$PLAN_KEY" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.tfplan)?$ ]] || fail 'Invalid plan filename'
        export PLAN_KEY="${PLAN_KEY%.tfplan}.tfplan"
      fi
      ;;
    papers-terraform-destroy)
      if [[ "${CLEANUP_VOLUMES:-false}" == true ]]; then
        action=cleanup
        [[ "$TF_ROOT" == cluster && "${IS_DESTROY:-false}" == true ]] || fail 'Cleanup requires cluster root and IS_DESTROY=true'
      elif [[ "${BACKUP_ONLY:-false}" == true ]]; then
        action=backup
        [[ "$TF_ROOT" == cluster ]] || fail 'Backup requires the cluster root'
      else
        action=destroy
        [[ "${IS_DESTROY:-false}" == true ]] || fail 'Destroy requires IS_DESTROY=true'
        [[ "$TF_ROOT" == cluster || "$TF_ROOT" == platform ]] || fail 'Destroy is limited to platform and cluster roots'
      fi
      ;;
    *) echo 'Unexpected CodeBuild project' >&2; exit 1 ;;
  esac
}

validate_source_and_identity() {
  # AWS CLI의 리전 우선순위와 무관하게 도쿄 외 리전은 거부한다.
  [[ "${AWS_REGION:-$EXPECTED_REGION}" == "$EXPECTED_REGION" ]] || fail 'Unexpected AWS_REGION'
  [[ "${AWS_DEFAULT_REGION:-$EXPECTED_REGION}" == "$EXPECTED_REGION" ]] || fail 'Unexpected AWS_DEFAULT_REGION'
  export AWS_REGION="$EXPECTED_REGION" AWS_DEFAULT_REGION="$EXPECTED_REGION"
  repo_dir="$CODEBUILD_SRC_DIR"
  [[ -d "$repo_dir/infra/terraform/$TF_ROOT" ]] || fail 'Terraform root missing'
  remote_head=$(git ls-remote https://github.com/hwaryongsunjeong/Papers.git refs/heads/main)
  [[ "${remote_head%%[[:space:]]*}" == "$APPROVED_COMMIT" ]] || fail 'Commit is not the current main head'
  export AWS_IGNORE_CONFIGURED_ENDPOINT_URLS=true
  [[ "$(aws sts get-caller-identity --query Account --output text)" == "$EXPECTED_ACCOUNT_ID" ]] || fail 'Account mismatch'
  [[ "${TF_WORKSPACE:-default}" == default ]] || fail 'Unexpected Terraform workspace'
  for variable in ${!TF_CLI_ARGS@}; do unset "$variable"; done
  unset TF_CLI_CONFIG_FILE TF_PLUGIN_CACHE_DIR
  export TF_WORKSPACE=default
}

run_recovery_action() {
  if [[ "$action" == cleanup ]]; then
    python3 "$repo_dir/infra/operations/codebuild/ebs_cleanup.py"
    exit 0
  fi

  if [[ "$action" == backup || "$action" == verify ]]; then
    kubectl_dir=$(mktemp -d)
    curl --fail --silent --show-error --location https://s3.us-west-2.amazonaws.com/amazon-eks/1.36.2/2026-07-05/bin/linux/amd64/kubectl --output "$kubectl_dir/kubectl"
    echo "485546d8b76a97f01f63c36716b6412a87a89c6eed3d4495041660ff6b6b62d4  $kubectl_dir/kubectl" | sha256sum --check >/dev/null
    chmod +x "$kubectl_dir/kubectl"
    export PATH="$kubectl_dir:$PATH"
    if [[ "$action" == backup ]]; then
      python3 "$repo_dir/infra/operations/codebuild/velero-backup.py"
    else
      python3 "$repo_dir/infra/operations/codebuild/verify-start.py"
    fi
    exit 0
  fi
}

prepare_terraform() {
  work_dir=$(mktemp -d)
  execution_dir=/tmp/papers-terraform-execution
  mkdir "$execution_dir"
  export TF_IN_AUTOMATION=1 TF_INPUT=0
  export TF_VAR_expected_account_id="$EXPECTED_ACCOUNT_ID"
  export TF_DATA_DIR="$execution_dir/data"
  root="$execution_dir/source/infra/terraform/$TF_ROOT"
  curl --fail --silent --show-error --location \
    "https://releases.hashicorp.com/terraform/$TERRAFORM_VERSION/terraform_${TERRAFORM_VERSION}_${TERRAFORM_PLATFORM}.zip" \
    --output "$work_dir/terraform.zip"
  echo "e6f16b2f0b137ee5729caa8c4e79a3bae4ee261acd198a1fcfa8584a6296605b  $work_dir/terraform.zip" | sha256sum --check >/dev/null
  unzip -q "$work_dir/terraform.zip" -d "$work_dir/bin"
  terraform="$work_dir/bin/terraform"
}

save_failure() {
  local stage="$1" key="plan-diagnostics/$TF_ROOT/${CODEBUILD_BUILD_ID##*:}/$1.log" version
  cat "$work_dir/$stage.log" >&2
  if version=$(aws s3api put-object --expected-bucket-owner "$EXPECTED_ACCOUNT_ID" \
    --bucket "$STATE_BUCKET" --key "$key" --body "$work_dir/$stage.log" \
    --server-side-encryption AES256 \
    --metadata "commit=$APPROVED_COMMIT,root=$TF_ROOT" \
    --query VersionId --output text); then
    if [[ -n "$version" && "$version" != None && "$version" != null ]]; then
      printf 'Terraform %s failed; diagnostic_key=%s version=%s\n' "$stage" "$key" "$version" >&2
    else
      printf 'Terraform %s failed; diagnostic version missing\n' "$stage" >&2
    fi
  else
    printf 'Terraform %s failed; diagnostic upload failed\n' "$stage" >&2
  fi
  exit 1
}

download_saved_plan() {
  if [[ "$action" == apply ]]; then
    plan_key="$TF_ROOT/$PLAN_KEY"
    # GET 응답의 VersionId·Metadata가 바로 이 본문을 가리키도록 한 번에 받는다.
    aws s3api get-object --expected-bucket-owner "$EXPECTED_ACCOUNT_ID" \
      --bucket "$PLAN_BUCKET" --key "$plan_key" \
      "$execution_dir/plan.tfplan" >"$work_dir/download.json"
    plan_version=$(python3 "$repo_dir/infra/operations/codebuild/saved-plan.py" \
      "$work_dir/download.json" "$execution_dir/plan.tfplan")
  fi
}

initialize_terraform() {
  mkdir "$execution_dir/source"
  tar -C "$repo_dir" --exclude='./.git' -cf - . | tar -C "$execution_dir/source" -xf -
  # 백엔드의 S3 lockfile 설정을 그대로 사용하며 잠금을 해제하는 인자는 받지 않는다.
  "$terraform" -chdir="$root" init -no-color -lockfile=readonly \
    -backend-config="bucket=$STATE_BUCKET" \
    -backend-config="allowed_account_ids=[\"$EXPECTED_ACCOUNT_ID\"]" \
    >"$work_dir/init.log" 2>&1 || save_failure init
}

destroy_resources() {
  "$terraform" -chdir="$root" plan -destroy -no-color -out="$execution_dir/destroy.tfplan" >"$work_dir/plan.log" 2>&1 || save_failure plan
  "$terraform" -chdir="$root" show -no-color "$execution_dir/destroy.tfplan" >"$work_dir/show.log" 2>&1 || save_failure show
  cat "$work_dir/show.log"
  "$terraform" -chdir="$root" apply -no-color "$execution_dir/destroy.tfplan" >"$work_dir/apply.log" 2>&1 || save_failure apply
  cat "$work_dir/apply.log"
  printf 'destroy_succeeded commit=%s root=%s\n' "$APPROVED_COMMIT" "$TF_ROOT"
}

apply_saved_plan() {
  "$terraform" -chdir="$root" apply -no-color "$execution_dir/plan.tfplan" >"$work_dir/apply.log" 2>&1 || save_failure apply
  cat "$work_dir/apply.log"
  key="plan-diagnostics/$TF_ROOT/${CODEBUILD_BUILD_ID##*:}/apply.log"
  version=$(aws s3api put-object --expected-bucket-owner "$EXPECTED_ACCOUNT_ID" \
    --bucket "$STATE_BUCKET" --key "$key" --body "$work_dir/apply.log" \
    --server-side-encryption AES256 \
    --metadata "commit=$APPROVED_COMMIT,root=$TF_ROOT" \
    --query VersionId --output text)
  [[ -n "$version" && "$version" != None && "$version" != null ]] || fail 'Apply log version missing; check state before retrying'
  printf 'apply_succeeded commit=%s root=%s PLAN_KEY=%s plan_version=%s diagnostic_key=%s version=%s\n' "$APPROVED_COMMIT" "$TF_ROOT" "$PLAN_KEY" "$plan_version" "$key" "$version"
}

create_saved_plan() {
  "$terraform" -chdir="$root" plan -no-color -out="$execution_dir/plan.tfplan" >"$work_dir/plan.log" 2>&1 || save_failure plan
  "$terraform" -chdir="$root" show -no-color "$execution_dir/plan.tfplan" >"$work_dir/plan.txt" 2>"$work_dir/show.log" || save_failure show
  cat "$work_dir/plan.txt"
  plan_sha=$(sha256sum "$execution_dir/plan.tfplan" | cut -d ' ' -f 1)
  plan_key="$TF_ROOT/${CODEBUILD_BUILD_ID##*:}.tfplan"
  metadata="sha256=$plan_sha,commit=$APPROVED_COMMIT,root=$TF_ROOT"
  metadata+=",account=$EXPECTED_ACCOUNT_ID,state-bucket=$STATE_BUCKET"
  metadata+=",plan-build-id=$CODEBUILD_BUILD_ID"
  metadata+=",terraform=$TERRAFORM_VERSION,platform=$TERRAFORM_PLATFORM"
  version=$(aws s3api put-object --expected-bucket-owner "$EXPECTED_ACCOUNT_ID" \
    --bucket "$PLAN_BUCKET" --key "$plan_key" --if-none-match '*' \
    --body "$execution_dir/plan.tfplan" --server-side-encryption AES256 \
    --metadata "$metadata" --query VersionId --output text)
  [[ -n "$version" && "$version" != None && "$version" != null ]] || fail 'Plan version missing'
  printf 'commit=%s root=%s PLAN_KEY=%s plan_version=%s plan_sha256=%s s3_key=%s\n' "$APPROVED_COMMIT" "$TF_ROOT" "${CODEBUILD_BUILD_ID##*:}.tfplan" "$version" "$plan_sha" "$plan_key"
}

# plan/apply는 동일한 절대 경로와 provider lockfile을 사용한다.
validate_request
validate_source_and_identity
run_recovery_action
prepare_terraform
download_saved_plan
initialize_terraform

case "$action" in
  plan) create_saved_plan ;;
  apply) apply_saved_plan ;;
  destroy) destroy_resources ;;
esac
