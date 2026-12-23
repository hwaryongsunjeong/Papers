# Papers GPU 및 LLM 추론 아키텍처 정리 (코드 기준)

- **작성 기준일**: 2026-12-23
- **기준 소스**: `infra/argocd/applications/karpenter/`, `infra/argocd/applications/llm-gateway/`, `infra/argocd/applications/omoki/`, `infra/argocd/applications/ailab/`, `infra/argocd/applications/document/`, `infra/argocd/applications/lms-api/`
- **목적**: 현재 운영 코드 기준으로 GPU 2장의 할당 구조, 서비스별 호출 경로와 용도, 공용 LiteLLM 프록시 환경에서 트레이싱과 메트릭이 분리되는 원리, 그리고 GPU 증설 없이 동시 사용자를 확장하기 위한 대응 전략을 정리한다.

---

## 1. GPU 노드 인프라 구성

Karpenter GPU 노드풀(`infra/argocd/applications/karpenter/nodepools/resources/gpu-spot.yaml`)은 `us-east-1`의 AWS G/VT 8 vCPU 쿼터에 맞춰 2개 풀로 구성되어 있다.

- **`gpu-spot` (`weight: 100`, 우선 사용)**: `g6.xlarge`(4 vCPU, NVIDIA L4 24GB 1장) 또는 `g6.2xlarge`(8 vCPU, L4 1장) Spot 인스턴스를 우선 프로비저닝한다.
- **`gpu-ondemand` (`weight: 10`, 폴백)**: Spot 용량이 부족할 때 동일한 `g6.xlarge` / `g6.2xlarge` On-Demand 인스턴스로 자동 폴백한다.
- **최대 동시 GPU 수량**: 두 풀 모두 `limits.cpu: "8"`로 제한되어 있어 **`g6.xlarge` 기준 최대 2대(GPU 2장)**까지 동시에 운영할 수 있다.
- **유휴 비용 절감 정책**:
  - 모든 `vllm-*` Deployment는 Git 매니페스트상 `replicas: 0`이 기본값이다.
  - GPU 노드에 배치된 워크로드 파드가 0개가 되면 `consolidationPolicy: WhenEmpty`와 `consolidateAfter: 2m` 정책에 따라 2분 뒤 EC2 인스턴스가 자동 종료되어 유휴 비용을 `$0`으로 유지한다.
  - 모든 GPU 노드에는 `nvidia.com/gpu=true:NoSchedule` Taint가 부여되어 일반 CPU 파드가 GPU 노드에 올라가는 것을 차단한다.

---

## 2. GPU 2장별 워크로드 할당 및 서비스별 용도

```mermaid
flowchart LR
    subgraph Services["호출 서비스"]
        OMOKI["omoki-api"]
        AILAB["ailab-api"]
        DOC["document"]
        ABSA["lms-absa"]
    end

    subgraph Gateways["CPU LiteLLM 프록시"]
        GW["llm-gateway (ailab:4000)"]
        AGW["lms-absa-gateway (lms:4000)"]
    end

    subgraph GPU1["GPU 1번 — 운영 공용 (g6.xlarge)"]
        V1["vllm-shared\nQwen3-14B-FP8\n--max-num-seqs 16"]
    end

    subgraph GPU2["GPU 2번 — AI Lab 스왑 평가 (g6.xlarge)"]
        V2["vllm-ailab-* 4종 중 택 1\n(Qwen14B / Gemma12B / Llama8B / Qwen4B)"]
    end

    subgraph Ext["외부 상용 API"]
        DS["DeepSeek API\n(deepseek-chat)"]
        OAI["OpenAI API\n(text-embedding-3-small)"]
    end

    OMOKI -->|omoki-guardrail / omoki-planner| GW
    AILAB -->|baduki-chat| GW
    DOC -->|document-report| GW
    GW --> V1

    ABSA -->|lms-absa| AGW
    AGW --> V1

    AILAB -->|ailab-* 평가 모델| GW
    GW --> V2

    OMOKI -->|최종 답변 생성| DS
    OMOKI -->|문서 임베딩| OAI
    AILAB -->|블라인드 채점 Judge| DS
```

### 2.1 GPU 1번 — 운영 공용 (`vllm-shared`)
- **매니페스트**: `infra/argocd/applications/llm-gateway/resources/vllm-shared.yaml` (`omoki` 네임스페이스, `nvidia.com/gpu: '1'`)
- **모델 및 실행 설정**: `Qwen3-14B-FP8` (`--served-model-name qwen3-14b-fp8`, `--max-model-len 8192`, `--max-num-seqs 16`, `--gpu-memory-utilization 0.90`, `--enable-prefix-caching`, `--enable-chunked-prefill`, `enable_thinking: false`)
- **공유 사용 서비스 4종**:

| 호출 서비스 | 경유 프록시 | 모델 별칭 (`model_name`) | 실제 용도 (코드 기준) | 설정 파일 |
|---|---|---|---|---|
| **`omoki-api`** | `llm-gateway` (`ailab:4000`) | `omoki-guardrail`, `omoki-planner` | 오목이 질문 **가드레일 검사** 및 **검색 플래너(JSON Schema)** | `omoki/resources/configmap.yaml` |
| **`ailab-api`** | `llm-gateway` (`ailab:4000`) | `baduki-chat` | AI Lab **바둑이 챗봇 및 가드레일** (`AILAB_GUARD_MODEL`) | `ailab/resources/configmap.yaml` |
| **`document`** | `llm-gateway` (`ailab:4000`) | `document-report` | 강좌·학습 데이터 기반 **보고서 생성** (`DOCUMENT_REPORT_GENERATOR_MODEL`) | `document/resources/runtime-configmap.yaml` |
| **`lms-absa`** | `lms-absa-gateway` (`lms:4000`) | `lms-absa` | LMS **수강평·피드백 감성 분석(ABSA)** | `lms-api/resources/absa-gateway.yaml` |

- **외부 API 분리 역할**:
  - `omoki-api`의 최종 답변 생성은 자체 GPU가 아니라 `https://api.deepseek.com` (`deepseek-chat`)을 직접 호출하며, 벡터 임베딩은 OpenAI (`text-embedding-3-small`)를 사용한다.
  - `ailab-api`의 블라인드 일괄 채점기(Judge) 역시 `https://api.deepseek.com` (`deepseek-chat`)을 직접 호출한다.

### 2.2 GPU 2번 — AI Lab 후보 모델 평가·스왑 전용 (`vllm-ailab-*`)
- **매니페스트**: `ailab` 네임스페이스에 4개 후보 Deployment가 정의되어 있으며 평소에는 모두 `replicas: 0`이다.
  1. `vllm-ailab-qwen14b.yaml` → `ailab-qwen3-14b-fp8` (`Qwen3-14B-FP8`)
  2. `vllm-ailab-gemma12b.yaml` → `ailab-gemma3-12b-fp8` (`Gemma 3 12B IT FP8`)
  3. `vllm-ailab-llama8b.yaml` → `ailab-llama31-8b-fp8` (`Llama 3.1 8B Instruct FP8`)
  4. `vllm-ailab-qwen4b.yaml` → `ailab-qwen3-4b-fp8` (`Qwen3-4B-Instruct-2507-FP8`)
- **동작 방식**: `ailab-api`는 `AILAB_RUNNER_MODE: "vllm_swap"`으로 동작하며, 벤치마크·평가 실행 시 4개 중 1개 Deployment만 `replicas: 1`로 스케일업해 2번째 GPU 노드를 띄운다. 평가가 끝나면 다시 `0`으로 내려 2분 뒤 Karpenter가 GPU 노드를 자동 회수한다.

### 2.3 레거시 매니페스트 참고
- `infra/argocd/applications/llm-gateway/resources/vllm-guard.yaml`이 `replicas: 0` 상태로 남아 있으나, 현재 `llm-gateway` 라우팅 테이블(`configmap.yaml`)에서는 참조하지 않으며 가드레일 트래픽은 모두 GPU 1번 `vllm-shared`로 통합되어 있다.

---

## 3. 공용 LiteLLM 프록시 환경의 관측성 및 프록시 분리 기준

### 3.1 프록시가 1개여도 트레이싱(Tempo)과 메트릭(Prometheus)이 구분되는 이유

- **분산 트레이싱(Tempo) 구분 원리**:
  - OpenTelemetry 트레이싱은 중간 프록시 이름이 아니라 **부모 스팬(Parent Span)과 루트 서비스**로 호출 트리를 묶는다.
  - 따라서 `omoki-api`, `ailab-api`, `document`가 동일한 `llm-gateway`를 호출하더라도 Tempo에서는 각각 `omoki-api → llm-gateway`, `ailab-api → llm-gateway`, `document → llm-gateway`로 부모 스팬이 분리되어 100% 식별된다.
- **Prometheus 메트릭 구분 원리**:
  - `llm-gateway`의 `configmap.yaml`은 동일한 `vllm-shared` 업스트림을 바라보면서도 `omoki-guardrail`, `omoki-planner`, `baduki-chat`, `document-report`처럼 **역할별 가상 모델 별칭(`model_name`)**을 다르게 부여해 두었다.
  - 이 덕분에 LiteLLM 프록시를 1개만 운영하면서도 Prometheus 메트릭의 `model` 라벨 기준으로 서비스·기능별 호출 수, 토큰 사용량, 지연 시간을 완전히 분리 집계할 수 있다.
  - 반대로 서비스마다 LiteLLM 프록시를 따로 띄우면 프록시당 메모리(`384Mi~1Gi`)와 설정 관리 포인트만 불필요하게 늘어난다.

### 3.2 `lms-absa`만 별도 프록시(`lms-absa-gateway`)를 두는 이유
- 트레이싱 구분 목적이 아니라 **Zero-Trust 네트워크 경계와 자격증명 격리** 때문이다.
- `lms` 네임스페이스는 Istio L7 `AuthorizationPolicy`(`allow-ailab-llm-gateway`)에서 `ailab/llm-gateway` 접근이 차단되어 있으며, `lms` 전용 토큰(`lms-absa-token`)과 전용 타임아웃(`28초`, 재시도 `0회`)을 독립적으로 적용하기 위해 `lms` 네임스페이스 내부에 `lms-absa-gateway`를 분리 배포했다.

### 3.3 트레이싱에서 LLM 요청이 4~12초로 길게 찍히는 이유 (SSE 스트리밍 계측 차이)
- 실제 Tempo 트레이스(`247a7c008062ea49717bfb90f36fbbc`) 확인 결과, `ailab-api` 클라이언트 스팬은 **`268.5ms`**인 반면 같은 요청의 `llm-gateway` Envoy 스팬은 **`5,935.3ms`**로 기록되었다.
- 이는 **가드레일 때문이 아니라 SSE 스트리밍(`stream: true`) 응답의 종료 시점 차이** 때문이다.
  - HTTP 클라이언트 계측(또는 API 직접 호출 시 TTFT·상태 코드 확인)은 `HTTP 200 OK` 헤더와 첫 토큰이 도착하는 시점(`112~270ms`)에 완료로 판단한다.
  - 반면 Istio Envoy 프록시는 **LLM이 모든 토큰 생성(Decode)을 마치고 `[DONE]`으로 HTTP 스트림을 완전히 닫을 때까지의 전체 E2E 시간(5~12초)**을 스팬 길이로 기록한다.
  - 다만 `omoki-api`처럼 `가드레일(LLM 1회) → Planner/RAG → 본 답변(LLM 1회)`을 직렬 실행하는 경로에서는 가드레일 호출 시간(`0.3~1.5초`)이 추가로 누적된다.

---

## 4. GPU 증설 없이 더 많은 LLM 동시 사용자를 수용하기 위한 대응 전략

부하 테스트 결과 GPU 2장 물리 분리 바둑이(GPU 1번 가드레일 + GPU 2번 `vllm-ailab-qwen14b`, `--max-num-seqs 16`)는 동시성 16에서 처리량(`44.6 Turns/min`)이 포화되며, 동시성 24에 진입하면 GPU 2번 `generation TTFT P95`가 `3.11s → 12.17s`로 급증해 전체 E2E P95가 `30.22s`에 도달한다. Istio **Circuit Breaker(`503 Fail-Fast`)**는 초과 요청을 즉시 차단해 현재 처리 중인 사용자의 품질을 지키는 방어막이지만, 수용 인원 자체를 늘려주지는 않는다. GPU 파드를 늘리지 않고 더 많은 사용자를 흡수하려면 아래 5가지 전략을 목적에 맞게 조합한다.

1. **비동기 작업 큐 및 가상 대기열 (SQS / Redis Queue + SSE 알림)**
   - 강좌 보고서 생성(`document-report`), 감성 분석(`lms-absa`)처럼 즉각 대화가 아닌 워크로드는 동기 HTTP를 끊고 큐에 적재해 워커가 일정 동시성으로 소화한다.
   - 실시간 채팅 앞단에도 가상 대기열을 두어 초과 사용자에게 `503` 대신 *"현재 대기 3번째, 예상 대기 약 6초"* 형태로 안내하면 UX 손실 없이 스파이크를 흡수할 수 있다.
2. **외부 상용 API 피크 Bursting (LiteLLM Fallback 라우팅)**
   - 평상시 95%의 트래픽은 자체 `vllm-shared`가 추가 과금 없이 처리하고, 동시성 16을 초과하는 피크 5% 구간만 `llm-gateway`(LiteLLM)의 Router/Fallback으로 외부 API(Gemini / OpenAI / DeepSeek)로 자동 우회한다. GPU 상시 증설 비용 없이 피크 사용자를 503 없이 모두 수용하는 가장 실용적인 패턴이다.
3. **시맨틱 캐시 (Redis / Qdrant 기반 유사 질문 우회)**
   - 교육 서비스 특성상 동일 강좌·문서에 대해 반복되는 유사 질문이 많다. 임베딩 유사도가 임계치(예: `0.95` 이상)를 넘으면 GPU 추론을 생략하고 캐시에서 `50ms` 내 응답해 실질 수용 인원을 크게 늘릴 수 있다.
4. **사용자당 동시성 제한(Per-User Rate Limit) + 우선순위 큐**
   - 특정 사용자의 연타나 백그라운드 배치가 16개 슬롯을 독점하지 않도록 `user_id`별 동시 요청을 1~2건으로 제한하고, 실시간 1:1 챗봇에 백그라운드 보고서·분석 작업보다 높은 우선순위를 부여한다.
5. **모델 티어링 및 vLLM 파라미터 튜닝**
   - 가드레일·분류처럼 가벼운 작업은 소형 모델(`Qwen3-4B-FP8` 또는 경량 분류기)로 분리해 14B 슬롯을 본 답변 생성에 집중시킨다.
   - GPU 2장 분리 바둑이 부하 테스트 기준 KV 캐시 사용률 피크가 GPU 1번 `4.2%`, GPU 2번 `25.9%`로 메모리에 74% 이상 여유가 있으므로, `--max-num-seqs`를 `16 → 24~32` 수준으로 상향해 TTFT와 동시 처리량의 균형점을 재실측할 여지가 크다.
