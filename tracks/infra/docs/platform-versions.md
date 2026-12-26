# 플랫폼 버전과 용량 기준

이 문서는 Papers 운영 클러스터(`us-east-1`)에 실제 배포·검증된 플랫폼 컴포넌트 버전과 노드 용량 실측 기준을 코드(`infra/terraform/`, `infra/argocd/`) 근거로 정리한다.

## 1. 운영 확정 플랫폼 버전 (코드 기준)

| 구성요소 | 운영 확정 버전 | 코드 경로 / 비고 |
| --- | --- | --- |
| **Amazon EKS / Kubernetes** | **`1.36`** (`v1.36.8-eks-8332631`) | `infra/terraform/cluster/eks.tf` (표준 지원 2027-08-02까지) |
| **노드 OS / 런타임** | Amazon Linux 2023 (`containerd 2.3.7`) | ARM64(CPU) + AMD64 NVIDIA(GPU) |
| **RDS MySQL** | **`8.4` LTS** (`8.4.13`, `db.t4g.micro`) | `infra/terraform/data/rds.tf` (Extended Support 비활성, `performance_schema=1`, `slow_query_log=1`) |
| **Terraform** | `1.17.3` | GitHub Actions / CodeBuild 러너 통일 |
| **Istio Ambient Mesh** | **`1.32.1`** | `istio-base`, `istiod`, `istio-cni`, `ztunnel` (`infra/argocd/applications/istio/`) |
| **Karpenter** | **`1.15.4`** | `infra/argocd/applications/karpenter/karpenter.yaml` |
| **NVIDIA GPU Operator** | **`v26.7.3`** | `infra/argocd/applications/karpenter/gpu-operator.yaml` |
| **Argo CD** | **`3.6.3`** | `infra/terraform/platform/` |
| **AWS Load Balancer Controller** | `3.7.0` | `infra/terraform/platform/` |
| **Velero** | `v1.18.2` | `infra/terraform/platform/` |
| **kube-prometheus-stack** | **`94.7.1`** | `infra/argocd/applications/observability/kube-prometheus-stack.yaml` |
| **Loki** | **`7.7.0`** | `infra/argocd/applications/observability/loki.yaml` (S3 백엔드) |
| **Tempo** | **`1.24.4`** | `infra/argocd/applications/observability/tempo.yaml` (`metricsGenerator` 활성, `1536Mi` / `GOMEMLIMIT 1200MiB`) |
| **Grafana Alloy** | **`1.16.1`** | `infra/argocd/applications/observability/alloy.yaml` (`grpc-otlp` 4317 + 4318) |
| **vLLM 추론 서버** | **`v0.35.0`** | ECR 미러(`papers/vllm-openai:v0.35.0`), `--max-num-seqs 32` |
| **EKS 관리형 애드온 (`1.36`)** | VPC CNI `v1.23.3`, CoreDNS `v1.14.7`, kube-proxy `v1.36.0`, Pod Identity `v1.4.1`, EBS CSI `v1.69.0` | `infra/terraform/cluster/` |

## 2. 노드 인스턴스 구성 및 용량 실측

| 노드 역할 | 인스턴스 타입 / 아키텍처 | 과금·배치 정책 | 실측 용량 및 검증 결과 |
| --- | --- | --- | --- |
| **기본 CPU 노드 (상시 1대)** | `t4g.xlarge` (4 vCPU, 16 GiB, ARM64) | On-Demand, Standard CPU 크레딧, gp3 40 GiB | VPC CNI Prefix Delegation + `maxPods` 확장 적용. 평시 allocatable `3920m` 중 `3570m`(91%) / 메모리 `10304Mi`(69%)로 30+ 시스템·앱 파드 안정 수용. Istio Ambient 데이터플레인은 `49m CPU / 131Mi RAM`만 사용(Sidecar 대비 메모리 ~90~94% 절감). |
| **탄력 CPU 노드 (피크 확장)** | `t4g.large` (2 vCPU, 8 GiB, ARM64) | Karpenter `cpu-spot` Spot, `consolidateAfter: 5m` | `lms-api` 402.84 RPS 부하 시 HPA `1→3`에 연동해 **34.9초 만에 Ready 합류**, 부하 종료 후 **6분 20초 만에 자동 회수** 실증. Spot 강제 드레인 시 `PDB(maxUnavailable: 1)` 순차 이전 검증 완료. |
| **GPU 추론 노드 (최대 2대)** | `g6.xlarge` (4 vCPU, 16 GiB, L4 24 GiB, AMD64) / `g6.2xlarge` | Karpenter `gpu-spot`(weight 100) + `gpu-ondemand`(weight 10), `limits.cpu: "8"`, `WhenEmpty 2m` | `nvidia.com/gpu=true:NoSchedule` taint 격리. `g6.xlarge` Spot 노드 기동 `1m 10s`, S3 15.21 GiB 모델 복사 `2m 9s`. `--max-num-seqs 32` 기준 바둑이 최대 **`66.1 Turns/min`**(`100%` 성공) 실증. |
| **DB 관리 Bastion** | `t4g.nano` (ARM64) | 상시/필요 시 SSM Session Manager | 공개 IP 없이 private DB 서브넷 RDS 포트 포워딩 전용. |

## 3. 아키텍처 전환 이력 요약

- **CPU 아키텍처**: 초기 도쿄 리전 x86 후보(`m7i.xlarge` `$0.2604/hr`, `t3.xlarge` `$0.2176/hr`)에서 `us-east-1` **ARM64 `t4g.xlarge` (`$0.1344/hr`)**로 전환해 시간 단가를 19.2%~48.4% 절감하고, 전 7종 앱 CI 빌드와 Trivy 스캔 플랫폼을 `linux/arm64`로 통일했다.
- **RDS 수명주기**: MySQL `8.0.46` Extended Support 과금 상태를 `8.4.13` LTS 인플레이스 업그레이드 및 `open-source-rds-extended-support-disabled` 설정으로 차단했다.
