# 인프라

Papers는 AWS N. Virginia(`us-east-1`)에서 운영한다(Terraform state·plan 버킷만 `ap-northeast-1`). Terraform·CodeBuild가 AWS 기반과 EKS를 관리하고, GitHub Actions가 이미지를 ECR에 게시하며 Argo CD가 `main`의 선언을 배포한다. 외부 요청 경로는 CloudFront VPC origin → 사설 NLB → Istio Ingress Gateway다. Argo CD·Grafana도 이 경로로 공개하고 각 제품의 사용자 이름·비밀번호 로그인을 사용한다. 워크로드 간 통신은 Istio Ambient mTLS로 보호한다. GPU Spot 노드는 Karpenter로 관리하고 KEDA는 필요한 워크로드에 선택적으로 적용한다. [v8 인프라 아키텍처](../tracks/infra/docs/architecture-v8.md) · [SPEC](../docs/SPEC.md)

Kubernetes 네임스페이스는 `argocd`, `velero`, `kube-system`, `istio-system`, `external-secrets`, `karpenter`, `gpu-operator`, `papers`, `lms`, `omoki`, `ailab`, `observability`로 구성한다. 상세 워크로드 배치는 [인프라 아키텍처](../tracks/infra/docs/architecture-v8.md#kubernetes-네임스페이스)를 따른다.

## 목표 저장소 구조

아래 트리는 모노레포 기준이다. `목표` 표시는 후속 구현 경로다. 기존 GitOps와 CI 설정의 실제 전환 여부는 [인프라 전환 현황](../tracks/infra/docs/STATUS.md)에서 확인한다.

```text
Papers/
├── .github/workflows/       # 서비스 검사와 ECR 이미지 게시
└── infra/
    ├── terraform/
    │   ├── bootstrap-identity/ # 초기 IAM 사용자와 읽기 전용 정책
    │   ├── bootstrap-storage/  # Terraform state·plan S3 버킷
    │   ├── bootstrap-cicd/     # CodeBuild GHA 러너와 GitHub OIDC 역할
    │   ├── foundation/         # VPC, S3 Gateway, ECR, IAM, Velero·점검 버킷, CloudFront·ACM·Route 53, Karpenter SQS/EventBridge
    │   ├── data/               # RDS MySQL, 서비스별 S3 3종, SNS/SQS/DLQ, SES DKIM
    │   ├── cluster/            # NAT Gateway, EKS, 노드, 관리형 애드온, Pod Identity 연결
    │   └── platform/           # LBC·Argo CD·Velero Helm 릴리스와 values
    ├── argocd/
    │   ├── root-app.yaml
    │   └── applications/
    │       ├── cluster-baseline/ # gp3 StorageClass, 네임스페이스, 개발자·tf-plan RBAC
    │       ├── velero/           # 스냅샷 클래스, 라벨 백업 스케줄
    │       ├── istio/            # Gateway API CRDs, Ambient 1.32.1 멀티소스, 사설 NLB Gateway·STRICT mTLS
    │       ├── external-secrets/ # ESO 멀티소스, AWS Secrets Manager · Parameter Store ClusterSecretStore
    │       ├── karpenter/        # Karpenter 1.15.4, NVIDIA GPU Operator v26.7.3, g6.xlarge Spot NodePool
    │       ├── qdrant/           # 오목이 RAG Qdrant StatefulSet · gp3 PVC (Velero 백업 대상)
    │       ├── observability/    # kube-prometheus-stack(Alertmanager·Grafana) · Loki · Tempo · Alloy
    │       ├── llm-gateway/      # LiteLLM Proxy(ESO 시크릿·ServiceMonitor) + replicas: 0 vLLM 매니페스트
    │       ├── papers-web/       # Papers 웹 배포 선언 및 paperbird.cloud HTTPRoute
    │       ├── identity/         # 이하 후속 업무 서비스 배포 선언 (목표)
    │       ├── document/
    │       ├── lms-web/
    │       ├── lms-api/
    │       ├── omoki/
    │       └── ailab/
    └── docs/               # 네트워크, Terraform, CI, 종료·복구 및 운영 절차
```

S3 원격 state와 저장 plan은 별도 버킷에 보관한다. Terraform으로 초기 저장소와 실행 기반을 구성하고 클러스터 밖에 유지한다. 최초 적용과 state 이관은 [bootstrap 절차](terraform/bootstrap-storage/README.md)를 따른다. Kubernetes 업무 선언은 Argo CD가, EKS 관리형 애드온과 부트스트랩 Helm 릴리스는 Terraform이 관리한다. 인덱싱과 실험 코드는 각각 `apps/omoki`와 `apps/ailab`에 둔다.

클러스터 종료·복구는 GitHub Actions Reusable Workflow([eks-stop.yaml](../.github/workflows/eks-stop.yaml), [eks-start.yaml](../.github/workflows/eks-start.yaml))가 실행한다. 종료 시 CloudFront 점검 페이지 전환 → NLB 정리 → 지정 PVC 백업 확인 → `platform` → `cluster`(NAT 포함) 순으로 내린다. 재기동은 `cluster` → `platform` → Velero PVC 복구 → `root-app.yaml` 적용 → CloudFront VPC Origin 연결 순으로 복원한다. [파이프라인 구조](docs/eks-lifecycle-workflows.md) · [종료·복구 설계](../tracks/infra/docs/eks-recovery-design.md)

## 운영 문서

- **[운영 인계서 & Runbook](../tracks/infra/docs/runbook/operations-handover.md)** *(신규 합류자·일상 운영·장애 대응·월간 비용표)*
- [새 실행 기반과 의존성](docs/bootstrap-guide.md) · [Terraform root와 입력](docs/terraform-layout.md) · [원격 state](docs/terraform-state.md) · [CodeBuild 콘솔 구성](docs/codebuild-console.md)
- [Foundation 네트워크](docs/foundation-network.md) · [서비스 CI](docs/service-ci.md) · [웹 ECR](docs/web-ecr.md) · [ECR 게시 권한](docs/ecr-publish.md)
- [비용과 쿼터](../tracks/infra/docs/aws-cost-quotas.md) · [버전과 용량](../tracks/infra/docs/platform-versions.md) · [작업 계획](../tracks/infra/docs/platform-plan.md)
