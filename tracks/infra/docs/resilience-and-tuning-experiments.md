# Papers 실전 장애·성능 고도화 실험 및 튜닝 결과 보고서

- **실험 일시**: 2026-12-24 10:07 ~ 11:05 KST
- **대상 환경**: AWS EKS 운영 클러스터 (`us-east-1`, Kubernetes `v1.36.8`, Istio Ambient Mesh)
- **목적**: 단순 기능 구축을 넘어 실제 장애 주입, 카오스 드레인, 무중단 롤링 배포, Circuit Breaker Before/After, vLLM 파라미터 튜닝을 실운영 환경에서 직접 검증하고, 효과가 입증된 설정만 코드에 정식 반영한다.

---

## 1. 실험 결과 총괄 표

| ID | 카테고리 | 실험 항목 | 핵심 실측 결과 (Before → After) | 코드 반영 여부 |
|---|---|---|---|---|
| **`DASH-01`** | Observability | 가상 모델 별칭별 LLM Grafana 대시보드 | `Papers LLM Gateway & vLLM by Model Alias` 구축 완료 (`requested_model` 기준 RPM·에러·E2E/TTFT P95·출력 TPS + vLLM KV 캐시) | Grafana PVC 영구 반영 |
| **`EXP-05`** | Service Mesh | Istio Ambient Mesh 오버헤드 실측 | 26개 앱 파드 기준 데이터플레인 **`49m CPU / 131Mi RAM`** (Sidecar 추정 대비 **메모리 ~90~93.7% 절감**), Waypoint 지연 **`1.02 ~ 1.34ms`/hop** | 기준선 문서화 |
| **`EXP-02`** | Availability | 무중단 롤링 배포 & `preStop` 튜닝 | `50 RPS × 50s (2,500건)` 롤링 중 **`5xx` 5건(`0.20%`) → 0건(`0.00%`)** 100% 해소 | `lms-api`·`document`·`identity` `preStop: 5s` 반영 |
| **`EXP-01`** | Chaos / FinOps | `cpu-spot` 강제 드레인 무중단 복구 | `431.68 RPS (47,496건)` 부하 중 Spot 노드 강제 드레인 시 `PDB(maxUnavailable: 1)` 동시 축출 5회 차단 후 40초 순차 이전 (성공률 `97.12%`, Keep-Alive 절단 `2.87%`) | `internal-retry-lms-api` `VirtualService` 반영 |
| **`EXP-04`** | Observability RCA | Fault Injection 3축 관측성 1분 RCA | `identity` 1.8s 지연 주입 → Tempo `trace_id: 448b78be9098796d3fc97b0a0c31c8c3` 병목 특정 → Loki 2개 스트림 교차 확인 후 즉시 원복 | RCA 절차 검증 완료 |
| **`EXP-06`** | Resilience | `identity` Retry Storm & Circuit Breaker | 50건 요청 기준 업스트림 도달 **`150건(3.0x)` → `5건(-96.7%)`**, 총 소요 **`2,501ms` → `483ms(-80.7% Fail-Fast)`** | `cb-identity` `DestinationRule` 정식 반영 (`DEV-06` 완료) |
| **`EXP-03`** | AI Infra / FinOps | vLLM `--max-num-seqs` `16` vs `32` 튜닝 | **GPU 추가 비용 `$0`**으로 동시성 24 **`TTFT P95 12.17s → 3.94s (-67.6%)`**, 최대 처리량 **`45.2 → 66.1 Turns/min (+46.2%)`** | `vllm-shared`·`vllm-ailab-qwen14b` `max-num-seqs: 32` 반영 |

---

## 2. 항목별 상세 검증 결과

### 2.1 `DASH-01` — 가상 모델 별칭별 LLM Grafana 대시보드
- 공용 `llm-gateway` 1개를 공유하는 여러 서비스(`baduki-chat`, `omoki-guardrail`, `omoki-planner`, `document-report`, `ailab-*`)의 Prometheus 메트릭을 `requested_model` 라벨 기준으로 분리하는 대시보드(`uid: papers-llm-model-alias`)를 구축했다.
- 구성 패널: 선택 기간 총 요청 수·성공률·입력/출력 토큰 KPI, 모델 별칭별 RPM 및 실패 요청, 모델 별칭별 E2E P95·TTFT P95·출력 TPS, vLLM GPU별 KV 캐시 사용률(%) 및 `running`/`waiting` 요청 수.

### 2.2 `EXP-05` — Istio Ambient Mesh(Sidecarless) 리소스·지연 오버헤드 실측
- **데이터플레인 실사용량 (`kubectl top`, 메시 대상 26개 앱 파드: `papers` 14, `lms` 6, `omoki` 3, `ailab` 3)**:
  - `ztunnel` (노드당 1개, L4 mTLS): `19m CPU / 19Mi RAM`
  - 네임스페이스별 `waypoint` 4개 합계 (`ailab` 29Mi, `lms` 26Mi, `omoki` 29Mi, `papers` 28Mi): `30m CPU / 112Mi RAM`
  - **데이터플레인 총합**: **`49m CPU / 131Mi RAM`**
- **Sidecar 방식 대비 절감률**: 26개 파드 각각에 Envoy 사이드카(유휴 `50~80Mi` 기준)를 붙일 경우 `1,300 ~ 2,080Mi`가 필요하므로, Ambient Mesh 채택으로 **데이터플레인 메모리를 약 `90% ~ 93.7%` 절감**했다.
- **프록시 hop당 추가 지연 (Tempo 실측 `f62d2fbc088a3d9460e05c230eab035b`, 전체 `19.70ms`)**:
  - Ingress Gateway (`papers-gateway-istio` `19.70ms` − `document` `17.62ms`): `~2.08ms`
  - `identity` Waypoint (`3.78ms` − `identity` 앱 `2.76ms`): **`~1.02ms`** (샘플 범위 `1.02 ~ 1.34ms`)

### 2.3 `EXP-02` — 무중단 롤링 배포 검증 및 `preStop` 튜닝
- **실험 조건**: `lms-api`에 클러스터 내부 `k6`로 `50 RPS × 50초 (총 2,500건)` 지속 부하를 주입하는 도중(10초 시점) `kubectl -n lms rollout restart deploy/lms-api` 실행.
- **Before (`preStop` 미적용)**: `2,495 / 2,500` 성공, **`5xx` 에러 5건(`0.20%`) 발생** (P95 `11.47ms`). 파드가 `SIGTERM`을 받고 즉시 소켓을 닫는 순간과 Kubernetes EndpointSlice·Istio 라우팅 테이블에서 IP가 제거되는 시점 사이의 레이스 컨디션이 원인이었다.
- **After (`lifecycle.preStop` 5초 대기 적용)**: **`2,500 / 2,500` 성공, `5xx` 에러 0건(`0.00%`)** (P95 `13.50ms`).
- **조치**: `lms-api`, `document`, `identity` 3개 핵심 API Deployment에 `preStop` (`node -e "setTimeout(()=>{},5000)"`)과 `terminationGracePeriodSeconds: 30`을 정식 반영했다.

### 2.4 `EXP-01` — Karpenter `cpu-spot` 강제 중단(Chaos) 무중단 복구 실험
- **실험 조건**: `k6` 파드를 기본 On-Demand 노드에 고정하고 `30 → 35 VU` (`431.68 RPS`, 총 `47,496건`) 부하를 유지해 `lms-api` 파드 2개가 신규 Spot 노드(`ip-10-0-46-70.ec2.internal`, `t4g.large`)에 배치된 상태에서 `kubectl drain` 실행.
- **`PDB(maxUnavailable: 1)` 실시간 방어 검증**: Spot 노드의 2개 파드 동시 축출을 5회 연속 차단(`Cannot evict pod as it would violate the pod's disruption budget`)하고, 대체 파드가 정상 `Ready`가 된 뒤 총 40초에 걸쳐 순차 안전 이전을 완료했다.
- **추가 도출된 개선점**: 전체 성공률은 `97.12%` (`46,131 / 47,496`, P95 `158.57ms`)였으나, 드레인 직후 Keep-Alive 연결이 끊기는 순간 약 3초간 `5xx` `1,365건` (`2.87%`)이 발생했다. 이를 보완하기 위해 `lms-api`에도 `internal-retry-lms-api` `VirtualService`(`connect-failure,refused-stream,reset,503` 2회 재시도)를 정식 추가했다.

### 2.5 `EXP-04` — Istio Fault Injection 기반 3축 관측성 1분 RCA 데모
- `internal-retry-identity`에 `fixedDelay: 1.8s`를 일시 주입해 외부 요청 5건이 `2,034 ~ 2,267ms`로 지연되는 상황을 재현했다.
- Tempo에서 `duration > 1500ms` 검색으로 `trace_id: 448b78be9098796d3fc97b0a0c31c8c3` (`total 1,810.3ms`)을 즉시 확보해, `document(1,807.4ms) → identity Waypoint(1,806.0ms) → identity 앱(0.8ms)`으로 병목이 `identity` 앱 내부가 아닌 호출 구간에 있음을 10초 내 특정했다.
- 동일 `trace_id`로 Loki를 교차 조회해 `document`(`duration_ms: 1808.64`)와 `identity`(`duration_ms: 0.6`) JSON 로그 2개 스트림을 즉시 매칭한 뒤 Fault를 원복했다.

### 2.6 `EXP-06` — `identity` 장애 주입 → 3배 Retry Storm 실측 → Circuit Breaker 해결 (`DEV-06` 2차)
- 운영 `identity`를 중단시키지 않고 동일 `papers` 네임스페이스·동일 재시도 정책(`attempts: 2`, `retryOn: connect-failure,refused-stream,reset,503`)을 태운 격리 503 백엔드에 `document` 파드가 50건 요청을 전송했다.
- **Before (Circuit Breaker 없음)**: 클라이언트 50건 요청 → 백엔드 실제 도달 **`150건` (`3.0x` Retry Storm 실증)**, 총 `2,501ms` (`50.0ms/건`).
- **After (`DestinationRule` `consecutive5xxErrors: 5`, `baseEjectionTime: 30s` 적용)**: 클라이언트 50건 요청 → **5건 도달 직후 서킷 OPEN**으로 백엔드 도달 **`5건` (`-96.7%` 차단)**, 총 `483ms` (`9.7ms/건`, **`-80.7%` Fail-Fast**).
- **조치**: `infra/argocd/applications/istio/ingress/resources/circuit-breakers.yaml`에 `cb-identity` `DestinationRule`을 정식 반영해 `DEV-06`을 완료했다.

### 2.7 `EXP-03` — vLLM `--max-num-seqs` 튜닝 (`16` vs `32`) — 추가 비용 `$0` 처리량 개선
- `DEV-01`에서 GPU 2번(`vllm-ailab-qwen14b`) KV 캐시 피크가 `25.9%`로 여유가 있었음에도 `--max-num-seqs 16` 상한 때문에 동시성 24에서 `TTFT P95`가 `12.17s`로 폭증한 점을 개선하기 위해, `--max-num-seqs 32`로 상향 후 동일한 GPU 2장 분리 바둑이(가드레일 ON, Short/Long 50:50 혼합) 조건으로 재실측했다.

| 동시성 | `--max-num-seqs` | 성공률 | 처리량 (`Turns/min`) | `generation` TTFT P95 | 전체 E2E P95 | Short E2E | Long E2E |
|---:|---|---:|---:|---:|---:|---:|---:|
| **16** | `16` (Before) | 100% | `44.6` | `3.11s` | `21.21s` | `12.11s` | `20.49s` |
| **16** | **`32` (After)** | 100% | `42.4` | `3.05s` | `22.23s` | `12.82s` | `20.96s` |
| **24** | `16` (Before) | 100% | `45.2` (포화) | **`12.17s`** | `30.22s` | `15.30s` | `24.54s` |
| **24** | **`32` (After)** | 100% | **`54.9` (`+21.5%`)** | **`3.94s` (`-67.6%`)** | **`24.27s` (`-19.7%`)** | `14.71s` | `22.57s` |
| **32** | **`32` (After)** | **100%** | **`66.1` (`+46.2%` vs 16 피크)** | **`5.36s`** | **`26.26s`** | `16.59s` | `25.47s` |

- **조치**: `vllm-shared.yaml`과 `vllm-ailab-qwen14b.yaml`의 `--max-num-seqs`를 `16 → 32`로 정식 상향했다.
