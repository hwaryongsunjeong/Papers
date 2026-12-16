# 7~8단계 완료 보고서 — `papers_web` GitOps · 관측성 스택 · Karpenter GPU Spot · LLM Gateway

- **실행 일시**: 2026-12-10 ~ 2026-12-11
- **적용 PR**:
  - **7단계 (`papers_web` 배포 & CI/CD)**: PR #51 (`papers_web` Argo CD 매니페스트·`paperbird.cloud` `HTTPRoute`), PR #52 (`main` 이미지 태그 자동 갱신), PR #53 (`papers_web CI` 이름 통일)
  - **8-1 (관측성 스택)**: PR #54 (`papers-observability-prod` S3 · Pod Identity · `kube-prometheus-stack` · Alertmanager · Loki · Tempo · Alloy · Grafana), PR #55 (Loki `/var/loki` `emptyDir` · Tempo S3 엔드포인트), PR #56 (`EKS Stop` 5개 잡 분리 · `root` 자동 동기화 선행 중지 · 수동 5줄 Runbook)
  - **8-2 (AI 서빙 · GPU Spot 기반)**: PR #58 (Karpenter `1.15.4` · Spot 중단 알림 SQS/EventBridge · NVIDIA GPU Operator `v26.7.3` · `g6.xlarge` `NodePool` · LiteLLM Proxy · `replicas: 0` vLLM 매니페스트), PR #59 (`llm-gateway` 메모리 `1Gi`), PR #60 (`llm-gateway` `LITELLM_MASTER_KEY` AWS Secrets Manager ESO 연동)

---

## 1. 7단계 — `papers_web` GitOps 배포 및 자동화

현재 저장소에서 빌드 가능한 첫 서비스인 `apps/papers_web`을 표준 GitOps 템플릿으로 배포하고, 코드 변경 시 수동 개입 없이 배포되는 경로를 완성했다.

- **경로**: `infra/argocd/applications/papers-web/` (`papers` 네임스페이스, Istio Ambient `STRICT` mTLS)
- **CI/CD**: `.github/workflows/papers_web.yaml` (`papers_web CI`)
  - `apps/papers_web/**` 변경이 `main`에 반영되면 ARM64 빌드 → ECR(`papers/web:<sha>`) 푸시 → `deployment.yaml` 이미지 태그 자동 커밋(`f9b186c`) → Argo CD 자동 롤아웃 (`#48548715304` 1m 35s 통과)
- **실접속 검증**: `https://paperbird.cloud/` → **`HTTP 200`** (CloudFront 무료 티어 → VPC Origin → 내부 NLB → Istio Gateway → `papers-web`)
- *(후속 `identity`, `document`, `lms_web`, `lms_api`, `omoki`, `ailab`은 구현 완료 시 동일 GitOps 패턴으로 순차 편입)*

---

## 2. 8-1 — 관측성 스택 (`observability` 네임스페이스)

모든 Helm 컴포넌트는 Argo CD **Multi-Source**(`sources:` — Helm 차트 + Git `values/*.yaml`)로 선언했다.

| 컴포넌트 | 차트 버전 | 스토리지 / 보존 | 실환경 검증 결과 |
|---|---|---|---|
| **Prometheus + Alertmanager** | `kube-prometheus-stack` `94.7.1` | `gp3` 10Gi PVC (`papers.io/velero-backup=required`, 15일) | `Synced / Healthy`, EKS 관리형 Control Plane 4종 비활성화, Alertmanager 활성화 |
| **Grafana** | 내장 (`13.4.0`) | Prometheus · Loki · Tempo 데이터소스 자동 프로비저닝 | `https://grafana.paperbird.cloud/api/health` → **`HTTP 200`** |
| **Loki (SingleBinary)** | `loki` `7.7.0` | 비공개 S3 `papers-observability-prod` (30일 만료, Pod Identity) | `Synced / Healthy`, `s3://papers-observability-prod/fake/...` 실시간 로그 청크 적재 확인 |
| **Tempo (SingleBinary)** | `tempo` `1.24.4` | 비공개 S3 `papers-observability-prod` (`tempo/`, 30일 만료, Pod Identity) | `Synced / Healthy`, OTLP gRPC `4317` / HTTP `4318` 대기 |
| **Grafana Alloy** | `alloy` `1.16.1` | DaemonSet (로컬 스토리지 없음) | `Synced / Healthy`, 클러스터 Pod 로그 → Loki, OTLP → Tempo 전달 |

---

## 3. 8-2 — Karpenter GPU Spot · NVIDIA GPU Operator · LLM Gateway

버지니아 `us-east-1` G/VT Spot **8 vCPU 쿼터** 제약에 맞춰 최대 2×`g6.xlarge`(NVIDIA L4 24GB) 구조와 유휴 GPU 비용 **\$0** 자동 축소 기반을 완성했다.

- **Karpenter (`1.15.4`, `karpenter` 네임스페이스)**:
  - `foundation`: `papers-workload-karpenter` Pod Identity IAM 역할, Spot 중단 알림 SQS(`papers-karpenter-interruption`) + EventBridge 규칙 4종, Private 서브넷 `karpenter.sh/discovery=papers` 태그
  - `cluster`: `karpenter` EKS Pod Identity 연결, EKS 클러스터 SG `karpenter.sh/discovery=papers` 태그
  - `EC2NodeClass/gpu-spot` (`al2023@latest`, `100Gi gp3`) · `NodePool/gpu-spot` (`g6.xlarge` Spot 전용, `limits.cpu: "8"`, `WhenEmpty` 5분 축소) 모두 **`READY=True`** (`NODES=0`)
- **NVIDIA GPU Operator (`v26.7.3`, `gpu-operator` 네임스페이스)**:
  - EKS AL2023 GPU AMI 내장 드라이버/툴킷 재사용(`driver.enabled=false`, `toolkit.enabled=false`), `devicePlugin` + `dcgmExporter`(`ServiceMonitor` 활성화 → Prometheus/Grafana 자동 수집) + 추후 Time-Slicing(시분할) 대응
- **CPU LLM Gateway & vLLM 매니페스트 (`ailab`/`omoki`)**:
  - `ailab/llm-gateway` (LiteLLM Proxy): AWS Secrets Manager(`papers/ailab/llm-gateway`, `us-east-1`) → ESO `ExternalSecret/llm-gateway-secret` (`SecretSynced / True`) 연동, `1/1 Running` (`Synced / Healthy`)
  - 역할별 가상 모델 별칭(`baduki-chat`/`ailab-eval` → `vllm-ailab`, `omoki-guardrail`/`omoki-planner`/`document-report` → `vllm-shared`) + Prometheus `/metrics` 노출
  - `vllm-ailab`, `vllm-shared`는 기본 **`replicas: 0`** 유지 (필요 시 `1`로 스케일업해 Karpenter 프로비저닝)

---

## 4. 실물 PVC 전체 종료·복구 사이클 검증

- **종료 (`EKS Stop` [#48573793052](https://github.com/hwaryongsunjeong/Papers/actions/runs/48573793052), 16m 3s)**: 5개 잡 전부 성공, **Qdrant + Prometheus `gp3` PVC 2종** Velero 백업(`pvc-data-48573793052`) · EBS 스냅샷 검증 · 분리된 원본 EBS 정리 완료
- **복구 (`EKS Start` [#48695061235](https://github.com/hwaryongsunjeong/Papers/actions/runs/48695061235))**: 7개 잡 전부 성공, Qdrant·Prometheus `gp3` PVC 2종 정상 복원·바인딩 및 `paperbird.cloud` · `argocd.paperbird.cloud` · `grafana.paperbird.cloud` 3개 도메인 모두 `HTTP 200` 복구 확인

---

## 5. 다음 단계 (9단계)
- 장애·복구(Karpenter GPU 노드 포함 `EKS Stop` 정리 보강)·비용 종합 검증, `llm-gateway` 메모리/경량화 검토 및 운영 인계 문서 마감
