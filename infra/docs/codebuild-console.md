> **이전 환경 기록:** 기존 paperbird 환경과 수동 구성은 삭제되어 아래 내용은 현재 적용 절차가 아니다. 새 환경의 저장소 준비는 [bootstrap-storage](../terraform/bootstrap-storage/README.md), CodeBuild 실행은 [실행기 설명](../operations/codebuild/README.md)을 따른다. AWS 적용과 복구 검증은 별도로 필요하다.
> **리전·역할 최신화 주의 (2026-12-15):** 워크로드는 `us-east-1`로 이전됐고 `papers-terraform-{plan,apply,destroy}` CodeBuild 프로젝트·역할은 GitHub OIDC 역할(`papers-gha-tf-{plan,apply,destroy}`, `papers-gha-bootstrap`)과 CodeBuild GHA 러너(`papers-gha-runner`)로 대체됐다. 아래 본문의 `ap-northeast-1`·프로젝트 이름은 도쿄 시절 기록이며, 현재 구성은 [bootstrap-cicd README](../terraform/bootstrap-cicd/README.md)를 따른다. state·plan 버킷만 `ap-northeast-1`에 남는다.

# AWS 콘솔에서 Terraform 실행 환경 구성하기

## v8 실행 기준

CodeBuild 실행 환경과 역할은 수동 관리하고 EKS 밖에 유지한다. 일반 변경은 `main`의 같은 SHA에서 생성한 저장 plan을 검토하고 별도 apply 프로젝트에서 적용한다. 저장소의 소스 가드와 운영 CodeBuild 설정에는 `develop` 참조가 남아 있어 함께 전환하고 검증해야 한다. foundation·data는 보존하며 종료는 platform → cluster, 복구는 cluster → platform 순서다. [v8 아키텍처](../../tracks/infra/docs/architecture-v8.md) · [종료·복구 절차](../../tracks/infra/docs/eks-recovery-design.md)

### 일반 변경과 수명주기 실행

1. 계정·리전·환경·Terraform root와 검토 대상 `main` SHA를 확인한다. 전환이 끝난 CodeBuild plan 프로젝트에 같은 SHA를 지정하고, 빌드에서 확인한 source revision과 plan 객체를 기록한다.
2. 담당자는 로그에서 변경 내용을 검토한다. apply 프로젝트는 검토한 객체의 키와 버전을 사용하며 계정·리전·root·SHA·plan 해시를 확인한다. state 변경으로 plan이 오래되었거나 apply가 중간에 실패하면 실제 자원과 state를 대조한 뒤 새 plan을 검토한다.
3. 종료와 기동은 Step Functions의 별도 수명주기 실행으로 시작한다. 종료 전 지정 PVC의 백업 성공, 쓰기·소비 정리, NLB·origin 정리 조건을 확인한다. 복원할 백업이 없다면 복구 재기동을 중단한다. 빈 PVC는 최초 설치에서만 허용한다.

## OUTDATED — 기존 CodeBuild 설정과 검증 기록

> 아래 `develop`과 프로젝트 설정 예시는 전환 전 동작 및 검증 결과다. v8 적용 명령으로 사용하기 전에 소스·권한과 대상 환경을 대조한다.

> PR #109 병합 후 plan·apply 프로젝트의 임시 차단을 해제하고 저장소 buildspec을 사용한다. 두 프로젝트의 `TF_ROOT` 기본값은 `example`이므로 실행할 때 `foundation` 또는 `cluster`를 지정한다.

> 빌드 로그 결정: 현재 IAM 사용자 네 명과 루트가 CodeBuild plan·apply 로그를 읽을 수 있다. `papers-usergroup`의 기존 `ReadOnlyAccess`에 대한 로그 차단 정책을 제거했고 네 사용자의 읽기 허용을 IAM 시뮬레이션으로 확인했다. 새 IAM 사용자가 생기면 Terraform 로그 접근은 별도로 제한한다. 새 buildspec의 결과 출력은 운영 프로젝트에 적용했고 plan 로그에서 확인했다.

이 문서는 인프라 담당자가 AWS 콘솔에서 GitHub 연결, IAM 역할, CodeBuild 프로젝트를 직접 만들고 실행하는 절차다. Terraform state 버킷은 담당자가 수동 생성하고, Terraform은 `foundation`·`cluster`·`platform` root를 사용한다. 최초 설치의 plan과 apply는 사람이 수동 실행한다. 이후 종료·재기동은 담당자가 Step Functions를 수동 시작하면 정해진 순서로 실행한다.

## 현재 상태와 전환 상태

- 2026-12-01 현재 `papers-terraform-plan` 프로젝트와 같은 이름의 서비스 역할은 이미 존재한다. 리전은 도쿄(`ap-northeast-1`)다. 새로 생성하지 말고 설정을 먼저 확인한다.
- 기존 프로젝트는 `NO_SOURCE`에서 직접 저장소를 복제했다. 현재 plan·apply 프로젝트는 GitHub Source provider와 GitHub App 연결로 전환했다. 이전 방식의 선택 이유는 기록돼 있지 않다.
- 담당자는 GitHub Source provider로 전환하고 buildspec 하나를 저장소에서 관리하기로 했다. GitHub 연결 `papers-github-source`는 담당자가 GitHub 앱을 승인해 `AVAILABLE` 상태다. plan·apply 프로젝트에는 `PLAN_BUCKET=papers-tfplan-prod`가 설정돼 있으며 정상 실행에 사용할 경로는 `infra/operations/codebuild/buildspec.yml`이다. PR #109 병합 후 두 프로젝트에 이 경로를 다시 지정했다.
- `papers-terraform-apply` 프로젝트와 역할이 존재한다. 리소스 변경 권한은 해당 Terraform 자원에 맞춰 별도로 부여해야 한다. 시험용 EC2 권한은 검증 후 제거했다.

### 현재 운영 설정으로 실행한 시험

- 전환 전 기존 `NO_SOURCE` plan 프로젝트에서 `develop` 커밋 `9587abbeae4d57da11d6c2ee5ce4a9becfd40de5`를 지정해 `foundation`과 `cluster`를 각각 수동 시작했고 두 빌드가 성공했다. 빌드 ID 끝자리는 각각 `f943adea-7e75-4048-9fa3-b3b4c466045d`, `f7738900-96e9-4afb-8a07-b6f5b94f39ca`다. 이 시험은 기존 buildspec이 GitHub를 직접 복제한 결과이며 GitHub Source provider 시험은 아니다.
- 기존 apply 프로젝트의 시험 buildspec을 수동 시작해 `foundation` prefix 목록과 검증 전용 잠금 객체의 생성·조회·삭제를 확인했다. 빌드 ID 끝자리 `ebed3ab0-c629-4aaa-9f9d-914d1b13b95a`, 결과 성공. 이 시험은 Terraform apply나 실제 state 쓰기, EC2 생성 권한을 증명하지 않는다. 버전 관리 버킷이므로 삭제된 시험 객체의 이전 버전은 남을 수 있다.
- IAM 콘솔의 각 역할 신뢰 정책에 CodeBuild 서비스, 해당 계정 및 각 프로젝트 ARN이 지정된 것을 확인했다. 두 역할에 해당 GitHub 연결의 `codeconnections:GetConnection`·`codeconnections:GetConnectionToken` 권한을 인라인 정책 `github-source-connection`으로 추가했다.
- GitHub Source provider와 위 연결을 `foundation` plan 빌드 한 건에만 override하고 저장소의 새 buildspec 내용을 임시 전달해 실행했다. 빌드 `c1e37a90-023b-450e-944e-e528f81c122a`는 성공했고, 소스 유형 `GITHUB`와 확인한 develop SHA가 일치했다. 이후 cluster도 같은 방법으로 성공했고, 두 프로젝트의 기본 소스도 GitHub로 전환했다. apply의 Terraform 실행은 아직 검증하지 않았다.
- 전환 후 기본 설정으로 실행한 plan도 두 root 모두 성공했다. foundation 빌드 `f1e5495e-4b62-4780-9d6e-86b7c3286911`, cluster 빌드 `c2b94be4-152e-4a29-b0f1-0c6977fabd71`이며 둘 다 GitHub에서 위 SHA를 받았다. apply 빌드 `a2ca9d21-670b-44c9-98ed-3f3d986ce1b1`도 같은 SHA의 GitHub 소스를 받았고, 의도된 차단 buildspec의 BUILD 단계에서 실패했다. 따라서 apply를 실행하거나 리소스를 생성하지 않았다.

### PR 병합 후 buildspec 전환 절차

1. buildspec 이동 PR이 `develop`에 병합된 것을 확인하고 병합된 커밋 SHA와 `infra/operations/codebuild/buildspec.yml`이 해당 커밋에 존재하는지 확인한다. 병합 직후 이전 경로가 없어지므로 다음 단계를 마칠 때까지 CodeBuild를 실행하지 않는다.
2. **CodeBuild → Build projects → 각 프로젝트 → Edit → Buildspec → Use a buildspec file**에서 새 경로 `infra/operations/codebuild/buildspec.yml`을 지정하고 저장한다. plan과 apply 프로젝트를 모두 변경한다.
3. 병합 SHA를 Source version으로 지정해 `foundation`과 `cluster` plan을 각각 실행하고 Resolved source version 및 실행 결과를 확인한다. 실패하면 적용을 시작하지 않고 기존 설정과 오류를 확인한다.
4. 변경 일시, SHA와 검증 결과를 이 문서에 기록한다. 이 작업이 끝나기 전에는 임시 buildspec 제거와 전환이 완료된 것으로 처리하지 않는다.

PR #107 병합 SHA `c2ba41de7d999cd41654dd29e38f2b4e76d46c63`의 저장소 buildspec 경로로 두 프로젝트를 당시 경로로 전환했다. 그 SHA로 foundation·cluster plan이 각각 성공했다.

PR #106 병합 SHA `c44c782c655329edc4298a6ac23a5a4539d70a46` 확인 후 두 프로젝트의 buildspec 경로와 `PLAN_BUCKET`을 전환했다. 전환 후 기본 설정의 foundation plan 빌드 `9882b726-c3b2-436c-8ce9-da77e3c1cd32`와 cluster plan 빌드 `749b8859-274a-49b8-83fb-8667c5430c52`가 모두 성공하고 단일 tfplan이 각 root 경로에 생성됐다. foundation은 변경 없음이었고 cluster는 AWS 리소스 변경 없이 state output 추가가 표시됐다. cluster apply는 실행하지 않았다. 저장 plan apply는 전환 전 일회성 override로 검증했으며 전환 후 기본 apply 설정으로는 아직 실행하지 않았다.

시험용 EC2는 도쿄 기본 VPC, `t3.nano`, Amazon Linux, 퍼블릭 IP 없음으로 승인됐다. 시험 입력 `TF_VAR_codebuild_validation_ec2`는 기본값이 `false`다. 생성 plan은 EC2 한 개 추가를 표시했다. 생성 apply는 EC2를 만들었으나 `ec2:DescribeInstanceTypes` 권한 누락으로 실패했고, 해당 EC2는 state에 tainted로 기록됐다. 누락된 조회 권한을 보완하고 입력을 `false`로 변경해 종료 plan에서 해당 EC2 한 개만 삭제되는 것을 확인한 뒤 apply를 실행했다. 종료 apply는 성공했으며 EC2 `terminated`, state에서 제거, 루트 EBS 볼륨 삭제를 확인했다. 시험용 EC2 IAM 정책은 두 역할에서 제거했고, apply 결과를 저장하는 `apply-diagnostics-write` S3 쓰기 정책만 남겼다. 이후 같은 설정으로 재시험해 생성 apply 빌드 `05d17db3-b8e9-4751-af36-2bf28314b510`과 종료 apply 빌드 `7c554552-a296-426d-831c-34934a7a9910`이 모두 성공했다. 재시험 EC2의 종료, state에서 제거, EBS 볼륨 삭제 및 임시 IAM 정책 제거를 확인했다. 시험 전용 Terraform 코드는 별도 정리 PR로 제거한다.

같은 `develop` SHA로 foundation plan과 무변경 apply를 다시 실행했다. apply 빌드 `347d812c-36e9-48e9-b8f3-0dd5385a703b`은 생성·변경·삭제가 모두 0개였다. 잘못된 `EXPECTED_COMMIT`을 전달한 apply 빌드 `7f210fa2-5c47-458e-98af-d7eaf8872a76`은 초기화 전에 SHA 불일치로 실패했다. 잘못된 root와 계정 ID를 각각 전달한 plan 빌드 `946e4560-39ae-4626-b10f-0a7c7795fe87`, `328892c3-3ac5-4efd-bbdc-a3cd5ac28a7c`도 입력 검증에서 거부됐다. cluster plan은 리소스 변경은 없지만 state에 반영할 출력값 변경을 표시했으므로 무변경으로 취급하지 않는다.

## 1. 준비물과 역할

두 CodeBuild 프로젝트에 `TF_ROOT=example`, `TF_VAR_aws_region=ap-northeast-1`을 설정했고 apply 프로젝트에는 `PLAN_KEY=example`을 추가했다. 실행할 때 `TF_ROOT`를 `foundation` 또는 `cluster`로 지정한다. 현재 환경은 하나이며 별도의 환경 선택값을 입력하지 않는다. 리전 변경은 환경변수뿐 아니라 backend·검증·state 및 AWS 리소스 이관을 함께 검토해야 한다. 운영 buildspec은 apply 시 root와 plan 파일명만 입력받는다.

1. AWS 루트 계정으로 콘솔에 로그인하고 리전을 **아시아 태평양(도쿄)**으로 선택한다. AWS 계정 ID는 콘솔 오른쪽 위 계정 메뉴에서 확인한다. ID나 자격 증명을 Git에 기록하거나 대화창에 보내지 않는다.
2. 수동 생성한 Terraform state 버킷의 이름과 상태를 확인한다. 버전 관리, SSE-S3 암호화와 퍼블릭 액세스 차단이 필요하다. state·잠금과 결과물 보호 설정은 [Terraform 원격 state](./terraform-state.md)를 따른다.
3. GitHub 조직에서 `hwaryongsunjeong/Papers` 저장소에 GitHub 앱을 설치·승인할 수 있는 권한을 준비한다. GitHub 계정 또는 조직의 승인 절차가 필요한 경우 해당 권한자가 진행한다.

### 별도 plan 버킷 준비

인프라 담당자가 S3 콘솔에서 state 버킷과 다른 plan 전용 버킷을 직접 생성한다. 예시 이름은 `papers-tfplan-prod`이며 S3 버킷 이름은 전 세계에서 유일해야 한다. 사용할 이름은 담당자가 결정한다.

1. **S3 → 버킷 → 버킷 만들기**에서 범용 버킷을 선택하고 도쿄(`ap-northeast-1`) 리전과 선택한 이름을 지정한다.
2. **퍼블릭 액세스 차단** 네 항목과 **버킷 버전 관리**를 활성화하고 기본 암호화는 **SSE-S3**로 설정한 뒤 생성한다.
3. 생성 직후부터 접근 정책, 15일 수명 주기 및 CodeBuild 역할 권한이 설정·검증될 때까지 plan 파일을 저장하지 않는다. plan 빌드는 쓰기, apply 빌드는 승인된 버전 읽기가 필요하고 사람의 읽기는 루트에 한정한다. 구체 정책과 실행 연결은 #49에서 구현·검증한다. 버킷 정책의 명시적 거부가 남아 있으면 역할에 읽기 허용만 추가해도 접근할 수 없다.
4. 담당자의 승인으로 기존 `papers-tfstate-prod`와 `papers-tfplan-prod`의 `plans/` 아래 과거 객체 버전을 모두 삭제했다. `plan-diagnostics/`와 실제 Terraform state는 삭제하지 않았다.

담당자가 `papers-tfplan-prod`를 수동 생성했고 도쿄 리전, 버전 관리, SSE-S3, 네 가지 퍼블릭 액세스 차단을 확인했다. 아래 버킷 정책과 plan 역할의 `plan-bucket-write`, apply 역할의 `plan-bucket-read`를 적용했다. 선택한 새 구조에 맞춰 `foundation/`과 `cluster/` 수명 주기 규칙을 적용했다. 퍼블릭 정책 판정은 false다. 임시 객체와 일회성 CodeBuild 실행으로 plan 역할의 버전 읽기 거부와 apply 역할의 지정 버전 읽기 성공을 확인했고, 임시 권한과 객체 버전은 삭제했다. 두 프로젝트는 PR #109 병합 후 저장소 buildspec으로 다시 전환했다.

일회성 plan buildspec override로 별도 버킷에 foundation 무변경 plan 번들을 생성했다 (빌드 `fdcfc1d1-4f28-4402-8d01-6a152655a0c2`). 번들의 SSE-S3 암호화·객체 버전을 확인했고 크기는 약 169MB였다. 인프라 담당자가 콘솔에서 일회성 override로 apply 빌드 `30410cbc-1b1d-4484-a08b-9bc928642084`를 직접 시작했다. 빌드가 위 plan 빌드와 S3 객체 버전을 확인해 다른 CodeBuild 실행 환경에서 저장 plan을 적용했고, 추가·변경·삭제 0개와 foundation state의 관리 리소스 0개를 확인했다. 시험용 buildspec S3 객체 버전은 삭제했다. 이것은 무변경 plan을 대상으로 한 검증이며 실제 자원 변경 plan이나 이 당시 stale plan의 실제 거부는 검증하지 않았다. 현재 검증 결과는 문서 마지막에 기록했다.

다음은 현재 적용된 plan 버킷 정책의 재구성 예제다. `DenyPlanOverwriteWithoutCondition`은 단일 key로 검토한 plan이 바뀌지 않도록 plan 역할의 조건 없는 쓰기를 거부한다. `<ACCOUNT_ID>`와 `<PLAN_BUCKET>`을 바꿔 **S3 → 버킷 → 권한 → 버킷 정책**에 입력한다. 루트, plan 역할, apply 역할 이외의 접근과 루트·apply 역할 이외의 객체 읽기를 거부한다. 정책만으로 허용 권한이 생기지는 않는다.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOtherPrincipals",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::<PLAN_BUCKET>",
        "arn:aws:s3:::<PLAN_BUCKET>/*"
      ],
      "Condition": {
        "ArnNotEquals": {
          "aws:PrincipalArn": [
            "arn:aws:iam::<ACCOUNT_ID>:root",
            "arn:aws:iam::<ACCOUNT_ID>:role/papers-terraform-plan",
            "arn:aws:iam::<ACCOUNT_ID>:role/papers-terraform-apply"
          ]
        }
      }
    },
    {
      "Sid": "DenyReadsExceptRootAndApply",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:GetObject*",
      "Resource": "arn:aws:s3:::<PLAN_BUCKET>/*",
      "Condition": {
        "ArnNotEquals": {
          "aws:PrincipalArn": [
            "arn:aws:iam::<ACCOUNT_ID>:root",
            "arn:aws:iam::<ACCOUNT_ID>:role/papers-terraform-apply"
          ]
        }
      }
    },
    {
      "Sid": "DenyPlanOverwriteWithoutCondition",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": [
        "arn:aws:s3:::<PLAN_BUCKET>/foundation/*.tfplan",
        "arn:aws:s3:::<PLAN_BUCKET>/cluster/*.tfplan"
      ],
      "Condition": {
        "ArnEquals": {
          "aws:PrincipalArn": "arn:aws:iam::<ACCOUNT_ID>:role/papers-terraform-plan"
        },
        "Null": {
          "s3:if-none-match": "true"
        }
      }
    }
  ]
}
```

별도로 IAM의 plan 역할에는 `arn:aws:s3:::<PLAN_BUCKET>/foundation/*` 및 `cluster/*`에 `s3:PutObject`, apply 역할에는 같은 경로에 `s3:GetObject`와 `s3:GetObjectVersion`을 허용한다. 새 `foundation/` 경로에서 plan 역할의 읽기 거부와 apply 역할의 버전 읽기 허용도 실제 요청으로 확인했다. `foundation/`과 `cluster/`에 각각 현재 버전 15일 만료와 비최신 버전 1일 삭제, 빈 삭제 마커 정리 규칙을 적용했다. state 버킷에는 이 규칙을 새로 적용하지 않는다. 진단 로그는 기존 state 버킷 `plan-diagnostics/`에 저장하고 루트만 읽는다.

저장 plan 방식의 buildspec은 두 프로젝트에 `STATE_BUCKET`, `PLAN_BUCKET`, `EXPECTED_ACCOUNT_ID`를 설정한다. plan 버킷에는 `foundation/<빌드 UUID>.tfplan` 또는 `cluster/<빌드 UUID>.tfplan` 하나만 저장하고 plan 결과는 CodeBuild 로그에서 확인한다. apply 빌드는 프로젝트의 `TF_ROOT`와 사람이 입력한 `PLAN_KEY` 파일명으로 S3 key를 구성하고, 객체 버전·해시·대상 정보를 자동 검증한다. `PLAN_KEY`에는 UUID 또는 `UUID.tfplan`을 입력한다. 운영 buildspec은 이 파일명 입력 방식을 사용한다. 두 실행은 같은 절대 경로, Terraform 및 provider lockfile을 사용하도록 재초기화한다. 나중에 plan이 생성한 별도 파일을 요구하는 모듈을 도입하면 실행 환경 전달 방식을 재검토한다. 이전 단일 tfplan 무변경 plan 빌드 `a9d7b935-2b5b-4c24-91b5-33e3261b9ea6`은 성공했고, 결과가 빌드 로그에 표시되고 암호화된 파일 한 개가 새 경로에 저장된 것을 확인했다. 이 파일은 5,367바이트였다. 담당자가 직접 시작한 apply 빌드 `e71be8c9-6f1e-4b5e-a50b-13ec0722ea12`에서 별도 CodeBuild 환경으로 해당 plan과 provider를 재현해 적용했고, 빌드 로그의 추가·변경·삭제 0개와 state의 관리 리소스 0개를 확인했다. 임시 buildspec 버전은 삭제했다. 무변경 plan에 대한 시험이며 이 당시 리소스 변경 plan과 stale plan의 실제 거부는 미검증이었다. 현재 검증 결과는 문서 마지막에 기록했다. PR #106 병합 후 두 프로젝트의 운영 기본 설정에 반영했다.

## 2. GitHub 연결 만들기

1. AWS 콘솔에서 **Developer Tools → Settings → Connections**를 연다. `papers-github-source`가 이미 있으면 새 연결을 만들지 않는다.
2. 없는 경우 **Create connection → GitHub**를 선택하고 연결 이름 `papers-github-source`를 입력한다. 생성 직후 상태가 `Pending`일 수 있다.
3. 연결의 상세 화면에서 **Update pending connection** 또는 **Complete connection**을 선택하고 GitHub에 로그인한다. AWS Connector for GitHub 앱을 설치·승인할 때 Papers 저장소에 필요한 접근 범위를 선택한다.
4. AWS 콘솔로 돌아와 연결 상태가 **Available**인지 확인한다. 상태가 Pending이면 GitHub 승인 절차가 끝나지 않은 것이다. 연결 ARN은 AWS 콘솔의 연결 상세에서 확인한다. 비밀번호나 액세스 키를 buildspec이나 환경 변수에 넣지 않는다. [AWS GitHub 연결 절차](https://docs.aws.amazon.com/dtconsole/latest/userguide/connections-create-github.html)

## 3. CodeBuild plan 서비스 역할 만들기

이미 `papers-terraform-plan` 역할이 있다면 내용을 확인하고 재사용한다. 새로 만들 경우 다음 순서다.

1. **IAM → Roles → Create role**에서 신뢰할 수 있는 엔터티로 **AWS service**, 사용 사례로 **CodeBuild**를 선택한다. 역할 이름을 `papers-terraform-plan`으로 한다.
2. 역할의 **Trust relationships → Edit trust policy**에서 아래 정책을 적용한다. `<ACCOUNT_ID>`는 실제 계정 ID로 바꾼다. 신뢰 주체는 CodeBuild이며 특정 계정과 프로젝트만 역할을 사용할 수 있도록 제한한다.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "codebuild.amazonaws.com"
      },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "aws:SourceArn": "arn:aws:codebuild:ap-northeast-1:<ACCOUNT_ID>:project/papers-terraform-plan",
          "aws:SourceAccount": "<ACCOUNT_ID>"
        }
      }
    }
  ]
}
```

3. **Permissions → Add permissions → Create inline policy → JSON**에서 아래 정책을 입력한다. `<ACCOUNT_ID>`와 `<STATE_BUCKET>`을 바꾼 뒤 정책 이름을 `state-and-logs`로 저장한다. state의 읽기·쓰기와 잠금 파일의 생성·조회·삭제만 허용하며, 버킷과 state 객체 삭제는 명시적으로 거부한다. 로그는 이 프로젝트의 로그 그룹으로 제한하고 기존 진단 경로에 쓰기만 허용한다. 임시 state 삭제 후 새 root 경로만 state 권한에 포함돼 있다. `verification/`은 최초 격리 시험에 사용한 범위다. 실제 AWS 인프라가 추가되면 plan 조회에 필요한 리소스별 읽기 권한을 별도로 검토해야 한다.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListState",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::<STATE_BUCKET>",
      "Condition": {
        "StringLike": {
          "s3:prefix": [
            "verification/codebuild-runner/*",
            "foundation/*",
            "cluster/*"
          ]
        }
      }
    },
    {
      "Sid": "ReadWriteState",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate"
      ]
    },
    {
      "Sid": "StateLocks",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/verification/codebuild-runner/*.tflock",
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate.tflock",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate.tflock"
      ]
    },
    {
      "Sid": "ProtectBucket",
      "Effect": "Deny",
      "Action": [
        "s3:DeleteBucket"
      ],
      "Resource": "arn:aws:s3:::<STATE_BUCKET>"
    },
    {
      "Sid": "ProtectState",
      "Effect": "Deny",
      "Action": [
        "s3:DeleteObject",
        "s3:DeleteObjectVersion"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate"
      ]
    },
    {
      "Sid": "WriteLogs",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:ap-northeast-1:<ACCOUNT_ID>:log-group:/papers/codebuild/terraform-plan:*"
    },
    {
      "Sid": "FixtureState",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": "arn:aws:s3:::<STATE_BUCKET>/verification/codebuild-runner/probe.tfstate"
    },
    {
      "Sid": "WritePlanArtifacts",
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/plans/*",
        "arn:aws:s3:::<STATE_BUCKET>/plan-diagnostics/*"
      ]
    }
  ]
}
```

4. GitHub 앱 연결을 CodeBuild가 사용할 수 있도록 **별도 인라인 정책**을 추가한다. `<CONNECTION_ARN>`은 2단계에서 Available 상태가 된 실제 연결의 ARN이다. 연결 전체 목록에 권한을 주지 말고 해당 연결로 제한한다. [CodeBuild GitHub 앱 역할 권한](https://docs.aws.amazon.com/codebuild/latest/userguide/connections-github-app.html)

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["codeconnections:GetConnection", "codeconnections:GetConnectionToken"],
    "Resource": "<CONNECTION_ARN>"
  }]
}
```

5. CodeBuild 역할에 `AdministratorAccess`를 붙이지 않는다. 별도 plan 버킷에서 plan 역할은 쓰기만, apply 역할은 읽기만 가능하다. 사람은 루트만 객체를 읽는다. IAM 사용자에게 CodeBuild 실행 권한을 추가하는 결정은 아직 없다.

## 4. CodeBuild plan 프로젝트 만들기 또는 전환하기

1. **CodeBuild → Build projects → Create project**를 연다. 이미 존재하는 경우 `papers-terraform-plan`을 열고 **Edit → Source / Environment / Buildspec**에서 해당 설정을 확인한다. 새 프로젝트를 만들면 이름을 `papers-terraform-plan`으로 한다. 역할 신뢰 정책의 프로젝트 이름과 일치해야 한다.
2. **Source provider → GitHub**를 선택하고 2단계의 GitHub App 연결을 선택한다. **Public repository**와 저장소 URL `https://github.com/hwaryongsunjeong/Papers.git`을 지정한다. Source version은 `develop`으로 설정한다. GitHub webhook/자동 빌드 이벤트는 활성화하지 않는다.
3. **Environment**에서 Managed image, Linux, `aws/codebuild/standard:7.0`, `BUILD_GENERAL1_SMALL`을 선택하고 privileged mode를 끈다. VPC는 연결하지 않는다. Service role은 **Existing service role → `papers-terraform-plan`**을 선택한다.
4. 환경 변수에 `STATE_BUCKET`, `PLAN_BUCKET`, `EXPECTED_ACCOUNT_ID`를 넣는다. 각 버킷 이름과 계정 ID는 CodeBuild 콘솔에서 볼 수 있는 일반 텍스트다. 비밀번호·토큰·AWS 키를 넣지 않는다. `TF_ROOT`는 수동 실행할 때 지정한다. 현재 두 운영 프로젝트에 `PLAN_BUCKET`이 설정돼 있다.
5. **Buildspec → Use a buildspec file**을 선택하고 `infra/operations/codebuild/buildspec.yml` 경로를 입력한다. GitHub Source provider가 저장소에서 이 파일을 읽는다. 이 파일은 하나의 plan 진입점이며 CodeBuild가 받은 소스 SHA를 `develop`의 현재 SHA와 비교한다. 수동으로 git clone하는 두 번째 buildspec이나 별도 runner 스크립트를 등록하지 않는다.
6. **Artifacts → No artifacts**, CloudWatch Logs 활성화, 로그 그룹 `/papers/codebuild/terraform-plan`, 제한 시간 10분으로 설정한다. 새 buildspec은 plan을 별도 plan 버킷의 root별 경로에 직접 암호화 저장하므로 CodeBuild 기본 artifact가 필요하지 않다. 로그 그룹의 기존 14일 보존 설정을 확인한다.
7. 설정 저장 후 다음 수동 실행으로 검증한다. 이 절차는 GitHub 앱 승인과 대상 buildspec이 `develop`에 반영된 뒤 적용한다. 현재 운영의 NO_SOURCE 방식에서 전환하기 전에 기존 설정을 기록하고 롤백 경로를 보존한다.

## 5. 수동으로 plan 실행하고 확인하기

1. GitHub의 `develop` 최신 커밋 전체 SHA를 확인한다. CodeBuild의 **papers-terraform-plan → Start build with overrides**를 선택하고 Source version을 `develop` 또는 해당 최신 SHA로 지정한다. CodeBuild가 받은 SHA가 실행 시점의 `develop` HEAD와 다르면 실패한다.
2. 환경 변수 override에 `TF_ROOT=foundation`을 넣고 **Start build**를 선택한다. `STATE_BUCKET`, `EXPECTED_ACCOUNT_ID`는 프로젝트에 설정된 값을 사용한다. buildspec 자체나 서비스 역할은 override하지 않는다.
3. Build details에서 **Resolved source version**과 GitHub 최신 SHA가 일치하는지, 빌드 상태가 성공인지 확인한다. **Build logs**에 plan 본문과 복사할 `PLAN_KEY` 파일명이 출력된다. plan 본문을 검토한 뒤 이 파일명을 기록한다. [AWS 콘솔 수동 실행](https://docs.aws.amazon.com/codebuild/latest/userguide/run-build-console.html)
4. 저장 plan은 `papers-tfplan-prod`의 `foundation/<빌드 UUID>.tfplan`에 암호화 저장된다. plan에는 민감한 값이 포함될 수 있어 루트와 apply 역할만 객체를 읽는다. 현재 버전 만료 기준은 15일이다. 이전 `plans/` 객체 버전은 담당자 승인으로 삭제했다.
5. `foundation`을 확인한 뒤 같은 절차로 `TF_ROOT=cluster`를 지정한다. `develop`이 바뀌었다면 최신 SHA로 두 plan을 다시 만든다. plan은 apply가 아니며 AWS 리소스를 생성하지 않는다.

## 6. apply 역할과 프로젝트 준비 범위

1. **IAM → Roles → `papers-terraform-apply`**에서 기존 역할의 신뢰 관계를 확인한다. 3절의 신뢰 정책에서 프로젝트 이름을 `papers-terraform-apply`로 바꾸면 해당 계정의 apply 프로젝트만 신뢰한다.
2. **Permissions → Add permissions → Create inline policy → JSON**에서 다음 기본 정책의 계정 ID와 버킷 이름을 바꿔 입력한다. 현재 실제 설정은 state·로그용 `state-and-logs`와 진단 쓰기용 `apply-diagnostics-write`로 나뉘어 있다. 이 기본 정책은 AWS 리소스 생성·변경·삭제 권한이 없으므로 각 리소스의 권한은 추가 검토한다.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListState",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::<STATE_BUCKET>",
      "Condition": {
        "StringLike": {
          "s3:prefix": [
            "verification/codebuild-runner/*",
            "foundation/*",
            "cluster/*"
          ]
        }
      }
    },
    {
      "Sid": "ReadWriteState",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate"
      ]
    },
    {
      "Sid": "StateLocks",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/verification/codebuild-runner/*.tflock",
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate.tflock",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate.tflock"
      ]
    },
    {
      "Sid": "ProtectBucket",
      "Effect": "Deny",
      "Action": [
        "s3:DeleteBucket"
      ],
      "Resource": "arn:aws:s3:::<STATE_BUCKET>"
    },
    {
      "Sid": "ProtectState",
      "Effect": "Deny",
      "Action": [
        "s3:DeleteObject",
        "s3:DeleteObjectVersion"
      ],
      "Resource": [
        "arn:aws:s3:::<STATE_BUCKET>/foundation/terraform.tfstate",
        "arn:aws:s3:::<STATE_BUCKET>/cluster/terraform.tfstate"
      ]
    },
    {
      "Sid": "WriteLogs",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:ap-northeast-1:<ACCOUNT_ID>:log-group:/papers/codebuild/terraform-apply:*"
    },
    {
      "Sid": "WriteApplyDiagnostics",
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::<STATE_BUCKET>/plan-diagnostics/*"
    }
  ]
}
```
3. **CodeBuild → Build projects → `papers-terraform-apply`**의 서비스 역할이 같은 이름의 apply 역할인지 확인한다. GitHub Source, 빌드 환경과 SHA·root 입력은 plan과 같은 원칙이다. 저장소 buildspec이 프로젝트 이름으로 apply 분기를 선택한다. `apply-diagnostics-write`는 결과와 진단을 `plan-diagnostics/`에 쓰는 정책이다. 실제 관리 리소스에 필요한 권한은 해당 자원 작업에서 검토한다.

## 7. apply와 실패 처리

### 비용 절감용 클러스터 종료·복구 설계

아키텍처의 우선안은 웹·API 상시, GPU 시간제다. 예산 초과 시 전체 컴퓨팅을 시간제로 전환하면서 EKS를 삭제할 수 있다. RDS·업무 S3·백업·Parameter Store·원격 state·CodeBuild 복구 기반은 유지한다. 초기 종료·복구 흐름은 사람이 Step Functions를 수동 시작하는 설계이며 예약 실행은 초기 범위 밖이다. [아키텍처 종료·복구](../../tracks/infra/docs/architecture-v8.md#비용-절감과-복구)

클러스터 종료는 담당자가 수동 실행한 Step Functions에서 Velero 백업 성공을 확인한 뒤 platform state, cluster state 순서로 삭제하는 방향으로 설계한다. 쓰기 중지와 데이터 flush 자동화는 후속 개선으로 보류했다. 백업 실패 시 삭제하지 않는다. foundation과 data는 삭제 대상이 아니다.

저장소 buildspec은 `papers-terraform-destroy` 프로젝트 분기를 포함한다. 프로젝트는 생성했지만 실제 운영에 적용하거나 실행하지 않았다. 기본 `IS_DESTROY`는 `false`다. Step Functions는 백업 성공 후 `IS_DESTROY=true`를 전달하고 `TF_ROOT`를 먼저 `platform`, 다음에 `cluster`로 지정한다. 각 빌드는 삭제 plan을 로그에 출력하고 같은 빌드에서 해당 plan을 적용한다. 이 변수는 실수를 줄이는 실행 확인값이며 권한 검사를 대신하지 않는다. 리소스별 삭제 권한은 추가로 준비해야 한다.

같은 destroy 프로젝트에서 `BACKUP_ONLY=true`와 `TF_ROOT=cluster`로 실행하면 Terraform 삭제 대신 Velero 백업을 생성한다. CLI 종료 코드 대신 Backup phase를 확인하고 백업 전후 PVC·PV 목록과 S3에 저장된 볼륨 결과를 대조한다. 프로젝트는 EKS private API 접근, `eks:DescribeCluster`, Velero Pod 실행 권한 및 Velero 버킷의 백업 결과 읽기 권한이 필요하다. 쿠버네티스 접근은 apply 역할의 기존 Access Entry를 사용하도록 계획한다. 빈 PVC 목록도 백업은 수행하며, 지원하지 않는 PVC나 목록 변경이 있으면 실패한다. 실제 권한과 백업 동작은 아직 검증하지 않았다.

재기동 state machine은 기존 `papers-terraform-plan`과 `papers-terraform-apply` 프로젝트를 재사용한다. cluster plan → cluster apply → platform plan → platform apply → 복원 Job·root health 확인 순서이며, 각 plan 빌드 ID에서 `PLAN_KEY`를 추출하고 최초 plan의 소스 SHA를 다음 빌드에 전달한다. state machine은 담당자가 수동 실행하며 실제 AWS 전체 경로는 미검증이다.

destroy 프로젝트를 콘솔에서 준비할 때는 **CodeBuild → Build projects → Create build project**에서 `papers-terraform-destroy`를 만든다. 기존 프로젝트와 동일한 GitHub Source 연결과 저장소, Linux 환경, `infra/operations/codebuild/buildspec.yml` 경로를 사용한다. 환경변수 `EXPECTED_ACCOUNT_ID`, `STATE_BUCKET`, `PLAN_BUCKET`, `TF_ROOT=example`, `IS_DESTROY=false`를 설정하고 프로젝트를 VPC에 연결한다. buildspec은 실제 소스 SHA가 현재 develop HEAD와 다르면 중단한다.

세 프로젝트의 **Environment → Additional configuration → Timeout**을 60분으로 설정한다. 기존 plan·apply 프로젝트는 조회 시 10분이었고 60분으로 변경했다. EKS 생성과 삭제가 제한 시간을 넘으면 진행 중인 Terraform 실행이 중단될 수 있으므로 실제 소요 시간도 적용 후 확인한다.

destroy 프로젝트는 cluster의 Terraform apply Access Entry와 기존 버킷 정책을 사용할 수 있도록 `papers-terraform-apply` 서비스 역할을 공유한다. IAM 역할의 **Trust relationships → Edit trust policy**에서 기존 apply 프로젝트의 `aws:SourceArn`과 함께 destroy 프로젝트 ARN을 배열로 허용했으며 `aws:SourceAccount` 조건은 유지했다. destroy 전용 로그 그룹과 역할의 로그 쓰기 권한도 추가했다. VPC 네트워크 인터페이스 관리 및 설치·삭제 자원 권한은 추가로 준비해야 한다.

`platform` root의 state·lock 및 plan 경로를 기존 plan·apply IAM 정책에 추가하고, plan 덮어쓰기 거부와 15일 보관 규칙을 동일하게 확장했다. state 버킷 정책은 루트와 기존 plan·apply 역할 이외를 계속 거부한다. 실제 platform 실행과 접근 검증은 아직 남아 있다.

구체적으로 두 역할의 기존 state IAM 정책에서 `ListState`의 prefix에 `platform/*`를, `ReadWriteState`와 `ProtectState`에 `<STATE_BUCKET>/platform/terraform.tfstate` ARN을, `StateLocks`에 `<STATE_BUCKET>/platform/terraform.tfstate.tflock` ARN을 추가한다. plan 역할의 plan 버킷 쓰기 범위와 apply 역할의 읽기 범위에도 각각 `platform/*`을 추가하고, plan 버킷의 조건 없는 덮어쓰기 거부 대상에 `platform/*.tfplan`을 추가한다. 기존 15일 보관 정책에도 platform prefix를 추가한다. 예시 정책의 `<STATE_BUCKET>`은 `arn:aws:s3:::실제버킷이름` 형식으로 치환한다.

Velero 백업 확인에는 apply 역할의 IAM inline policy에 아래 권한이 필요하다. 현재 계정에 `velero-backup-and-cleanup` 정책으로 추가했다. 콘솔에서 직접 설정한다면 `<ACCOUNT_ID>`와 `<VELERO_BUCKET>`을 실제 값으로 바꾸며 리전을 바꾸면 ARN도 함께 변경한다. Kubernetes `exec` 권한은 cluster의 apply Access Entry로 부여한다.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "eks:DescribeCluster",
      "Resource": "arn:aws:eks:ap-northeast-1:<ACCOUNT_ID>:cluster/papers"
    },
    {
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::<VELERO_BUCKET>/backups/*/*-volumeinfo.json.gz"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::<VELERO_BUCKET>/metadata/cleanup/*"
    },
    {
      "Effect": "Allow",
      "Action": "ssm:GetParameter",
      "Resource": "arn:aws:ssm:ap-northeast-1:<ACCOUNT_ID>:parameter/papers/velero/bucket"
    },
    {
      "Effect": "Allow",
      "Action": ["ec2:DescribeSnapshots", "ec2:DescribeVolumes"],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": "ec2:DeleteVolume",
      "Resource": "arn:aws:ec2:ap-northeast-1:<ACCOUNT_ID>:volume/*"
    }
  ]
}
```

종료 자동화는 이번 백업의 스냅샷·원본 볼륨 목록을 `metadata/cleanup/<백업 빌드 UUID>.json`에 조건부 저장한다. 백업 전에 LoadBalancer Service나 Ingress가 있으면 안전한 정리 경로가 구현될 때까지 종료를 중단한다. 백업 후 EKS 삭제가 성공하면 동일 destroy 프로젝트가 `CLEANUP_VOLUMES=true`, `IS_DESTROY=true`, `BACKUP_BUILD_ID=<백업 빌드 UUID>`로 스냅샷 소유·완료·원본 일치와 볼륨 분리를 다시 확인한 후 원본 EBS를 삭제한다. 일부 삭제에 실패하면 같은 입력으로 재실행하며 이미 없는 볼륨은 완료로 취급한다. 최초 실제 적용과 삭제 검증은 아직 수행하지 않았다.

EKS의 private API를 사용하는 Terraform 프로젝트는 VPC에 연결해야 한다. foundation을 적용한 뒤 CodeBuild 프로젝트의 **Environment → VPC**에서 Papers VPC, private subnet과 `papers-terraform-codebuild` 보안 그룹을 선택한다. 이 보안 그룹 ID는 `/papers/network/terraform-codebuild-security-group-id` Parameter Store에도 게시된다. cluster Terraform은 해당 그룹에서 EKS 관리형 클러스터 보안 그룹으로 TCP 443을 허용한다. CodeBuild 서비스 역할의 네트워크 인터페이스 관련 권한과 실제 private API 접근은 별도로 준비·확인해야 한다. 아직 프로젝트 설정에 적용하지 않았다.

최초 foundation plan에는 `TF_VAR_eks_developer_user_names`를 HCL 목록 형식(예: `["user-a","user-b","user-c","user-d"]`)으로 설정한다. 실제 이름은 기존 IAM 사용자 네 명으로 바꾼다. cluster plan에는 공통 허용 목록을 `TF_VAR_eks_public_access_cidrs`(예: `["203.0.113.10/32"]`)로 설정한다. 예시 IP를 실제 허용할 공인 IP로 바꾸며, plan과 apply 및 향후 Step Functions가 사용하는 CodeBuild 프로젝트의 입력값을 일치시킨다. `EXPECTED_ACCOUNT_ID`는 buildspec이 Terraform 입력으로 전달한다.

현재 plan·apply 프로젝트에는 담당자가 지정한 `211.111.233.40/32`와 기존 IAM 사용자 `papers-user1`부터 `papers-user4`까지 설정했다. 다른 공인 IP가 필요해지면 두 프로젝트의 공통 목록을 함께 갱신하고 cluster plan을 확인한 뒤 적용한다. 이 설정만으로 EKS 접근이나 실제 Terraform 적용이 완료된 것은 아니다.

foundation plan이 이 네 사용자를 조회할 수 있도록 plan 역할에 `eks-developer-users-read` inline 정책을 추가했다. `iam:GetUser` 대상은 이 네 IAM 사용자 ARN으로 제한한다. EKS 및 다른 리소스의 나머지 읽기·생성·삭제 권한은 실제 plan과 적용 전에 별도 확인이 필요하다.

foundation 적용 후 `papers-eks-admin` IAM 사용자가 생성된다. 역할 전환 권한은 해당 사용자에만 주며 Terraform은 로그인 비밀번호나 액세스 키를 만들지 않는다. 담당자는 IAM 콘솔의 해당 사용자에서 필요한 로그인 방식을 별도로 설정한 후 `eks-admin-role`을 전환해 사용한다. 사용자 생성과 로그인·역할 전환은 아직 검증하지 않았다.

복원 Job이 실패하면 Argo CD와 Velero의 실패 원인 및 이미 복원된 PV·PVC를 먼저 확인한다. 원인을 해결한 후 실패한 Restore와 Job의 재시도 방법을 상황에 맞게 결정한다. 데이터를 자동으로 삭제하거나 빈 PVC로 재시작하지 않는다. Step Functions를 강제 중단해 잠금이 남은 경우에는 실행과 CodeBuild가 모두 끝났는지 확인하고 잠금 객체의 소유자와 ETag를 확인한 후 해제한다.

새 buildspec에서는 담당자가 같은 `develop` SHA에서 생성해 확인한 저장 plan을 수동 apply한다. CodeBuild에서 사람이 실행 버튼을 누르더라도 실제 Terraform 실행 주체는 프로젝트의 서비스 역할이다. 저장 plan을 인자로 사용하면 Terraform이 별도의 재계산이나 승인 질문 없이 해당 plan을 적용한다. state가 변경돼 plan을 사용할 수 없으면 새로 plan한다. 실제 리소스 변경 권한은 해당 자원에 맞게 준비해야 한다. 현재 운영 프로젝트는 저장 plan buildspec과 plan 버킷을 사용한다. [Terraform apply](https://developer.hashicorp.com/terraform/cli/commands/apply)

1. 같은 SHA와 root, 입력값으로 실행한 plan을 루트 계정으로 확인하고 필요한 권한과 대상 계정·리전을 확인한다.
2. **CodeBuild → Build projects → `papers-terraform-apply` → Start build with overrides**를 연다. Source version에 확인한 전체 SHA를 입력한다.
3. `TF_ROOT`를 plan의 root로, `PLAN_KEY`를 plan 로그의 UUID 또는 `UUID.tfplan` 파일명으로 지정한다. 두 프로젝트의 `TF_ROOT` 기본값은 `example`이므로 매 실행 시 유효한 root를 입력한다. 나머지 plan 식별 정보는 자동 검증한다.
4. **Start build**를 누르면 지정된 저장 plan을 검증해 적용한다. Build details의 상태·SHA와 Build logs의 적용 결과를 확인한다. 진단 사본은 `plan-diagnostics/<root>/<빌드 UUID>/apply.log`에 저장한다. 성공 후 진단 업로드가 실패할 수도 있으므로 재실행 전 state와 실제 자원을 확인한다.

최초 설치는 `foundation` → `cluster` → `platform` 순으로 각각 plan·apply하고 결과를 확인한다. 같은 root에 다른 plan이나 apply가 실행 중이면 완료될 때까지 다음 빌드를 시작하지 않는다. S3 backend의 `.tflock`은 같은 state를 사용하는 Terraform 작업을 보호하며, 잠금 충돌이 발생하면 소유 작업의 상태를 확인한다. 원인을 확인하기 전에 강제 잠금 해제하거나 반복 apply하지 않는다. root마다 state가 다르므로 이 잠금이 root 사이의 실행 순서를 보장하지는 않는다.

apply 실패 또는 결과 저장 실패 시 재실행 전 AWS 실자원과 state를 대조한다. 일부 자원이 생성됐거나 state가 갱신됐을 수 있으므로 기존 plan의 결과를 그대로 가정하지 않고 새로운 plan을 확인한다. plan과 apply 사이에 `develop`이 바뀌면 새 SHA로 다시 plan한다.

CodeBuild가 실패하면 빌드 단계와 로그의 오류를 확인한다. Terraform init·plan·show 상세 오류가 있다면 루트로 S3의 `plan-diagnostics/<root>/<빌드 UUID>/`를 확인한다. 계정 불일치, `develop` SHA 변경, 권한 거부를 구분해 원인을 고친 뒤 새 plan을 실행한다. 잠금 충돌이나 실패한 apply 후에는 기존 plan을 반복 적용하지 않고 상태를 확인하고 새 plan을 검토한다. 민감한 plan·진단 내용은 PR이나 공개 로그에 붙이지 않는다.

## 단일 key 입력 검증

이전 제안의 전체 S3 key 입력은 담당자가 콘솔에서 시작한 apply 빌드 `8d7dc991-6716-4213-bdd1-f993b74a3c34`로 무변경 적용을 확인했다. 이후 담당자 요청에 따라 `TF_ROOT`와 파일명만 입력하는 방식으로 변경했으며, 두 root와 UUID·확장자 유무 및 잘못된 입력·해시 거부는 로컬 모의시험으로 확인했다. PR #109 병합 후 foundation·cluster plan이 성공했으며 담당자가 시작한 foundation apply 빌드 `df7cb7ec-d5aa-4ecd-ab32-0b77a764ae77`가 파일명 입력으로 저장 plan을 적용했다. 새 foundation state가 생성됐고 AWS 리소스 변경은 없었다.

### 현재 저장 plan 검증 결과

PR #109 병합 커밋 `d40ee4633dadfccd6c2bd3dff592c6698f14e9c6`으로 foundation plan 빌드 `1c9214b9-7107-44c5-91b3-7fa3c27c10a7`과 cluster plan 빌드 `a9c9724b-fc72-4aa1-90ad-ed99580ec63f`가 성공했다. 담당자가 시작한 foundation apply `df7cb7ec-d5aa-4ecd-ab32-0b77a764ae77`는 해당 plan의 output을 적용해 새 state를 생성했다. 같은 plan을 담당자가 재실행한 빌드 `c070ef27-7fb2-42ef-a32a-da994044c030`는 `Saved plan is stale`로 거부됐고 foundation state 버전은 유지됐다. 실제 AWS 리소스 변경은 없었다. AWS 리소스를 변경하는 저장 plan의 apply는 별도 검증이 필요하다.
