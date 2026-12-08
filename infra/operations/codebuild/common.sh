#!/usr/bin/env bash
# plan / apply / destroy buildspec이 공통으로 호출하는 검증·Terraform 초기화 함수다.
set -euo pipefail
umask 077

export TERRAFORM_VERSION=1.17.3
export TERRAFORM_PLATFORM=linux_amd64
readonly TERRAFORM_SHA256=c020da3e2b9e6ab1484119034bfe4233aa2b1669fc10e2455edded020ccd0510
readonly EXPECTED_REGION=ap-northeast-1

fail() {
  echo "$1" >&2
  exit 1
}

validate_common() {
  local expected_project="$1"
  : "${CODEBUILD_RESOLVED_SOURCE_VERSION:?}" "${CODEBUILD_SRC_DIR:?}"
  : "${TF_ROOT:?}" "${EXPECTED_ACCOUNT_ID:?}" "${STATE_BUCKET:?}" "${CODEBUILD_BUILD_ID:?}"

  [[ "${CODEBUILD_BUILD_ID%%:*}" == "$expected_project" ]] || fail "Unexpected CodeBuild project: ${CODEBUILD_BUILD_ID%%:*}"
  [[ "$CODEBUILD_BUILD_ID" =~ ^[a-zA-Z0-9_-]+:[0-9a-f-]{36}$ ]] || fail "Invalid build ID"
  [[ "$CODEBUILD_RESOLVED_SOURCE_VERSION" =~ ^[0-9a-f]{40}$ ]] || fail "Invalid commit SHA"
  [[ "$EXPECTED_ACCOUNT_ID" =~ ^[0-9]{12}$ ]] || fail "Invalid account ID"
  [[ "${AWS_REGION:-$EXPECTED_REGION}" == "$EXPECTED_REGION" ]] || fail "Unexpected AWS_REGION"
  [[ "${AWS_DEFAULT_REGION:-$EXPECTED_REGION}" == "$EXPECTED_REGION" ]] || fail "Unexpected AWS_DEFAULT_REGION"
  export AWS_REGION="$EXPECTED_REGION" AWS_DEFAULT_REGION="$EXPECTED_REGION"
  export APPROVED_COMMIT="$CODEBUILD_RESOLVED_SOURCE_VERSION"

  [[ -d "$CODEBUILD_SRC_DIR/infra/terraform/$TF_ROOT" ]] || fail "Terraform root missing: $TF_ROOT"

  local remote_head
  remote_head=$(git ls-remote https://github.com/hwaryongsunjeong/Papers.git refs/heads/main)
  [[ "${remote_head%%[[:space:]]*}" == "$APPROVED_COMMIT" ]] || fail "Commit is not the current main head"

  export AWS_IGNORE_CONFIGURED_ENDPOINT_URLS=true
  [[ "$(aws sts get-caller-identity --query Account --output text)" == "$EXPECTED_ACCOUNT_ID" ]] || fail "Account mismatch"

  [[ "${TF_WORKSPACE:-default}" == default ]] || fail "Unexpected Terraform workspace"
  for variable in ${!TF_CLI_ARGS@}; do unset "$variable"; done
  unset TF_CLI_CONFIG_FILE TF_PLUGIN_CACHE_DIR
  export TF_WORKSPACE=default
}

prepare_and_init_terraform() {
  export WORK_DIR
  WORK_DIR=$(mktemp -d)
  export EXECUTION_DIR=/tmp/papers-terraform-execution
  mkdir -p "$EXECUTION_DIR/source"

  export TF_IN_AUTOMATION=1 TF_INPUT=0
  export TF_VAR_expected_account_id="$EXPECTED_ACCOUNT_ID"
  export TF_DATA_DIR="$EXECUTION_DIR/data"
  export TF_ROOT_DIR="$EXECUTION_DIR/source/infra/terraform/$TF_ROOT"

  curl --fail --silent --show-error --location \
    "https://releases.hashicorp.com/terraform/$TERRAFORM_VERSION/terraform_${TERRAFORM_VERSION}_${TERRAFORM_PLATFORM}.zip" \
    --output "$WORK_DIR/terraform.zip"
  echo "$TERRAFORM_SHA256  $WORK_DIR/terraform.zip" | sha256sum --check >/dev/null
  unzip -q "$WORK_DIR/terraform.zip" -d "$WORK_DIR/bin"
  export TERRAFORM_BIN="$WORK_DIR/bin/terraform"

  # plan과 apply가 동일한 절대 경로에서 실행되도록 소스를 고정 경로로 복사한다.
  tar -C "$CODEBUILD_SRC_DIR" --exclude='./.git' -cf - . | tar -C "$EXECUTION_DIR/source" -xf -

  "$TERRAFORM_BIN" -chdir="$TF_ROOT_DIR" init -no-color -lockfile=readonly \
    -backend-config="bucket=$STATE_BUCKET" \
    -backend-config="allowed_account_ids=[\"$EXPECTED_ACCOUNT_ID\"]"
}
