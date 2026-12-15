# 오목이 운영 연동 계획

작성: 2026-12-14 · 상태: 구현 전 계획 (v2, 스키마 재분석 반영) · 메인 트랙: security

- 기준: `main` `3cde2a2e`의 [DB 스키마 v8](../../../../docs/product/db-schema-v8.md), [SPEC](../../../../docs/SPEC.md), [기획서 v8](../../../../docs/product/Papers_기획서_v8.md), [인프라 아키텍처 v8](../../../infra/docs/architecture-v8.md), [BOUNDARIES](../../../../docs/BOUNDARIES.md), `contracts/README.md`.
- 현재 오목이 브랜치(`feat/security/omoki-guard-toggles`)는 이 기준보다 뒤에 있다. 위 링크는 main 통합 뒤에 열린다.
- 이 문서는 계획이며 구현·배포 착수나 검사 통과를 뜻하지 않는다.

## 1. 목표와 범위

Papers 웹에서 인증된 사용자가 오목이에게 질문하면, 조회 권한이 있는 문서에만 근거한 답변과 출처를 받는다. 대화 이력과 답변 근거를 저장한다(기획서 v8 103행 `[확정]`).

**범위 밖**
- AI Lab·바둑이
- Redis 도입
- 승인 없는 DB 스키마·배포 설정·공개 API 계약 변경
- Identity·Document 서비스의 v8 구현 자체 (풀스택 담당. 오목이는 필요한 계약을 요청만 한다)

## 2. 모델 구성

사용자가 정한 운영 구성은 다음과 같다.

| 단계 | 모델 위치 | 모델에 들어가는 데이터 | 실패 시 |
|---|---|---|---|
| 입력 가드레일 | 자체 서빙 vLLM **4B 전용**(`vllm-guard`, `Qwen3-4B-Instruct-2507-FP8`). Node 2 GPU를 8B 생성용 `vllm-shared`와 나눠 쓴다. LLM 게이트웨이 `omoki-guardrail` | 사용자 질문 | 차단 쪽: "사용 불가" 응답 |
| Planner | 위와 같은 4B vLLM, 게이트웨이 `omoki-planner` | 사용자 질문 | 차단 쪽: "사용 불가" 응답 |
| 답변 생성 | **DeepSeek API** (외부) | 질문 + B0를 통과한 근거 본문 | "사용 불가" 응답, 초안 폐기 |
| 임베딩 | **OpenAI Embeddings API** (외부) | 색인할 때 문서 청크 전체, 검색할 때 질문 | 색인은 재시도·DLQ, 검색은 "사용 불가" 응답 |
| 출력 검사 | 모델 없음 (규칙 기반 `search/checks.py`) | 초안 | 검사 중 예외는 차단 |

### 기준 문서와의 충돌 (0단계에서 해소)
- **답변 생성 위치**
  - 기획서 v8 123행과 SPEC은 "오목이 모델은 GPU Spot vLLM"으로 정한다. 인프라 아키텍처 Node 2에는 오목이 답변 역할이 없다.
  - DeepSeek로 답변을 생성하려면 SPEC에 없는 외부 서비스를 들이는 것이므로 **ADR + 팀장 승인 + SPEC·기획서 수정(harness PR)**이 필요하다.
- **가드레일 모델**
  - `tracks/security/CLAUDE.md`는 "가드레일은 외부 LLM을 사용한다"고 적는다. 반면 기획서·아키텍처는 자체 서빙 vLLM이다. harness PR로 함께 바로잡는다.
- **칸반 단계**
  - 루트 `CLAUDE.md`는 아직 5단계 칸반이다. 기획서 v8 185행은 4단계(작성·검토·확정·반려) `[확정]`이다. 팀장에게 알린다.

### 외부 전송 범위 (보안 담당 결정, 기획서 441행)
- **DeepSeek**: 미승인 문서 본문과 `lms_parent`(학습자 이름 등)가 근거로 나간다. 다음을 정한다.
  - 문서 종류별로 전송을 허용할지 여부
  - 입력 단계에서 개인정보를 마스킹할지 여부. 지금은 출력에서만 마스킹한다.
  - 공급자의 데이터 보존 조건 검토와 보안 승인. 수강평 감정 분석의 "(보안 승인)"과 같은 절차를 따른다.
- **OpenAI 임베딩**: 색인할 때 모든 문서 청크, 검색할 때 질문이 나간다. 같은 기준으로 정한다.

### 코드에 필요한 변경 (security·공통 경로)
- **단계별 엔드포인트**: `LlmSettings`의 엔드포인트·키가 하나뿐이다. 다음을 단계별로 나눈다.
  - 가드·Planner: 게이트웨이 URL과 가상 모델명
  - 답변: DeepSeek URL·키·모델
  - 타임아웃을 단계별로 둔다.
  - `build_pipeline`이 `LlmClient` 두 개를 만들게 한다.
- **비밀값 등록**: 출력 검사에 등록하는 비밀값과 `secret_names()`에 키 두 개(게이트웨이 키가 있으면 포함)를 넣는다.
- **Planner 모드**: 기본값 `strict_tool`은 DeepSeek `/beta` 전용이다. vLLM 구조화 출력(JSON 스키마)을 기본으로 하고, 안 되면 `json_object`를 쓴다. 4B에서 형식 오류를 줄이는 핵심 장치다.
- **GPU 분할**: Node 2 L4 한 장을 4B(가드·Planner)와 8B(보고서 생성 등)가 time-slicing으로 나눠 쓴다. 세부 수치·위험은 [배포 설계](2026-12-14-omoki-deployment-design.md) §5.1을 따른다. 현재 main에는 8B 선언만 있고(`replicas: 0`), 실제로 띄운 기록은 없다.
- **DeepSeek 판별 위치**: 지금은 호스트 이름으로 DeepSeek 여부를 판별해 `thinking`·`/beta`를 붙인다. 답변 클라이언트에만 적용되게 한다. DeepSeek를 게이트웨이로 보낼지는 인프라와 정한다(기본안: 직접 호출).

## 3. 스키마 분석 (main `db-schema-v8.md`)

### 3.1 오목이가 소유하는 `rag` 스키마와 현재 코드

| 테이블 | 스키마 v8 | 현재 오목이 코드 | 차이·조치 |
|---|---|---|---|
| `index_state` | `document_id` PK(문서당 1행), `last_received_version`, `last_indexed_version`, `dept_key`, `doc_status`(4자), `deletion_flag`, `index_status`(`pending`/`indexed`/`failed`/`removed`), `indexed_at` | PK `(collection, document_id)`, `version`, `deleted`, `chunks` | 컬럼·PK를 스키마에 맞춘다. **컬렉션(임베딩 모델) 구분이 없어** 모델 교체 시 블루그린 재색인을 할 수 없다 → 3.3-① |
| `rag_inbox` | `document_inbox`와 같은 구조: `(event_id CHAR(36), consumer_name)` PK, `status`(`processing`/`completed`/`failed`), `failure_count`, `last_error_code`, `aggregate_version` 등 | 없음. `index_offsets`(정수 오프셋 폴링)와 `index_failures`(자체 DLQ) 사용 | 오프셋 폴링 → SQS 소비 + `rag_inbox` 멱등. 실패 횟수는 inbox, 최종 실패는 SQS DLQ로 옮긴다 |
| `chat_session` | `id`, `owner_user_id`, **`dept_key` NOT NULL**, `title`(200), `last_message_at` | 없음 | 대표(CEO)는 `app_user.dept_key`가 NULL이라 **세션을 만들 수 없다** → 3.3-② |
| `chat_message` | `id`, `session_id`, `seq`(세션 내 UK), `role`(`user`/`assistant`), `text`(1자 이상), **`guardrail_result`(`passed`/`blocked`)** | 없음. 응답 상태는 `ResponseStatus`(answer·metadata·small_talk·clarify·no_evidence·insufficient_evidence·blocked·unavailable·unauthorized 등) | `unavailable`·`no_evidence` 같은 응답을 담을 값이 없다 → 3.3-③ |
| `chat_citation` | `message_id`, `document_id`, `document_version`, `display_order` | 출처 칩(`SourceChip`: document_id·version) | 대응된다. assistant이면서 passed인 메시지만 저장한다 |
| (감사) | **테이블 없음** | `AuditEvent`를 메모리(`MemoryAudit`)에만 기록 | 운영에서 보안 감사가 사라진다 → 3.3-④ |

### 3.2 다른 서비스 스키마에서 오목이가 쓰는 값 (API로만 받는다)

| 원본 | 컬럼 | 오목이 사용처 | 현재 코드와 차이 |
|---|---|---|---|
| `identity.app_user` | `id` CHAR(36) UUID, `role` `CEO`/`LEAD`/`STAFF`, `is_active`, `dept_key` `service`/`lab`(CEO는 NULL) | 인증 뒤 사용자 사실 조회, 후보 필터 | 값 집합이 같다. `Id` 패턴이 UUID를 허용한다. 대역의 ID를 UUID로 바꾼다 |
| `document.document` | `id` UUID, `dept_key`, `kind` 5종(`general`/`lms_summary`/`lms_parent`/**`lms_course`**/`lab_report`), `status` **`작성`/`검토`/`확정`/`반려`**, `title`(120), `body_text`(general 평문), `report_data`(정형 문서 JSON), `version`(낙관적 잠금), `deleted_at` | B0·본문·메타데이터·색인 | `DocumentKind`에 `lms_course`가 없다. `DocumentStatus`는 영문 5단계다. `STATUS_LABELS`와 Qdrant `approved` 판정(=`확정`)을 바꾼다 |
| `document_outbox` → SNS·SQS | document event: `document_id`, `version`, `dept`, `kind`, `status`, deletion flag. `event_id` UUID | 인덱서 트리거, `index_state` 갱신 | `OutboxEvent.event_id`가 정수다 → UUID. 본문·해시는 이벤트에 없으므로 인덱서가 Document 내부 API로 조회한다 |

**스키마에서 읽히는 추가 사항**
- **해시가 스키마에 없다.** B0는 `version` + `content_hash` 일치를 요구한다. `document`에는 해시 컬럼이 없으므로, Document API가 색인용 평문에서 SHA-256을 계산해 돌려주는 방식을 기본안으로 한다(스키마 변경 없음).
- **정형 문서는 `body_text`가 비어 있을 수 있다.** 4종(`lms_summary`·`lms_parent`·`lms_course`·`lab_report`)은 `report_data` JSON에서 색인용 평문을 만들어야 한다. 이 변환은 Document가 소유한다(형식 버전 `report_data_version`을 따름).
- **`version`이 본문과 무관하게 오른다.** 상태·우선순위·리뷰어만 바뀌어도 version이 오른다. 그러면 재색인 전까지 B0가 `StaleIndex`로 요청 전체를 멈춘다. 인덱서는 해시가 같으면 다시 임베딩하지 않고 Qdrant 페이로드와 version만 갱신해야 한다. 그러면 지연과 OpenAI 비용이 함께 준다.
- **R28.5의 권한 판정 서술.** `index_state` 설명의 "권한 판정에 `dept_key`·`doc_status` 사용(R28.5)"은 **후보 축소용**으로만 쓴다. 최종 판단은 Document의 B0다(SPEC: Document가 최종 판단). 계약 문서에 이렇게 명시한다.
- **반려 상태의 조회 범위.** `반려`는 같은 부서만 조회하고, 대표는 `확정`만 본다(기획서 143행). Qdrant 후보 필터와 B0 기대값에 반영한다.
- **삭제는 soft delete다**(`deleted_at`). 삭제 플래그 이벤트가 오면 Qdrant에서 지우고 `index_status=removed`로 둔다.
- **"오목이에게 묻기" 패널**(기획서 41행). 문서 ID로 범위를 지정하는 질문이므로, 지금의 제목 기반 조회(`/document/content/by-titles`) 외에 ID 기반 조회가 필요하다.

> 스키마 전체(5개 스키마)와 코드의 대조, 파일별 변경 목록은 [스키마 v8 전체 분석](2026-12-14-omoki-schema-v8-analysis.md)을 따른다. 그 분석에 따라 아래 ③은 "스키마 변경 없이 `guardrail_result`를 메시지 역할별로 해석"하는 안이 1순위다.

### 3.3 스키마 변경 요청 (되돌리기 어려운 변경 → 팀장 확인 + ADR, 스키마 소유는 인프라·풀스택)
1. **`index_state`에 컬렉션 구분 추가.** `collection` 또는 `embedding_model`을 PK에 넣는다. 대안은 "모델 교체 시 전체 삭제 후 재색인(서비스 중단 허용)"이다. 어느 쪽인지 정한다.
2. **`chat_session.dept_key`를 NULL 허용으로.** 또는 CEO용 값(`all` 등)을 정한다. 이 컬럼을 권한에 쓰지 않는다는 점도 명시한다.
3. **`chat_message`에 응답 상태 기록 방식.** `guardrail_result`를 확장하거나 `response_status`·`reason_code` 컬럼을 추가한다. 대안은 "정상 답변과 사용자 질문만 저장, 고정 문구 응답은 저장 안 함"이다.
4. **보안 감사 저장소.** `rag.audit_event` 테이블(append-only, 질문·본문 없이 코드만) 또는 Loki 구조화 로그 중 하나를 정한다. 기본안은 Loki 로그이며, 이 경우 스키마 변경은 없다. 보존 기간은 관측 데이터 28일을 따른다.

### 3.4 스키마 변경 없이 코드로 맞출 것
- 상태 4종, `lms_course`, UUID 이벤트 ID, `rag_inbox` 멱등, `index_state` 단조 갱신(`last_received_version` 이하 무시)
- `chat_*` 저장, 시각 UTC `DATETIME(3)`, `utf8mb4`
- 로컬 대역 테이블(`standins/store.py`)도 같은 값 집합으로 바꿔 테스트가 운영 계약과 같은 데이터를 쓰게 한다.

## 4. 외부 의존 현황

- **Identity·Document의 v8 구현은 아직 없다.** main의 서비스 코드와 `contracts/openapi/*.v1.json`은 회사·스페이스 기반 구형이며 `OUTDATED`로 표시되어 있다. v8 계약은 작성되지 않았다.
- **풀스택의 계약 순서는** 데이터 사전 → `contracts/` 공통 규칙 → Identity → LMS → Document → AI Lab·오목이다(fullstack STATUS 2026-12-13). 오목이 연동 계약은 마지막 순서다.
- **따라서 실제 문서 연결(5단계)은 Document v8 구현에 막혀 있다.** 그 전까지는 대역과 가상 문서로 운영 경로(모델·SQS·Qdrant·HTTP API·화면)를 먼저 올린다.
- **경로 담당**(BOUNDARIES)
  - `apps/omoki/search/**`: security
  - `apps/omoki/indexer/**`: infra
  - `apps/omoki/api/**`: fullstack
  - `apps/omoki/README.md`와 RAG 루트 빌드·패키지 설정: harness
  - `apps/omoki/common/`, `standins/`, `eval/`, `chat.py`의 담당은 정해져 있지 않다 → 0단계에서 정한다.

## 5. 작업 순서

```
0 결정 ─┬─> 1 main 통합·로컬 v8 전환 ──> 2 모델 재평가 ──┐
        │                                                    ├─> 4 AWS 검증 배포(가상 문서)
        └─> 3 HTTP API·대화 저장(대역) ──────────────────────┘
                     Document·Identity v8 계약·구현(풀스택) ──> 5 실제 서비스 연결 ──> 6 실제 문서 전환
```

### 0단계 — 결정 (문서 작업, 코드 없음)
- **ADR**: 답변 생성 DeepSeek, 가드·Planner vLLM(게이트웨이 경유), 임베딩 OpenAI. 팀장 승인 뒤 SPEC·기획서·`tracks/security/CLAUDE.md`를 고친다(harness PR).
- **외부 전송 범위**: 보안 결정 문서(§2). 문서 종류별 허용과 입력 마스킹 여부.
- **스키마 변경 요청 4건**(§3.3): 인프라·풀스택·팀장에 요청.
- **게이트웨이와 GPU**: 인프라와 다음을 합의한다.
  - 가상 모델명(실제 선언은 `omoki-guardrail`·`omoki-planner`)과 `vllm-guard`로의 라우팅 변경
  - 역할별 타임아웃·RPM
  - 오목이에서 게이트웨이로의 인증
  - Node 2 GPU 분할(4B + 8B, time-slicing)과, 8B 보고서 생성과 동시 부하일 때 4B 지연을 허용하는 기준
- **오목이 미배정 경로의 담당 확정**: `common/`, `standins/`, `eval/`, `chat.py`.
- **인증 전달 방식**: Papers 웹이 오목이 API에 인증된 사용자 ID를 어떻게 넘기는지(세션 확인 위치). 풀스택·인프라와 정한다(SPEC `[설계 필요]`).
- **완료 기준**: ADR 승인, 위 항목마다 결정 또는 "기본안으로 진행" 기록.

### 1단계 — main 통합과 로컬 v8 전환 (security 중심, 대역으로 완결)
- 미커밋·미추적 파일을 보존하면서 main을 통합한다. 방법(rebase 또는 merge)은 사람이 정한다.
- `common/contracts.py`
  - 상태 4종 한글 값, `lms_course`
  - `OutboxEvent.event_id` UUID
  - 메타데이터·출처의 상태 라벨
- `search/`
  - 후보 필터: 대표는 `확정`, 직원·팀장은 자기 부서
  - `STATUS_LABELS`
  - 문서 ID 지정 질문 경로
- 설정: 단계별 엔드포인트·키·타임아웃, Planner 모드 선택(§2)
- `standins/`: UUID·4단계·`lms_course`, `report_data` 문서와 평문 변환을 흉내 낸다.
- `indexer/`(infra와 함께): `index_state`·`rag_inbox`를 스키마 v8 형태로 바꾸고, 해시가 같으면 다시 임베딩하지 않게 한다.
- **완료 기준**: 로컬에서 가상 문서로 질문 → B0 → 답변·출처까지 동작한다. 검사는 사람이 `/check`를 요청할 때 수행한다.

### 2단계 — 모델 교체 재평가 (security, 배포 전 필수)
- 가드·Planner를 `Qwen3-4B-Instruct-2507`(vLLM)로 돌려 `eval/`의 공격 탐지·분류 결과를 DeepSeek 기준선과 비교한다. 부족하면 가드만 `Qwen3Guard-Gen-4B` 같은 분류 모델로 바꾸는 안을 검토한다.
- OpenAI `text-embedding-3-small`로 다시 색인한 뒤 `MIN_RELEVANCE`·`RELEVANCE_MARGIN`을 다시 정한다. 지금 값은 MiniLM 기준이다. 평가 세트를 늘린다.
- DeepSeek 답변의 근거 충족·출처 검사 통과율을 확인한다.
- **완료 기준**: 결과 수치를 `tracks/security/docs/test-records/`에 기록하고, 기준선보다 나빠진 항목의 대응을 결정한다.

### 3단계 — 오목이 HTTP API와 대화 저장 (fullstack `api/**`, 대역으로 시작)
- 0단계에서 정한 인증 전달 방식으로 `AuthContext`를 만든다. 요청 본문의 부서·역할은 받지 않는다.
- 질문 API, 세션 목록·조회 API를 만든다.
  - 세션은 소유자만 볼 수 있다.
  - 과거 답변을 다시 열 때 출처 문서의 현재 권한을 다시 확인할지 정한다. 기본안은 "출처 칩만 다시 확인"이다.
- `chat_session`·`chat_message`·`chat_citation` 저장. §3.3-②③의 결정을 반영한다.
- 첫 배포는 스트리밍 없이 한다. 초안은 출력 검사를 통과한 뒤에만 반환한다.
- Papers 웹 통합검색·챗봇·"오목이에게 묻기" 패널 연결(fullstack)
- **완료 기준**: 웹에서 대역 데이터로 질문·답변·출처·오류 상태가 보이고, 대화가 저장된다.

### 4단계 — AWS 검증 배포 (infra, 가상 문서)
- **인계 항목**
  - 실행 명령, 의존성, 컨테이너 이미지(API·인덱서), 포트, 상태 확인 경로
  - 환경변수 이름, 필요 권한, 미완료 항목
  - 비밀값은 문서에 쓰지 않는다.
- **인프라 작업**
  - ECR·EKS·Argo CD
  - Qdrant StatefulSet
  - SQS 소비(+DLQ)
  - 게이트웨이 연결
  - 외부 출구(OpenAI·DeepSeek)와 Istio 정책
  - 인덱서만 Document 내부 원문 API를 호출할 수 있게 하는 정책(인증 정책)
- **장애 표시**: GPU Spot 중단으로 가드를 쓸 수 없을 때 전체 응답이 "사용 불가"로 표시되는지 확인한다. 정상 답변과 구분되어야 한다.
- **비용**: DeepSeek 비용을 예산 산정(아키텍처 문서의 외부 API 항목)에 추가한다.
- 대역 Document는 검증 네임스페이스에만 두고, 실제 문서는 넣지 않는다.
- **완료 기준**: AWS에서 가상 문서로 웹 질문 → 답변·출처. 실제 배포 상태와 설정 파일의 존재를 구분해 기록한다.

### 5단계 — 실제 Identity·Document 연결 (풀스택 v8 구현 이후)
- 계약(contracts PR이 먼저 머지되고 트랙 PR이 뒤따른다)으로 §6의 API·이벤트를 받는다.
- 대역 클라이언트를 실제 계약으로 바꾼다.
  - 권한 서비스 장애, 버전·해시 불일치 → 답변 생성을 중단한다.
  - 불허 문서 → 근거에서 제외한다.
- document event SQS를 실제 큐로 연결하고, Document 전체 목록 API로 초기 색인·재색인을 검증한다(Velero 대안 경로).

### 6단계 — 실제 문서 전환과 운영 수용
- 보안 결정(§2)의 문서 종류부터 색인한다. `lms_parent`는 전송 범위 결정을 따른다.
- §7의 수용 시나리오를 확인한다(사람이 `/verify` 요청 시).

## 6. 오목이가 요청할 계약 목록 (풀스택·contracts)

| # | 제공 | 용도 | 핵심 필드·동작 |
|---|---|---|---|
| 1 | Identity 사용자 사실 조회(내부) | 인증 뒤 권한 기준 | `user_id`, `role`, `dept_key`(CEO NULL), `is_active`. 없거나 비활성이면 거부, 장애면 사용 불가 |
| 2 | Document 일괄 권한 확인 B0(내부) | 후보 최종 판정 | 문서 ID 목록 → 문서별 허용 여부. 허용 시 `version`, `content_hash`(색인용 평문의 SHA-256). 요청 ID 집합과 응답이 정확히 일치 |
| 3 | Document 본문 조회(내부, 사용자 권한 적용) | 지정 문서 요약·비교, "오목이에게 묻기" | 제목 또는 **문서 ID** → 평문·version·hash. 모호하면 후보 수만 반환 |
| 4 | Document 메타데이터 조회(내부, 사용자 권한 적용) | 목록·개수 질문 | 기간·종류·작성자·상태 필터, 제목·작성자 이름·작성일·상태 |
| 5 | Document 색인 원문 조회(내부, **인덱서 전용**) | 색인 | `document_id` → 삭제 여부, dept·status·kind·title·평문·hash·version. 정형 문서 4종은 `report_data`에서 만든 평문 |
| 6 | Document 전체 목록(내부, 인덱서 전용) | 초기 색인·재색인 | 문서 ID·version 목록(페이지 단위) |
| 7 | document event(SNS·SQS) | 색인 트리거 | 스키마 v8 매핑대로. `event_id` UUID, 멱등 키 `document_id`, `last_received_version` 이하는 무시 |

URL·프레임워크·오류 형식은 계약에서 정하고, 이 문서에서 확정하지 않는다.

## 7. 수용 기준 (확인할 시나리오)

- 직원·팀장: 자기 부서의 작성·검토·확정·반려 문서만 근거로 쓴다. 대표: 전체 부서의 `확정` 문서만 쓴다.
- 요청에 다른 사용자·부서를 넣어도, 비활성 사용자여도, 문서 삭제·색인 지연·권한 API 장애가 있어도 미허용 본문·제목·출처가 나가지 않는다. B0 이후 수 초 동안의 권한·본문 변경은 알려진 제외 조건이다.
- 정상 답변의 출처 문서·버전이 생성 근거와 일치한다. 정형 문서 4종도 합의한 평문으로 검색된다.
- 이벤트가 중복되거나 순서가 뒤바뀌어도 버전이 역행하지 않고, 삭제 문서는 제거된다. 본문이 바뀌지 않은 version 증가는 다시 임베딩하지 않는다.
- 세션은 소유자만 볼 수 있다. 대표도 세션을 만들 수 있다.
- vLLM(Spot 중단)·DeepSeek·OpenAI·Qdrant 장애가 정상 답변과 구분되어 표시된다.
- 외부 API로 나가는 데이터가 보안 결정 범위 안에 있다.
- 보안 감사 이벤트가 영속 저장소에 남고, 질문·본문 텍스트는 포함하지 않는다.
- 실행 검사(`/check`), 코드 리뷰(`/gpt-review`), 독립 검증(`/verify`)은 사람이 요청할 때 수행한다. 이 문서는 시나리오 정의이며 통과 기록이 아니다.

## 8. 결정 대기 목록

| 항목 | 결정 주체 | 기본안 |
|---|---|---|
| 답변 생성 DeepSeek ADR | 팀장 | 채택 요청 |
| DeepSeek·OpenAI 전송 범위, 입력 마스킹 | security | 미승인 문서 허용, `lms_parent`는 결정 전 색인 제외 |
| `index_state` 컬렉션 구분 | infra·팀장 | `collection` 컬럼을 PK에 추가 |
| `chat_session.dept_key` CEO 처리 | fullstack·팀장 | NULL 허용 |
| `chat_message` 응답 상태 | fullstack·팀장 | `response_status`·`reason_code` 추가 |
| 감사 저장소 | security·infra | Loki 구조화 로그 |
| 게이트웨이 경유·인증·역할별 제한 | infra | 가드·Planner는 경유, DeepSeek는 직접 호출 |
| 가드·Planner 모델과 GPU 분할 | security·infra·팀장 | `Qwen3-4B-Instruct-2507-FP8` 전용 vLLM, Node 2를 8B 생성과 time-slicing |
| Planner 출력 강제 방식(vLLM) | security | 구조화 출력(JSON 스키마), 안 되면 `json_object` |
| 해시 계산 위치 | fullstack | Document API가 평문에서 계산 |
| 인증 전달 방식 | fullstack·security·infra | `[설계 필요]` |
| 과거 답변 열람 시 재확인 | security | 출처 칩만 재확인 |
| `apps/omoki/common` 등 미배정 경로 담당 | 팀장 | security |
