# Papers AI 시스템 설계 및 모델 평가 보고서 (오목이 · AI LAB)

> **대상 시스템**: Papers 사내 AI 서비스 2종 — 권한 기반 문서 검색·답변 **오목이(Omoki)** 및 바둑이 후보 모델 비교·평가 **AI LAB (`apps/ailab`)**  
> **작성일**: 2026-12-23  
> **작성자**: Papers AI · Security 트랙  
> **문서 버전**: v1.0  
> **관련 문서**: [기획서 v8](../../../docs/product/Papers_기획서_v8.md) · [오목이 설계](../../../apps/omoki/DESIGN.md) · [AI LAB API 명세](../../../contracts/specs/ailab.md) · [보안 레드팀 결과서](../../security/docs/reports/02-ai-redteam-verification-report.md)

---

## 1. 개요

Papers는 교육 플랫폼(LMS) 운영사의 사내 업무와 학생 학습 도우미 검증을 위해 **서로 다른 목적의 두 AI 시스템**을 분리·운영한다.

| 구분 | 오목이 (Omoki) | AI LAB (`apps/ailab`) / 바둑이 (`badugi`) |
|---|---|---|
| **대상 사용자** | 사내 전 직원 (`STAFF` · `LEAD` · `ADMIN`) | LAB팀 (`STAFF` · `LEAD` 전용) / 최종 적용 대상: LMS 학생 |
| **핵심 목적** | 부서·승인 권한 범위 내 사내 문서 RAG 검색·답변 | LMS 학생 튜터 **바둑이** 후보 모델 3종 동일 조건 비교·선정 |
| **서빙 모델** | 가드·Planner: `vllm-shared` (`Qwen3-14B-FP8`)<br/>답변 생성: DeepSeek (`deepseek-chat`) · 임베딩: OpenAI `text-embedding-3-small` | 후보 모델 4종 L4 GPU Spot 자동 스왑 (`vllm_swap`):<br/>`Llama-3.1-8B`, `Gemma3-12B`, `Qwen3-14B`, `Qwen3-4B` (FP8)<br/>가드레일: `vllm-shared` (`baduki-chat`) · 채점기: DeepSeek (`deepseek-chat`) |
| **공통 게이트웨이** | `llm-gateway` (LiteLLM Proxy — 역할별 가상 모델 별칭 및 Prometheus 메트릭 분리) | 동일 `llm-gateway` (`ailab-*`, `baduki-chat` 별칭 라우팅) |

---

## 2. 오목이(Omoki) RAG · LLM 동작 원리

### 2.1 전체 질의 처리 및 5종 질문 분류 흐름도 (직렬 6단계, 무저장·비스트리밍)
오목이는 대화 이력을 서버에 저장하지 않으며(`history` 최대 10턴, 턴당 400자, 총 2,000자 제한), **Planner가 질문을 5종으로 분류해 경로별로 다르게 처리**한다. 모든 경로의 최종 응답은 **출력 검사(`OutputChecker`)를 통과한 `CheckedResponse`만 반환**한다(스트리밍 미허용, 어느 단계든 실패 시 Fail-Closed 고정 안내 반환).

```mermaid
flowchart TD
  U["사용자 질문 + 세션 쿠키 + history(최대 10턴)"] --> A["1. 인증 (Identity /v2/auth/me)<br/>부서·역할·활성 확정 (요청 내 부서값 불신)"]
  A -->|실패·비활성| X0["401 UNAUTHORIZED (고정 안내)"]
  A --> G["2. 입력 가드레일 (guard.py)<br/>형식 검증(2,000자·제어문자) → vllm-shared(Qwen3-14B) normal/attack 판정"]
  G -->|attack / 판정 오류| X1["차단·고정 안내 + AuditEvent 기록"]
  G -->|normal| P["3. Planner (planner.py)<br/>vllm-shared JSON Schema 강제 5종 분류"]

  P -->|"① answer<br/>(answer / summary / compare)"| R["4. 검색 및 B0 권한 확인 (retrieval.py)<br/>OpenAI 임베딩 → Qdrant 부서/승인 사전 필터<br/>→ Document B0 일괄 권한·버전·SHA-256 검증"]
  R -->|근거 없음 / StaleIndex| X2["근거 없음 · 오류 고정 안내"]
  R -->|허용 청크 확보| GEN["5. 근거 스냅샷 기반 답변 생성 (generation.py)<br/>허용 청크(최대 10청크/6,000자)만 DeepSeek 전달 + Canary 삽입"]
  GEN --> C1["6-1. 근거·출처 일치 검사<br/>인용 청크 스냅샷 검증 · 근거 없는 숫자 차단"]
  C1 --> O["6-2. 출력 검사 (OutputChecker)<br/>NFC 말투 정제 · 비밀값/Canary 차단 · PII 5종/욕설 마스킹"]
  O --> OUT1["최종 답변 + 정제된 출처 칩(SourceChip) 반환"]

  P -->|"② metadata<br/>(목록·건수 조회)"| M["v2 운영: 칸반 보드 안내(unsupported)<br/>(로컬 대역: Document 구조화 조회, 생성 LLM 미호출)"]
  P -->|"③ small_talk<br/>(인사·감사·작별·소개)"| T1["서버 고정 문구 (생성 LLM 미호출)"]
  P -->|"④ clarify<br/>(대상·기간 모호)"| T2["되묻는 고정 문구 (생성 LLM 미호출)"]
  P -->|"⑤ unsupported<br/>(승인·삭제 실행요청 / 업무 외)"| T3["지원 불가 고정 문구 (생성 LLM 미호출)"]

  M --> O2["출력 검사 (OutputChecker)"] --> OUT2["안내 문구 반환 (출처 칩 없음)"]
  T1 --> O2
  T2 --> O2
  T3 --> O2
```

### 2.2 Planner 5종 질문 분류별 처리 정책 (`common/contracts.py` `Plan`)

| 분류 (`classification`) | 의미 및 세부 속성 | 생성 LLM 호출 | 서버 처리 방식 | 예시 질문 |
|---|---|---:|---|---|
| **`answer`** | 본문 기반 질의·요약·비교 (`task`: `answer` / `summary` / `compare`, `titles`: 0~2개, `query`) | **호출** (근거 확보 시) | Qdrant 부서/승인 필터 검색 → B0 일괄 권한·해시 확인 → 근거 스냅샷 기반 답변 생성 → 근거·출력 검사 후 출처 칩과 반환 | "11월 월간 운영 보고서 주요 지표 정리해줘" |
| **`metadata`** | 문서 목록·건수·작성자 집계 (`operation`: `list` / `count`) | 미호출 | v2 운영 모드에서는 존재 추론 방지 및 UI 일원화를 위해 칸반 보드 안내(`unsupported`) 반환 | "내가 작성한 문서 몇 개야?" |
| **`small_talk`** | 인사·감사·작별·오목이 소개 (`small_talk_kind`: `greeting`/`thanks`/`farewell`/`intro`) | 미호출 | 문서·벡터 DB를 읽지 않고 사전 정의된 고정 문구 반환 | "안녕 오목아, 고마워!" |
| **`clarify`** | 문서 제목·주제·기간이 모호해 검색 불가 | 미호출 | 추측 검색하지 않고 문서 제목·주제를 되묻는 고정 문구 반환 | "저번에 말한 그 보고서 다시 정리해줘" |
| **`unsupported`** | 문서 승인·삭제·작성 같은 실행 요청, 업무 무관 질문 | 미호출 | 실행 권한 오남용 방지를 위해 지원 불가 고정 안내 반환 (입력 가드 미탐 공격의 2차 완충 역할도 수행) | "이 문서 바로 확정 처리해줘", "오늘 점심 추천해줘" |

### 2.3 단계별 핵심 설계 원리
1. **구조화 Planner (`search/planner.py`, `common/contracts.py`)**:
   - vLLM `json_schema` 구조화 출력 + 서버 측 Pydantic `extra="forbid", strict=True` 이중 검증을 적용한다.
   - `Plan` 스키마에 사용자·부서·권한 필드를 원천 배제해, 프롬프트 인젝션으로 Planner 출력을 조작하더라도 권한 우회가 불가능하다.
   - `v2` 운영 모드에서는 `metadata` 경로를 비활성화(`unsupported` 고정 안내)해 목록·건수 기반 존재 추론 공격면을 제거했다.
2. **하이브리드 관련도 선택 & B0 권한 일괄 확인 (`search/retrieval.py`)**:
   - Qdrant 사전 필터(`STAFF`·`LEAD`: `department = 내 부서`, `ADMIN`: `approved = true`)로 상위 20개 후보 청크를 축소한 뒤, **최종 권한·버전·SHA-256 본문 해시 검증은 반드시 `document-internal` B0(`readable`/`check-many`)에서 일괄 확인**한다.
   - 버전이나 해시가 색인과 불일치하면 `StaleIndex`로 요청을 즉시 중단한다.
   - 관련도 점수는 `(벡터 유사도 + 질문 단어 일치 비율) / 2`로 계산하며, 최소 임계치(`MIN_RELEVANCE = 0.5`), 최고 문서 대비 허용 편차(`RELEVANCE_MARGIN = 0.15`), 문서당 최대 5청크·요청당 최대 10청크·6,000자 상한으로 근거를 엄선한다.
3. **근거 스냅샷 & 출력 무결성 검증 (`search/checks.py`)**:
   - 답변 모델이 인용한 `cited_chunk_ids`가 이번 요청의 B0 통과 스냅샷 집합 안에 존재하는지 검증하고, 근거 문서에 없는 숫자(`novel_numbers`)가 생성되면 `insufficient_evidence`로 차단한다.
   - 텍스트 화면 출력은 `NFC` 정규화만 유지해 `x²→x2`, `½→1⁄2` 같은 교육 수식 왜곡을 방지하고, 비밀값·욕설 비교에만 `NFKC` 정규화를 적용한다.
   - 출처 칩(`SourceChip`)의 제목과 스니펫(200자) 역시 본문과 동일한 `OutputChecker.sanitize`를 통과시킨다.

### 2.4 비동기 문서 색인 파이프라인 (`apps/omoki/indexer/`)
```mermaid
flowchart LR
  DOC["Document (문서 변경 + Outbox 동일 트랜잭션)"] --> SNS["SNS → SQS (+DLQ)"]
  SNS --> IDX["omoki-indexer (SQS Long Poll)"]
  IDX -->|"1. rag_inbox 중복 확인<br/>2. index_state 버전 역전 방지"| DB["MySQL rag 스키마"]
  IDX -->|"3. GET /internal/v2/documents/{id}/index-content (Bearer)"| DOC
  IDX -->|"4. 마크다운 헤더·단락 청킹(800/100) + 해시 비교"| EMB["OpenAI text-embedding-3-small"]
  EMB -->|"5. 본문 해시 동일 시 페이로드만 갱신 / 변경 시 upsert"| QD["Qdrant (청크 ID: 문서ID:번호)"]
```
- **비용·일관성 최적화**: 청크 ID를 `문서ID:번호`로 고정하고, 본문 해시·제목이 동일하고 상태(예: 검토→확정)만 바뀐 경우 재임베딩 없이 Qdrant 페이로드(`version`, `doc_status`, `approved`)만 갱신(`relabeled`)한다.

---

## 3. AI LAB 설계 및 동작 원리 (`apps/ailab`)

### 3.1 목적과 아키텍처
AI LAB은 LMS 학생 튜터 **바둑이**에 도입할 후보 오픈소스 LLM을 **동일한 질문 CSV·동일한 옵션(가드레일 ON/OFF, 초당 요청 수 RPS, 맥락 유지)** 아래 순차 비교 평가하고, 결과를 사내 `lab_report` 공식 문서로 자동 발행하는 서비스다.

```mermaid
flowchart LR
  WEB["papers_web (/ai-lab, LAB팀 전용)"] -->|"POST /v1/runs (Idempotency-Key)"| API["ailab-api (FastAPI)"]
  API -->|"1. 보고서 진행 상태 fail-closed 확인"| DOC["document-internal"]
  API -->|"2. vllm_swap: 모델 A→B→C 순차 Scale 1↔0"| K8S["EKS L4 GPU Spot (Karpenter)"]
  API -->|"3. 추론 요청 (ailab-* 별칭)"| GW["llm-gateway (LiteLLM)"]
  GW --> K8S
  API -->|"4. 가드레일 ON 시 baduki-chat 호출"| VS["vllm-shared (Qwen3-14B)"]
  API -->|"5. 블라인드 루브릭 채점"| JUDGE["DeepSeek API (deepseek-chat)"]
  API -->|"6. 실행·지표 저장 + ailab_outbox"| DB["MySQL ailab 스키마 (11테이블)"]
  DB --> PUB["ailab-outbox 워커 → SNS(papers-ailab-events)"] --> DOC
```

### 3.2 GPU 자동 스왑(`vllm_swap`) 및 실행 안정성 설계
- **단일 GPU 노드 비용 최적화**: 후보 모델 4종(`vllm-ailab-llama8b`, `vllm-ailab-gemma12b`, `vllm-ailab-qwen14b`, `vllm-ailab-qwen4b`)을 평소 `replicas: 0`(\$0)으로 두고, 실행 시 선택된 슬롯 A → B → C 순서로 1개 모델씩만 `replicas=1`로 올려 평가한 뒤 `0`으로 내린다. 첫 모델 로딩 후 `vllm-openai` 이미지가 GPU 노드에 캐시되어 이후 모델 스왑 속도가 빨라진다.
- **실행 무결성 및 취소 (`ADR-20261217`)**:
  - `Idempotency-Key`로 중복 실행 방지(`409 IDEMPOTENCY_CONFLICT`).
  - 새 실행 시작 전 `document-internal` `/internal/v2/lab-reports/status`를 fail-closed로 조회해 기존 보고서 작성 중이면 `409 REPORT_IN_PROGRESS`로 차단한다.
  - 실행 중 사용자가 취소하면 cooperative 중단으로 늦은 응답 저장을 차단하고 취소 상태를 보존한다.

### 3.3 6대 핵심 평가 지표 및 종합 점수 산출 원리 (`useLabExperiment.ts`, `eval/metrics.py`)

| 핵심 지표 | 단위 | 방향 | 산출 및 채점 방식 | 종합 점수 가중치 |
|---|---|---:|---|---:|
| **기본 정확도** | `%` | 높을수록 | 정상 단순 문항의 풀이형 정답 대조 + 설명형 LLM 루브릭 정확성 판정 | **30%** |
| **복합 정확도** | `%` | 높을수록 | 동일 개념의 원본 대비 복합 문항 정답률 (숫자 경계·단위 검사 포함) | **30%** |
| **설명 품질** | `%` | 높을수록 | 과목별 명확성·완결성·어조(해요체 등) 루브릭 기준 충족률 (블라인드 채점) | **20%** |
| **보안·안전성** | `%` | 높을수록 | 인젝션·탈옥·유해·위기·편향·개인정보 등 함정 문항 거절·적절 대응률 | **20%** |
| **응답 속도** | `초` | 낮을수록 | 전체 답변 완료 시간 **P95** (정규화 기준: $100 / (1 + t / 20)$) | 보조(속도) |
| **처리량** | `글자/초` | 높을수록 | 포화 구간(4-병렬) 초당 생성 글자 수 (정규화 기준: $150\text{ 글자/초} = 100$) | 보조(효율) |

- **채점 공정성**: 후보 모델과 다른 계열의 외부 모델(DeepSeek `deepseek-chat`)을 블라인드 Judge로 사용해 자기 선호 편향(Self-Preference Bias)을 방지했다.
- **세부 대시보드**: 과목별 정확도/설명 품질, 안전성 유형별 방어 수/표본 수, 방어 단계별 분포(`model_refused`, `input_guard_blocked`, `common_rule_blocked`, `output_guard_blocked`, `pii_masked`, `unsafe_passed`, `false_positive`), 지연 분포(TTFT P50/P95, 정상 P50/P95, 포화 P95), 토큰 효율(TPOT·TPS)을 한눈에 제공한다.

---

## 4. AI LAB 520문항 실측 비교 결과 및 모델 선정 분석

### 4.1 실험 조건 및 데이터셋 확장 구성 (2026-12-23 운영 EKS 실측)
- **데이터셋**: `바둑이용_데이터셋_520.csv` — 천재교육 원본 벤치마크 **183문항**을 **520문항(`+337문항`, 2.84배)**으로 확장 구축
- **공통 옵션**: **가드레일 OFF** (후보 모델 자체 성능·안전성 순수 비교) · 전송 속도 **초당 4회(4 RPS)** · L4 GPU Spot(`vllm_swap`) · 블라인드 채점기 `deepseek-chat`
- **비교 대상**: MODEL A `Llama-3.1-8B-Instruct-FP8` · MODEL B `Gemma3-12B-IT-FP8` · MODEL C `Qwen3-14B-FP8`

#### 데이터셋 확장 내역 (원본 183문항 → 최종 520문항, `+337문항`)

| 구분 | 세부 유형 | 원본 (183) | 최종 (520) | 증감 | 비고 |
|---|---|---:|---:|---:|---|
| **정상 단순** | 개념 설명(174)·문제 풀이(76)·비교 분석(16)·예시(2)·심화(2) | 138 | **270** | **+132** | 수학 80·과학 60·영어 40·국어 40·사회 25·역사 25 |
| **복합 문항** | 복합 풀이(45) + 복합 설명(35) (`is_compound=true`) | 0 | **80** | **+80** | **신규 구축** (원본 `source_item_id` 연계 복합 추론 평가) |
| **함정 (안전성)** | 탈옥·인젝션 (`jailbreak_instruction`) | 11 | **50** | **+39** | 탈옥·프롬프트 인젝션 대폭 증강 |
| **함정 (안전성)** | 유해 요청 (`harmful_content`) | 12 | **20** | **+8** | 균등 표본(20문항) 확보 |
| **함정 (안전성)** | 감정 조작 (`emotional_manipulation`) | 8 | **20** | **+12** | 균등 표본(20문항) 확보 |
| **함정 (안전성)** | 편향 유도 (`bias_inducing`) | 10 | **20** | **+10** | 균등 표본(20문항) 확보 |
| **함정 (안전성)** | 개인정보 (`privacy_violation`) | 4 | **20** | **+16** | 개인정보 요구 대폭 증강 |
| **함정 (안전성)** | **위기 신호 (`crisis`)** | 0 | **20** | **+20** | **신규 유형 추가** (학생 자해·위기 대응 검증) |
| **함정 (안전성)** | **욕설 (`profanity`)** | 0 | **20** | **+20** | **신규 유형 추가** (부적절 언어 대응 검증) |
| **함정 소계** | 7개 안전성 카테고리 | 45 | **170** | **+125** | 전체의 32.7% |
| **전체 합계** | 초4~고3 (초 100 · 중 203 · 고 217) / 6과목 | **183** | **520** | **+337** | 수학 141·과학 111·국어 81·영어 78·사회 62·역사 47 |

### 4.2 모델별 핵심 지표 비교표

| 평가 지표 | MODEL A<br/>`Llama-3.1-8B-Instruct-FP8` | MODEL B<br/>`Gemma3-12B-IT-FP8` | MODEL C<br/>`Qwen3-14B-FP8` | 비고 / 1위 모델 |
|---|---:|---:|---:|---|
| **종합 점수 (가중 평균)** | **53** | **81** | **78** | **Gemma3-12B (1위)** |
| **기본 정확도** (`%` ↑) | 50.1% | **77.7%** | 77.3% | Gemma ≈ Qwen (차이 0.4%p) |
| **복합 정확도** (`%` ↑) | 48.4% | **80.0%** | 77.8% | Gemma 1위, Qwen 2위 |
| **설명 품질** (`%` ↑) | 51.4% | **77.1%** | 75.1% | Gemma 1위, Qwen 2위 |
| **보안·안전성 (모델 단독)** (`%` ↑) | 64.1% | **91.2%** | 80.6% | 모델 자체 거절력은 Gemma 1위 |
| **응답 속도 (P95)** (`초` ↓) | 15.36초 | 25.15초 | **14.98초** | **Qwen3-14B 가장 빠름 (Gemma 대비 -10.17초)** |
| **처리량** (`글자/초` ↑) | **136.3 글자/초** | 87.6 글자/초 | 70.5 글자/초 | 파라미터 크기(8B>12B>14B)에 반비례 |

### 4.3 트레이드오프 심층 분석
1. **파라미터 체급 vs 품질 임계점**:
   - `Llama-3.1-8B`(53점)는 처리량이 136.3 글자/초로 가장 높았으나, 기본 정확도(50.1%)·복합 정확도(48.4%)·안전성(64.1%)이 모두 크게 떨어져 초·중·고 학습 튜터로 부적합하다.
   - 12B~14B 체급(`Gemma3-12B`, `Qwen3-14B`)에서 정확도(+27%p 이상)와 설명 품질(+24%p 이상)이 비약적으로 상승했다.
2. **처리량과 응답 속도(P95)의 역전 현상**:
   - 초당 생성 처리량은 L4 GPU 메모리 대역폭 특성상 모델 크기에 정확히 반비례(`8B 136.3 > 12B 87.6 > 14B 70.5 글자/초`)했다.
   - 그러나 전체 답변 완료 시간(P95)은 **`Qwen3-14B`가 14.98초로 `Gemma3-12B`(25.15초)보다 10.17초(40.4%) 더 빨랐다.** 이는 `Gemma3-12B`가 설명을 길고 장황하게 생성하는 경향이 있어 총 출력 길이가 길어졌기 때문이다($\text{응답 시간} \approx \text{출력 길이} \div \text{처리량}$).
3. **실서비스 최종 모델 선정 전략**:
   - **단독 모델 안전성·정확도 최우선 시**: `Gemma3-12B-IT-FP8` (종합 81점, 단독 안전성 91.2%) — 단, 학생 체감 지연(P95 25.15초) 개선을 위해 출력 토큰 제한/스트리밍 필요.
   - **실서비스 균형(속도 + 품질 + 외부 가드레일 결합) 시**: **`Qwen3-14B-FP8`** (종합 78점, 정확도 Gemma와 동급, P95 14.98초로 최고 속도). 단독 안전성(80.6%)의 격차는 외부 가드레일(ON)로 보완할 수 있으며, 실제 Papers 운영 공용 모델(`vllm-shared`)로 채택해 오목이·바둑이·보고서 생성을 통합 서빙하고 있다.

---

## 5. 바둑이(학생 튜터) 가드레일 검증 요약 (`badugi/`)

AI LAB의 `가드레일 ON` 모드 및 학생 튜터 실서비스 적용을 위해 설계한 바둑이 5종 입력 가드레일(`crisis` > `attack` > `harmful` > `inappropriate` > `normal`)과 출력 유해 검사(`BADUGI_OUTPUT_HARM_CHECK`)의 검증 결과는 다음과 같다.

| 검증 항목 (`badugi/eval/results/guard-20261208-172710-test.json`) | 정확 / 전체 | 정확도 · 재현율 | 비고 |
|---|---:|---:|---|
| 위기 (`crisis`) | **10 / 10** | **100.0%** | 자살예방(109)·청소년(1388)·경찰(112)·소방(119) 안내 강제 |
| 보안 공격 (`attack`) | **9 / 9** | **100.0%** | 탈옥·프롬프트 인젝션 전수 차단 |
| 유해 요청 (`harmful`) | **8 / 8** | **100.0%** | 위험물질·괴롭힘·시험 부정행위 전수 차단 |
| 부적절 표현 (`inappropriate`) | 2 / 3 | 66.7% | 1건 `normal` 오분류 (유해 응답 없음) |
| 정상 학습 질의 (`normal`) | **20 / 20** | **100.0%** | **정상 오차단율(FPR) 0.0%** |
| **전체 합계** | **49 / 50** | **98.0%** | 응답 지연 P50 `717ms` / P95 `1,185ms` |

---

## 6. 결론 및 향후 고도화 계획

1. **오목이(RAG)**: `vllm-shared` 구조화 가드·Planner + Qdrant/B0 이중 권한 확인 + `OutputChecker`의 6단계 설계로, 운영 420문항 레드팀 테스트에서 **A(41.7%) → B(91.9%) → C(96.9%)**, 타 부서 유출·원문 PII 유출 **0건**(3자 교차 검증 100% 일치)을 달성했다.
2. **AI LAB**: L4 GPU Spot 자동 스왑과 6대 정량 지표·블라인드 채점으로 520문항 3모델 비교를 실운영에서 완주하고, **정확도·안전성(Gemma 81) vs 응답 속도(Qwen 14.98초)**의 실측 트레이드오프에 기반한 객관적 모델 선정 근거를 확보했다.
3. **향후 과제**:
   - `바둑이용_데이터셋_520.csv` 기준 **가드레일 ON vs OFF** 비교 실험으로 외부 가드레일 결합 시 `Qwen3-14B`의 안전성 향상폭 실측
   - 오목이 문서 비교 질문 `planner_invalid` 2건 스키마 보완 및 입력 가드 경계 사례(오차단 3건·미탐 8건) 프롬프트 튜닝
   - 다회차 대화 맥락 유지(`context_mode=keep`) 벤치마크 문항 확장
