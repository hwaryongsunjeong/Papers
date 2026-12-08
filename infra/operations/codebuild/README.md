# CodeBuild Terraform 실행기

이 디렉터리는 `main`의 검토된 소스로 Terraform plan을 만들고, 사람이 고른 저장 plan을 적용하는 실행 코드다. AWS 리소스 정의는 `infra/terraform/`에 두며, 이 실행기는 리소스 생성용 AWS CLI 호출을 대신 작성하지 않는다.

## 파일과 실행 관계

```text
CodeBuild 프로젝트
  └─ buildspec.yml
       └─ run.sh
            ├─ 입력·main SHA·AWS 계정·도쿄 리전 검증
            ├─ Terraform 설치와 provider 초기화
            ├─ plan → S3 plan 버킷에 저장
            └─ apply → saved-plan.py 검증 → 저장 plan 적용
```

`buildspec.yml`은 Bash 진입점만 지정한다. `run.sh`의 마지막 호출 목록과 `case`에서 실행 순서를 볼 수 있다. `saved-plan.py`는 S3 다운로드 응답에 담긴 메타데이터와 실제 plan 파일 해시를 확인하고 객체 버전을 출력한다.

복구 작업은 같은 실행기에서 기존 `velero-backup.py`, `verify-start.py`, `ebs_cleanup.py`로 연결된다. 이 연결을 보존한 것이며, 기존 복구 코드가 v8 복구 설계를 모두 구현했다는 의미는 아니다. 복구 자동화는 별도 단계에서 다시 작성한다.

## 선행 조건

- Terraform으로 state 버킷, 별도의 plan 버킷, CodeBuild 프로젝트·서비스 역할·로그 그룹이 준비되어 있어야 한다. 두 버킷 모두 버전 관리와 접근 제한이 필요하다.
- CodeBuild는 Linux AMD64 환경에서 Bash, Python 3, AWS CLI, Git, curl, unzip, tar, sha256sum을 제공해야 한다.
- CodeBuild 소스는 이 저장소이며 buildspec 경로는 `infra/operations/codebuild/buildspec.yml`이다. 소스 버전은 실행할 `main` 커밋의 전체 SHA로 지정한다.
- 각 Terraform root에는 provider lockfile과 S3 backend 설정이 있어야 한다. S3 state 잠금은 backend가 설정하고, 실행기는 잠금을 끄는 인자를 전달하지 않는다.
- 프로젝트의 고정 환경 변수와 IAM 권한은 Terraform에서 관리한다. 실행 권한을 가진 사람만 빌드를 시작할 수 있게 제한한다. 실행기의 환경 변수 검사는 IAM 권한 분리를 대체하지 않는다.

## 입력과 작업 선택

| 입력 | 값·소유자 |
|---|---|
| `EXPECTED_ACCOUNT_ID` | 프로젝트에 고정한 12자리 AWS 계정 |
| `STATE_BUCKET`, `PLAN_BUCKET` | 프로젝트에 고정한 서로 다른 버킷 |
| `AWS_REGION`, `AWS_DEFAULT_REGION` | `ap-northeast-1`. 다른 값이면 종료 |
| `TF_ROOT` | `foundation`, `cluster`, `platform`, `execution-check` 중 선택 |
| `CODEBUILD_RESOLVED_SOURCE_VERSION` | CodeBuild가 제공한 소스 SHA. 현재 원격 `main` SHA와 같아야 함 |
| `CODEBUILD_BUILD_ID` | CodeBuild가 제공한 프로젝트 이름과 실행 UUID |
| `PLAN_KEY` | apply에만 필요. plan 로그의 UUID 또는 `UUID.tfplan` |

작업은 임의의 `ACTION` 입력이 아니라 프로젝트 이름으로 결정한다.

| 프로젝트 | 기본 동작 | 기존 복구 경로 |
|---|---|---|
| `papers-terraform-plan` | 선택한 root의 plan 저장 | 없음 |
| `papers-terraform-apply` | 선택한 저장 plan 적용 | `VERIFY_START=true`이면 `platform` 기동 확인 |
| `papers-terraform-destroy` | `IS_DESTROY=true`일 때 `platform` 또는 `cluster` 삭제 | `BACKUP_ONLY=true`이면 `cluster` 백업. `CLEANUP_VOLUMES=true`와 `IS_DESTROY=true`이면 `cluster` 원본 볼륨 정리 |

복구 플래그는 기본값 `false`이며, 위 표의 예외 경로는 기존 복구 오케스트레이터용이다. 일반 plan/apply를 시작할 때 이 플래그를 추가하지 않는다.

## 콘솔에서 수동으로 재현하는 순서

1. PR을 통해 변경을 `main`에 반영하고 전체 커밋 SHA를 기록한다.
2. 도쿄 리전의 CodeBuild에서 `papers-terraform-plan`을 연다. 새 빌드의 소스 버전을 기록한 SHA로 지정하고 `TF_ROOT`를 선택한다. 계정·버킷 등 고정 변수는 덮어쓰지 않는다.
3. 빌드 로그의 Terraform 변경 목록을 확인한다. 마지막 줄의 `commit`, `root`, `PLAN_KEY`, `plan_version`, `plan_sha256`, `s3_key`를 기록한다. 상태를 변경하는 apply 전에 생성·수정·삭제 대상을 검토한다.
4. 같은 소스 SHA로 `papers-terraform-apply`를 시작한다. 같은 `TF_ROOT`와 앞에서 기록한 `PLAN_KEY`를 입력한다. 실행기는 `TF_ROOT/PLAN_KEY`에 있는 파일만 받으며 재계획하지 않는다.
5. 성공 로그의 `apply_succeeded`, `plan_version`, 진단 로그의 S3 key·버전을 기록한다. plan 후 `main`이 바뀌었다면 예전 SHA 적용은 거부된다. 새 `main`으로 plan부터 다시 진행한다.

이 단계들은 AWS 변경을 실제로 실행한다. 로컬에서 CodeBuild 환경 변수를 흉내 내어 `run.sh`를 호출하는 방식 대신, 필요한 IAM 역할과 고정 환경이 있는 CodeBuild에서 실행한다. 실행 경로를 먼저 [execution-check](../../terraform/execution-check/README.md)로 확인한다. 이후 `foundation`을 준비하고 `cluster`, `platform`의 선행 리소스를 확인한다.

## 저장 plan과 실패 처리

- plan/apply는 Terraform `1.17.2`, `linux_amd64`, `/tmp/papers-terraform-execution`의 동일한 경로를 사용한다. 버전을 바꾸면 다운로드 해시와 새 plan도 함께 준비해야 한다.
- 초기화는 `-lockfile=readonly`를 사용한다. `TF_CLI_ARGS*`, 별도 CLI 설정·플러그인 캐시 입력을 제거하고 workspace는 `default`만 허용한다.
- plan은 `TF_ROOT/실행UUID.tfplan`에 AES256으로 저장하며 같은 key 덮어쓰기를 거부한다. 버전 없는 저장 결과도 실패로 처리한다.
- apply는 한 번의 S3 GET에서 본문과 메타데이터를 함께 받고, 소스 SHA·root·계정·state 버킷·plan 생성 빌드·Terraform 버전·플랫폼·SHA256을 대조한다.
- Terraform 단계 실패 시 해당 로그를 state 버킷의 `plan-diagnostics/TF_ROOT/실행UUID/`에 저장하고 실패를 반환한다. 성공한 apply 로그도 같은 경로에 저장한다.
- apply 자체가 성공했지만 로그 저장이 실패할 수 있다. 이 경우 무조건 재실행하지 말고 state와 실제 리소스를 먼저 확인한다. backend 잠금 문제도 강제로 해제하지 말고 진행 중인 작업부터 확인한다.
- plan·state·진단 로그에는 민감한 값이 포함될 수 있으므로 외부에 게시하지 않는다.
