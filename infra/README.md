# 인프라

AWS·EKS, Terraform, GitOps 배포, 관측·복구, KFP·KServe 실행 환경을 관리한다. Terraform은 foundation(네트워크·ECR·영구 IAM), data(RDS·S3·백업), cluster(EKS·노드 그룹·애드온)로 나눈다. GitOps는 애플리케이션과 플랫폼의 Kubernetes 구성을 관리한다. 스택은 [SPEC](../docs/SPEC.md), 세부 자원 소유권은 인프라 ADR을 따른다.

서비스 배포 구성은 이 영역에 두고 [RAG 인덱서](../apps/rag/README.md) 코드는 MSA 소유권에 따라 서비스 아래에 둔다.

## 목표 구조

아래는 #32에서 문서화한 인프라 저장소 설계다. Terraform·Argo CD 구성은 구현 전이다. [인프라 트랙 규칙](../tracks/infra/CLAUDE.md)

```text
papers-infra/
├── README.md
│
├── .github/
│   └── workflows/
│       ├── terraform-check.yaml
│       └── argocd-check.yaml
│
├── terraform/
│   ├── foundation/
│   │   ├── backend.tf
│   │   ├── providers.tf
│   │   ├── versions.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── network.tf
│   │   ├── ecr.tf
│   │   ├── messaging.tf
│   │   ├── iam.tf
│   │   └── operations.tf ...
│   │
│   ├── data/
│   │   ├── backend.tf
│   │   ├── providers.tf
│   │   ├── versions.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── rds.tf
│   │   ├── s3.tf
│   │   └── backup.tf ...
│   │
│   ├── cluster/
│   │   ├── backend.tf
│   │   ├── providers.tf
│   │   ├── versions.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── eks.tf
│   │   ├── node-groups.tf
│   │   ├── addons.tf
│   │   ├── access.tf
│   │   ├── argocd.tf
│   │   └── argocd-values.yaml ...
│   │
│   └── modules/
│
├── argocd/
│   ├── root-app.yaml
│   │
│   └── applications/
│       ├── namespaces/
│       │
│       ├── aws-load-balancer-controller/
│       │   ├── application.yaml
│       │   └── values.yaml
│       │
│       ├── karpenter/
│       │   ├── application.yaml
│       │   ├── values.yaml
│       │   └── resources/
│       │       ├── nodepool-cpu.yaml
│       │       ├── nodepool-gpu.yaml
│       │       └── ec2nodeclass.yaml
│       │
│       ├── external-secrets/
│       │   ├── application.yaml
│       │   └── values.yaml
│       │
│       ├── istio-base/
│       │   ├── application.yaml
│       │   └── values.yaml
│       ├── istiod/
│       │   ├── application.yaml
│       │   └── values.yaml
│       ├── istio-cni/
│       │   ├── application.yaml
│       │   └── values.yaml
│       ├── istio-ztunnel/
│       │   ├── application.yaml
│       │   └── values.yaml
│       ├── istio-ingress/
│       │   ├── application.yaml
│       │   ├── values.yaml
│       │   └── resources/
│       │
│       ├── kube-prometheus-stack/
│       ├── loki/
│       ├── tempo/
│       ├── alloy/
│       │
│       ├── kubeflow-pipelines/
│       ├── kserve/
│       │
│       ├── web/
│       ├── identity/
│       ├── document/
│       ├── absa/
│       ├── absa-model/
│       ├── rag-api/
│       ├── rag-indexer/
│       ├── llm/
│       └── qdrant/ ...
│
├── operations/
│   ├── codebuild/
│   ├── step-functions/
│   └── scripts/
│       ├── shutdown/
│       ├── restore/
│       └── verify/
│
└── docs/
    ├── ownership.md
    ├── deployment.md
    ├── shutdown-restore.md
    └── decisions/ ...
```

## 디렉터리 역할

- **`.github/workflows/`**: Terraform과 Argo CD 구성의 정적 검사 및 CI를 관리한다.
- **`terraform/foundation/`**: 네트워크, ECR, 메시징, IAM 등 공통 기반 AWS 리소스를 관리한다.
- **`terraform/data/`**: RDS, S3, 백업 등 데이터 계층을 관리한다.
- **`terraform/cluster/`**: EKS, 노드 그룹, EKS Add-on, 접근 권한과 Argo CD 설치를 관리한다.
- **`terraform/modules/`**: 여러 Terraform 구성에서 재사용하는 모듈을 둔다.
- **`argocd/root-app.yaml`**: `argocd/applications/` 아래의 Application을 등록하는 App of Apps 진입점이다.
- **`argocd/applications/`**: 플랫폼 구성요소와 Papers 서비스를 Application 단위로 관리한다. 외부 Helm·OCI chart는 `values.yaml`로 설정하고, 추가 CR과 Kubernetes 리소스는 각 Application의 `resources/`에 둔다.
- **`operations/`**: 비용 절감을 위한 종료·복구와 운영 검증 자동화를 관리한다.
- **`docs/`**: 소유권, 배포 절차, 종료·복구 절차와 주요 설계 결정을 기록한다.
