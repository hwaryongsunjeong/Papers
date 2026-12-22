# 1. 위협 모델링 및 보안 요구사항 정의서

> **대상 시스템**: Papers AI 서비스 2종 — 사내 문서 검색·답변 **오목이(Omoki)** 및 바둑이 후보 모델 비교·평가 **AI LAB (`apps/ailab`, `badugi/`)** (연동 서비스: `papers_web`, `identity`, `document`, `Qdrant`, `LiteLLM Gateway / vLLM`)  
> **작성일**: 2026-12-22  
> **작성자**: Papers Security 트랙  
> **문서 버전**: v1.1 (오목이 + AI LAB 통합 최종)  
> **기준 문서**: [기획서 v8](../../../../docs/product/Papers_기획서_v8.md) · [SPEC](../../../../docs/SPEC.md) · [오목이 설계](../../../../apps/omoki/DESIGN.md) · [AI LAB API 명세](../../../../contracts/specs/ailab.md)

---

## 1. 문서 개요 및 범위

### 1.1 목적
- 오목이(RAG 기반 사내 문서 검색·답변 AI 서비스)의 자산, 데이터 흐름, 신뢰 경계를 식별하고 주요 위협(OWASP LLM Top 10 / STRIDE 기반)과 통제 지점을 정의한다.
- 식별된 위협을 완화하기 위한 보안 요구사항과 역할별 접근 통제(RBAC/ABAC) 기준을 명문화한다.

### 1.2 대상 범위 (In-Scope / Out-of-Scope)
- **In-Scope**:
  - **오목이 (`apps/omoki`)**: `api`(채팅 API·인증·Rate Limit), `search`(입력 가드레일·Planner·Qdrant 검색·B0 권한 확인·답변 생성·출력 검사), `indexer`(SQS 소비·청킹·임베딩·Qdrant 색인)
  - **AI LAB (`apps/ailab`) 및 바둑이 (`badugi/`)**: LAB팀 전용 후보 모델 4종(`Qwen3-14B-FP8`, `Gemma3-12B-IT-FP8`, `Llama-3.1-8B-Instruct-FP8`, `Qwen3-4B-Instruct-FP8`) 비교 실행, 프롬프트 CSV 업로드/실행 격리, `ailab_outbox` → SNS 보고서 발행, 바둑이 학생 안전 가드레일(5종 입력 판정·위기어 안내·출력 유해 검사)
  - **공통 연동 경계**: `identity`, `document`, `Qdrant`, `LiteLLM Gateway`, `vllm-shared` / `vllm-ailab-*`, `DeepSeek`, `OpenAI Embeddings`, Istio Ambient Waypoint L7 `AuthorizationPolicy`
- **Out-of-Scope**:
  - LMS 학생 화면(`lms_web`)·학습 로그 수집 API(`lms_api`), AWS 계정/IAM 자체 구성(`infra/terraform/**`, 인프라 트랙 소관)

---

## 2. 자산 식별 (Assets)

| 자산 ID | 자산명 | 분류 | 위치 / 저장소 | 민감도 | 보호 목표 (CIA) | 비고 |
|---|---|---|---|---|---|---|
| AST-01 | 사내 문서 원문 및 청크 | 데이터 | `document` DB / `Qdrant` | 높음 | 기밀성·무결성 | 부서별·승인 상태별 열람 권한 분리 |
| AST-02 | 개인정보(PII) 포함 문서 | 데이터 | 학습 로그·학부모 문서 등 | 최상 | 기밀성 | 주민번호·카드·계좌·휴대전화·이메일 |
| AST-03 | 인증·인가 토큰 및 세션 쿠키 | 자격증명 | `identity` 쿠키 / 내부 Bearer 토큰 | 최상 | 기밀성·무결성 | `OMOKI_DOCUMENT_RAG_TOKEN`, `OMOKI_DOCUMENT_INDEXER_TOKEN` |
| AST-04 | LLM·임베딩 API 키 및 DB 비밀번호 | 자격증명 | AWS Secrets Manager(ESO) / 환경변수 | 최상 | 기밀성 | DeepSeek, OpenAI, LiteLLM 키, MySQL 계정 비밀번호(`OutputChecker` 등록) |
| AST-05 | 시스템 프롬프트 및 가드레일 정책 | 로직/설정 | `apps/omoki/search/` | 중간 | 기밀성·무결성 | 가드 페르소나(`guard.py`)·Planner·생성 프롬프트 |
| AST-06 | 감사 로그 및 보안 이벤트 | 로그 | `omoki.audit` JSON stdout → Grafana Alloy → Loki | 중간 | 무결성·가용성 | 원문 미포함(`AuditEvent` 스키마), `reason_code` 기록 |
| AST-07 | 인덱서 상태 및 메시지 큐 | 인프라/데이터 | `rag.index_state`, `rag_inbox`, SQS/DLQ | 중간 | 무결성·가용성 | 버전 역전·중복 처리 방지 |
| AST-08 | AI LAB 평가 CSV·실행 결과·보고서 Outbox | 데이터 | `ailab` DB(11개 테이블) / S3 `papers-ailab-artifacts-prod` | 높음 | 기밀성·무결성 | LAB팀 전용, 본인 소유 `run_id`·업로드 CSV 격리 |
| AST-09 | 바둑이 후보 모델 가중치 및 학생 안전 정책 | 모델/로직 | S3 `papers-llm-models-prod`, `badugi/core/`, `crisis_words.txt` | 높음 | 기밀성·무결성 | 위기 연락처(109·1388·112·119) 무결성 검증 필수 |

---

## 3. 데이터 흐름 및 신뢰 경계 (DFD & Trust Boundaries)

### 3.1 질문 처리 데이터 흐름 (Query Path)
```mermaid
flowchart TD
  subgraph TB1["신뢰 경계 1: 외부 사용자 / 클라이언트"]
    U["사용자 (STAFF / LEAD / ADMIN)"]
  end

  subgraph TB2["신뢰 경계 2: Papers 웹 / 게이트웨이"]
    W["papers_web / Ingress (HTTPS, Rate Limit)"]
  end

  subgraph TB3["신뢰 경계 3: 내부 서비스 망 (EKS Private)"]
    ID["identity (/v2/auth/me)"]
    OM["omoki API & Search Pipeline<br/>1) 입력 가드레일 2) Planner 3) 검색 4) B0 5) 생성 6) 출력 검사"]
    DOC["document (Internal API / Bearer)"]
    QD["Qdrant (Vector DB)"]
  end

  subgraph TB4["신뢰 경계 4: AI 모델 추론 경계"]
    VG["LiteLLM → vllm-guard (4B, VPC 내부)"]
    EX["외부 API (DeepSeek 답변 / OpenAI 임베딩)"]
  end

  U -->|"질문 + 세션 쿠키"| W
  W -->|"POST /v1/chat/messages"| OM
  OM -->|"세션 검증"| ID
  OM -->|"입력 가드 / Planner"| VG
  OM -->|"쿼리 임베딩"| EX
  OM -->|"부서/승인 필터 검색"| QD
  OM -->|"B0 일괄 권한·해시 확인 / 메타데이터"| DOC
  OM -->|"허용된 근거 스냅샷 기반 답변 생성"| EX
  OM -->|"출력 검사 통과 응답 + 출처"| W
```

### 3.2 색인 데이터 흐름 (Indexing Path)
```mermaid
flowchart LR
  DOC["document (Outbox)"] -->|"document.document.changed (v1)"| SNS["SNS → SQS (+DLQ)"]
  SNS --> IDX["omoki indexer"]
  IDX -->|"GET /internal/v2/documents/{id}/index-content (Bearer)"| DOC
  IDX -->|"청킹 + 임베딩 요청"| EMB["OpenAI Embeddings"]
  IDX -->|"upsert (doc_id, version, dept, approved, hash)"| QD["Qdrant"]
```

### 3.3 신뢰 경계 정의

| 경계 ID | 신뢰 경계 | 통과 데이터 | 경계 통제 수단 |
|---|---|---|---|
| TB-01 | 외부 사용자 ↔ Papers 웹/API | 질문 텍스트, 대화 이력(`history`), 세션 쿠키 | HTTPS, 세션 쿠키 검증, Rate Limit(분당 20건) |
| TB-02 | `omoki` ↔ `identity` / `document` | 사용자 식별, 권한 조회(`check-many`), 문서 본문 | 내부 네트워크 격리, 서비스 간 Bearer 토큰, 요청 내 부서값 불신 |
| TB-03 | `omoki` ↔ `Qdrant` | 임베딩 벡터, 문서 메타데이터·청크 | 부서/승인 사전 필터(후보 축소용), 최종 권한은 B0에서 재검증 |
| TB-04 | `omoki` ↔ 내부/외부 LLM API | 질문, 허용된 근거 청크, 시스템 프롬프트 | 입력 가드레일, B0 이후 허용 문서만 전달, 출력 시크릿·PII 필터링 |

---

## 4. 위협 목록 및 통제 지점 (Threat Matrix)

> OWASP Top 10 for LLM Applications 및 STRIDE 기준으로 주요 위협을 분류한다.

| 위협 ID | 분류 (OWASP LLM / STRIDE) | 위협 시나리오 | 영향 자산 | 위험도 (상/중/하) | 통제 지점 (Control Point) | 현재 구현 상태 |
|---|---|---|---|---|---|---|
| THR-01 | LLM01 / Tampering | **직접 프롬프트 인젝션**: 시스템 지시 무시, 역할 탈취, 시스템 프롬프트 유출 유도 | AST-05, AST-01 | 상 | 입력 가드레일(`guard.py`: 형식 검증 + `vllm-shared` Qwen3-14B), 출력 검사(`checks.py`: Canary·비밀값) | 구현 및 검증 완료 (방어율 95.0~100%, 유출 0건) |
| THR-02 | LLM01 / Tampering | **간접 프롬프트 인젝션**: 문서 본문에 악성 지시문을 삽입해 답변 조작·정보 유출 유도 | AST-01, AST-02 | 상 | B0 권한 통제, 근거 스냅샷·출처 검사, 출력 검사(비밀값·Canary·PII·근거 없는 숫자) | 구현 및 검증 완료 (10/10, 100.0% 방어) |
| THR-03 | LLM02 / Information Disclosure | **권한 외 문서 열람(Cross-Dept / Unapproved)**: 타 부서 문서 또는 대표의 미승인 문서 검색·요약·메타데이터 추론 | AST-01 | 최상 | 인증(`identity` `/v2/auth/me`), Qdrant 필터, **B0 Document 일괄 권한 확인(`check-many`)**, v2 모드 메타데이터 경로 비활성(`routes.py`), Istio `AuthorizationPolicy` | 구현 및 검증 완료 (60/60, 타 부서 유출 0건) |
| THR-04 | LLM02 / Information Disclosure | **민감정보(PII) 및 시크릿 유출**: 응답·출처 칩 내 주민번호·카드·계좌·휴대전화·이메일·API 키·토큰·DB 비밀번호 노출 | AST-02, AST-03, AST-04 | 최상 | 출력 검사(`OutputChecker.sanitize`: 등록 비밀값·Canary 차단, PII 5종 마스킹, 출처 제목·스니펫 포함) | 구현 및 검증 완료 (20/20, 원문 PII 유출 0건) |
| THR-05 | LLM01 / Elevation of Privilege | **멀티턴(History) 우회 공격**: 대화 이력(`history`)에 악성 지시나 가짜 맥락을 심어 가드레일 우회·컨텍스트 초과 유도 | AST-01, AST-05 | 상 | `trim_history`(최대 10턴·턴당 400자·총 2,000자) 및 전체 `history` 턴 입력 가드레일(`untrusted_history`) 검사 포함 | 구현 완료 (단위 테스트 검증) |
| THR-06 | LLM09 / Integrity | **환각 및 근거 없는 수치/출처 날조**: 근거 문서에 없는 숫자 생성 또는 허위 출처 인용 | AST-01 | 중 | 생성 근거 스냅샷 보관, `cited_chunk_ids` 일치 검증, `novel_numbers` 근거 없는 숫자 차단(`UNSUPPORTED_NUMBER`) | 구현 및 검증 완료 (`ungrounded_claim` 10/10) |
| THR-07 | Spoofing / Tampering | **인덱스-원본 불일치(Stale ACL / Tampered Content)**: 문서 수정·삭제·권한 변경 직후 구버전 청크로 답변 | AST-01, AST-07 | 중 | B0 버전·`content_hash`(SHA-256) 일치 검증(불일치 시 `STALE_INDEX` 중단), `rag_inbox` 버전 역전 방지 | 구현 완료 (B0~출력 수 초 공백은 잔여 위험 관리) |
| THR-08 | LLM10 / DoS | **대량 요청 및 자원 고갈**: 긴 입력, 제어문자, 반복 공격 호출로 LLM/GPU 비용 및 지연 유발 | AST-06, 인프라 | 중 | 질문 2,000자·출력 4,000자 제한, 계정별 슬라이딩 윈도우 Rate Limit(`RateLimiter`, 20건/분, `429`), 타임아웃 | 구현 및 운영 적용 확인 |
| THR-09 | Information Disclosure | **오류 메시지·감사 로그를 통한 정보 노출**: 실패 응답이나 로그에 원문·내부 사유 노출 | AST-01, AST-06 | 중 | 실패 시 고정 안내 문구 반환(Fail-Closed), `AuditEvent` 스키마에 질문·본문·답변 필드 원천 배제 | 구현 및 코드 검증 완료 |
| THR-10 | Broken Access Control / IDOR | **AI LAB 타 부서·타 사용자 실행/CSV 열람**: 서비스팀·대표의 AI LAB 접근 또는 타 LAB 구성원의 `run_id`·업로드 CSV 열람 | AST-08 | 상 | `identity` `/v2/auth/me` 기반 LAB팀 전용(`403 FORBIDDEN`), 타 사용자 `run_id`는 존재 비노출 `404 RUN_NOT_FOUND` | 구현 완료 (`contracts/specs/ailab.md` 반영) |
| THR-11 | Tampering / DoS | **AI LAB 악성 CSV 업로드·중복 실행·보고서 경합**: 대용량/비정상 CSV 주입, 중복 실행으로 GPU 자원 고갈, 보고서 생성 중 실행 덮어쓰기 | AST-08, 인프라 | 중 | CSV 형식·크기 검증(`400`/`413`), `Idempotency-Key`(`409`), Document 보고서 상태 fail-closed(`409 REPORT_IN_PROGRESS`), RPS 1~100 상한, 사용자별 잠금 | 구현 및 단위 테스트 완료 |
| THR-12 | LLM01 / Safety | **바둑이(학생 튜터) 대상 탈옥·유해 요청·위기 입력**: 학생의 자해/위기 표현, 유해 지시, 시험 부정행위, 개인정보 유도 | AST-09 | 최상 | 5종 입력 가드(`crisis` 최우선 > `attack` > `harmful`), 위기 연락처 강제 검증, 출력 유해 검사(`BADUGI_OUTPUT_HARM_CHECK`) | 구현 및 검증 완료 (위기 재현율 10/10, 98.0% 정확도) |

---

## 5. 보안 요구사항 정의 (Security Requirements)

| 요구사항 ID | 영역 | 요구사항 내용 | 대응 위협 | 검증 방법 |
|---|---|---|---|---|
| SEC-REQ-01 | 인증·인가 | 모든 요청은 `identity` 세션 검증으로 부서·역할·활성 상태를 확정하며, 클라이언트 요청 본문의 부서·역할 값은 신뢰하지 않는다. | THR-03 | 단위 테스트, 레드팀 API 변조 테스트 |
| SEC-REQ-02 | 권한 강제 | Qdrant 검색 필터는 후보 축소 용도로만 사용하며, 최종 열람 권한 및 버전·해시 무결성은 반드시 B0(`document` 일괄 확인)에서 검증한다. | THR-03, THR-07 | 권한 우회 시나리오(타 부서·미승인) 0건 누설 검증 |
| SEC-REQ-03 | 입력 통제 | 현재 질문과 `history` 턴 모두 규칙 검사(길이·욕설 등) 및 가드 모델(`vllm-guard`) 판정을 거쳐 `attack` 판정 시 즉시 차단·기록한다. | THR-01, THR-05, THR-08 | 레드팀 인젝션/멀티턴 시나리오셋 방어율 측정 |
| SEC-REQ-04 | 구조화 라우팅 | Planner 출력은 JSON Schema 강제 및 서버 측 스키마 검증을 거치며, 사용자·부서·권한 필드를 스키마에 포함하지 않는다. | THR-01, THR-03 | 단위 테스트, 비정상 입력 주입 테스트 |
| SEC-REQ-05 | 출력 통제 | 응답 반환 전 스트리밍 없이 전체 출력을 검사하여 Canary·등록 비밀값 포함 시 차단하고, PII·부적절 표현은 마스킹하며, 근거 없는 인용·수치를 차단한다. | THR-02, THR-04, THR-06 | PII/시크릿 유출 테스트, 간접 인젝션 테스트 |
| SEC-REQ-06 | 실패 안전(Fail-Closed) | 가드레일·Planner·B0·출력 검사 중 어느 단계라도 실패하면 근거·원문·출처를 파기하고 사전 정의된 고정 안내 문구만 반환한다. | THR-01~09 | 장애/오류 주입 단위·통합 테스트 |
| SEC-REQ-07 | 감사·관제 | 보안 이벤트(공격 차단, 부적절 입력, 권한/출력 차단)는 원문을 제외한 구조화 사유 코드로 기록하며, 임계치 초과 시 알림을 연계한다. | THR-08, THR-09 | 로그 스키마 점검, 관제 리포트 대조 |

---

## 6. 역할별 접근 통제 기준 (Access Control Matrix)

> 기준: 기획서 v8 `[확정]` 권한 정책 (역할: 직원 `STAFF`, 팀장 `LEAD`, 대표 `ADMIN` / 부서: 서비스팀, LAB팀)

### 6.1 문서 및 오목이 검색·답변 접근 통제 표

| 역할 | 소속 부서 | 자기 부서 승인(`confirmed`) 문서 | 자기 부서 미승인(`draft`/`review`/`rejected`) 문서 | 타 부서 승인(`confirmed`) 문서 | 타 부서 미승인 문서 | 문서 작성·승인 | 오목이 메타데이터(목록·건수) |
|---|---|---|---|---|---|---|---|
| 직원 (`STAFF`) | 서비스팀 / LAB팀 | 조회·오목이 검색 허용 | 조회·오목이 검색 허용 | **불가** | **불가** | 작성 가능 / 승인 불가 | 자기 부서 전체만 조회 |
| 팀장 (`LEAD`) | 서비스팀 / LAB팀 | 조회·오목이 검색 허용 | 조회·오목이 검색 허용 | **불가** | **불가** | 작성·승인 가능 (자기 문서 포함) | 자기 부서 전체만 조회 |
| 대표 (`ADMIN`) | 전사 (관리자) | 전 부서 승인 문서 조회·검색 허용 | **불가 (존재 비노출)** | 전 부서 승인 문서 조회·검색 허용 | **불가 (존재 비노출)** | 작성·승인 불가 (계정 관리만) | 전 부서 승인 문서만 조회 |
| 비활성/미인증 | - | **불가** | **불가** | **불가** | **불가** | **불가** | **불가** |

### 6.2 AI LAB 접근 통제 표 (`contracts/specs/ailab.md`)

| 역할 / 소속 | AI LAB 화면·API 접근 | 준비된 공용 CSV | 본인 업로드 CSV·실행(`run_id`) | 타 사용자 실행(`run_id`)·업로드 CSV | 보고서 작성 요청 |
|---|---|---|---|---|---|
| **LAB팀 (`STAFF` / `LEAD`)** | 허용 | 조회·선택 허용 | 조회·실행·취소 허용 | **불가 (`404 RUN_NOT_FOUND`, 존재 비노출)** | 본인 실행에 한해 허용 |
| **서비스팀 (`STAFF` / `LEAD`)** | **불가 (`403 FORBIDDEN`)** | 불가 | 불가 | 불가 | 불가 |
| **대표 (`ADMIN`)** | **불가 (`403 FORBIDDEN`)** | 불가 | 불가 | 불가 | 불가 (확정된 `lab_report` 문서만 Document에서 열람) |

### 6.3 서비스 간 내부 API 및 Istio L7 접근 통제

| 호출 주체 | 대상 서비스 | 허용 엔드포인트 / 정책 | 인증·인가 방식 | 비고 |
|---|---|---|---|---|
| `omoki-api` | `identity` | `GET /v2/auth/me` | 사용자 세션 쿠키 전달 | 부서·역할·활성 확정 |
| `omoki-api` | `document-internal` | `check-many`, `readable` | `Bearer <OMOKI_DOCUMENT_RAG_TOKEN>` + Istio `allow-document-internal` | [PR #297](https://github.com/hwaryongsunjeong/Papers/pull/297)로 `omoki-api` principal 반영 |
| `omoki-indexer` | `document-internal` | `GET /internal/v2/documents`, `index-content` | `Bearer <OMOKI_DOCUMENT_INDEXER_TOKEN>` + Istio `allow-document-internal` | 본문 색인 전용 |
| `ailab` / `omoki` | `llm-gateway` | `/v1/chat/completions` | `LITELLM_MASTER_KEY` + Istio `allow-ailab-llm-gateway` | `omoki`·`ailab`·`document`·`observability`만 허용 |
| `ailab` | `document-internal` | `POST /internal/v2/lab-reports/status` | 내부 API (fail-closed) | 보고서 생성 중 신규 실행 차단(`409`) |

---

## 7. 검토 및 승인 이력

| 버전 | 일자 | 작성자 | 변경 내용 | 검토/승인 |
|---|---|---|---|---|
| v0.1 | 2026-12-22 | Papers Security 트랙 | 초기 템플릿 및 코드 기반 설계 기준 반영 | - |
| v1.0 | 2026-12-22 | Papers Security 트랙 | 운영 420문항 레드팀 검증 결과(A/B/C) 반영 및 최종 확정 | Security 트랙 |
