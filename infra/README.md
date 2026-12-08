# 인프라

Papers는 AWS 도쿄(`ap-northeast-1`)에서 운영한다. Terraform·CodeBuild가 AWS 기반과 EKS를 관리하고, GitHub Actions가 이미지를 ECR에 게시하며 Argo CD가 `main`의 선언을 배포한다. 외부 요청 경로는 CloudFront VPC origin → 사설 NLB → Istio Ingress Gateway다. Argo CD·Grafana도 이 경로로 공개하고 각 제품의 사용자 이름·비밀번호 로그인을 사용한다. 워크로드 간 통신은 Istio Ambient mTLS로 보호한다. GPU Spot 노드는 Karpenter로 관리하고 KEDA는 필요한 워크로드에 선택적으로 적용한다. [v8 인프라 아키텍처](../tracks/infra/docs/architecture-v8.md) · [SPEC](../docs/SPEC.md)

Kubernetes 네임스페이스는 `argocd`, `velero`, `kube-system`, `istio-system`, `external-secrets`, `papers`, `lms`, `omoki`, `ailab`, `observability`로 구성한다. 상세 워크로드 배치는 [인프라 아키텍처](../tracks/infra/docs/architecture-v8.md#kubernetes-네임스페이스)를 따른다.

## 목표 저장소 구조

아래 트리는 모노레포 기준이다. `목표` 표시는 후속 구현 경로다. 기존 GitOps와 CI 설정의 실제 전환 여부는 [인프라 전환 현황](../tracks/infra/docs/STATUS.md)에서 확인한다.

```text
Papers/
├── .github/workflows/       # 서비스 검사와 ECR 이미지 게시
└── infra/
    ├── terraform/
    │   ├── bootstrap-identity/ # 초기 IAM 사용자와 읽기 전용 정책
    │   ├── bootstrap-storage/  # Terraform state·plan S3 버킷
    │   ├── bootstrap-cicd/     # CodeBuild 실행 기반과 GitHub 연결
    │   ├── execution-check/ # CodeBuild 저장 plan·apply 경로 확인
    │   ├── foundation/      # VPC, ECR, IAM, Velero 백업 버킷, Step Functions
    │   ├── data/            # RDS·업무 S3와 백업 경계 (목표)
    │   ├── cluster/         # EKS, 노드, 관리형 애드온, 접근 연결
    │   └── platform/        # LBC·Argo CD·Velero Helm과 root Application
    ├── argocd/
    │   ├── root-app.yaml
    │   └── applications/
    │       ├── root-definition/
    │       ├── argocd/
    │       ├── developer-access/
    │       ├── velero/      # 구성 값, 스냅샷 클래스, 백업·복원 선언
    │       ├── istio/       # Ambient·Ingress (목표)
    │       ├── observability/ # Prometheus·Loki·Alloy·Tempo·Grafana (목표)
    │       ├── external-secrets/ # 외부 원본에서 시크릿 동기화 (목표)
    │       ├── qdrant/      # StatefulSet·gp3 PVC (목표)
    │       ├── papers-web/  # 이하 업무 서비스 배포 선언 (목표)
    │       ├── identity/
    │       ├── document/
    │       ├── lms-web/
    │       ├── lms-api/
    │       ├── omoki/
    │       └── ailab/
    ├── operations/
    │   └── codebuild/      # buildspec 및 백업·정리·재기동 확인 보조 코드
    └── docs/               # 네트워크, Terraform, CI 및 운영 절차
```

S3 원격 state와 저장 plan은 별도 버킷에 보관한다. Terraform으로 초기 저장소와 실행 기반을 구성하고 클러스터 밖에 유지한다. 최초 적용과 state 이관은 [bootstrap 절차](terraform/bootstrap-storage/README.md)를 따른다. Kubernetes 업무 선언은 Argo CD가, EKS 관리형 애드온과 부트스트랩 Helm 릴리스는 Terraform이 관리한다. 인덱싱과 실험 코드는 각각 `apps/omoki`와 `apps/ailab`에 둔다.

클러스터 종료·복구는 foundation의 Step Functions가 CodeBuild를 실행한다. 종료 시 백업과 외부 자원 정리를 확인하고 platform → cluster 순서로 내린다. 재기동은 cluster → platform 순으로 설치하고 백업 복원과 검색 검증 후 서비스를 연다. EKS를 내리는 동안 원격 state, RDS, 업무·백업 S3 및 복구 실행 기반은 계속 유지한다. [종료·복구 절차](../tracks/infra/docs/eks-recovery-design.md) · [기존 코드와 v8 복구 비교 및 실험 계획](../tracks/infra/docs/eks-recovery-v8-gap.md)

## 운영 문서

- [새 실행 기반과 의존성](docs/bootstrap-guide.md) · [Terraform root와 입력](docs/terraform-layout.md) · [원격 state](docs/terraform-state.md) · [CodeBuild 콘솔 구성](docs/codebuild-console.md)
- [Foundation 네트워크](docs/foundation-network.md) · [서비스 CI](docs/service-ci.md) · [웹 ECR](docs/web-ecr.md) · [ECR 게시 권한](docs/ecr-publish.md)
- [비용과 쿼터](../tracks/infra/docs/aws-cost-quotas.md) · [버전과 용량](../tracks/infra/docs/platform-versions.md) · [작업 계획](../tracks/infra/docs/platform-plan.md)
