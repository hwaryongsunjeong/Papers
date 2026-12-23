# Papers 부하 테스트, 오토스케일링 검증 및 장애 격리 대응 보고서

- **실험 일시**: 2026-12-23 14:30 ~ 14:43 KST
- **대상 환경**: AWS EKS 운영 클러스터 (`us-east-1`, Kubernetes `v1.36.8`, Istio Ambient Mesh)
- **목적**: 웹/API 및 LLM 추론 서비스의 최대 안정 처리량과 병목 지점을 실측하고, HPA와 Karpenter 기반 2단 오토스케일링(확장 및 자동 회수)의 동작을 검증하며, 실측 수치를 바탕으로 Circuit Breaker 도입과 `document`–`identity` 동기 결합 장애 대응 전략을 수립한다.

---

## 1. 실험 전 사전 기준선 (Baseline)

부하 주입 직전(14:30 KST) 클러스터의 노드, 리소스 여유량, HPA 상태는 다음과 같았다.

- **CPU 기본 노드**: `ip-10-0-32-26.ec2.internal` (`t4g.xlarge`, ARM64, On-Demand 1대)
  - CPU Request 할당률은 `3570m / 3920m` (`91%`)으로 잔여 여유량은 **`350m`**에 불과했다. 따라서 워크로드 파드가 추가로 확장되면 기존 노드에는 더 이상 배치할 수 없고 Karpenter의 신규 노드 프로비저닝이 트리거되는 조건이었다.
  - 메모리 Request 할당률은 `10304Mi` (`69%`) 수준이었다.
- **GPU 추론 노드**: `ip-10-0-40-254.ec2.internal` (`g6.xlarge`, NVIDIA L4 24GB, `gpu-ondemand` 1대)
  - 공용 추론 서버 `vllm-shared` (`Qwen3-14B-FP8`)가 기동 중이며, 핵심 실행 인자는 `--max-model-len 8192`, `--max-num-seqs 16`, `--gpu-memory-utilization 0.90`, `--enable-prefix-caching`, `--enable-chunked-prefill`로 구성되어 있다.
- **HPA 초기 상태**:
  - `papers/document`: `minReplicas: 1`, `maxReplicas: 3`, CPU 목표 `60%` (현재 `4%`, `1/1`)
  - `lms/lms-api`: `minReplicas: 1`, `maxReplicas: 3`, CPU 목표 `60%` (현재 `1%`, `1/1`)
- **Karpenter `cpu-spot` 노드풀**: 추가 CPU 파드가 `Pending` 상태에 진입하면 `t4g.large` Spot 인스턴스를 자동 생성하고, 부하 종료 후 노드가 유휴 상태가 되면 자동 통합(Consolidation)으로 회수하도록 설정되어 있다.

---

## 2. 실험 시나리오 설계

단일 스크립트로 모든 구간을 뭉뚱그려 측정하지 않고, 병목 특성이 서로 다른 3개 구간을 분리해 단계적으로 부하를 주입했다.

- **시나리오 1A (외부 웹 및 API 경로 부하)**: 로컬 머신의 `k6`에서 공인 인터넷, CloudFront, Istio Ingress Gateway를 거쳐 `lms-web`(`https://lms.paperbird.cloud/courses`)과 `document` API(`https://paperbird.cloud/api/document/v2/documents`)에 동시 부하를 주입했다. `document` 요청은 의도적으로 비인증 상태를 사용해 `document → identity Waypoint → identity (/v2/auth/me)` 전체 서비스 메시와 OTel 트레이싱 경로를 빠짐없이 통과하도록 설계했다.
- **시나리오 1B (클러스터 내부 API 부하 및 2단 오토스케일링 검증)**: 시나리오 1A에서 `lms-web /courses`가 Next.js 정적 프리렌더 캐시(`x-nextjs-cache: HIT`)로 응답해 `lms-api` CPU가 충분히 올라가지 않는 현상을 확인한 뒤, `lms` 네임스페이스 내부에 임시 `grafana/k6:0.55.0` 파드를 띄워 `lms-api`의 동적 DB 조회 엔드포인트(`/v1/tracks`, `/v1/categories`)를 직접 타격했다. 이를 통해 `HPA 확장 → CPU 부족으로 Pending 진입 → Karpenter cpu-spot 기동 → 부하 종료 후 파드·노드 자동 축소` 전체 루프를 실측했다.
- **시나리오 2 (GPU 2장 분리 구성 — 실제 바둑이 `Badugi` A/B 부하 테스트, 가드레일 OFF vs ON, Short/Long 입력 혼합)**: 실제 AI Lab 운영 구성과 동일하게 **GPU 1번(`vllm-shared`, `baduki-chat`)을 가드레일 전용**, **GPU 2번(`vllm-ailab-qwen14b`, `ailab-qwen3-14b-fp8`)을 본 답변 생성 전용**으로 물리 분리해 2대의 `g6.xlarge` GPU 노드 위에서 `ailab-api` 파드의 실제 `Badugi` 클래스(`Qwen3-14B-FP8`, `max_tokens: 800`, `temperature: 0.3`, `timeout: 30s`)를 실행했다. 가드레일 OFF(`mode="model_only"`, GPU 2번 단독)와 가드레일 ON(`mode="service"`, `output_harm_check=True`, GPU 1번 가드레일 + GPU 2번 본 답변)을 대조군으로 두고, 각 동시성(`1 → 4 → 8 → 16 → 24`)마다 짧은 질문(Short 50%, ~920 prompt tokens)과 긴 서술형 질문(Long 50%, ~1,250 prompt tokens)을 절반씩 섞어 실측했다.

---

## 3. 시나리오별 상세 실측 결과

### 3.1 시나리오 1A — 외부 웹·API `k6` 부하 테스트 및 `document` HPA

#### 부하 프로파일
- `0 → 15 VU (30초)` → `40 VU (60초)` → `70 VU (90초)` → `0 VU (20초)` (총 3분 20초, 각 반복 끝에 `sleep(0.1)`)

#### 성능 지표 요약

| 지표 | 실측값 | 비고 |
|---|---:|---|
| 총 요청 수 (`http_reqs`) | **26,722건** | `lms /courses` 13,361건 + `document` 13,361건 |
| 평균 처리량 (Throughput) | **133.52 RPS** | 70 VU 피크 구간 안정 유지 |
| 에러율 (`http_req_failed`) | **0.00%** | Check 통과율 `100%` (`26,722 / 26,722`) |
| 응답 시간 최소 / 중앙값 / 평균 | `180.39ms` / `198.99ms` / `229.43ms` | 한국 로컬 → 미국 `us-east-1` 왕복 RTT(~180ms) 포함 |
| **응답 시간 P90 / P95 / 최대** | `368.48ms` / **`376.95ms`** / `612.34ms` | 70 VU 구간에서도 1초 미만 안정 응답 |
| 서버 대기 시간 (`http_req_waiting`) P95 | `233.09ms` | TLS/TCP 연결 재사용으로 핸드셰이크 오버헤드 0ms |
| 수신 데이터량 (`data_received`) | `198.86 MB` (`993.6 KB/s`) | HTML 페이지 및 JSON 응답 합산 |

#### `document` HPA 스케일링 타임라인
- `14:31:18` (부하 시작): `document` CPU `7%`, 파드 `1 → 1`
- `14:32:25` (**+67초**): CPU `111%` 도달, HPA가 `1 → 2`로 확장 트리거
- `14:32:47` (**+89초**): CPU `122%`, 파드 `2/2` 가동
- `14:33:09` (**+111초**): CPU `115%`, HPA가 `2 → 3` 최대치 도달
- `14:34:39` ~ `14:35:02`: 70 VU 피크 구간에서 3개 파드가 CPU `85% ~ 117%`로 부하를 균등 분산 처리하며 에러 0건 유지
- `14:35:24` (부하 종료 직후): CPU `7%`로 즉시 하락
- `14:39:08` (안정화 창 경과 후): HPA **`3 → 1` 자동 축소 완료** 확인 (`cpu: 3%/60%`)

#### 관찰 및 시사점
- `lms-web /courses`는 Next.js 프리렌더 캐시(`x-nextjs-cache: HIT`)가 동작해 백엔드 `lms-api`로의 트래픽 전달이 크게 완충되었다(`lms-api` CPU 최대 `27%`). 즉, 프론트엔드 정적 캐싱 계층이 백엔드 DB 부하를 효과적으로 흡수하고 있음을 확인했다.
- 반면 `document`는 매 요청마다 `identity` 인증 확인과 미들웨어 파이프라인을 거치므로 40~70 VU에서 즉각 CPU 100%를 초과했고, HPA가 약 2분 내에 3개 파드로 확장되어 지연시간 급등 없이 요청을 소화했다.

---

### 3.2 시나리오 1B — 클러스터 내부 `lms-api` 부하 및 Karpenter 2단 오토스케일링

`document`가 3개 파드로 확장되어 기존 `t4g.xlarge` 노드의 CPU Request 여유량이 `150m`까지 줄어든 상태에서, `lms-api` 내부 서비스(`http://lms-api.lms.svc.cluster.local:4030`)에 `20 → 40 VU`로 90초간 직접 부하를 주입했다.

#### 성능 지표 요약

| 지표 | 실측값 | 비고 |
|---|---:|---|
| 총 요청 수 | **36,264건** | `/v1/tracks`, `/v1/categories` 동적 조회 |
| 평균 처리량 (Throughput) | **402.84 RPS** | 클러스터 내부 통신 기준 |
| 에러율 | **0.00%** | 파드 확장 및 신규 노드 합류 중 5xx 0건 |
| 응답 시간 평균 / 중앙값 | `60.73ms` / `48.92ms` | 내부 서비스 메시 + RDS 조회 포함 |
| **응답 시간 P95 / 최대** | **`153.06ms`** / `602.63ms` | 400+ RPS 구간에서도 안정 지연 유지 |

#### HPA + Karpenter 2단 확장 및 자동 축소 전체 타임라인

Karpenter 컨트롤러 로그와 HPA 폴링 로그에서 추출한 밀리초 단위 전체 생명주기는 다음과 같다.

| 시각 (UTC / KST) | 경과 시간 | 주체 | 이벤트 및 상태 변화 |
|---|---:|---|---|
| `05:36:29.861Z` (14:36:29) | `+0.0s` | HPA → Karpenter | `lms-api` CPU **`423%`** 폭증으로 HPA가 `1 → 2 → 3` 확장. 3번째 파드가 기존 노드 CPU 부족으로 `Pending` 진입하자 Karpenter가 `cpu-spot-dn4rx` (`t4g.large`) NodeClaim 생성 |
| `05:36:32.315Z` (14:36:32) | **`+2.5s`** | AWS EC2 | Spot 인스턴스 `i-066e399ccb324de07` (`t4g.large`, `us-east-1b`, `spot`) Launch 완료 |
| `05:36:51.294Z` (14:36:51) | **`+21.4s`** | Kubernetes | 신규 노드 `ip-10-0-23-229.ec2.internal` 클러스터 등록(Registered) 완료 |
| `05:37:04.720Z` (14:37:04) | **`+34.9s`** | Karpenter | 노드 초기화(Initialized & Ready) 완료, 3번째 `lms-api` 파드 정상 스케줄링 및 트래픽 분산 시작 |
| `05:40:23` (14:40:23) | 부하 종료 후 ~3분 | HPA | 부하 종료 후 안정화 창(180초) 경과, `lms-api` HPA **`3 → 1` 자동 축소 완료** (`cpu: 1%/60%`) |
| `05:42:19.418Z` (14:42:19) | 파드 축소 후 ~2분 | Karpenter | `cpu-spot-dn4rx` 유휴 상태(`Underutilized`, 절감 추정 `$0.03/h`) 판정, 노드 삭제 결정(`decision: delete`) |
| `05:42:19.494Z` (14:42:19) | `+0.1s` | Karpenter | `karpenter.sh/disrupted:NoSchedule` Taint 부여 및 잔여 시스템 파드 안전 드레인 시작 |
| `05:42:49.913Z` (14:42:49) | `+30.5s` | Kubernetes | 노드 `ip-10-0-23-229.ec2.internal` 삭제 완료 |
| `05:42:50.157Z` (14:42:50) | **총 6분 20초** | Karpenter | NodeClaim `cpu-spot-dn4rx` 삭제 및 EC2 Spot 인스턴스 자동 종료 완료 — 초기 노드 2대 상태로 완전 복귀 |

- **검증 결론**: 트래픽 급증 시 **35초 만에 Spot 노드가 클러스터에 합류**해 파드를 수용했고, 트래픽 종료 후에는 사람 개입 없이 **HPA 축소와 Spot 노드 회수까지 전 과정이 6분 20초 안에 자동 완료**되었다.

---

### 3.3 시나리오 2 — GPU 2장 분리 바둑이(`Badugi`, `Qwen3-14B-FP8`) A/B 부하 테스트

#### 테스트 조건
- **GPU 2장 물리 분리 구성**:
  - **GPU 1번 (`vllm-shared`, `g6.xlarge` On-Demand)**: `model: baduki-chat` — **가드레일(`input_guard` + `output_guard`) 전용**
  - **GPU 2번 (`vllm-ailab-qwen14b`, `g6.xlarge` Spot)**: `model: ailab-qwen3-14b-fp8` (`--max-num-seqs 16`) — **본 답변 생성(`generation`) 전용**
- **실행 코드 및 파라미터**: `ailab-api` 파드 내부 `badugi.core.pipeline.Badugi`, `temperature: 0.3`, `max_tokens: 800`, 개별 호출 `timeout: 30.0s`, `context: False`
- **질문 세트 (Short 50% + Long 50% 균등 배분)**:
  - **Short 질문**: 초등 개념 단답형 질문 (시스템 프롬프트 포함 평균 **`~920 prompt tokens`**)
  - **Long 질문**: 서술형 수학·과학 문제 지문 및 학생 오답 풀이가 포함된 긴 질문 (시스템 프롬프트 포함 평균 **`~1,250 prompt tokens`**)
  - 평균 생성 출력 토큰: **`160 ~ 178 completion tokens`**
- **대조군 구성**:
  - **A군 (가드레일 OFF)**: `mode="model_only"`, `output_harm_check=False` (`input_rule` 로컬 검사 → GPU 2번 `generation` 1회)
  - **B군 (가드레일 ON, 실제 서비스 기본값)**: `mode="service"`, `output_harm_check=True` (GPU 1번 `input_guard` → GPU 2번 `generation` → GPU 1번 `output_guard`)

#### 동시성별 A/B 실측 결과

| 동시성 | 구분 | 성공률 | 처리량 (Turns/min) | `input_guard` (GPU 1, avg / P95) | `generation` TTFT (GPU 2, avg / P95) | `generation` E2E (GPU 2, avg / P95) | `output_guard` (GPU 1, avg / P95) | **전체 E2E (avg / P95)** | **가드레일 비중** | Short E2E | Long E2E |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1** | A (OFF) | 100% (4/4) | 5.6 | 0.001s / 0.001s | 0.276s / 0.405s | 10.71s / 14.35s | 0.000s | **10.71s / 14.35s** | 0.0% | 7.37s | 14.04s |
| **1** | **B (ON)** | 100% (4/4) | 5.0 | 0.468s / 0.473s | 0.281s / 0.398s | 10.88s / 15.91s | 0.578s / 0.645s | **11.93s / 17.02s** | **8.8%** | 8.89s | 14.97s |
| **4** | A (OFF) | 100% (4/4) | 17.2 | 0.001s / 0.001s | 0.735s / 0.919s | 10.66s / 13.93s | 0.000s | **10.66s / 13.93s** | 0.0% | 7.70s | 13.63s |
| **4** | **B (ON)** | 100% (4/4) | 12.8 | 0.650s / 0.688s | 0.772s / 0.972s | 11.69s / 17.44s | 0.596s / 0.632s | **12.94s / 18.76s** | **9.6%** | 8.94s | 16.94s |
| **8** | A (OFF) | 100% (8/8) | 27.3 | 0.006s / 0.041s | 1.139s / 1.707s | 12.58s / 17.44s | 0.000s | **12.59s / 17.44s** | 0.0% | 9.62s | 15.56s |
| **8** | **B (ON)** | 100% (8/8) | 22.5 | 0.872s / 0.998s | 1.443s / 1.670s | 12.57s / 19.75s | 0.597s / 0.680s | **14.04s / 21.28s** | **10.5%** | 9.71s | 18.37s |
| **16** | A (OFF) | 100% (16/16) | **46.6** | 0.001s / 0.001s | 2.103s / 3.246s | 14.33s / 19.24s | 0.000s | **14.33s / 19.24s** | 0.0% | 10.61s | 18.04s |
| **16** | **B (ON)** | 100% (16/16) | **44.6** | 1.099s / 1.158s | 2.064s / 3.113s | 14.31s / 18.75s | 0.884s / 1.354s | **16.30s / 21.21s** | **12.2%** | 12.11s | 20.49s |
| **24** | A (OFF) | 100% (24/24) | 48.1 (포화) | 0.001s / 0.001s | 5.113s / **12.983s** | 18.71s / 28.85s | 0.000s | **18.71s / 28.85s** | 0.0% | 13.83s | 23.59s |
| **24** | **B (ON)** | 100% (24/24) | **45.2** (포화) | 1.357s / 1.683s | 4.943s / **12.172s** | 17.78s / 27.81s | **0.779s / 1.236s** | **19.92s / 30.22s** | **10.7%** | **15.30s** | **24.54s** |

#### 핵심 발견 및 병목 원인 분석
1. **GPU 2장 물리 분리 효과 — 가드레일 지연 안정화**:
   - 가드레일(GPU 1번)과 본 답변 생성(GPU 2번)이 물리적으로 분리되면서, 동시성 `1 → 24` 전 구간에 걸쳐 `input_guard` 평균 `0.47s → 1.36s`, `output_guard` 평균 `0.58s → 0.78s`(P95 `1.24s`)로 안정 유지되었고 **가드레일 비중도 전체 E2E의 `8.8% ~ 12.2%` 수준에 머물렀다.**
   - 동시성 `16`에서 A군(`46.6 Turns/min`)과 B군(`44.6 Turns/min`)의 처리량 격차가 불과 **`4.3%`**에 그쳐, GPU 분리 구조에서는 가드레일이 전체 처리량 병목이 되지 않음을 확인했다.
2. **실제 병목 지점 — GPU 2번(`vllm-ailab-qwen14b`, `--max-num-seqs 16`) 본 답변 생성 포화**:
   - 동시성 `16 → 24`로 늘려도 전체 처리량은 `44.6 → 45.2 Turns/min`(`+1.3%`)으로 완전 정체된 반면, GPU 2번의 **`generation TTFT P95`가 `3.11s → 12.17s`(3.9배)로 급증**하고 전체 E2E P95가 **`30.22초`**에 도달했다.
   - 가드레일 ON 기준 사용자가 첫 글자를 보기까지 걸리는 실질 첫 토큰 대기 시간(`input_guard` + `generation TTFT` 평균)은 동시성 `1`에서 `0.75s`, 동시성 `4`에서 `1.42s`, 동시성 `8`에서 `2.32s`, 동시성 `16`에서 `3.16s`, 동시성 `24`에서 `6.30s`(P95 약 `13.9s`)였다. 즉, **쾌적 동시성 한계는 4~8명, 최대 처리량 한계는 16명(`44.6 Turns/min`)**이다.
3. **입력 길이(Short vs Long)에 따른 지연 격차**:
   - Short(`~920 tok`) 대비 Long(`~1,250 tok`)은 모든 동시성 구간에서 E2E가 **`1.6배 ~ 1.9배`** 더 오래 걸렸다(동시성 16 ON 기준 Short `12.11s` vs Long `20.49s`, 동시성 24 ON 기준 Short `15.30s` vs Long `24.54s`).
4. **GPU 자원 여유 및 `--max-num-seqs 16` 설정 진단**:
   - Prometheus 실측 결과 GPU 1번(`qwen3-14b-fp8`, 가드레일 전용)의 KV 캐시 피크는 **`4.2%`**, GPU 2번(`ailab-qwen3-14b-fp8`, 본 답변 전용)의 KV 캐시 피크는 **`25.9%`**로 두 GPU 모두 메모리에 74% 이상의 큰 여유가 남아 있었다.
   - 이는 GPU 메모리 부족이 아니라 GPU 2번의 `--max-num-seqs 16` 상한 설정이 동시성 16 초과 구간에서 대기열을 유발하는 직접 원인임을 보여주며, 추후 `max-num-seqs` 상향 튜닝으로 동시 수용량을 더 끌어올릴 여지가 크다.

---

## 4. 현재 환경에서 Circuit Breaker를 도입해야 하는 명확한 이유

이전 단계에서는 실제 과부하 수치 없이 추측만으로 임계치를 설정하는 것을 피하기 위해 Circuit Breaker(`DestinationRule`) 적용을 보류했다. 그러나 이번 부하 테스트를 통해 **현재 Papers 운영 환경에서 Circuit Breaker가 반드시 필요한 3가지 정량적·구조적 근거**가 명확히 입증되었다.

### 이유 1. LLM 추론 구간의 무의미한 대기열 폭증(Head-of-Line Queueing) 차단
- 시나리오 2에서 증명되었듯이 GPU 2장 분리 바둑이(가드레일 ON)는 **동시 접속 16명에서 분당 처리량이 `44.6 Turns/min`으로 이미 포화**에 도달한다.
- 현재는 상류(`llm-gateway` 및 호출 서비스)에 동시 요청 상한선(Circuit Breaker `connectionPool`)이 없기 때문에, 동시 접속이 24명 이상으로 몰리면 처리량은 늘지 않는데(`44.6 → 45.2 Turns/min`, `+1.3%`) GPU 2번의 **`generation TTFT P95`가 `3.11s → 12.17s`(3.9배), 전체 E2E P95가 `30.22s`까지 치솟는 공멸 패턴**이 발생한다.
- 이 구간에 Istio `DestinationRule`의 `connectionPool`을 적용해 동시 처리 가능한 한계(예: 활성 연결 16~20건 + 대기 큐 최소 4~8건)를 넘기는 초과 요청만 **수 ms 내에 `503 (upstream overflow)`로 즉시 거절(Fail-Fast)**하면, 이미 진입한 정상 사용자의 응답 품질을 방어하고 초과 요청은 프론트엔드에서 대기·재시도 안내로 깔끔하게 처리할 수 있다.

### 이유 2. `VirtualService` 재시도 정책만으로는 막을 수 없는 재시도 폭풍(Retry Storm) 방지
- 현재 `internal-retries.yaml`에는 `identity` 호출에 대해 `timeout: 5s`, `retries: 2회 (perTryTimeout: 2s)`가 설정되어 있다. 이 설정은 롤링 배포나 순간적인 네트워크 끊김에는 매우 효과적이다.
- 그러나 `identity` 파드가 실제로 DB 락, OOM 반복, 이벤트 루프 블로킹 같은 지속적 장애에 빠지면 상황이 정반대로 바뀐다. `document`로 들어오는 초당 100건 이상의 요청이 각각 2회씩 재시도하면서 **`identity`로 향하는 트래픽이 순식간에 3배(300 RPS)로 증폭(Retry Storm)**되고, `document`의 연결 풀까지 요청당 5초씩 묶이면서 `document` 전체가 연쇄 마비(Cascading Failure)에 빠진다.
- `DestinationRule`의 **`outlierDetection`(연속 5xx 발생 시 불량 엔드포인트 자동 격리)**과 **`connectionPool`(대기 요청 수 상한)**을 결합해야만, 진짜 장애가 발생했을 때 재시도 폭풍을 즉시 끊어내고 호출 측(`document`)의 리소스를 보호할 수 있다.

### 이유 3. 오토스케일링 공백 시간(35초~110초) 동안의 잔여 파드 보호
- 시나리오 1A·1B에서 확인했듯이 HPA가 파드를 확장하는 데 `67~111초`, Karpenter가 신규 Spot 노드를 띄우는 데 `35초`가 걸린다.
- 이 짧은 확장 공백 구간이나 Spot 인스턴스 2분 중단 알림 직후에 순간적인 트래픽 스파이크가 겹치면, 기존 1~2개 파드에 수백 개의 연결이 한꺼번에 몰려 OOMKilled가 연쇄 발생할 수 있다. `connectionPool`은 신규 파드와 노드가 준비되기 전까지 기존 파드가 감당할 수 없는 초과 연결만 쳐내어 **생존한 파드가 정상 처리량을 끝까지 유지하도록 버퍼 역할**을 수행한다.

### 권장 Circuit Breaker 정책 초안 (실측 근거 기반)

```yaml
# 1) LLM 추론 구간: vllm-shared --max-num-seqs 16 실측 포화점 기반
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: cb-llm-gateway
  namespace: ailab
spec:
  host: llm-gateway.ailab.svc.cluster.local
  trafficPolicy:
    connectionPool:
      tcp:
        maxConnections: 24
      http:
        http1MaxPendingRequests: 8
        maxRequestsPerConnection: 0
---
# 2) 내부 인증 구간: identity 장애 시 Retry Storm 및 5초 행(Hang) 차단
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: cb-identity
  namespace: papers
spec:
  host: identity.papers.svc.cluster.local
  trafficPolicy:
    connectionPool:
      tcp:
        maxConnections: 100
      http:
        http1MaxPendingRequests: 50
    outlierDetection:
      consecutive5xxErrors: 5
      interval: 10s
      baseEjectionTime: 30s
      maxEjectionPercent: 100
```

> **참고**: `identity`가 현재 `replicas: 1`인 상태에서 `maxEjectionPercent: 100`을 쓰면 진짜 장애 시 모든 요청이 30초간 즉시 `503`으로 Fail-Fast되어 `document`를 보호한다. 이후 `identity`를 `replicas: 2` 이상으로 이중화하면 `maxEjectionPercent: 50`으로 조정해 정상 파드 1대로 무중단 우회시키는 구조로 발전시킬 수 있다.

---

## 5. `document` → `identity` 동기 결합 구조 및 장애 대응 심층 검토

### 5.1 현재 코드 기준 실제 동작 분석

`apps/document/src/v2/identity.ts`와 `apps/document/src/identity.ts`를 직접 확인한 결과, 현재 `document`와 `identity`의 결합 방식은 다음과 같다.

- **전면 동기 HTTP 호출**: `document`의 모든 사용자 API(`session`, `principal`, `member`)는 요청이 들어올 때마다 `fetch(IDENTITY_URL + '/v2/auth/me', { headers: { cookie }, signal: AbortSignal.timeout(5000), cache: 'no-store' })`로 `identity`를 동기 호출한다. 내부 구성원 조회(`internalPeople`) 역시 `IDENTITY_INTERNAL_URL + '/internal/v2/users'`를 동일한 5초 타임아웃으로 동기 호출한다.
- **완전한 Fail-Close 처리**:
  - 네트워크 오류, 5초 타임아웃, `identity` 5xx 응답, 응답 스키마 파싱 실패 시 예외 없이 **`HTTP 503` (`code: 'IDENTITY_UNAVAILABLE'`, 메시지: `'계정 서비스에 연결할 수 없습니다.'` 또는 `'권한을 확인할 수 없습니다.'`)**을 반환하고 요청을 중단한다.
  - 반면 쿠키가 없거나 만료된 정상 인증 실패는 **`HTTP 401` (`code: 'UNAUTHENTICATED'`)**으로 명확히 구분해 반환한다.
  - 쓰기 요청(`POST`, `PUT`, `PATCH`, `DELETE`)에서는 `identity`가 내려준 `csrf_token` 일치 여부와 `must_change_password` 상태까지 매번 실시간으로 검증한다.

### 5.2 왜 Fail-Open은 불가하며 Fail-Close가 기본 원칙이어야 하는가

- Papers는 교육 회사의 사내 문서, 인사/부서별 접근 권한, 강좌 분석 및 학생 데이터를 다루는 시스템이다.
- 만약 `identity` 장애 시 인증을 생략하거나 이전 권한을 무조건 통과시키는 **Fail-Open** 방식을 채택하면, 퇴사·비활성화된 계정이나 권한이 없는 부서 직원이 장애 틈을 타 민감 문서에 접근하거나 변조할 수 있는 치명적인 보안 취약점이 생긴다.
- 따라서 **인증 및 인가 확인 영역에서 Fail-Close를 기본 원칙으로 유지하는 현재 설계 자체는 보안 관점에서 올바른 판단**이다.

### 5.3 현재 구조의 실제 문제점과 4단계 개선 전략

문제는 Fail-Close 자체가 아니라, **① `identity` 단일 파드 장애가 곧바로 `document` 전체 장애로 직결되는 단일 장애점(SPOF)**과 **② `identity`가 느려질 때 `document`가 매 요청마다 5초씩 붙잡혀 동반 마비되는 "느린 Fail-Close"**다. 이를 해결하기 위한 현실적인 4단계 대응 방안은 다음과 같다.

| 단계 | 개선 영역 | 구체적 대응 방안 | 기대 효과 | 트레이드오프 / 주의사항 |
|---|---|---|---|---|
| **1단계 (즉시)** | 인프라 가용성 | `identity` Deployment를 **`replicas: 2` + `PDB(maxUnavailable: 1)`**로 이중화 | 배포, 노드 교체, 단일 파드 OOM 시에도 `document` 인증 무중단 유지 | 메모리/CPU 소폭 증가(약 150~250m CPU 수준으로 비용 영향 극미) |
| **2단계 (즉시)** | 메시 장애 격리 | `identity` 대상 **Istio Circuit Breaker (`outlierDetection` + `connectionPool`)** 적용 | `identity` 전면 장애 시 5초 행(Hang) 대신 수 ms 내 빠른 `503` 반환(Fast Fail-Close) → `document` 리소스 보호 | 전면 장애 시 서비스 중단은 동일하나 복구 시 연쇄 장애 방지 |
| **3단계 (중기)** | 애플리케이션 아키텍처 | **대안 A: JWKS 기반 단기 Access JWT(5~10분) 로컬 검증** 또는 **대안 B: 읽기(GET) 전용 Stale-While-Error 단기 캐시(15~30초)** | `identity`가 일시 중단되어도 이미 로그인한 사용자의 문서 **읽기/조회 작업은 무중단** 유지. 쓰기/관리자 API는 기존처럼 엄격한 Fail-Close 유지 | 토큰 만료(또는 캐시 TTL) 시간 동안 즉시 로그아웃·권한 회수가 지연될 수 있으므로 보안 트랙과 허용 TTL 합의 필요 |
| **4단계 (운영 UX)** | 프론트엔드 복구 UX | `401 UNAUTHENTICATED`와 **`503 IDENTITY_UNAVAILABLE`을 UI에서 분리 처리** | `identity` 5초 장애 시 사용자를 로그인 페이지로 튕겨내 작성 중인 문서를 날리는 참사 방지. 대신 "일시적 계정 확인 지연 — 작성 내용 유지 중" 배너와 자동 재시도 제공 | 프론트엔드 API 인터셉터에서 503 전용 분기 1곳만 추가하면 즉시 효과 |

#### 종합 권고안
- **단기적으로 가장 가성비가 높은 조합은 `1단계(identity 2중화 + PDB) + 2단계(Istio Circuit Breaker) + 4단계(프론트 503 분리 UX)`**다. 애플리케이션 인증 구조를 크게 흔들지 않고도 `identity` 배포·재시작 시 무중단을 달성하고, 전면 장애 시에도 `document` 연쇄 마비와 사용자 편집 데이터 유실을 막을 수 있다.
- 이후 트래픽이 더 커져 `document → identity` 동기 호출 자체가 전체 API 지연과 CPU 비용의 병목이 되는 시점에 **3단계(JWKS 단기 JWT 로컬 검증 + 쓰기/민감 작업만 `identity` 재확인)**로 전환하는 것이 가장 안전하고 점진적인 진화 경로다.

---

## 6. 직접 부하 테스트 수행 가이드 (Step-by-Step)

운영자가 동일한 부하 테스트를 언제든 직접 재현하거나 임계치를 조정해 다시 측정할 수 있도록 전체 절차를 정리한다.

### 6.1 사전 준비

#### 1) 클러스터 연결 확인
```bash
kubectl get nodes -o wide
kubectl get hpa -A
kubectl get nodeclaim -o wide
```

#### 2) 로컬 머신에 `k6` 영구 설치 (Linux x86_64, 유저 권한 `$HOME/.local/bin`)
```bash
mkdir -p "$HOME/.local/bin"
curl -sL https://github.com/grafana/k6/releases/download/v0.55.0/k6-v0.55.0-linux-amd64.tar.gz \
  | tar -xz -C "$HOME/.local/bin" --strip-components=1 k6-v0.55.0-linux-amd64/k6
chmod +x "$HOME/.local/bin/k6"
k6 version
```
- `$HOME/.local/bin`은 기본 `PATH`에 포함되어 있어 별도 `sudo` 권한 없이도 영구적으로 `k6` 명령어를 바로 사용할 수 있다. 만약 `k6: command not found`가 나오면 `~/.bashrc`에 `export PATH="$HOME/.local/bin:$PATH"`를 추가하고 `source ~/.bashrc`를 실행한다.

---

### 6.2 방법 1 — 로컬 PC에서 외부 웹·API 부하 테스트 (시나리오 1A 재현)

#### 1) `k6` 스크립트 작성 (`k6-web-api.js`)
```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 15 }, // 워밍업: 15 VU
    { duration: '60s', target: 40 }, // 중간 부하: 40 VU (document HPA 1->2 트리거)
    { duration: '90s', target: 70 }, // 피크 부하: 70 VU (document HPA 2->3 트리거)
    { duration: '20s', target: 0 },  // 쿨다운: 0 VU
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],  // 에러율 5% 미만 기준
    http_req_duration: ['p(95)<1000'], // P95 1초 미만 기준
  },
};

export default function () {
  // 1) LMS 공개 페이지 (CloudFront -> Istio -> lms-web)
  const resLms = http.get('https://lms.paperbird.cloud/courses', {
    tags: { service: 'lms-web-api' },
  });
  check(resLms, {
    'lms /courses status 200': (r) => r.status === 200,
  });

  // 2) Document API -> Identity 동기 인증 경로 (비인증 401을 정상 응답으로 인정)
  const resDoc = http.get('https://paperbird.cloud/api/document/v2/documents', {
    tags: { service: 'document-identity' },
    responseCallback: http.expectedStatuses(200, 401),
  });
  check(resDoc, {
    'document -> identity reached (401)': (r) => r.status === 401,
  });

  sleep(0.1);
}
```

#### 2) 실행 및 결과 JSON 저장
```bash
k6 run --summary-export=/tmp/k6-web-api-summary.json /tmp/k6-web-api.js
```

#### 3) `k6` 출력 핵심 지표 읽는 법
- `http_reqs`: 총 요청 수와 초당 처리량(RPS).
- `http_req_failed`: 실패율. `expectedStatuses`에 지정하지 않은 4xx/5xx 또는 타임아웃 비율을 뜻한다.
- `http_req_duration`: 전체 응답 시간(`avg`, `med`, `p(90)`, `p(95)`, `max`). 서비스 품질 판단은 평균보다 **`p(95)`**를 기준으로 본다.
- `checks`: 스크립트에 정의한 상태 코드 검증 통과율(`100%`가 정상).

---

### 6.3 방법 2 — 클러스터 내부 임시 `k6` 파드로 내부 API 및 Karpenter 2단 스케일링 테스트 (시나리오 1B 재현)

프론트엔드 캐시나 공인 인터넷 RTT를 배제하고 백엔드 서비스와 오토스케일링 한계를 직접 측정할 때 사용한다.

#### 1) 스크립트 ConfigMap 생성 및 임시 `k6` 파드 실행
```bash
cat <<'EOF' > /tmp/k6-lms-internal.js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '60s', target: 40 },
    { duration: '10s', target: 0 },
  ],
};

export default function () {
  const r1 = http.get('http://lms-api.lms.svc.cluster.local:4030/v1/tracks');
  const r2 = http.get('http://lms-api.lms.svc.cluster.local:4030/v1/categories');
  check(r1, { 'tracks 200': (r) => r.status === 200 });
  check(r2, { 'categories 200': (r) => r.status === 200 });
}
EOF

kubectl -n lms create configmap k6-lms-script \
  --from-file=script.js=/tmp/k6-lms-internal.js \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n lms run k6-lms-bench --rm -i --restart=Never \
  --image=grafana/k6:0.55.0 \
  --overrides='{
    "spec": {
      "containers": [{
        "name": "k6-lms-bench",
        "image": "grafana/k6:0.55.0",
        "args": ["run", "/scripts/script.js"],
        "volumeMounts": [{"name": "scripts", "mountPath": "/scripts"}]
      }],
      "volumes": [{"name": "scripts", "configMap": {"name": "k6-lms-script"}}]
    }
  }'
```

#### 2) 테스트 종료 후 정리
```bash
kubectl -n lms delete configmap k6-lms-script --ignore-not-found
```

---

### 6.4 방법 3 — 실제 바둑이(`Badugi`, `Qwen3-14B-FP8`) A/B 부하 테스트 실행 (시나리오 2 재현)

`llm-gateway`는 Istio `AuthorizationPolicy`로 보호되므로, 인가된 네임스페이스(`ailab`) 내부의 `ailab-api` 파드에서 실제 `Badugi` 파이프라인을 직접 호출해 가드레일 OFF/ON 및 Short/Long 입력 혼합 테스트를 실행한다.

```bash
kubectl -n ailab exec -i deploy/ailab-api -- python3 - <<'PY'
import os, json, time, statistics
from concurrent.futures import ThreadPoolExecutor
from badugi.core.config import Endpoint, Generation, Settings
from badugi.core.contracts import AskRequest
from badugi.core.pipeline import Badugi

gw_url = (os.environ.get("AILAB_GUARD_BASE_URL") or "http://llm-gateway.ailab.svc.cluster.local:4000/v1").rstrip("/")
gw_key = os.environ.get("AILAB_GUARD_API_KEY") or os.environ.get("AILAB_LLM_API_KEY") or ""

SHORT_Q = "분수의 덧셈에서 통분이 왜 필요한지 초등학생도 이해하게 설명해줘."
LONG_Q = (
    "선생님, 오늘 수학 숙제에서 서술형 문제를 풀었는데 왜 틀렸는지 모르겠어요. "
    "'5학년 전체 120명 중 스포츠 클럽은 3/8, 과학 탐구반은 1/4이고 둘 다 참여하는 학생은 10명일 때 "
    "어느 것에도 참여하지 않는 학생은 몇 명인가요?' 저는 45+30+10=85명, 120-85=35명이라고 풀었는데 "
    "틀렸대요. 어느 단계에서 개념을 잘못 생각한 건지 차근차근 짚어주고 올바른 풀이 순서도 알려주세요."
)

def run_test(guardrail_on: bool, conc_list=(1, 4, 8, 16, 24)):
    # GPU 2 (vllm-ailab-qwen14b): 본 답변 생성 전용 / GPU 1 (vllm-shared): 가드레일 전용
    answer_ep = Endpoint(base_url=gw_url, api_key=gw_key, model="ailab-qwen3-14b-fp8", timeout=30.0)
    guard_ep = Endpoint(base_url=gw_url, api_key=gw_key, model="baduki-chat", timeout=30.0)
    settings = Settings(
        answer=answer_ep, guard=guard_ep, generation=Generation(temperature=0.3, max_tokens=800),
        mode="service" if guardrail_on else "model_only", context=False,
        output_harm_check=guardrail_on, guard_shares_answer_key=False,
    )
    label = "GUARD_ON" if guardrail_on else "GUARD_OFF"
    for conc in conc_list:
        total = 4 if conc == 1 else conc
        def one(i):
            bot = Badugi.from_settings(settings)
            q = LONG_Q if (i % 2 == 1) else SHORT_Q
            t0 = time.perf_counter()
            turn = bot.ask(AskRequest(request_id=f"{label}-{conc}-{i}", learner_id=f"u-{i}", question=q, grade="초5"))
            tm = turn.timings_ms or {}
            return {
                "ok": turn.reply.status == "answered",
                "e2e": time.perf_counter() - t0,
                "inp": tm.get("input", 0) / 1000.0,
                "gen": tm.get("generation", 0) / 1000.0,
                "out": tm.get("output", 0) / 1000.0,
            }
        t_s = time.perf_counter()
        with ThreadPoolExecutor(max_workers=conc) as ex:
            res = list(ex.map(one, range(total)))
        wall = time.perf_counter() - t_s
        oks = [r for r in res if r["ok"]]
        print(
            f"{label} conc={conc:2d} | ok={len(oks)}/{total} | "
            f"turns/min={len(oks)/wall*60:.1f} | "
            f"inp={statistics.mean(r['inp'] for r in oks):.2f}s "
            f"gen={statistics.mean(r['gen'] for r in oks):.2f}s "
            f"out={statistics.mean(r['out'] for r in oks):.2f}s "
            f"e2e={statistics.mean(r['e2e'] for r in oks):.2f}s"
        )
        time.sleep(3)

run_test(False)
run_test(True)
PY
```

- **주의**: `kubectl exec` 실행 시 반드시 **`-i` 플래그**를 붙여야 표준 입력(heredoc 파이썬 스크립트)이 컨테이너로 전달된다.

---

### 6.5 부하 실행 중 실시간 관측 명령어

다른 터미널 창을 열어 아래 명령어를 동시에 띄워두면 HPA 확장, Karpenter 노드 생성/삭제, vLLM 포화를 실시간으로 확인할 수 있다.

```bash
# 1) HPA 및 Karpenter NodeClaim 5초 간격 실시간 모니터링
watch -n 5 'kubectl get hpa -A; echo "---"; kubectl get nodeclaim -o wide; echo "---"; kubectl get pods -n lms -n papers -o wide'

# 2) Karpenter 프로비저닝 및 자동 축소(Consolidation) 실시간 로그
kubectl -n karpenter logs -l app.kubernetes.io/name=karpenter -f | grep -E "nodeclaim|disrupt|tainted|deleted"
```

#### Grafana / Prometheus 확인 핵심 쿼리
- **vLLM KV 캐시 사용률**: `max_over_time(vllm:kv_cache_usage_perc[15m])`
- **vLLM 대기 요청 수**: `max_over_time(vllm:num_requests_waiting[15m])`
- **vLLM TTFT P95**: `histogram_quantile(0.95, sum(rate(vllm:time_to_first_token_seconds_bucket[5m])) by (le))`
- **Tempo 트레이싱 검증**: Grafana Explore → Tempo에서 `{ resource.service.name = "document" && duration > 100ms }`로 `papers-gateway-istio → document → identity` 워터폴과 구간별 지연 확인.

---

## 7. 향후 대응 및 우선순위 액션 플랜

1. **즉시 적용 (인프라 안정성 강화)**:
   - 실측된 포화 수치(`vllm-shared` 동시성 16)와 `identity` 동기 결합 구조를 근거로 `llm-gateway` 및 `identity` 대상 Istio `DestinationRule` (Circuit Breaker)을 배포하고, 동시성 32/48 부하에서 초과 요청 Fail-Fast 및 정상 요청 TTFT `< 1.5s` 방어 Before/After를 검증한다.
   - `identity` Deployment를 `replicas: 2` 및 `PDB(maxUnavailable: 1)`로 상향해 인증 단일 장애점(SPOF)을 제거한다.
2. **단기 개선 (애플리케이션 UX)**:
   - 프론트엔드 API 인터셉터에서 `401 UNAUTHENTICATED`와 `503 IDENTITY_UNAVAILABLE`을 분리 처리하여, 일시적 계정 서비스 장애 시 사용자의 문서 편집 내용이 유실되지 않도록 보호한다.
3. **중기 검토 (성능 및 결합도 완화)**:
   - 사내 동시 접속 규모가 확대되어 `document → identity` 동기 호출이 병목으로 부각되면, 보안 트랙과 합의된 짧은 만료 시간(5~10분)의 JWKS 기반 Access JWT 로컬 검증(읽기 경로 무중단 + 쓰기·민감 경로 `identity` 재확인) 도입을 검토한다.
4. **상시 운영 (정기 회귀 검증)**:
   - 주요 모델 변경(vLLM 파라미터/양자화 교체)이나 API 대규모 개편 전후로 본 문서의 6절 절차에 따라 `k6` 및 LLM 스트리밍 벤치마크를 재실행해 기준선 대비 성능 회귀 여부를 확인한다.
