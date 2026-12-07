# Terraform root와 대상 입력

[이슈 #45](https://github.com/hwaryongsunjeong/Papers/issues/45)의 초기 root 구조다. 자원 생성과 원격 state 구성은 각각 후속 이슈에서 수행한다. 소유권과 수명은 [ADR-44](../../tracks/infra/docs/adr/ADR-44-platform-ownership.md)를 따른다.

| Root | 경로 | 책임 |
| --- | --- | --- |
| foundation | `infra/terraform/foundation/` | VPC·ECR·기타 영구 IAM 등 클러스터 밖 기반. CodeBuild Terraform 실행 기반과 그 역할은 수동 관리 |
| cluster | `infra/terraform/cluster/` | EKS·노드·관리형 애드온과 클러스터 접근 연결 |

`data`는 RDS·업무 S3·백업 등 영구 데이터 자원을 위한 후속 별도 root와 state 경계로 예약한다. 지금은 경로와 자원을 생성하지 않는다. state는 아키텍처에 따라 `foundation`, `data`, `cluster` 세 개로 분리한다. 인프라 담당자가 원격 state용 S3 버킷을 최초 수동 생성한다. 버킷을 Terraform root에서 생성하지 않으므로 별도의 bootstrap state는 없다. 원격 backend 설정과 버킷 준비·검증은 [원격 state](./terraform-state.md)를 따른다.

## 버전과 입력

각 root는 Terraform `1.17.2`, `hashicorp/aws` provider `6.74.0`을 고정한다. 각 root의 `.terraform.lock.hcl`은 공식 배포 서명으로 제공된 체크섬을 기록한다. 도구나 provider 업그레이드는 lockfile과 호환성·계획을 함께 검토한다. [Terraform provider lock](https://developer.hashicorp.com/terraform/language/files/dependency-lock)

| 입력 | 현재 대상 | 확인 방법 |
| --- | --- | --- |
| `expected_account_id` | Papers 계정 | 필수 12자리 값으로 외부에서 제공한다. AWS provider가 현재 자격 증명의 계정과 일치하는지 확인한다. 계정 ID는 저장소에 넣지 않는다. |
| `aws_region` | `ap-northeast-1` | 입력 검증으로 현재 대상과 다르면 실패한다. 리전을 바꿀 때는 각 root의 기본값과 검증 기준, 후속 state·자원 이전 영향을 함께 검토한다. |
| `environment` | `prod` | 입력 검증으로 현재 환경과 다르면 실패한다. 향후 환경 추가 시 대상과 state·권한 경계를 함께 정한다. |

공통 태그는 `Project=Papers`, `Environment=prod`, `ManagedBy=Terraform`이다. 각 root의 `target` 출력은 root·환경·리전만 포함한다. `aws_caller_identity` 데이터 조회는 아직 관리 자원이 없는 단계에서도 plan 시 provider의 계정 검증이 수행되도록 한다.

## 초기화와 확인

공식 Terraform을 준비하고 승인된 AWS 계정 ID를 신뢰할 수 있는 별도 경로에서 확인한 뒤 `TF_VAR_expected_account_id` 환경변수로 전달한다. ID·자격 증명은 로그나 PR에 기록하지 않는다. 현재 준비된 두 root마다 다음 명령을 실행한다.

```sh
terraform -chdir=infra/terraform/foundation init -backend=false -lockfile=readonly
terraform -chdir=infra/terraform/foundation validate
terraform -chdir=infra/terraform/foundation plan
```

`foundation`과 `cluster`에서 각각 실행한다. 현재 root에는 AWS 자원 선언이 없으며 S3 backend는 버킷 이름과 계정 정보를 외부에서 받아 초기화하도록 준비돼 있다. 원격 state 준비와 승인된 실행 경로는 #46·#48·#49의 범위다. `-backend=false` 검증을 원격 state 초기화로 간주하지 않는다.

2026-12-01 `foundation`, `cluster`에서 `init -backend=false`, `validate`와 현재 계정의 읽기 전용 plan을 확인했다. 다른 계정 ID, 리전, 환경 입력은 각각 실패했다. 잘못된 계정 확인에는 provider의 계정 허용 목록을 사용했다.
