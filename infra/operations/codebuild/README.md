# CodeBuild Terraform 실행기

이 디렉터리는 `main`의 검토된 소스로 Terraform plan을 만들고, 사람이 고른 저장 plan을 적용하는 실행 코드다. AWS 리소스 정의는 `infra/terraform/`에 두며, 이 실행기는 리소스 생성용 AWS CLI 호출을 대신 작성하지 않는다.

## 파일과 실행 관계

각 CodeBuild 프로젝트가 자기 전용 buildspec을 직접 참조한다.

```text
papers-terraform-plan    → buildspec-plan.yml    → common.sh(검증·init) → plan 저장(S3 plan 버킷)
papers-terraform-apply   → buildspec-apply.yml   → common.sh(검증·init) → saved-plan.py 검증 → 저장 plan 적용
papers-terraform-destroy → buildspec-destroy.yml → common.sh(검증·init) → platform/cluster 삭제
```

- `common.sh`: 계정·도쿄 리전·현재 `main` HEAD SHA 검증, Terraform `1.17.3` 다운로드·SHA256 검증, 고정 경로(`/tmp/papers-terraform-execution`) 소스 복사 및 `terraform init -lockfile=readonly`를 담당한다.
- `saved-plan.py`: S3 다운로드 응답에 담긴 메타데이터와 실제 plan 파일 SHA256 해시를 대조하고 객체 버전을 출력한다.
- 실행 로그와 실패 진단은 각 프로젝트의 CloudWatch Logs(`/papers/codebuild/terraform-{plan,apply,destroy}`)에서 확인한다.

## 프로젝트별 환경변수

| 프로젝트 | buildspec | 환경변수 |
|---|---|---|
| `papers-terraform-plan` | `buildspec-plan.yml` | `EXPECTED_ACCOUNT_ID`, `STATE_BUCKET`, `PLAN_BUCKET`, `TF_ROOT` |
| `papers-terraform-apply` | `buildspec-apply.yml` | `EXPECTED_ACCOUNT_ID`, `STATE_BUCKET`, `PLAN_BUCKET`, `TF_ROOT`, `PLAN_KEY` |
| `papers-terraform-destroy` | `buildspec-destroy.yml` | `EXPECTED_ACCOUNT_ID`, `STATE_BUCKET`, `TF_ROOT`, `IS_DESTROY` (`true`일 때만 `platform`/`cluster` 허용) |

## 콘솔에서 수동으로 재현하는 순서

1. PR을 통해 변경을 `main`에 반영하고 전체 커밋 SHA를 기록한다.
2. 도쿄 리전의 CodeBuild에서 `papers-terraform-plan`을 연다. 소스 버전을 기록한 SHA로 지정하고 `TF_ROOT`를 선택한다. 계정·버킷 등 고정 변수는 덮어쓰지 않는다.
3. CloudWatch Logs의 Terraform 변경 목록을 검토하고 마지막 줄의 `commit`, `root`, `PLAN_KEY`, `plan_version`, `plan_sha256`, `s3_key`를 기록한다.
4. 같은 소스 SHA로 `papers-terraform-apply`를 시작한다. 같은 `TF_ROOT`와 앞에서 기록한 `PLAN_KEY`를 입력한다. 실행기는 `TF_ROOT/PLAN_KEY`의 저장 plan만 검증해 그대로 적용하며 재계획하지 않는다.
5. plan 후 `main`이 바뀌었다면 예전 SHA 적용은 거부된다. 새 `main`으로 plan부터 다시 진행한다.

## 저장 plan과 실패 처리

- plan/apply는 Terraform `1.17.3`, `linux_amd64`, `/tmp/papers-terraform-execution`의 동일한 경로를 사용한다. 버전을 바꾸면 `common.sh`의 다운로드 해시와 각 root의 `versions.tf`를 함께 갱신한다.
- 초기화는 `-lockfile=readonly`를 사용한다. `TF_CLI_ARGS*`, 별도 CLI 설정·플러그인 캐시 입력을 제거하고 workspace는 `default`만 허용한다.
- plan은 `TF_ROOT/실행UUID.tfplan`에 AES256으로 저장하며 같은 key 덮어쓰기를 거부한다.
- apply는 한 번의 S3 GET에서 본문과 메타데이터를 함께 받고, 소스 SHA·root·계정·state 버킷·plan 생성 빌드·Terraform 버전·플랫폼·SHA256을 대조한다.
- backend 잠금 문제가 생기면 강제로 해제하지 말고 진행 중인 작업과 CloudWatch Logs부터 확인한다.
- plan·state·로그에는 민감한 값이 포함될 수 있으므로 외부에 게시하지 않는다.
