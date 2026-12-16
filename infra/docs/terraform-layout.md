# Terraform root와 대상 입력

Papers는 AWS N. Virginia(`us-east-1`)에서 Terraform을 실행한다. v8 배포 소스는 `main`이다. S3 state·plan 버킷과 초기 IAM 사용자는 별도 bootstrap Terraform root에서 관리한다. 실행 기반의 실제 적용 상태는 담당자가 확인한다. [v8 인프라 아키텍처](../../tracks/infra/docs/architecture-v8.md#적용-기반과-소유권)

| Root | 경로 | 책임 |
|---|---|---|
| bootstrap-storage | `infra/terraform/bootstrap-storage/` | Terraform state·plan 버킷 |
| bootstrap-cicd | `infra/terraform/bootstrap-cicd/` | CodeBuild 프로젝트·역할과 GitHub 연결 |
| bootstrap-identity | `infra/terraform/bootstrap-identity/` | 초기 IAM 사용자 |
| execution-check | `infra/terraform/execution-check/` | AWS 자원 생성 없이 CodeBuild plan·apply 확인 |
| foundation | `infra/terraform/foundation/` | 네트워크·ECR·영구 IAM·Velero 백업 버킷·Step Functions |
| data | `infra/terraform/data/` (목표) | RDS·업무 S3와 영구 데이터 백업 |
| cluster | `infra/terraform/cluster/` | EKS·노드·관리형 애드온·Access Entry·Pod Identity 연결 |
| platform | `infra/terraform/platform/` | LBC·Argo CD·Velero Helm 릴리스와 root Application |

각 bootstrap root는 별도 state를 사용한다. 최초 로컬 state에서 원격 state로 이관하는 절차는 [저장소 준비](../terraform/bootstrap-storage/README.md)를 따른다. 종료는 platform → cluster, 재기동은 cluster → platform 순서다. foundation·data와 원격 state는 유지한다. 비민감 root 간 출력은 SSM Parameter Store로 전달한다. [원격 state](terraform-state.md) · [EKS 종료·복구](../../tracks/infra/docs/eks-recovery-design.md)

## 버전과 입력

도구 버전과 공급자는 각 root의 `versions.tf` 및 lockfile을 확인한다. 계정 ID는 외부 입력 `expected_account_id`로 받고, 대상 환경·리전은 각 root의 입력과 backend에서 검증한다. 현재 저장소 기준 환경 값은 `prod`, 워크로드 리전은 `us-east-1`이며 state·plan 버킷과 `backend.tf`만 `ap-northeast-1`을 가리킨다. 계정 ID·자격 증명은 문서와 PR에 넣지 않는다.

정적 검증과 원격 backend 초기화는 별도 단계다. 운영 plan·apply는 승인된 CodeBuild 경로에서 수행한다. [CodeBuild 구성](codebuild-console.md)
