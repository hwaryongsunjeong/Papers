# 오목이 운영 배포 설계

작성: 2026-12-14 · 상태: 설계 초안 (구현·배포 전) · 메인 트랙: security · 관련 계획: [오목이 운영 연동 계획](2026-12-14-omoki-production-integration.md)

- **기준**: `main` `3cde2a2e`의 `infra/` 선언, [인프라 아키텍처 v8](../../../infra/docs/architecture-v8.md), [DB 스키마 v8](../../../../docs/product/db-schema-v8.md), [SPEC](../../../../docs/SPEC.md).
- **현재 오목이 코드**: `feat/security/omoki-guard-toggles` 브랜치.
- **이 문서의 성격**: 배포 형태를 제안하는 설계다. `infra/**`, `apps/omoki/indexer/**`(infra), `apps/omoki/api/**`(fullstack), `.github/**`(harness) 변경은 각 담당 트랙의 작업이며, 이 문서로 확정되지 않는다.
- **표기**: "기본안"은 이 문서의 제안이고, "결정 필요"는 §12에 모았다.

## 1. main에 이미 있는 것과 없는 것

| 구성 요소 | main 상태 | 오목이에 주는 의미 |
|---|---|---|
| 네임스페이스 `omoki` | 있음. Istio Ambient, 메시 전체 STRICT mTLS | 오목이 워크로드를 여기에 둔다 |
| Qdrant | 있음. Helm 1.20.3, `omoki` 네임스페이스, replica 1, gp3 10Gi, Velero 백업 라벨 | 그대로 쓴다. 인증·접근 정책은 없다 → §7 |
| vLLM `vllm-shared` | **선언만 있다.** `omoki` 네임스페이스, **replicas 0**, GPU Spot(Node 2), `Qwen/Qwen3-8B`를 런타임 FP8로 로드, 서빙 이름 `qwen3.5-9b-fp8`, `max-model-len` 16384, 이미지 `latest`. 실제로 띄워 추론한 기록은 인프라 보고서·런북에 없다. 인프라 STATUS의 "Qwen 9B-FP8"과 실제 모델명이 다르다 | **8B 생성 전용으로 바꾼다**(보고서 생성 등). 오목이는 쓰지 않는다 → §5 |
| 가드·Planner용 vLLM | **없다** | 4B 전용 `vllm-guard`를 새로 만들어 Node 2 GPU를 8B와 나눠 쓴다 → §5 |
| GPU 공유 | GPU Operator `v26.7.3`, device plugin만. time-slicing은 "추후 대응"으로만 기록 | GPU 하나를 Pod 둘이 쓰려면 공유 설정이 필요하다 → §5 |
| LLM 게이트웨이(LiteLLM) | 있음(CPU에서 동작 검증). **`ailab` 네임스페이스**, Service `llm-gateway:4000`, 가상 모델 `omoki-guardrail`·`omoki-planner`·`document-report`(모두 → vllm-shared), 마스터 키(ESO, `papers/ailab/llm-gateway`), DB 없음(`STORE_MODEL_IN_DB` 끔), `request_timeout` 120 | 오목이가 호출할 엔드포인트다. 아키텍처 문서의 `papers-guardrail-planner`와 이름이 다르다. **실제 선언은 `omoki-guardrail`/`omoki-planner`다.** 이 두 모델의 라우팅을 `vllm-guard`로 바꾼다 |
| SNS·SQS | 있음. `papers-document-events` → `papers-omoki-document-events`(raw delivery, visibility 60s, long poll 20s, maxReceiveCount 5 → `-dlq`, 보존 14일). URL·ARN은 SSM `sqs/omoki-document-events-url`·`-arn` | 인덱서가 소비한다 |
| RDS | 있음. MySQL **8.4**(스키마 문서는 8.0 전제), 마스터 비밀번호는 Secrets Manager. IAM 정책에 `rds-db:connect …:dbuser:*/papers*` 있음 | `rag` 스키마와 계정 생성 절차가 없다 → §6 |
| Pod Identity | `document`·`doc-export` 서비스 계정만 있음 | 오목이 인덱서용 역할·연결이 필요하다 |
| ESO | ClusterSecretStore `aws-secrets-manager`(Parameter Store 포함) | 비밀값 주입 경로 |
| Argo CD 앱 `omoki/` | README 트리에만 있고 선언은 없음 | 새로 만든다(infra) |
| CI·ECR | 오목이는 "실행 코드가 없다"로 기록됨(`infra/docs/service-ci.md`) | Dockerfile·ECR·빌드 명령을 새로 정한다 |
| 노드 | CPU 노드 `t4g.xlarge` **ARM64**, GPU는 g6.xlarge Spot | 오목이 이미지는 arm64로 빌드해야 한다 |
| Istio 인증 정책 | 저장소 전체에 `AuthorizationPolicy`가 없다 | mTLS로 신원은 확인되지만, 메시 안의 누구나 Qdrant·vLLM·게이트웨이를 부를 수 있다 → §7 |

## 2. 전체 구성

```mermaid
flowchart LR
  B[브라우저] --> W[papers-web<br/>papers ns]
  W -->|질문·세션 API, 쿠키 전달| A[omoki-api<br/>omoki ns]
  A -->|세션 확인·사용자 사실| I[identity<br/>papers ns]
  A -->|B0·본문·메타데이터| D[document<br/>papers ns]
  A -->|가드·Planner| G[llm-gateway<br/>ailab ns]
  G -->|omoki-guardrail·omoki-planner| V[vllm-guard 4B<br/>omoki ns · Node 2 GPU 공유]
  G -.->|document-report| V8[vllm-shared 8B<br/>omoki ns · Node 2 GPU 공유]
  A -->|답변 생성| DS[(DeepSeek API)]
  A -->|질문 임베딩| OE[(OpenAI Embeddings)]
  A --> Q[(Qdrant<br/>omoki ns)]
  A --> R[(RDS rag)]
  S[[SQS papers-omoki-document-events]] --> X[omoki-indexer<br/>omoki ns]
  X -->|색인 원문, 인덱서 전용| D
  X -->|청크 임베딩| OE
  X --> Q
  X --> R
```

- 외부 공개 경로는 papers-web뿐이다. omoki-api는 Istio Ingress에 HTTPRoute를 두지 않는다(아키텍처: 내부 API는 공개 경로 없음).
- DeepSeek·OpenAI 호출은 CPU 노드에서 클러스터 NAT Gateway를 거쳐 나간다. NAT은 `cluster` 수명이므로 EKS가 꺼지면 외부 호출도 끊긴다.

## 3. 배포 단위

이미지는 하나(`papers/omoki`, arm64)로 만들고 실행 명령으로 역할을 나눈다. 기본안이며, 의존성 차이가 커지면 둘로 나눈다.

| 단위 | 종류 | 서비스 계정 | replicas | 자원 요청(기본안) | 상태 확인 | 비고 |
|---|---|---|---|---|---|---|
| `omoki-api` | Deployment + ClusterIP Service | `omoki-api` | 1 (시작), 이후 2 | cpu 200m / mem 384Mi, limit 768Mi | `/healthz`(프로세스), `/readyz`(DB·Qdrant 연결. 모델은 포함하지 않음 → §9) | AWS 권한 없음 |
| `omoki-indexer` | Deployment | `omoki-indexer` | **1 고정** | cpu 100m / mem 256Mi, limit 512Mi | `/healthz`(마지막 폴링 시각) | Pod Identity: 오목이 큐에 대한 `sqs:ReceiveMessage`·`DeleteMessage`·`ChangeMessageVisibility`·`GetQueueAttributes`만 |
| `omoki-migrate` | Job (Argo CD PreSync hook) | `omoki-migrate` | — | — | — | `rag` 테이블 DDL. 스키마 변경은 팀장 확인 뒤에만 적용 |
| `omoki-reindex` | Job (수동 실행) | `omoki-indexer` | — | — | — | 초기 색인, 모델 교체, Qdrant 복구 후 재색인 |
| Qdrant | 기존 Helm | — | 1 | 기존 값 | 기존 | 메모리 limit 1Gi. 1536차원 벡터 수를 보고 다시 산정 |
| `vllm-guard` (신규) | Deployment + ClusterIP Service | — | 0 ↔ 1 | §5 표 | `/health` | 4B 가드·Planner 전용. §9의 가동 방식 결정 필요 |
| vllm-shared | 기존(조정) | — | 0 ↔ 1 | §5 표 | `/health` | 8B 생성 전용. 오목이는 쓰지 않는다 |
| llm-gateway | 기존 | — | 1 | 기존 | 기존 | 오목이용 키 → §5 |

- **인덱서를 1개로 두는 이유**: 같은 문서의 이벤트를 두 Pod가 동시에 처리하면 Qdrant의 "새 청크 쓰기 → 옛 버전 삭제" 사이에 경합이 생긴다. SQS 표준 큐는 순서와 단일 처리를 보장하지 않는다. 확장이 필요해지면 문서 ID 단위 DB 잠금(`SELECT … FOR UPDATE` on `index_state`)을 먼저 넣는다.
- **보안 컨텍스트**는 papers-web과 같다: `runAsNonRoot`, 모든 capability 제거, `seccompProfile: RuntimeDefault`, `automountServiceAccountToken: false`(인덱서는 이 설정에서 Pod Identity 자격 증명이 주입되는지 확인 필요), 읽기 전용 루트 파일시스템.

## 4. 처리 흐름

### 4.1 질문 한 건 (omoki-api)

| 순서 | 호출 | 대상 | 시간 제한(기본안) | 실패 시 |
|---|---|---|---|---|
| 1 | 세션 확인·사용자 사실 | Identity | 3s | 없음·비활성 → 401 성격의 `unauthorized`, 장애 → `unavailable` |
| 2 | 입력 가드 | 게이트웨이 `omoki-guardrail` | 8s | `unavailable`(차단) |
| 3 | Planner | 게이트웨이 `omoki-planner` | 8s | `unavailable` |
| 4 | 질문 임베딩 | OpenAI | 5s | `unavailable` (`EMBEDDING_UNAVAILABLE`) |
| 5 | 후보 검색 | Qdrant | 3s | `unavailable` |
| 6 | B0(일괄 권한·버전·해시) | Document | 3s | 장애·불일치 → `unavailable`, 불허 → 근거에서 제외 |
| 7 | 답변 생성 | DeepSeek | 30s | `unavailable`, 초안 폐기 |
| 8 | 출력 검사 | 프로세스 내부 | — | 예외 → 차단 |
| 9 | 대화 저장 | RDS `rag` | 2s | 응답은 돌려주되 "저장 안 됨"으로 표시(기본안). 저장 실패를 답변 실패로 볼지는 §12 |

- **전체 상한**: 60s 기본안. papers-web의 서버 측 타임아웃은 이보다 길게(70s) 둔다.
- **게이트웨이 타임아웃**: `request_timeout` 120은 오목이에 비해 길다. 오목이 쪽 클라이언트 타임아웃이 먼저 끊는다.
- **사고 모드**: 가드·Planner 모델은 사고 모드가 없는 `Qwen3-4B-Instruct-2507`을 쓰므로 `enable_thinking` 처리가 필요 없다. 혼합형 Qwen3(사고 모드 기본 켜짐)로 바꾸게 되면, `chat_template_kwargs: {"enable_thinking": false}`가 LiteLLM `drop_params: true`를 거쳐 전달되는지 먼저 검증한다.
- **GPU 공유 간섭**: time-slicing에서는 8B가 긴 보고서를 생성하는 동안 4B 응답이 느려질 수 있다. 가드·Planner의 8s 제한은 R1의 지연 실측(보고서 생성과 동시 부하)으로 다시 정한다.

### 4.2 색인 (omoki-indexer)

1. SQS long poll(20s)로 최대 10건을 받는다.
2. 메시지마다 `rag_inbox`에 `(event_id, 'Omoki_Service')`를 넣는다. 이미 `completed`이면 바로 삭제(ack)한다.
3. `index_state.last_received_version`보다 version이 크지 않으면 건너뛴다(삭제 이벤트 제외).
4. Document 색인 원문 API로 현재 상태를 조회한다. 이벤트는 신호로만 쓴다(현재 코드 방식 유지).
5. 해시가 `index_state`의 해시와 같으면 **Qdrant 페이로드(version·status·dept)만 갱신**한다. 다르면 청크 → OpenAI 임베딩 → Qdrant 교체.
6. `index_state`·`rag_inbox`를 `completed`로 커밋한 뒤 SQS 메시지를 삭제한다.

- **일시 오류**(Document·OpenAI·Qdrant 장애): 삭제하지 않고 visibility가 끝나 다시 받게 둔다. 5회가 넘으면 SQS가 DLQ로 보낸다.
  - 현재 코드의 `MAX_ATTEMPTS=3`과 자체 `index_failures`는 없애고 SQS `maxReceiveCount` 5로 통일한다.
  - 일시 오류가 이어지는 동안에는 폴링 간격을 늘린다. 그래야 DLQ로 몰려가지 않는다.
- **긴 문서**: 청크 최대 200개를 64개 묶음으로 임베딩하면 60s를 넘을 수 있다. 처리 중 `ChangeMessageVisibility`로 연장한다.
- **DLQ 재처리**: 원인을 고친 뒤 SQS의 redrive(콘솔·CLI)로 원래 큐에 되돌린다. 멱등하므로 중복은 문제없다.
- **초기 색인·재색인 Job**: Document 전체 목록 API에서 문서 ID·version을 받아 4~6단계를 수행한다. 모델 교체 시에는 새 컬렉션에 다 만든 뒤 omoki-api의 컬렉션 설정을 바꿔 재배포한다(블루그린). 이 방식은 `index_state`의 컬렉션 구분(연동 계획 §3.3-①)이 있어야 가능하다.

## 5. 모델 연결

| 용도 | 엔드포인트(기본안) | 모델 | 인증 |
|---|---|---|---|
| 가드 | `http://llm-gateway.ailab.svc.cluster.local:4000/v1` | `omoki-guardrail` → `vllm-guard`(4B) | 결정 필요(아래) |
| Planner | 같음 | `omoki-planner` → `vllm-guard`(4B) | 같음 |
| 답변 | `https://api.deepseek.com` (직접) | DeepSeek 모델명(환경변수) | Secrets Manager `papers/omoki/deepseek` |
| 임베딩 | `https://api.openai.com/v1` | `text-embedding-3-small`(1536차원) | Secrets Manager `papers/omoki/openai` |

- **게이트웨이 인증**
  - 지금 게이트웨이는 마스터 키 하나뿐이다. LiteLLM의 가상 키는 DB가 필요한데, 현재 게이트웨이는 DB 없이 돌고 있다.
  - 기본안: 마스터 키를 공유하지 않는다. 게이트웨이 앞에 Istio `AuthorizationPolicy`로 호출자를 `omoki-api`·`document`·AI Lab 서비스 계정으로 제한한다. 오목이는 게이트웨이를 키 없이 호출하도록 게이트웨이 설정을 바꾸거나, 오목이용 별도 키를 둔다. 게이트웨이 담당(infra)과 결정한다.
- **Planner 모드**: vLLM 구조화 출력(`response_format`의 JSON 스키마)으로 형식을 강제한다. 지원이 안 되면 `json_object`를 쓴다. `strict_tool`(DeepSeek `/beta` 전용)은 쓰지 않는다. 4B 모델에서 형식 오류를 줄이는 핵심 장치다.

### 5.1 Node 2 GPU 분할: 4B 가드·Planner + 8B 생성 (기본안, infra 작업)

Node 2(`g6.xlarge` Spot: L4 24GB, vCPU 4, Host RAM 16GiB) 한 대에 vLLM 프로세스 두 개를 둔다. 버지니아(`us-east-1`) GPU Spot 쿼터(8 vCPU)를 Node 1·2가 다 쓰므로 세 번째 GPU 노드는 둘 수 없다.

| | `vllm-guard` (신규) | `vllm-shared` (조정) |
|---|---|---|
| 용도 | 오목이 입력 가드·Planner | 보고서 생성 등(`document-report`) |
| 모델 | `Qwen/Qwen3-4B-Instruct-2507-FP8` (사고 모드 없음) | `Qwen/Qwen3-8B-FP8` (공식 FP8 체크포인트. 런타임 `--quantization fp8` 대신) |
| `--gpu-memory-utilization` | 0.32 | 0.56 |
| `--max-model-len` | 8192 | 16384 |
| `--kv-cache-dtype` | 기본 | `fp8` |
| `--max-num-seqs` | 16 | 4 |
| `--served-model-name` | 실제 모델명으로 | 실제 모델명으로(현재 `qwen3.5-9b-fp8`는 실제 모델과 다르다) |
| CPU 요청 / 메모리 상한 | 1.2 / 5Gi | 1.5 / 8Gi (현재 2 / 14Gi에서 축소) |
| 이미지 | vLLM 버전 digest 고정(현재 `latest`) | 같음 |

**메모리 어림 계산**(쓸 수 있는 메모리 약 22.5GiB 기준. R1에서 실측해 조정)
- 4B: 7.2GiB에서 가중치 약 4.5GiB와 오버헤드 약 1.2GiB를 빼면 KV 약 1.5GiB가 남는다(약 1만 토큰). 가드·Planner 요청은 2~3천 토큰이라 동시에 3~5건을 처리한다.
- 8B: 12.6GiB에서 가중치 약 8.8GiB와 오버헤드 약 1.5GiB를 빼면 KV 약 2.3GiB가 남는다. fp8 KV면 약 3만 토큰, 16k 보고서 2건 정도다.
- 합계 0.88. 나머지는 CUDA 컨텍스트 두 개 몫이다.

**쿠버네티스 구성**
- **GPU 공유**
  - `nvidia.com/gpu: 1`은 Pod 하나가 독점하고, L4는 MIG를 지원하지 않는다.
  - GPU Operator의 **time-slicing**(replicas 2)을 Node 2에만 적용한다. 노드 라벨로 Node 1(AI Lab 순차 교체)과 구분한다.
  - time-slicing은 메모리를 격리하지 않으므로 각 vLLM의 `gpu-memory-utilization`이 유일한 경계다. 비율을 바꿀 때는 두 Deployment를 함께 고친다.
  - MPS는 메모리를 replicas 수로 똑같이 나눠(12/12) 8B의 KV 캐시가 빠듯해진다. 그래서 2순위로 둔다.
- **배치**: 두 Deployment를 같은 GPU 노드에 놓는다. 노드 셀렉터는 기존 `papers.io/workload: gpu`이고, Node 2 전용 라벨을 추가한다.
- **기동 순서**
  - vLLM은 시작할 때 남은 GPU 메모리를 측정하므로, 동시에 뜨면 계산이 어긋날 수 있다.
  - 8B가 준비된 뒤 4B가 뜨게 한다. 방법은 4B Pod의 init 컨테이너에서 `vllm-shared`의 `/health`를 기다리는 것이다.
  - 반대로 4B만 필요한 시간대(보고서 생성 없음)에는 8B 없이 4B만 띄울 수 있어야 한다. 대기 조건은 "8B replicas가 0이면 건너뜀"으로 둔다.
- **게이트웨이 라우팅**: `configmap.yaml`에서 `omoki-guardrail`·`omoki-planner`의 `api_base`를 `http://vllm-guard.omoki.svc.cluster.local:8000/v1`로 바꾼다. `document-report`는 `vllm-shared`에 남긴다.
- **오목이 코드 영향**: 게이트웨이 가상 모델명만 쓰므로 바뀌는 것이 없다.

**위험과 확인 항목**
- 보고서 생성과 동시 부하일 때 4B의 p95 지연. time-slicing의 연산 교대 때문에 간섭이 생긴다. 허용 기준을 넘으면 4B의 `max-num-seqs`를 줄이거나 MPS를 검토한다.
- Host RAM 16GiB 안에서 두 프로세스와 시스템 데몬(ztunnel·Alloy·node exporter·DCGM)이 OOM 없이 도는지.
- Spot 회수 시 오목이와 보고서 생성이 함께 멈춘다(노드 하나).
- 4B 품질: `eval/` 공격·분류 세트로 DeepSeek 기준선과 비교한다(연동 계획 4번). 부족하면 가드만 별도 분류 모델(`Qwen3Guard-Gen-4B` 등)로 바꾸는 방안을 검토한다. 그러면 GPU 메모리가 더 필요하므로 8B 비율을 다시 계산한다.
- **비밀값 노출 방지**: 출력 검사가 응답에서 찾아 막는 등록 비밀값은 DeepSeek 키, OpenAI 키, `rag` DB 비밀번호, 게이트웨이 키(있으면)다.

## 6. 설정과 비밀값

환경변수 이름은 현재 코드 기준에 단계별 분리를 더한 기본안이다. 값은 문서에 쓰지 않는다.

| 이름 | 출처 | 쓰는 단위 |
|---|---|---|
| `OMOKI_GUARD_BASE_URL`, `OMOKI_GUARD_MODEL`, `OMOKI_PLANNER_MODEL`, `OMOKI_PLANNER_MODE` | ConfigMap | api |
| `OMOKI_GATEWAY_API_KEY`(인증 방식에 따라) | ESO | api |
| `OMOKI_ANSWER_BASE_URL`, `OMOKI_ANSWER_MODEL`, 단계별 `*_TIMEOUT` | ConfigMap | api |
| `OMOKI_ANSWER_API_KEY` | ESO `papers/omoki/deepseek` | api |
| `OMOKI_EMBEDDING_PROVIDER=openai`, `OMOKI_EMBEDDING_MODEL`, `OMOKI_EMBEDDING_BASE_URL` | ConfigMap | api, indexer |
| `OMOKI_EMBEDDING_API_KEY` | ESO `papers/omoki/openai` | api, indexer |
| `OMOKI_QDRANT_URL`(`http://qdrant.omoki.svc.cluster.local:6333`), `OMOKI_QDRANT_COLLECTION` | ConfigMap | api, indexer |
| `OMOKI_DB_HOST`, `OMOKI_DB_PORT`, `OMOKI_DB_RAG_USER` | ConfigMap | api, indexer, migrate |
| `OMOKI_DB_RAG_PASSWORD` | ESO `papers/omoki/rag-db` | api, indexer, migrate |
| `OMOKI_IDENTITY_URL`, `OMOKI_DOCUMENT_URL` | ConfigMap | api(+indexer는 Document만) |
| `OMOKI_SQS_QUEUE_URL` | ESO(Parameter Store `sqs/omoki-document-events-url`) | indexer |

**코드에서 바꿔야 할 운영 차이**
- `common/config.py`는 지금 `identity`·`document` DB 계정 비밀번호까지 필수로 요구한다. 로컬 대역용 값이다. 운영 오목이는 **`rag` 계정만** 받아야 한다(SPEC: 다른 서비스 스키마 직접 접근 금지). 대역용 계정은 로컬 전용 설정으로 분리한다.
- `OMOKI_QDRANT_COLLECTION`을 명시적으로 지정할 수 있게 한다. 지금은 접두어와 모델명으로 자동으로 만든다. 블루그린 전환에 필요하다.
- `fastembed`(로컬 MiniLM)는 운영 이미지에서 뺀다(`requirements-prod.txt`).

**새로 필요한 의존성**(SPEC에 없음 → ADR·팀장 승인)
- HTTP 프레임워크와 ASGI 서버. 기본안은 FastAPI + uvicorn.
- SQS 클라이언트. 기본안은 boto3.
- 메트릭 노출. 기본안은 prometheus-client.
- OTel 계측. opentelemetry 패키지이며, 선택 사항이다.

**DB 계정**
- `rag` 스키마와 `rag_svc` 계정(권한: `rag.*`만)을 만드는 주체와 절차가 main에 없다. 다른 서비스와 같은 방식으로 infra가 정한다.
- IAM DB 인증(`rds-db:connect`가 이미 `papers*` 사용자에 열려 있음)을 쓰면 비밀번호 없이 Pod Identity로 접속할 수 있다. 그러려면 계정 이름 규칙(`papers_rag` 등)과 오목이 코드의 토큰 접속을 함께 바꿔야 한다. 기본안은 비밀번호 + ESO로 시작하는 것이다.

## 7. 인증과 네트워크 보안

### 7.1 사용자 인증 전달 (결정 필요, 기본안 제시)
- **기본안**
  - papers-web 서버가 브라우저의 세션 쿠키를 omoki-api에 그대로 전달한다.
  - omoki-api가 Identity에 세션을 확인해 `user_id`·역할·부서를 받는다.
  - omoki-api는 요청 본문의 사용자·부서·역할을 받지 않는다.
- **이유**
  - papers-web이 침해되어도 다른 사용자를 사칭할 수 없다.
  - SPEC의 "사용자 ID는 인증된 요청과 연결해 검증한다"와 맞는다.
- **Document 호출(B0 등)**: omoki-api가 확인한 `user_id`를 넘긴다. Document는 호출자가 omoki-api 서비스 계정인지 mTLS 신원으로 확인한 뒤에만 이 값을 믿는다.
- Identity에 "세션으로 사용자 확인" 내부 API가 필요하다. 연동 계획 §6의 계약 1번을 이렇게 구체화한다.

### 7.2 Istio AuthorizationPolicy (infra와 security가 함께, 기본안)

| 대상 | 허용하는 호출자(서비스 계정) | 이유 |
|---|---|---|
| omoki-api | `papers/papers-web` | 공개 경로가 아님. 웹 서버만 호출 |
| Qdrant | `omoki/omoki-api`, `omoki/omoki-indexer` | 미승인 문서 청크 원문이 들어 있다 |
| vllm-guard, vllm-shared | `ailab/llm-gateway` | 게이트웨이를 우회한 호출을 막는다 |
| llm-gateway | `omoki/omoki-api`, `papers/document`, AI Lab 계정들 | 모델 사용 주체 제한 |
| Document 색인 원문·전체 목록 API | `omoki/omoki-indexer`만 | 권한 필터가 없는 전체 본문 |
| Document B0·본문·메타데이터 API | `omoki/omoki-api` | 사용자 대리 조회 |
| Identity 세션 확인 API | `omoki/omoki-api`, `papers/document` 등 | — |

- **경로 단위 허용**: Ambient 모드에서 경로(L7) 단위로 허용하려면 waypoint가 필요하다. waypoint 없이 L4(서비스 계정 단위)만 쓰면 "Document 안에서 인덱서 전용 경로"는 구분하지 못한다. 기본안은 둘 중 하나다.
  - Document 앱이 호출자 신원 헤더를 확인한다.
  - document 네임스페이스에 waypoint를 둔다.
  - infra와 결정한다.
- **외부 출구**: OpenAI·DeepSeek만 허용하는 출구 제한은 현재 없다. 1차는 문서화만 하고, 2차로 Istio egress gateway 또는 NAT 앞 방화벽을 검토한다(비용 때문에 1차 범위 밖).

## 8. 관측과 감사

- **로그**
  - 표준 출력에 JSON 한 줄씩 쓴다. Alloy → Loki.
  - 필드: `request_id`, `user_id`, `event_type`, `reason_code`, `document_id`, 단계별 지연.
  - **질문·본문·답변 텍스트는 로그에 남기지 않는다**(현재 `AuditEvent` 원칙 유지).
  - 보안 감사 이벤트는 `event=audit` 라벨로 구분해 Loki에 남긴다(연동 계획 §3.3-④ 기본안). 보존은 관측 28일.
- **메트릭**
  - api: 응답 상태별 건수(answer·blocked·unavailable 등), 단계별 지연(p50·p95), 외부 호출 오류율(DeepSeek·OpenAI·게이트웨이), B0 제외 건수, StaleIndex 건수
  - indexer: 처리·건너뜀·실패 건수, 큐 지연(SQS `ApproximateAgeOfOldestMessage`), DLQ 메시지 수
  - 토큰 사용량: DeepSeek·OpenAI 응답의 `usage`를 합산한다(비용 추적).
- **알림**(Alertmanager, 기본안): DLQ > 0, 최고령 메시지 > 10분, `unavailable` 비율 > 20%(5분), StaleIndex 지속.
- **트레이스**: 아키텍처는 HTTP·SQS에 OTel 컨텍스트 전파를 요구한다. 1차 배포에서는 `traceparent`를 받아 다음 호출로 넘기기만 하고, 계측 라이브러리 도입은 ADR 뒤로 미룬다.

## 9. 장애와 운영 시나리오

| 상황 | 사용자에게 보이는 것 | 시스템 동작 | 복구 |
|---|---|---|---|
| vllm-guard replicas 0 또는 Spot 회수 | "지금은 답변할 수 없어요"(`unavailable`) | 가드가 없으면 모든 질문이 차단 쪽으로 끝난다(의도된 동작). Spot 회수면 8B 보고서 생성도 함께 멈춘다 | Karpenter가 Spot 재확보. 모델 로딩에 수 분 걸린다 |
| 보고서 생성과 동시 부하로 4B 지연 | 느린 응답, 시간 초과면 `unavailable` | time-slicing 간섭 | 4B 동시 처리 수 조정, MPS 검토(§5.1) |
| 게이트웨이 장애 | 위와 같음 | 같음 | 게이트웨이 재시작 |
| DeepSeek 429·시간 초과 | `unavailable` | 초안 없음. 재시도는 하지 않는다(기본안: 사용자가 다시 질문) | — |
| OpenAI 장애 | 검색 질문은 `unavailable`. 지정 문서 요약은 동작 | 인덱서는 메시지를 남겨 두고 재시도 | 자동 |
| Qdrant 장애·PVC 유실 | 검색 질문 `unavailable` | — | Velero 복구 뒤, 백업 이후 변경분은 재색인 Job으로 채운다 |
| Identity·Document 장애 | `unauthorized`/`unavailable` | 권한을 추정하지 않는다 | 자동 |
| 색인 지연(큐 적체) | 최근 수정 문서가 B0 StaleIndex로 `unavailable` | — | 큐 처리 후 자동. 지속되면 알림 |
| EKS 계획 종료·재기동 | 서비스 없음 | SQS 보존 4일 안에 재기동하면 이벤트가 유실되지 않는다. 4일을 넘기면 재색인 Job | 아키텍처의 종료·복구 절차에 오목이 확인 항목을 추가 |

**vLLM 가동 방식 (결정 필요)**
- 오목이가 동작하려면 `vllm-guard`가 1이어야 한다. GPU 노드는 4B·8B 중 하나라도 1이면 켜져 있으므로, 둘을 같은 시간대에 묶어 켜는 것이 비용상 낫다.
- 선택지
  - 업무 시간 스케줄로 켜고 끄기
  - 요청이 들어오면 켜기(KEDA). 첫 질문이 수 분 실패한다.
  - 상시 가동. 비용이 든다.
- 기본안은 시연·검증 시간대 수동 가동으로 시작하고, 비용 산정 뒤 정한다. GPU 단가는 아키텍처 문서에서 재산정이 예정되어 있다.

## 10. 빌드와 배포 경로

- **Dockerfile**: `apps/omoki/Dockerfile`(RAG 루트 빌드 설정 → harness 승인)
  - Python slim, arm64, 의존성 계층 분리, 비루트 사용자.
  - 실행 명령: `api`, `indexer`, `migrate`, `reindex`.
  - Python 버전은 로컬 개발 버전으로 고정한다(확인 필요).
- **ECR**: 저장소 `papers/omoki` 신규(foundation, infra).
- **CI**: `main`에서 `apps/omoki/**`가 바뀌면 검사 → 이미지 빌드 → ECR 게시 → digest를 GitOps PR로 제안한다(`service-ci.md`의 v8 전환 기준). `.github/workflows/**`는 harness이므로 팀장 승인을 받는다.
- **Argo CD**: `infra/argocd/applications/omoki/`(infra)
  - Deployment 2개, Service, ConfigMap, ExternalSecret, ServiceAccount, AuthorizationPolicy, PreSync migrate Job.
  - 이미지는 digest로 고정한다.
- **롤백**: 이전 digest로 GitOps 되돌리기. DB 마이그레이션은 추가만 하는 변경으로 제한해 이미지 롤백과 독립되게 한다.

## 11. 롤아웃 순서

연동 계획의 4~6단계를 배포 관점에서 나눈 것이다.

| 단계 | 내용 | 담당 | 끝났다고 보는 조건 |
|---|---|---|---|
| R0 사전 준비 | Secrets Manager 항목 3개, `rag` 스키마·계정, Pod Identity(indexer), ECR 저장소, AuthorizationPolicy 초안 | infra (+security 정책 검토) | 리소스 존재 확인 기록 |
| R1 모델 경로 확인 | Node 2 time-slicing 설정, `vllm-guard`(4B) 추가, `vllm-shared`를 8B FP8 체크포인트로 조정, 게이트웨이 라우팅 변경. 두 vLLM을 함께 띄워 메모리·OOM 확인, 게이트웨이로 `omoki-guardrail`·`omoki-planner` 호출, 구조화 JSON 출력 확인, 8B 보고서 생성과 동시 부하일 때 4B 지연(p95) 측정 | infra + security | 두 vLLM 동시 가동 OOM 없음, 4B 요청 성공, 동시 부하 지연 수치 기록 |
| R2 오목이 단독 배포(가상 문서) | omoki-api·indexer 배포. Document·Identity는 **검증용 대역 Deployment**(오목이 네임스페이스, 가상 데이터만, 공개 경로 없음)를 쓴다. SQS에는 테스트 메시지를 직접 발행 | infra + security | 클러스터 안에서 질문 → 답변·출처. 장애 시나리오(§9) 중 vLLM 0, OpenAI 키 오류, Qdrant 중단 확인 |
| R3 웹 연결 | papers-web → omoki-api(인증 전달 방식 확정 뒤) | fullstack | 웹에서 가상 문서 질문 |
| R4 실제 서비스 연결 | Identity·Document v8 배포 뒤 대역 제거, 실제 큐 구독, 재색인 Job 실행 | fullstack + infra + security | 연동 계획 §7 수용 시나리오 |
| R5 실제 문서 공개 | 보안 전송 범위에 맞는 문서 종류만 색인 대상으로 한다 | security | `/verify` 요청 시 독립 검증 |

- 검증용 대역은 R4에서 반드시 지운다. 매니페스트에 `papers.io/purpose: verification` 라벨을 붙여 남은 것이 없는지 확인할 수 있게 한다.

## 12. 결정 필요 (연동 계획 §8에 더해)

| 항목 | 결정 주체 | 기본안 |
|---|---|---|
| 게이트웨이 인증(마스터 키 공유 금지 후 방식) | infra | AuthorizationPolicy로 호출자 제한 + 오목이용 키 |
| 사용자 인증 전달 | fullstack·security | 쿠키 전달 → omoki-api가 Identity에 확인 |
| Document 인덱서 전용 API 보호 방식 | infra·fullstack | 앱에서 호출자 신원 확인(waypoint는 비용 검토 뒤) |
| vLLM 가동 방식 | infra·팀장 | 검증 시간대 수동 가동(4B·8B 같은 시간대) |
| Node 2 GPU 분할(4B 가드·Planner + 8B 생성), 공유 방식 | infra·팀장 | time-slicing, 메모리 0.32 / 0.56 |
| 가드·Planner 모델 | security | `Qwen3-4B-Instruct-2507-FP8`. 평가 미달 시 가드만 `Qwen3Guard-Gen-4B` 검토 |
| Python 의존성(FastAPI·uvicorn·boto3·prometheus-client) | 팀장(ADR) | 채택 요청 |
| `rag` 계정 생성 주체·IAM DB 인증 여부 | infra | 비밀번호 + ESO |
| 대화 저장 실패 시 응답 처리 | security·fullstack | 답변은 반환하고 미저장 표시 |
| 인덱서 확장 방식 | infra | 1개 고정, 필요 시 문서 단위 잠금 |
| vLLM 이미지 `latest` 고정 해제, 서빙 이름(`qwen3.5-9b-fp8` vs 실제 `Qwen3-8B`)과 인프라 STATUS의 "Qwen 9B" 표기 정리 | infra | digest·실제 이름으로 고정 |
| 외부 출구 제한 | infra·security | 1차 문서화, 2차 egress 검토 |
