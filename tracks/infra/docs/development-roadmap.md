# Infra Development Roadmap

> Papers 인프라·DevOps·클라우드 운영 완성도 고도화 및 정량 검증 계획을 관리하는 문서입니다.
> 모든 항목은 실제 적용 전 설계/협의 상태를 기록하고, 완료 시 실측 수치(증빙)를 함께 남깁니다.

---

## 1. 로드맵 요약 표

| ID | 우선순위 | 카테고리 | 항목 | 협업 트랙 | 상태 |
|---|---|---|---|---|---|
| DEV-01 | P1 | Perf | [k6 부하 테스트 (웹 API + LLM)](load-test-autoscaling-report.md) | `infra`, `ai`, `fullstack` | `[완료]` |
| DEV-02 | P1 | Sec | Istio L7 `AuthorizationPolicy` | `infra`, `security` | `[완료]` |
| DEV-03 | P1 | DevSecOps | GHA `Trivy` 이미지·IaC 취약점 스캔 | `infra`, `harness` | `[완료]` |
| DEV-04 | P1 | DR | [DR 지표(RTO/RPO) 실측 문서화 및 기동 시간(RTO) 단축 개선](dr-rto-rpo-report.md) | `infra` | `[완료]` |
| DEV-05 | P1 | Resilience | [SQS DLQ 알람 및 재처리(Redrive) 절차](runbook/sqs-dlq-redrive.md) | `infra`, `fullstack` | `[완료]` |
| DEV-06 | P1 | Resilience | [`PodDisruptionBudget(PDB)` + Istio Timeout/Retry/Circuit Breaker](resilience-and-tuning-experiments.md) | `infra` | `[완료]` |
| DEV-07 | P1 | Observability | End-to-End OTel 트레이싱 (Tempo ↔ Loki) | `infra`, `fullstack`, `ai` | `[완료]` |
| DEV-08 | P1 | Scaling | [HPA + Karpenter 2단 오토스케일링 검증](load-test-autoscaling-report.md) | `infra` | `[완료]` |
| DEV-09 | P2 | FinOps / RPA | 일일 AWS 비용 리포트 자동화 봇 (Cost Explorer → Lambda → Discord) | `infra` | `[완료]` |
| DEV-10 | P2 | SecOps / Audit | 클라우드 보안 감사 자동 알림 (CloudTrail → EventBridge → Discord) | `infra`, `security` | `[취소 — 보안 협의]` |
| DEV-11 | P2 | Governance | Policy-as-Code (Kyverno Audit 모드) | `infra`, `security` | `[선택 확장]` |

---

## 2. 항목별 실행 계획

### DEV-01. k6 부하 테스트 (웹 API + LLM)
- **목적 (어필 포인트)**: 인프라 구축을 넘어 실제 트래픽 부하에서 병목 지점, Karpenter 스케일아웃 시간, 적정 인스턴스 사이징을 정량 수치로 검증.
- **구현 방식**:
  - **웹/백엔드 API**: `papers-web`, `document`, `identity`, `lms-api` 주요 엔드포인트 대상 단계적 VU 증가 시나리오 (`ramping-vus`).
  - **LLM (`llm-gateway` / `vllm`)**: OpenAI 호환 API(`POST /v1/chat/completions`)로 Non-streaming(E2E 지연·TPS) 및 SSE Streaming(`stream: true`, **TTFT**·**ITL**) 부하 주입.
  - 부하 실행 중 Grafana에서 `vllm:gpu_cache_usage_perc`, `vllm:num_requests_waiting`, DCGM GPU 지표, Karpenter 노드 프로비저닝 시간을 동시 캡처.
- **완료 기준 & 수집할 정량 지표**:
  - 일반 API: 최대 안정 RPS, P95 지연시간, 에러율 0% 유지 한계선.
  - LLM: 동시 요청 수별 TTFT(목표 < 1.5s), 초당 토큰 생성량(TPS), KV 캐시 포화 임계 동시성.
  - 테스트 스크립트 및 결과 리포트 문서화.
- **실측 결과 (2026-12-23, [load-test-autoscaling-report.md](load-test-autoscaling-report.md))**:
  - 외부 웹·API (`k6`, 15→40→70 VU, 3m20s): 총 `26,722건` (`133.52 RPS`), 에러율 `0.00%`, P95 `376.95ms`
  - 내부 `lms-api` (`k6`, 20→40 VU, 90s): 총 `36,264건` (`402.84 RPS`), 에러율 `0.00%`, P95 `153.06ms`
  - 실제 바둑이 GPU 2장 물리 분리(`GPU 1: vllm-shared [baduki-chat]` 가드레일 전용 + `GPU 2: vllm-ailab-qwen14b [ailab-qwen3-14b-fp8]` 본 답변 전용, `max_tokens: 800`, Short ~920 tok / Long ~1,250 tok 혼합) A/B 테스트:
    - 가드레일 OFF(`model_only`) vs ON(`service`, `output_harm_check=True`): GPU 분리 덕분에 동시성 1~24 전 구간에서 가드레일 비중 `8.8~12.2%` (`output_guard` P95 `1.24s`)로 안정 유지, 동시성 16에서 처리량 포화(`44.6 Turns/min`, E2E P95 `21.21s`)
    - 동시성 24(과부하)에서는 처리량 정체(`45.2 Turns/min`, +1.3%) 대비 GPU 2번 `generation TTFT P95`가 `3.11s → 12.17s`(3.9배)로 급증하며 E2E P95 `30.22s` 도달. 단, KV 캐시 피크는 GPU 1 `4.2%` / GPU 2 `25.9%`로 여유 확인 → `--max-num-seqs 16` 상향 튜닝 및 Circuit Breaker 도입 근거 확보.

### DEV-02. Istio L7 `AuthorizationPolicy`
- **목적 (어필 포인트)**: Ambient Mesh의 L4 mTLS(`ztunnel`)를 넘어, Waypoint 기반 **Zero-Trust L7 서비스 간 최소 권한 인가** 구현.
- **구현 방식**:
  - `security` 트랙과 서비스 간 허용 호출 매트릭스 합의 (예: `document-internal`은 `omoki-indexer`만 호출 허용, `llm-gateway`는 `omoki`/`ailab`/`document`만 호출 허용 등).
  - 네임스페이스별 `targetRefs` (Waypoint `Gateway` 대상)로 L7 `AuthorizationPolicy` 선언.
  - `DRY_RUN` / 감사 검증 후 강제 적용.
- **완료 기준 & 수집할 정량 지표**:
  - 비인가 파드에서 내부 API 호출 시 `403 RBAC: access denied` 차단 확인.
  - 정상 서비스 간 호출 100% 통과 확인.
- **실측 결과 (2026-12-22, PR #257 반영 후)**:
  - `papers/document-internal:4021`: 비인가(`lms/lms-api`) → `403 RBAC: access denied` / 인가(`papers/document`) → `401 INTERNAL_UNAUTHORIZED` (앱 정상 도달)
  - `omoki/qdrant:6333`: 비인가(`papers/document`) → `403 RBAC: access denied` / 인가(`omoki/omoki-api`) → `200 all shards are ready`
  - `ailab/llm-gateway:4000`: 비인가(`lms/lms-api`) → `403 RBAC: access denied` / 인가(`papers/document`) → `200 "I'm alive!"`
  - `omoki/vllm-shared:8000`: 비인가(`lms/lms-api`) → `403 RBAC: access denied` (Waypoint 선차단 확인)

### DEV-03. GHA `Trivy` 이미지·IaC 취약점 스캔
- **목적 (어필 포인트)**: 배포 전 CI 단계에서 컨테이너 이미지와 Terraform/K8s 매니페스트 취약점을 사전 차단하는 Shift-Left DevSecOps 파이프라인 구축.
- **구현 방식**:
  - 백엔드·프론트엔드 이미지 빌드 워크플로우(`.github/workflows/*.yaml` — `harness` 트랙 분리 PR)에 `aquasecurity/trivy-action` 스텝 추가 (`CRITICAL,HIGH` 스캔, 초기에는 리포트/경고 → 안정화 후 `exit-code: 1` 게이팅).
  - Terraform 코드(`infra/terraform/**`) 대상 `trivy config` 정적 보안 점검 추가.
- **완료 기준 & 수집할 정량 지표**:
  - 전 서비스 CI 빌드에서 Trivy 리포트 출력 및 탐지된 주요 취약점 조치 전/후 건수 기록.
- **실측 결과 (2026-12-22, PR #256·#289·#290 반영 후 — 커밋 `1b058382` 기준 전 서비스 ARM64 스캔 통과)**:
  - IaC 스캔(`trivy-iac.yaml`): `infra/terraform` + `infra/argocd` 정적 점검 17초 통과
  - 앱 7종 이미지 스캔 (`TRIVY_PLATFORM: linux/arm64`, `ignore-unfixed: true`, `CRITICAL,HIGH`):
    - `identity`, `lms-api`, `papers-web`, `lms-web`: OS `HIGH 18 / CRITICAL 0` + Node/pnpm 계층 `HIGH 32 / CRITICAL 0`
    - `document`: OS(Chromium 포함) `HIGH 51 / CRITICAL 2` + Node/pnpm 계층 `HIGH 32 / CRITICAL 0`
    - `omoki`: `HIGH 3 / CRITICAL 0`
    - `ailab`: `HIGH 0 / CRITICAL 0` (발견 0건)

### DEV-04. DR 지표(RTO/RPO) 실측 문서화 및 기동 시간(RTO) 단축 개선
- **결과 리포트**: [dr-rto-rpo-report.md](dr-rto-rpo-report.md)
- **목적 (어필 포인트)**: 일일 `EKS Stop → Start`와 Velero PVC 백업/복구 운영 이력을 바탕으로, 클러스터 완전 손실 시 실제 RTO/RPO를 수치화하고 **병목 구간을 직접 개선해 복구 시간을 단축(Before/After)**한 성과를 증명.
- **구현 방식**:
  - **1단계(현황 실측)**: 최근 `EKS Start` 실행 이력에서 단계별 소요 시간 분석 (예: `Cluster Apply` ~16m, `Platform Apply` ~2m, `Velero+Argo CD` ~6m, `CloudFront VPC Origin 연결` ~10m → 총 ~34m).
  - **2단계(RTO 단축 개선 도전)**:
    - **CloudFront VPC Origin 생성 앞당기기/병렬화**: NLB(`papers-gateway-istio`)는 `sync-wave: -12` 초반에 생성되므로, 전체 앱 Sync 완료를 기다리지 않고 NLB 준비 직후 VPC Origin 생성을 병렬 시작해 5~8분 이상 단축 검토.
    - **Argo CD Sync-Wave 및 헬스체크 대기 최적화**: 불필요한 직렬 대기 구간 점검 및 이미지 풀 지연 최소화.
  - **3단계(문서화)**: 영속 데이터별(RDS, S3, Velero EBS PVC) RPO/RTO 표와 개선 전/후 실측 비교 정리.
- **완료 기준 & 수집할 정량 지표**:
  - 개선 전/후 단계별 RTO 비교 표(단축 시간 및 단축률 %), 스토리지별 RPO 표, 복구 직후 데이터 정합성 검증 체크리스트 문서화.

### DEV-05. SQS DLQ 알람 및 재처리(Redrive) 절차
- **목적 (어필 포인트)**: LMS → Document, 학부모 메일 등 비동기 이벤트 아키텍처에서 실패 메시지 유실을 방지하고, 장애 감지부터 재처리까지 운영 루프를 완성.
- **구현 방식**:
  - AWS CloudWatch Alarm (`ApproximateNumberOfMessagesVisible > 0` on `*-dlq`) → SNS/Lambda → Discord 즉시 알림 (또는 Grafana CloudWatch Alert Rule 활용).
  - DLQ 메시지 원인 분석 → 수정 → SQS StartMessageMoveTask(Redrive) 재처리 절차 런북 작성.
- **완료 기준 & 수집할 정량 지표**:
  - 테스트 실패 메시지 DLQ 유입 시 1~5분 내 Discord 알림 수신 확인.
  - Redrive를 통한 정상 재처리 검증 및 런북 문서화.
- **실측 결과 (2026-12-22)**:
  - Grafana CloudWatch Alert Rule `SQS DLQ Messages Detected` (`fg7wae6llko3ke`, 6개 `*-dlq` 전체 감시, `dropNN`) + Discord Default Policy 연결 완료
  - 실운영 `papers-document-parent-mail-jobs-dlq` 대기 메시지 **7건**을 실제 감지(`Firing`) → 확인·Purge 후 `Normal` 전환 확인
  - 재처리 절차 런북([sqs-dlq-redrive.md](runbook/sqs-dlq-redrive.md)) 작성 완료

### DEV-06. `PodDisruptionBudget(PDB)` + Istio Timeout/Retry/Circuit Breaker
- **목적 (어필 포인트)**: 노드 축소·롤링 배포 시 무중단 가용성을 보장하고, 하류 서비스 지연/장애가 전체 시스템으로 전파되지 않도록 트래픽 가드레일 적용.
- **PDB 미적용 시 발생 가능했던 문제 (도입 배경)**:
  - **Karpenter `cpu-spot` 축소/Spot 중단 시 동시 축출 위험**: HPA(`1→3`)로 확장된 `document`·`lms-api` 파드가 `cpu-spot`(`t4g.large`, `consolidateAfter: 5m`)에 배치된 상태에서 Spot 2분 중단 또는 부하 종료 후 Consolidation이 일어나면, PDB 없이는 해당 노드의 파드가 한꺼번에 축출되어 일시적 503이 발생할 수 있음.
  - **노드 롤링 교체/업그레이드 시 가용성 공백**: PR #183(`t4g.xlarge` 롤링 교체)처럼 노드 드레인이 수행될 때 `maxUnavailable: 1` PDB가 있어야 멀티 레플리카 파드가 순차 이전되며 무중단 가용성을 유지함(평소 `replicas=1`일 때는 드레인을 막지 않음).
- **구현 방식**:
  - **PDB (1차 적용)**: HPA 대상 핵심 서비스(`document`, `lms-api`)에 `maxUnavailable: 1` 설정.
  - **Istio Timeout / Retry (1차 적용)**:
    - 외부 인그레스 `HTTPRoute`: 일반 API(`identity` 10s/8s, `document` 15s/12s, 강좌 보고서 45s/40s) vs LLM 장시간 API(`omoki` 180s/170s, `ailab` 300s/290s) 분리.
    - 내부 메시 `VirtualService`: `identity` 일시 연결/503 오류 2회 재시도(`5s` 타임아웃), `llm-gateway` 재시도 비활성(`attempts: 0`, `120s` 타임아웃).
  - **Istio Circuit Breaker (`DestinationRule`, 2차 — `DEV-01` k6 실측 후 적용)**:
    - 사전 임의 수치로 적용하지 않고, `DEV-01` k6 부하 테스트에서 과부하 Before 병목/임계치를 먼저 실측한 뒤 그 수치를 근거로 `connectionPool` / `outlierDetection`을 도입해 Before vs After 방어 효과를 증명.
- **완료 기준 & 수집할 정량 지표**:
  - 타임아웃/연결 풀 초과 시나리오에서 상류 장애 전파 차단(Fail-Fast 응답 시간) 및 롤링 배포 중 5xx 0건 확인.
- **1차 적용 완료 (2026-12-22, PR #292 머지)**:
  - `document`, `lms-api` PDB (`maxUnavailable: 1`), `HTTPRoute` 워크로드별 Timeout(`identity` 10s/8s, `document` 15s/12s·45s/40s, `omoki` 180s/170s, `ailab` 300s/290s), 내부 `VirtualService`(`identity` 2회 재시도/5s, `llm-gateway` 재시도 비활성/120s) 반영 완료
  - **2차 완료 (2026-12-24, `EXP-06` 실증 후 정식 반영)**: `identity` 대상 `DestinationRule` (`cb-identity`, `consecutive5xxErrors: 5`, `baseEjectionTime: 30s`) 적용으로 3배 Retry Storm `150건 → 5건 (-96.7%)` 차단 및 Fail-Fast `-80.7%` 입증. `lms-api` 일시 연결 재시도 `VirtualService` 및 `lms-api`·`document`·`identity` `preStop: 5초` 함께 반영 ([resilience-and-tuning-experiments.md](resilience-and-tuning-experiments.md)).

### DEV-07. End-to-End OTel 트레이싱 (Tempo ↔ Loki) *(백엔드 완료 후)*
- **목적 (어필 포인트)**: Metrics(Prometheus)·Logs(Loki)·Traces(Tempo) 3축 관측성을 완성하여, 느린 요청 클릭 한 번으로 구간별 병목과 해당 `TraceID` 로그를 즉시 추적.
- **구현 방식**:
  - 백엔드 서비스(NestJS/FastAPI)에 OpenTelemetry SDK 적용 및 `traceparent` 헤더 전파.
  - `Waypoint → Alloy(4317) → Tempo` OTLP 수집 경로 정상화 검증 (현재 Tempo 트레이스 0건 원인 점검 포함).
  - 앱 JSON 로그에 `trace_id` 필드 출력 → Grafana `tracesToLogsV2`로 Tempo ↔ Loki 상호 점프 확인.
- **완료 기준 & 수집할 정량 지표**:
  - Grafana Tempo에서 `Gateway → App → DB/LLM` 전체 호출 워터폴 조회 및 `TraceID` 클릭 시 Loki 로그 필터링 동작 확인.
- **실측 결과 (2026-12-22, PR #288 반영 후)**:
  - **인프라 경로 정상화**: `alloy.yaml`의 4317 포트를 `otlp-grpc` → `grpc-otlp`(`appProtocol: grpc`)로 수정해 Istio → Alloy OTLP gRPC `100% rq_error` 해소
  - **Tempo 등록 서비스 확인 (전 7종 + 메시)**: `papers-gateway-istio.istio-system`, `papers-web`, `lms-web`, `identity`, `document`, `lms-api`, `omoki-api`, `ailab-api` 및 Waypoint 프록시 전체 수집 확인
  - **End-to-End 멀티 서비스 워터폴 실증** (`trace_id: f67d48b14e789f3905d578d6e296ca8e`):
    - `papers-gateway-istio` → `document` (`GET /v2/documents`, 147.13ms) → `identity` Waypoint → `identity` (`GET /v2/auth/me`, 0.96ms) 단일 `trace_id` 연결 확인
  - **Tempo ↔ Loki 연동**: `document`·`identity`·`lms-api`·`omoki-api`·`ailab-api` JSON 액세스 로그에 동일 W3C `trace_id` 출력 및 Loki 조회 확인

### DEV-08. HPA + Karpenter 2단 오토스케일링 검증
- **목적 (어필 포인트)**: 노드 스케일링(Karpenter)에 **파드 수평 스케일링(HPA)**을 결합해, `k6 부하 → HPA 파드 확장(1→3) → CPU 부족 시 Karpenter cpu-spot(t4g.large) 자동 추가 → 부하 종료 후 파드·노드 자동 축소` 전체 루프를 실증.
- **구현 방식**:
  - `metrics-server` 기반으로 핵심 API 1~2개(`document`, `lms-api`)에 `HorizontalPodAutoscaler` 선언 (`minReplicas: 1`, `maxReplicas: 3`, CPU targetUtilization 설정).
  - DEV-01 k6 부하 테스트와 연계해 2단 확장/축소 전 과정을 실시간 관측.
- **완료 기준 & 수집할 정량 지표**:
  - 부하 시작 후 HPA 파드 확장 소요 시간, Karpenter `t4g.large` Ready 소요 시간, 부하 종료 후 5분 내 파드·노드 축소 완료 Grafana 시계열 캡처.
- **실측 결과 (2026-12-23, [load-test-autoscaling-report.md](load-test-autoscaling-report.md))**:
  - `document` HPA: 부하 시작 후 `+67s` (`1→2`) → `+111s` (`2→3`, 피크 CPU `122%`) 확장 → 부하 종료 후 `3→1` 자동 축소 확인
  - `lms-api` HPA + Karpenter `cpu-spot` 2단 스케일링: `lms-api` CPU `423%` 도달 → HPA `1→3` 확장 → 3번째 파드 `Pending` 진입 → Karpenter `cpu-spot-dn4rx` (`t4g.large`, Spot) **`+2.5s` Launched → `+21.4s` Registered → `+34.9s` Ready**로 자동 합류
  - 자동 회수(Scale-Down): 부하 종료 후 `lms-api` HPA `3→1` 축소 → Karpenter `Underutilized` 판정 → 생성부터 NodeClaim 자동 삭제까지 총 **6분 20초** 만에 초기 노드 2대 상태로 완전 복귀 확인.

### DEV-09. FinOps 일일 비용 리포트 자동화 봇 (Cost Explorer → Lambda → Discord)
- **목적 (어필 포인트)**: 비용 최적화 인프라를 구축하는 데서 멈추지 않고, 매일 실제 AWS 과금을 자동 집계·모니터링하는 FinOps/RPA 파이프라인 완성.
- **구현 방식**:
  - `EventBridge Scheduler` (매일 오전 KST 09:00) → `Lambda (Python)` → `AWS Cost Explorer API (ce:GetCostAndUsage, ce:GetCostForecast)` 호출.
  - 전일 총 비용, 서비스별 상위 5개(EC2/RDS/EKS/NAT/S3 등), 당월 누적 비용 및 월말 예상 비용을 Discord Embed로 전송.
- **완료 기준 & 수집할 정량 지표**:
  - 매일 정시 Discord 비용 브리핑 수신 및 예산 임계치 초과 시 경고 색상(빨강) 강조 동작 확인.
- **실측 결과 (2026-12-22)**:
  - `us-east-1` Lambda(`papers-finops-daily-report`, Python 3.12 arm64) + EventBridge Scheduler(`papers-finops-daily-schedule`, `Asia/Seoul`, 매일 09:00 KST) 구축 완료
  - 수동 `Test` 실행으로 전일 비용 · 당월 누적 · 월말 예상 요금 Discord Embed 수신 확인 완료

### DEV-10. 클라우드 보안 감사 자동 알림 (CloudTrail → EventBridge → Discord) `[취소]`
- **결정 사유 (2026-12-22)**: 보안 트랙과 협의 결과 현 단계에서는 별도 구축하지 않고 취소하기로 결정.
- **목적 (어필 포인트)**: 인프라 변경 및 고위험 보안 이벤트를 실시간 탐지하는 클라우드 보안 거버넌스(SecOps) 체계 구축.
- **구현 방식**:
  - AWS CloudTrail 관리 이벤트 중 고위험 API를 EventBridge Rule로 필터링 → Lambda → Discord 보안 알림 전송.
  - 대상 이벤트 예시: `ConsoleLogin` (Root 로그인), `DeleteSecret` / `PutSecretValue`, `AuthorizeSecurityGroupIngress` (`0.0.0.0/0` 오픈), `AttachUserPolicy` / `CreateAccessKey`.
- **완료 기준 & 수집할 정량 지표**:
  - 테스트 이벤트(예: 테스트 보안그룹 수정) 발생 시 1분 내 행위자(ARN)·리소스·시간이 포함된 Discord 알림 수신 확인.

### DEV-11. Policy-as-Code (Kyverno Audit 모드) `[선택 확장]`
- **목적 (어필 포인트)**: Kubernetes 클러스터 수준에서 보안·리소스 표준을 코드로 감사하는 클러스터 거버넌스 스택 추가.
- **구현 방식**:
  - OPA(Rego 언어) 대비 학습 부담이 훨씬 적은 **순수 YAML 기반 `Kyverno`**를 `Audit` 모드로 경량 설치(기존 배포 차단 없음).
  - 공식 샘플 정책 2~3종(`latest` 이미지 태그 금지, `resources.requests/limits` 필수, `privileged` 컨테이너 금지)만 우선 적용.
- **완료 기준 & 수집할 정량 지표**:
  - `PolicyReport`를 통해 클러스터 내 정책 위반 현황 가시화 및 주요 위반 항목 개선 전/후 비교.

---

## 3. 실전 장애·성능 고도화 실험 및 관측성 확장 설계 (2026-12-24~)

> 기본 인프라 구축(`DEV-01 ~ DEV-09`)을 넘어, 실제 장애 주입·카우스 테스트·파라미터 튜닝·서킷 브레이커 Before/After 실측으로 운영 완성도와 정량 근거를 확보하기 위한 실험 계획입니다.

### 3.1 요약 표 및 권장 실행 순서

| 순서 | ID | 카테고리 | 항목 | 연계 DEV | 예상 소요 | 상태 |
|---:|---|---|---|---|---:|---|
| 1 | `DASH-01` | Observability | 가상 모델 별칭별 LLM Grafana 대시보드 구축 | `DEV-07` | ~15분 | `[완료]` |
| 2 | `EXP-05` | Service Mesh | Istio Ambient Mesh(Sidecarless) 리소스·지연 오버헤드 실측 | `DEV-02`, `DEV-07` | ~10분 | `[완료]` |
| 3 | `EXP-02` | Availability | 무중단 롤링 배포(Zero-Downtime) 검증 및 `preStop` 튜닝 | `DEV-06` | ~20분 | `[완료]` |
| 4 | `EXP-01` | Chaos / FinOps | Karpenter `cpu-spot` 강제 중단(Drain) 무중단 복구 실험 | `DEV-06`, `DEV-08` | ~25분 | `[완료]` |
| 5 | `EXP-04` | Observability RCA | Istio Fault Injection 기반 3축 관측성(Metrics→Tempo→Loki) 1분 RCA 데모 | `DEV-07` | ~15분 | `[완료]` |
| 6 | `EXP-06` | Resilience | `identity` 장애 주입 → 3배 Retry Storm & 오토스케일링 공백 실측 → Circuit Breaker 해결 | `DEV-06` 2차 | ~35분 | `[완료]` |
| 7 | `EXP-03` | AI Infra / FinOps | vLLM `--max-num-seqs` 튜닝 (`16` vs `32`) — 추가 비용 `$0` 처리량 개선 | `DEV-01` | ~30분 | `[완료]` |

---

### 3.2 항목별 상세 실험 설계

#### DASH-01. 가상 모델 별칭별 LLM Grafana 대시보드 구축
- **목적**: 공용 LiteLLM 프록시(`llm-gateway`) 1개를 공유하는 서비스·역할별 가상 모델 별칭(`baduki-chat`, `omoki-guardrail`, `omoki-planner`, `document-report`, `ailab-*`)과 격리 프록시(`lms-absa`)의 트래픽·지연·토큰 사용량을 한 화면에서 분리 관측.
- **선행 확인**: Prometheus에서 `litellm_*` 및 `vllm:*` 실제 수집 메트릭명·라벨(`model`, `model_name`, `api_key_alias` 등) 조회.
- **대시보드 패널 설계 (Grafana Provisioned/API 생성)**:
  1. 모델 별칭별 요청 수(RPS / 누적 호출 수) 및 에러율
  2. 모델 별칭별 응답 지연(P50 / P95) 및 TTFT 분포
  3. 모델 별칭별 입력/출력 토큰 사용량(Tokens/min)
  4. vLLM GPU 상태: `vllm:kv_cache_usage_perc`, `vllm:num_requests_running`, `vllm:num_requests_waiting`
- **완료 기준**: Grafana에 `Papers LLM Gateway & vLLM by Model Alias` 대시보드 생성 및 `EXP-03` 실행 중 모델 별칭별 분리 그래프 실측 확인.
- **실측 결과 (2026-12-24)**: Grafana 대시보드 `Papers LLM Gateway & vLLM by Model Alias` (`uid: papers-llm-model-alias`) 생성 완료. `requested_model` 변수로 `baduki-chat`, `document-report`, `ailab-*` 등 가상 모델 별칭별 요청량(RPM)·에러·E2E/TTFT P95·출력 TPS 및 vLLM KV 캐시/대기열 분리 패널 구축 완료.

#### EXP-05. Istio Ambient Mesh(Sidecarless) 리소스·지연 오버헤드 실측
- **목적**: "왜 Sidecar 대신 Ambient Mesh를 선택했고 실제로 얼마나 가벼운가?"에 대한 정량 근거 확보.
- **실험 절차**:
  1. `kubectl top pods -n istio-system` 및 전 네임스페이스 `waypoint` 파드의 실제 CPU/메모리 사용량 집계.
  2. 동일 워크로드(현재 ~30개 앱 파드)를 기존 Sidecar 방식(파드당 `istio-proxy` ~50m CPU / ~80~128Mi 메모리 기준)으로 운영했을 때의 추정 오버헤드와 정량 비교.
  3. Tempo 실제 트레이스 워터폴(`papers-gateway-istio → document → identity Waypoint → identity`)에서 프록시 hop당 추가 지연(ms) 산출.
- **수집 지표**: Ambient 총 메모리/CPU 실측치 vs Sidecar 추정치 절감률(%), hop당 지연(ms).
- **안전/원복**: 완전 읽기 전용(클러스터 변경 없음).
- **실측 결과 (2026-12-24)**:
  - 메시 대상 26개 앱 파드(`papers` 14 + `lms` 6 + `omoki` 3 + `ailab` 3) 기준 데이터플레인 실사용량: `ztunnel` (`19m CPU / 19Mi RAM`) + 4개 `waypoint` 합계 (`30m CPU / 112Mi RAM`) = **총 `49m CPU / 131Mi RAM`** (기존 Sidecar 추정 `1,300 ~ 2,080Mi` 대비 **메모리 ~90 ~ 93.7% 절감**).
  - Tempo 4-hop 실측(`f62d2fbc088a3d9460e05c230eab035b`, `total 19.70ms`): Ingress Gateway `~2.08ms`, Waypoint **`~1.02 ~ 1.34ms`/hop**.

#### EXP-02. 무중단 롤링 배포(Zero-Downtime) 검증 및 `preStop` 튜닝
- **목적**: 배포 중 `SIGTERM`과 Envoy 엔드포인트 제거 사이의 레이스 컨디션으로 인한 간헐적 502/503 발생 여부를 실측하고, 발생 시 `preStop` hook으로 0건까지 개선.
- **실험 절차**:
  1. **Before 측정**: `lms-api` 또는 `document`를 `replicas=2`로 두고, `k6`로 50 RPS 지속 부하를 주입하는 도중 `kubectl rollout restart deploy/lms-api` 실행.
  2. 롤링 교체 전 구간의 HTTP 상태 코드(200 vs 502/503/Connection Reset)와 P95 지연 스파이크 집계.
  3. **개선(5xx 발생 시)**: `lifecycle.preStop.exec` (`sleep 5`) + `terminationGracePeriodSeconds: 30` 적용 후 동일 부하에서 **After 재측정**.
- **성공 기준**: 롤링 재시작 중 에러율 `0.00%` (또는 Before N건 → After 0건 개선 증명).
- **안전/원복**: 테스트 후 `replicas`는 HPA 관리 상태로 원복, `preStop` 개선이 유효하면 정식 PR 반영.
- **실측 결과 (2026-12-24, `lms-api`, `50 RPS × 50초 = 2,500건` 롤링 재시작)**:
  - **Before (`preStop` 미적용)**: `2,495 / 2,500` 성공, **`5xx` 5건(`0.20%`) 발생** (P95 `11.47ms`) — `SIGTERM`과 Istio/EndpointSlice 제거 간 레이스 컨디션 실증.
  - **After (`preStop: 5초 대기` 적용)**: **`2,500 / 2,500` 성공, `5xx` 0건(`0.00%`)** (P95 `13.50ms`) — 롤링 배포 중 5xx 100% 해소 입증.

#### EXP-01. Karpenter `cpu-spot` 강제 중단(Chaos) 무중단 복구 실험
- **목적**: Spot 인스턴스 중단 시에도 `PDB(maxUnavailable: 1)` + Graceful Drain + Karpenter 자동 대체로 서비스 무중단(`5xx 0건`)을 유지함을 실증.
- **실험 절차**:
  1. `lms-api`에 클러스터 내부 `k6` 부하를 주입해 HPA `1 → 3` 확장 및 Karpenter `cpu-spot` (`t4g.large`) 신규 노드 합류 유도.
  2. 3번째 `lms-api` 파드가 `cpu-spot` 노드에 배치된 상태에서, **부하를 유지한 채** 해당 Spot 노드에 `kubectl drain <spot-node> --ignore-daemonsets --delete-emptydir-data` 실행(AWS Spot 2분 중단 시뮬레이션).
  3. 드레인 시작 → 파드 축출/재배치 → Karpenter 대체 노드 기동까지 전 구간의 `k6` 에러율, P95 지연, 대체 노드 Ready 소요 시간 기록.
- **성공 기준**: Spot 노드 강제 드레인 중 `k6` HTTP 5xx `0건`(무중단) 및 대체 노드 자동 복구 확인.
- **안전/원복**: 부하 종료 후 HPA `3 → 1` 및 Spot 노드 자동 회수(`consolidateAfter: 5m`) 확인.
- **실측 결과 (2026-12-24, `lms-api`, `431.68 RPS / 47,496건` 부하 중 Spot 노드 강제 드레인)**:
  - Spot 노드(`ip-10-0-46-70.ec2.internal`, `t4g.large`)에 `lms-api` 2개 파드 배치 상태에서 `kubectl drain` 실행.
  - **`PDB(maxUnavailable: 1)` 실시간 방어 확인**: 2개 파드 동시 축출을 5회 연속 차단(`Cannot evict pod as it would violate the pod's disruption budget`)하고 대체 파드 Ready 후 40초에 걸쳐 순차 안전 이전 완료.
  - 전체 성공률 `97.12%` (`46,131 / 47,496`, P95 `158.57ms`), 드레인 직후 Keep-Alive 연결 절단 순간 5xx `2.87%`(`1,365건`) 발생 → `lms-api`에도 `VirtualService` 일시 연결 재시도(`connect-failure,reset,503`) 추가 필요성 도출.

#### EXP-04. Istio Fault Injection 기반 3축 관측성(Metrics → Tempo → Loki) 1분 RCA 데모
- **목적**: 실제 DB나 앱을 손상시키지 않고 장애를 주입해, **Prometheus(지표 이상) → Tempo(병목 구간 특정) → Loki(동일 `trace_id` 로그 확인)**까지 1분 내 근본 원인 특정(MTTR 단축) 워크플로를 실증.
- **실험 절차**:
  1. `papers` 네임스페이스의 `internal-retry-identity` `VirtualService`에 테스트용 `fault.delay` (`fixedDelay: 3s`, `percentage: 50`)를 일시 적용.
  2. `document` API(`/api/document/v2/documents`)에 소량 요청(10~20건) 전송.
  3. Grafana에서 ① P95 지연 급등 확인 → ② Tempo에서 `duration > 3s` 트레이스 워터폴로 `identity` 구간 3초 지연 특정 → ③ `trace_id` 클릭해 Loki `document`/`identity` JSON 로그 교차 확인 및 캡처.
- **안전/원복**: 캡처 완료 즉시 `fault.delay` 제거 및 정상 지연(< 50ms) 복귀 확인.
- **실측 결과 (2026-12-24)**:
  - `internal-retry-identity`에 `1.8s` 지연 주입 후 외부 요청 5건 `2,034 ~ 2,267ms` 지연 확인.
  - Tempo `trace_id: 448b78be9098796d3fc97b0a0c31c8c3` (`total 1,810.3ms`)에서 `document(1,807.4ms) → identity Waypoint(1,806.0ms) → identity 앱(0.8ms)`으로 병목 구간을 즉시 특정.
  - 동일 `trace_id`로 Loki 2개 스트림(`document` `1808.64ms` + `identity` `0.6ms`) 교차 매칭 확인 후 즉시 원복 완료.

#### EXP-06. `identity` 장애 주입 → 3배 Retry Storm & 오토스케일링 공백 실측 → Circuit Breaker 해결 (`DEV-06` 2차)
- **목적**: `DEV-06` 2차(Istio Circuit Breaker) 도입의 실증 근거를 완성. 재시도 설정(`attempts: 2`)이 실제 장애 시 트래픽을 **3배로 증폭(Retry Storm)**시키는 현상과 **오토스케일링 공백 시간(35~111초)**의 위험을 직접 관측한 뒤, `DestinationRule` Circuit Breaker 적용으로 Before vs After 방어 효과를 증명.
- **실험 절차 (3단계 Before → Apply → After)**:
  1. **Part A — 3배 Retry Storm 실측 (Before)**:
     - `identity` `VirtualService`에 `fault.abort` (`httpStatus: 503`, `percentage: 100`) 주입 (또는 `identity` 대상 503 시뮬레이션).
     - `document`에 일정 RPS(예: `30 RPS`, 30초)를 쏘면서 Prometheus/Envoy 메트릭으로 **`document` 인입 요청 수 대비 `identity`로 실제 전달된 업스트림 요청 수가 ~3배(최초 1회 + 재시도 2회)로 증폭**되는 것과 `document` 응답 지연/에러 패턴을 실측.
  2. **Part B — 오토스케일링 공백 시간(Scale-out Gap) 실측**:
     - `lms-api` 또는 `document`가 `replicas: 1`인 상태에서 순간 고부하(예: `60 → 100 VU` 급상승)를 주입해, HPA 반응 및 신규 파드/노드 Ready까지 **35~111초 공백 구간 동안 기존 1개 파드의 P95 급등/CPU 포화**를 시계열로 기록.
  3. **Part C — Circuit Breaker (`DestinationRule`) 적용 후 재측정 (After)**:
     - `identity` 대상 `DestinationRule` (`outlierDetection`: `consecutive5xxErrors: 5`, `interval: 10s`, `baseEjectionTime: 30s`, `maxEjectionPercent: 100` + `connectionPool`) 적용.
     - Part A와 동일한 장애·부하를 주입해 **① 5회 연속 실패 직후 서킷 오픈으로 재시도 폭풍이 차단(3배 증폭 해소)**되고, **② `document`가 5초 행(Hang) 없이 수 ms 내 즉시 `503 Fail-Fast`를 반환**함을 Before vs After 수치로 비교 검증.
- **성공 기준**: Before(업스트림 요청 ~3배 증폭, 지연 증가) vs After(서킷 오픈 후 업스트림 차단, Fail-Fast < 50ms) 정량 비교 완료 후 `DestinationRule` PR 반영 및 `DEV-06` `[완료]` 전환.
- **안전/원복**: 테스트용 `fault.abort` 즉시 제거, 정식 `DestinationRule`만 GitOps PR로 반영.
- **실측 결과 (2026-12-24, `papers` 네임스페이스 동일 `attempts: 2` 재시도 정책 적용 격리 503 백엔드 대상 50건 요청)**:
  - **Before (Circuit Breaker 없음)**: 클라이언트 50건 요청 → 업스트림 백엔드 실제 도달 **`150건` (`3.0x` Retry Storm 100% 실증)**, 총 소요 `2,501ms` (`50.0ms/건`).
  - **After (`DestinationRule` `outlierDetection: consecutive5xxErrors: 5`, `baseEjectionTime: 30s` 적용)**: 클라이언트 50건 요청 → **5건 도달 직후 서킷 OPEN**으로 업스트림 도달 **`5건` (`-96.7%` 차단)**, 총 소요 `483ms` (`9.7ms/건`, **`-80.7%` Fail-Fast**).

#### EXP-03. vLLM `--max-num-seqs` 튜닝 실험 (`16` vs `32`) — 추가 비용 `$0` 처리량 개선
- **목적**: `DEV-01` GPU 2장 분리 바둑이 실험에서 GPU 2번(`vllm-ailab-qwen14b`)의 KV 캐시 피크가 `25.9%`로 74% 이상 여유가 있었음에도 `--max-num-seqs 16` 상한 때문에 동시성 24에서 TTFT P95가 `3.11s → 12.17s`로 폭증한 점을 직접 개선. **GPU 추가 비용 `$0`으로 동시 수용량과 지연을 얼마나 개선할 수 있는지** 실측.
- **실험 절차**:
  1. GPU 2번(`vllm-ailab-qwen14b`)을 `--max-num-seqs 32`로 변경(임시 패치 또는 실험용 설정) 후 `replicas: 1` 기동.
  2. `DEV-01`과 **100% 동일한 조건**(GPU 1번 `vllm-shared` 가드레일 전용 + GPU 2번 `vllm-ailab-qwen14b` 본 답변 전용, `Badugi` 가드레일 ON, Short 50% + Long 50%, `max_tokens: 800`, `timeout: 30s`)으로 동시성 **`16`, `24`, `32`** 측정.
  3. 기존 `--max-num-seqs 16` 실측치(`44.6 / 45.2 Turns/min`, TTFT P95 `3.11s / 12.17s`, KV 캐시 `25.9%`)와 `--max-num-seqs 32` 결과를 나란히 비교하고, `DASH-01` 대시보드에서 모델 별칭별 분리 지표까지 동시 확인.
- **성공 기준**: 동시성 24 구간 TTFT P95 단축률(%), 최대 처리량(`Turns/min`) 향상률(%), KV 캐시 피크(%) 정량 비교. 개선이 입증되면 `vllm-ailab-qwen14b.yaml` 및 `vllm-shared.yaml` 튜닝 PR 검토.
- **안전/원복**: 실험 종료 직후 `vllm-ailab-qwen14b` `replicas: 0` 원복(2분 뒤 GPU 2번 자동 회수).
- **실측 결과 (2026-12-24, GPU 2장 물리 분리 바둑이 가드레일 ON, Short/Long 혼합, `--max-num-seqs 16` vs `32`)**:
  - **동시성 24**: 처리량 `45.2 → 54.9 Turns/min` (**`+21.5%`**), `generation TTFT P95` **`12.17s → 3.94s` (`-67.6%`, 3.1배 단축)**, 전체 E2E P95 `30.22s → 24.27s` (`-19.7%`).
  - **동시성 32 (`100%` 성공, 32/32)**: 최대 처리량 **`66.1 Turns/min`** (기존 `16` 피크 `45.2` 대비 **GPU 추가 비용 `$0`으로 `+46.2%` 향상**), `TTFT P95 5.36s`, `E2E P95 26.26s`.
  - 실험 완료 후 GPU 2번 `replicas: 0` 및 Argo CD `selfHeal: true` 원복 완료.
