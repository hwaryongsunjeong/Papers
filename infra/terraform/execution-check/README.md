# CodeBuild 저장 plan 실행 확인

이 root는 CodeBuild의 plan 저장 → 메타데이터·해시 확인 → 저장 plan 적용 → 원격 state 기록 및 실제 AWS 리소스 생성·변경 경로를 확인한다. Terraform 내장 `terraform_data`와 고정 이름의 비민감 SSM 파라미터 1개(`/papers/execution-check/verification`)만 다룬다. state·저장 plan의 S3 쓰기는 기존 실행 기반을 사용하고, 실행 로그는 CloudWatch Logs에서 확인한다. 1단계 검증이 끝나면 이 root와 `bootstrap-cicd/execution-check-ssm.tf`는 정리 대상이다.

## 코드와 의존성

| 파일 | 역할 |
|---|---|
| `versions.tf`, `providers.tf`, `variables.tf` | 실행기와 같은 Terraform 1.17.3·AWS provider 6.74.0 고정, 도쿄 리전·계정 ID 검증 |
| `backend.tf` | `execution-check/terraform.tfstate`의 독립된 S3 state와 잠금 |
| `main.tf` | 고정 확인 값(`terraform_data`)과 비민감 SSM 파라미터 1개(`/papers/execution-check/verification`) |
| `.terraform.lock.hcl` | AWS provider 6.74.0 해시 고정 |

계정·도쿄 리전·현재 main SHA는 [CodeBuild 실행기](../../operations/codebuild/README.md)가 확인한다. CodeBuild 역할에는 해당 state·잠금·plan 경로의 기존 S3 권한과 `bootstrap-cicd/execution-check-ssm.tf`의 고정 SSM 파라미터 최소 권한(`plan`=조회, `apply`=생성·변경)이 필요하다.

## 실행 순서

1. 실행기와 이 root를 PR로 `main`에 반영한다. CodeBuild 역할의 `execution-check` S3 경로 권한도 Terraform으로 먼저 적용한다.
2. `papers-terraform-plan`의 소스 버전을 현재 main의 전체 SHA로 지정하고 `TF_ROOT=execution-check`로 실행한다.
3. plan 결과의 `terraform_data.receipt`와 고정 확인 값, 로그의 `PLAN_KEY`를 확인한다. 최초 실행은 내장 리소스 한 개를 state에 추가한다.
4. 같은 소스 SHA로 `papers-terraform-apply`를 실행한다. `TF_ROOT=execution-check`와 앞에서 받은 `PLAN_KEY`를 지정한다.
5. 적용 로그의 `receipt` 출력과 `apply_succeeded`를 확인한다. 같은 구성을 다시 plan하면 변경 사항이 없어야 한다.

두 실행 사이에 main이 바뀌면 새 main SHA로 plan부터 다시 실행한다. `PLAN_KEY`와 다른 입력의 상세 의미는 실행기 문서를 따른다. 실행 상태 파일이나 저장 plan을 Git에 추가하지 않는다.

이 root는 plan/apply 전용이다. 실행기는 destroy 프로젝트나 백업·볼륨 정리·기동 확인 플래그와의 조합을 거부한다. 이 확인이 성공하더라도 foundation의 AWS 생성 권한, VPC·EKS 연결, 실제 복구가 검증되는 것은 아니다. 확인용 state는 이후에도 보존하며 운영 root의 state를 사용하지 않는다.
