# Papers v8 인프라 아키텍처

이 문서는 [v8 기획서](../../../docs/product/Papers_기획서_v8.md)와 실제 `main` 코드(`infra/terraform/`, `infra/argocd/`, `.github/workflows/`)를 기준으로 Papers 운영 인프라 아키텍처를 정리한다. 운영 주 리전은 AWS N. Virginia(`us-east-1`)이며, Terraform state·plan S3 버킷만 `ap-northeast-1`에 유지한다. 최신 구축·검증 현황은 [인프라 STATUS](STATUS.md)와 [고도화 로드맵](development-roadmap.md)을 따른다.

## 배치와 책임

```mermaid
flowchart LR
    U[사용자] --> DNS[Route 53] --> CF[CloudFront]
    CF -->|VPC Origin| NLB[사설 NLB] --> IST[Istio Ingress Gateway]
    CF -->|OAC| S3PUB[S3 정적 산출물 · Storybook · 점검 페이지 · 영상]
    IST --> WEB[Papers Web · LMS Web]
    IST --> OPS[Argo CD · Grafana]
    IST --> API[Identity · Document · LMS API · Omoki · AI Lab]
    API --> DB[(RDS MySQL 8.4 LTS)]
    API --> S3PRIV[비공개 S3 · 내보내기/모델/관측]
    API --> EDA[Outbox · SNS · SQS · DLQ]
    EDA --> WRK[Omoki Indexer · Document Receivers · Mail/Export Workers]
    WRK --> Q[(Qdrant)]
    API --> LGW[llm-gateway · CPU LiteLLM]
    API --> AGW[lms-absa-gateway · CPU LiteLLM]
    LGW --> V1[GPU 1번: vllm-shared · Qwen3-14B-FP8]
    AGW --> V1
    LGW --> V2[GPU 2번: vllm-ailab-* 4종 스왑]
    API --> EXT[DeepSeek API · OpenAI Embeddings]
```

| 영역 | 현재 코드 및 운영 구성 |
|---|---|
| 환경·네트워크 | AWS `us-east-1` 전용 VPC(public·private·DB 서브넷 분리). 외부 진입은 Route 53 → CloudFront VPC Origin → 단일 사설 NLB → Istio Ingress Gateway(`paperbird.cloud`, `lms.paperbird.cloud`, `argocd.paperbird.cloud`, `grafana.paperbird.cloud`). 정적 산출물과 Storybook은 별도 S3 + CloudFront 배포로 분리. |
| IaC·수명주기 | Terraform(`bootstrap-*`, `foundation`, `data`, `cluster`, `platform`)을 영속 계층과 일일 종료·재생성 계층(`cluster`/`platform`, NAT Gateway 포함)으로 분리. GitHub Actions(`eks-start.yaml`, `eks-stop.yaml`) + Private VPC CodeBuild GHA 러너(`papers-gha-runner`) + GitHub OIDC로 오케스트레이션. |
| CI/CD·보안 | GitHub Actions가 전 7종 앱의 `linux/arm64` 이미지를 빌드해 ECR에 게시하고 `Trivy`(이미지 + IaC) 취약점 스캔 후 Git 태그를 갱신하면 Argo CD가 `main`을 자동 동기화. |
| 컴퓨팅·스케일링 | 기본 CPU 노드 `t4g.xlarge` ARM64 1대(Standard 크레딧, VPC CNI Prefix Delegation + `maxPods` 확장). `document`·`lms-api` HPA(`1→3`) + Karpenter `cpu-spot`(`t4g.large` Spot, `34.9s` Ready / `6m 20s` 회수 실증). GPU는 Karpenter `gpu-spot`(weight 100) + `gpu-ondemand`(weight 10), `limits.cpu: "8"`(`g6.xlarge` 최대 2대, `WhenEmpty` 2분 자동 회수). |
| 데이터·이벤트 | RDS MySQL 8.4 LTS(`db.t4g.micro`, Single-AZ, Extended Support 비활성, TLS 강제) 1대에 서비스별 스키마(`identity`, `document`, `lms`, `ailab`, `rag`)와 전용 계정 분리. Qdrant는 EKS StatefulSet + gp3 PVC(Velero 스냅샷). 서비스 간 비동기 연동은 Outbox(`FOR UPDATE SKIP LOCKED` + 60초 lease) → SNS → SQS → 소비자 Inbox(`document_inbox`)·Upsert 멱등 처리 + 6개 DLQ Grafana 알람. |
| 서비스 메시·복원력 | Istio Ambient Mesh `1.32.1`(L4 mTLS `STRICT` `ztunnel` + 네임스페이스별 L7 `Waypoint`, 데이터플레인 총 `49m CPU / 131Mi RAM`). L7 `AuthorizationPolicy` 4종(`document-internal`, `qdrant`, `llm-gateway`, `vllm-shared`) 비인가 `403` 차단 실증. `document`·`lms-api` PDB(`maxUnavailable: 1`), `lms-api`·`document`·`identity` `preStop` 5초, `identity` Circuit Breaker(`cb-identity` `DestinationRule`), 워크로드별 Timeout/Retry 적용. |
| 관측성 | Prometheus(`kube-prometheus-stack 94.7.1`, gp3 PVC) + Alloy(`1.16.1`) + Loki(`7.7.0`, S3) + Tempo(`1.24.4`, S3, `metricsGenerator` 활성, `1536Mi` / `GOMEMLIMIT 1200MiB`) + Grafana(`grafana.paperbird.cloud`). 전 7종 앱 W3C `trace_id` 전파 및 `tracesToLogsV2` 상호 점프 실증. Discord 4종 채널(EKS Start, Alertmanager, SQS DLQ, 일일 FinOps Lambda). |

## 적용 기반과 소유권

- 배포 소스는 `main`으로 통일하며, IaC와 수명주기 자동화는 **GitHub Actions + Private VPC CodeBuild GHA 러너(`papers-gha-runner`, CloudWatch 로그 `DISABLED`) + GitHub OIDC**로 운영한다. [ADR-20261208](adr/ADR-20261208-codebuild-and-eks-api-access.md)
- `foundation`은 영구 VPC·서브넷·IGW·S3 Gateway Endpoint·IAM·ECR·Route 53·CloudFront·Velero 백업 버킷을 관리하고, `data`는 RDS MySQL 8.4 LTS·업무 S3·SNS/SQS/DLQ·SSM Bastion(`t4g.nano`)을 관리한다.
- `cluster`는 NAT Gateway·EIP·EKS `1.36`·`t4g.xlarge` 관리형 노드·애드온·Access Entry·Pod Identity 연결을, `platform`은 LBC·Argo CD·Velero Helm 릴리스를 관리한다. NAT Gateway를 `cluster` 수명에 포함해 클러스터 종료 시 유휴 시간 요금을 차단했다.
- EKS API 엔드포인트는 VPC 내부 Private 접속과 운영자 IP(`/32`) 제한 Public 접속을 병행한다. 비밀값 원본은 AWS Secrets Manager / SSM Parameter Store에 두고 External Secrets Operator가 Kubernetes Secret으로 동기화한다.

## 서비스 데이터와 이벤트 흐름

- **스키마와 참조**: 단일 RDS MySQL 8.4 LTS 인스턴스 안에 서비스별 스키마(`identity`, `document`, `lms`, `ailab`, `rag`)와 전용 계정을 둔다. 같은 스키마 내부에서만 외래 키를 사용하며, 타 서비스 엔티티는 ID 값만 저장한다.
- **동기 vs 비동기 경계**:
  - **동기(Fail-Close)**: `document → identity (/v2/auth/me)` 인증·권한 확인은 5초 타임아웃 + `503 IDENTITY_UNAVAILABLE` Fail-Close 원칙을 따르며, Istio `internal-retry-identity`(2회 재시도)와 `cb-identity` Circuit Breaker(`consecutive5xxErrors: 5`, 30초 격리)로 Retry Storm(`-96.7%`)과 연쇄 지연을 차단한다.
  - **비동기(Outbox → SNS/SQS → Inbox/Upsert)**: 문서 변경 인덱싱(`document → omoki-indexer`), 학습 로그·재생 상세·수강평·기준 정보(`lms → document-lms-receiver`), AI Lab 평가 보고서(`ailab → document-lab-receiver`), PDF/CSV 내보내기(`document-export-worker`), 학부모 메일 발송(`document-parent-mail-worker`, 발송 직전 LMS 동의 재확인 후 SES 발송)은 모두 비동기 워커로 분리한다.

## Kubernetes 네임스페이스

| 네임스페이스 | 메시 모드 | 담당 워크로드 |
|---|---|---|
| `argocd` | 비메시 | Argo CD |
| `velero` | 비메시 | Velero 백업·복구 |
| `karpenter` | 비메시 | Karpenter 컨트롤러 |
| `gpu-operator` | 비메시 | NVIDIA GPU Operator · DCGM Exporter |
| `kube-system` | 비메시 | EKS 시스템 애드온 · AWS Load Balancer Controller |
| `istio-system` | 제어·진입 | `istiod`, `ztunnel`, `istio-cni-node`, `papers-gateway-istio` |
| `external-secrets` | 비메시 | External Secrets Operator |
| `papers` | Ambient + Waypoint | `papers-web`, `identity`, `document`, `document-internal`, Document 워커 7종 |
| `lms` | Ambient + Waypoint | `lms-web`, `lms-api`, `lms-internal`, `lms-event-publisher`, `lms-absa`, `lms-absa-gateway` |
| `omoki` | Ambient + Waypoint | `omoki-api`, `omoki-indexer`, `qdrant`, `vllm-shared` |
| `ailab` | Ambient + Waypoint | `ailab-api`, `ailab-outbox`, `llm-gateway`, `vllm-ailab-*` 4종 |
| `observability` | Ambient | Prometheus, Alertmanager, Loki, Tempo, Alloy, Grafana |

## 비용 절감과 복구

- `EKS Stop`은 CloudFront 점검 페이지 전환 → VPC Origin 해제 → Argo CD 자동 동기화 중지 → GPU·NLB 정리 → `papers.io/velero-backup=required` 필수 PVC(Qdrant, Prometheus, Grafana) Velero 백업 및 AWS EBS 스냅샷 교차 확인 → `platform`/`cluster` destroy → 분리된 원본 EBS 정리 순서로 실행된다.
- `EKS Start`는 `papers-eks-start-schedule` (평일 08:30 KST, `ENABLED`)로 자동 실행되며, `restore-and-start`와 `prepare-vpc-origin` 병렬화로 전체 클러스터 재구축 RTO를 **39분 33초 → 33분 15초**로 단축했다. [DR RTO/RPO 보고서](dr-rto-rpo-report.md)
- 2026년 12월 1일~23일 AWS Cost Explorer 실측 총 사용 요금은 **`$129.26`**(주말 종료일 고정비 `$0.72/일`, EKS 컨트롤 플레인 70.1% 절감, CloudWatch `$0.03`)이며, `papers-finops-daily-schedule`(매일 09:00 KST)이 Discord로 일일 비용을 자동 보고한다. [비용 절감 보고서](presentation/cost.md)

## GPU와 LLM 모델 서빙

`us-east-1` G/VT 8 vCPU 쿼터를 `g6.xlarge`(4 vCPU, NVIDIA L4 24 GiB) 최대 2대로 운용하며, 모든 `vllm-*` 매니페스트는 기본 `replicas: 0`으로 유휴 비용 `$0`을 유지한다. 상세 구조는 [GPU 및 LLM 추론 아키텍처](gpu-llm-architecture.md)를 따른다.

| GPU 슬롯 | Deployment / 모델 | 실행 설정 | 경유 프록시 및 용도 |
|---|---|---|---|
| **GPU 1번 (운영 공용)** | `omoki/vllm-shared` (`Qwen3-14B-FP8`) | `--max-model-len 8192`, `--max-num-seqs 32`, `--gpu-memory-utilization 0.90`, prefix caching + chunked prefill | `llm-gateway`(`baduki-chat`, `omoki-guardrail`, `omoki-planner`, `document-report`) + 격리 프록시 `lms-absa-gateway`(`lms-absa`) |
| **GPU 2번 (AI Lab 스왑)** | `ailab/vllm-ailab-*` 4종 중 택 1 (`Qwen3-14B`, `Gemma3-12B`, `Llama3.1-8B`, `Qwen3-4B` FP8) | `VllmSwapRunner` 자동 스왑, Qwen3-14B `--max-num-seqs 32` | `llm-gateway`(`ailab-*`) — AI Lab 후보 모델 평가 및 바둑이 본 답변 생성 |

- 외부 API 분리: `omoki-api` 최종 답변 생성과 `ailab-api` 블라인드 채점(Judge)은 DeepSeek API(`deepseek-chat`), 문서 임베딩은 OpenAI(`text-embedding-3-small`)를 사용한다.
- 실측 검증(`EXP-03`): GPU 2장 물리 분리 바둑이(가드레일 ON)에서 `--max-num-seqs`를 `16 → 32`로 튜닝해 GPU 추가 비용 `$0`으로 동시성 24 `TTFT P95 12.17s → 3.94s (-67.6%)`, 최대 처리량 `45.2 → 66.1 Turns/min (+46.2%)`을 달성했다. [실험 보고서](resilience-and-tuning-experiments.md)
