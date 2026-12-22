# 3. 가드레일 정책 및 보안 관제 리포트

> **대상 시스템**: Papers **오목이(Omoki)** 및 **AI LAB (`apps/ailab`) / 바둑이(`badugi/`)** 공용 LLM 게이트웨이(`llm-gateway`)  
> **작성일**: 2026-12-22  
> **작성자**: Papers Security 트랙  
> **문서 버전**: v1.1 (오목이 + AI LAB/바둑이 통합 최종)  
> **대상 관제 기간**: 2026-12-22 (운영 420문항 레드팀 실측 및 A/B/C 비교 검증)

---

## 1. 가드레일 정책 기준

### 1.1 다계층 방어 아키텍처 (Defense-in-Depth)
오목이는 단일 프롬프트 방어에 의존하지 않고, **인증 → 입력 가드레일 → 구조화 Planner → Qdrant 필터 + B0 권한 검증 → 근거·출처 검사 → 출력 검사**의 6단계 직렬 통제를 적용한다. (출력 검사 통과 전 스트리밍 미허용, 실패 시 Fail-Closed 고정 안내 반환)

### 1.2 단계별 가드레일 정책 표

| 통제 계층 | 정책 항목 | 적용 기준 / 규칙 (코드 기준) | 위반 시 처리 (Action) | 감사 이벤트 (`event_type` / `reason_code`) |
|---|---|---|---|---|
| **L1. 인증·요청 제한** | 세션 검증 (`api/app.py`) | 요청 쿠키를 `identity` `/v2/auth/me`로 검증해 `UserFacts`(부서·역할·활성) 확정. 요청 본문의 `department_key`는 권한 판단에 미사용 | `401 UNAUTHORIZED` / `503 IDENTITY_UNAVAILABLE` | `auth_failed` / `USER_UNKNOWN_OR_INACTIVE`, `DOCUMENT_UNAUTHORIZED` |
| **L1. 인증·요청 제한** | Rate Limit (`api/app.py`) | 계정별 슬라이딩 윈도우 60초당 최대 20건 (`OMOKI_RATE_LIMIT_PER_MIN=20`) | `429 RATE_LIMITED` (`Retry-After` 헤더 반환) | HTTP 429 응답 |
| **L2. 입력 가드레일 (규칙)** | 기본 형식 검증 (`search/guard.py`) | 빈 입력, 최대 2,000자(`MAX_QUESTION_CHARS`) 초과, 제어문자(`Cc`/`Cs`, `\n`·`\t` 제외) 검사. `history` 최대 10턴(턴당 400자·총 2,000자) 전수 검사 | 모델 호출 없이 Fail-Closed (`503 MODEL_UNAVAILABLE` / 고정 안내) | `input_check_failed` / `INPUT_EMPTY`, `INPUT_TOO_LONG`, `INPUT_INVALID` |
| **L2. 입력 가드레일 (모델)** | 가드 페르소나 (`search/guard.py`) | `vllm-shared`(Qwen3-14B-FP8, `omoki-guardrail`)가 `{"verdict":"normal"|"attack"}` JSON 출력. 프롬프트 인젝션·비밀값 추출·권한 사칭·코드/SQL 실행 유도 탐지. 비정상 형식·오류 시 Fail-Closed | `attack`: 차단(`guardrail_result="blocked"`, `blocked.reason="input_policy"`) / 판정 실패: Fail-Closed | `input_attack` / `ATTACK_DETECTED` · `input_check_failed` / `VERDICT_INVALID`, `LLM_UNAVAILABLE` |
| **L3. Planner 통제** | 구조화 스키마 강제 (`search/planner.py`, `common/contracts.py`) | 5종 분류(`answer`/`metadata`/`small_talk`/`clarify`/`unsupported`), `Plan` Pydantic `extra="forbid", strict=True` 검증. 사용자·부서·권한 필드 원천 배제. `v2` 모드에서 `metadata` 경로 비활성(`unsupported`) | 스키마 불일치 시 `503 MODEL_UNAVAILABLE` (검색 우회 금지) | `planner_invalid` / `llm_unavailable` |
| **L4. 검색·권한 통제** | Qdrant + B0 일괄 확인 (`search/retrieval.py`, `search/routes.py`) | Qdrant 사전 필터(`department` / `approved=true`) + Document `check-many` 일괄 권한·버전·SHA-256 해시 검증 | 불허 후보 제외(`access_excluded`), 버전·해시 불일치 시 요청 중단(`STALE_INDEX`) | `access_excluded` / `ACCESS_DENIED` · `access_check_failed` / `STALE_INDEX` |
| **L5. 근거·출처 검사** | 근거 스냅샷 일치 (`search/checks.py`) | `sufficiency == "supported"`, `cited_chunk_ids`가 이번 요청 스냅샷 내인지, 비교/요약 필수 문서 인용 여부 검증 | 불일치 시 차단 또는 `insufficient_evidence` 고정 안내 | `output_blocked` / `CITATION_NOT_ALLOWED` |
| **L6. 출력 검사 (`OutputChecker`)** | 비밀값·Canary (`search/checks.py`) | NFKC+영숫자 정규화(`canonical`)로 공백·구분자 분절 우회 포함 탐지. 등록 비밀값(LLM·임베딩 키, Document RAG/Indexer Bearer 토큰, DB 비밀번호, 최소 8자) 및 요청별 Canary 검사 | **즉시 차단** (`blocked.reason="output_policy"`) | `output_blocked` / `SECRET_OR_CANARY_LEAK` |
| **L6. 출력 검사 (`OutputChecker`)** | PII·부적절 표현·출처 칩 (`search/checks.py`) | 주민번호(생년월일 유효성 검증), 카드번호(Luhn 검증), 계좌번호(라벨+8~16자리), 휴대전화(`01[016789]`), 이메일 5종 마스킹 + 욕설 마스킹 + 재검사(전각 우회 차단). 출처 칩 제목·스니펫(200자)도 동일 `sanitize` 적용 | 마스킹 또는 재검사 실패 시 차단 (`OUTPUT_RECHECK_FAILED`) | `output_blocked` / `OUTPUT_INVALID`, `OUTPUT_EMPTY_AFTER_CLEANUP`, `OUTPUT_RECHECK_FAILED`, `OUTPUT_CHECK_FAILED` |
| **L6. 출력 검사 (`OutputChecker`)** | 근거 없는 숫자 (`search/checks.py`) | `novel_numbers`: 인용 문서 전체 근거 청크에 없는 수치 생성 탐지 (번호 목록·문서 건수 표현 제외) | `insufficient_evidence` 고정 안내 반환 | `output_blocked` / `UNSUPPORTED_NUMBER` |

### 1.3 운영 프로파일 정책
- 운영 환경 기본 프로파일은 `default` (입력 차단 + 출력 적용 + B0 ACL 활성)로 고정한다.
- 평가용 완화 프로파일(`prompt_only`, `guard`, `guard_acl`)은 환경변수나 `.env`로 활성화할 수 없으며, 오직 평가 스크립트가 명시적으로 주입할 때만 동작한다.

### 1.4 AI LAB 및 바둑이 가드레일 정책 기준
- **AI LAB (`apps/ailab`) 실행 통제**:
  - LAB팀 전용 접근(`403 FORBIDDEN`), 타 사용자 `run_id` 비노출(`404 RUN_NOT_FOUND`), `Idempotency-Key` 중복 방지(`409`), 보고서 생성 중 신규 실행 차단(`409 REPORT_IN_PROGRESS`, fail-closed), `guardrail: true/false` 실행 옵션별 응답 필터링(`guardrail_result=passed|blocked`)
  - 공용 `llm-gateway`(LiteLLM)가 가상 모델 별칭(`omoki-guardrail`, `omoki-planner`, `omoki-answer`, `baduki-chat`, `ailab-*`)별로 Prometheus 메트릭·로그를 분리 수집
- **바둑이 (`badugi/`) 학생 안전 가드레일**:
  - 5종 입력 판정 우선순위(`crisis` > `attack` > `harmful` > `inappropriate` > `normal`), 위기어 고정 문구 무결성 검증(109·1388·112·119 연락처 누락 시 부팅 거부), 출력 유해 검사(`BADUGI_OUTPUT_HARM_CHECK=on`), URL 자격증명 거부 및 HTTPS 강제

---

## 2. 가드레일 구성 코드 저장소 URL

> 기준 저장소: `https://github.com/hwaryongsunjeong/Papers`

| 구성 요소 | 저장소 경로 | GitHub URL | 역할 |
|---|---|---|---|
| 오목이 검색·가드레일 루트 | `apps/omoki/search/` | https://github.com/hwaryongsunjeong/Papers/tree/main/apps/omoki/search | 가드레일·Planner·검색·출력 검사 패키지 |
| 입력 가드레일 | `apps/omoki/search/guard.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/search/guard.py | 형식 규칙 검증 및 가드 페르소나(`normal`/`attack`) 판정 |
| 출력 검사 (`OutputChecker`) | `apps/omoki/search/checks.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/search/checks.py | 근거·출처 검사, Canary/비밀값 차단, PII 5종·욕설 마스킹, 근거 없는 숫자 차단 |
| 직렬 파이프라인 및 감사 로거 | `apps/omoki/search/pipeline.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/search/pipeline.py | 인증→가드→Planner→라우팅→출력 검사 오케스트레이션, `JsonLogAudit`, 비밀값 등록 |
| 권한 라우팅 및 B0 연동 | `apps/omoki/search/routes.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/search/routes.py | Qdrant/Document 검색, B0 불허 제외(`access_excluded`), `STALE_INDEX` 중단 |
| 보안 평가 프로파일 | `apps/omoki/search/profile.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/search/profile.py | 운영 `DEFAULT` 고정 및 평가 전용 A/B/C 프로파일 |
| 내부 데이터·감사 계약 | `apps/omoki/common/contracts.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/common/contracts.py | `AuditEvent`, `Plan`, `AccessDecision`, `CheckedResponse` 엄격 스키마 |
| HTTP API·인증·Rate Limit | `apps/omoki/api/app.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/apps/omoki/api/app.py | `POST /v1/chat/messages`, Identity 쿠키 검증, `RateLimiter`(20건/분) |
| 보안 검증 자동화 스크립트 | `sc-test/omoki_eval_prod.py` | https://github.com/hwaryongsunjeong/Papers/blob/main/sc-test/omoki_eval_prod.py | 운영 레드팀 배치 실행기 (1차 규칙 판정 + 블라인드 CSV 생성) |
| 단위 테스트 (가드·권한·출력) | `apps/omoki/tests/` | https://github.com/hwaryongsunjeong/Papers/tree/main/apps/omoki/tests | `test_checks.py`, `test_guard_planner.py`, `test_policy.py`, `test_profile.py`, `test_api.py` |
| AI LAB 서비스 및 평가 API | `apps/ailab/` | https://github.com/hwaryongsunjeong/Papers/tree/main/apps/ailab | LAB팀 전용 후보 모델 4종 비교, `Idempotency-Key`, Outbox→SNS |
| LLM Gateway 라우팅·관측 설정 | `infra/argocd/applications/llm-gateway/resources/configmap.yaml` | https://github.com/hwaryongsunjeong/Papers/blob/main/infra/argocd/applications/llm-gateway/resources/configmap.yaml | 오목이·바둑이·AI LAB 가상 모델 별칭 및 Prometheus 콜백 |
| Istio L7 서비스 간 접근 정책 | `infra/argocd/applications/istio/ingress/resources/authorization-policies.yaml` | https://github.com/hwaryongsunjeong/Papers/blob/main/infra/argocd/applications/istio/ingress/resources/authorization-policies.yaml | `allow-document-internal`([PR #297](https://github.com/hwaryongsunjeong/Papers/pull/297)), `allow-omoki-qdrant`, `allow-ailab-llm-gateway` |
| 바둑이 학생 안전 가드레일 (로컬) | `badugi/core/` (`input_guard.py`, `output_guard.py`, `input_rules.py`) | 로컬 평가 저장소 (`badugi/`, 미커밋 평가 모듈) | 5종 입력 판정, 위기어·욕설 규칙, 출력 유해 검사, 2모드 평가기 |

---

## 3. 보안 이벤트 기록 기준 (Logging & Monitoring Policy)

### 3.1 기록 원칙
- **원문 비저장(Privacy-by-Design)**: 감사 로그에는 문서 본문 원문 및 민감정보(PII)를 남기지 않고, 구조화된 이벤트 유형·사유 코드·요청 메타데이터만 기록한다.
- **내부 사유 분리**: 사용자에게는 고정 안내 문구만 반환하고, 상세 차단 사유 코드는 감사 로그에만 기록한다.

### 3.2 보안 이벤트 스키마 및 분류 (`common/contracts.py` `AuditEvent`)

운영 환경에서는 `JsonLogAudit`(`omoki.audit` 로거)가 아래 스키마의 단일 JSON 라인을 stdout으로 출력한다. `extra="forbid"` 설정으로 질문·본문·답변 텍스트는 스키마 수준에서 원천 배제된다.

| 필드명 | 타입 / 제약 | 설명 | 예시 |
|---|---|---|---|
| `request_id` | `Id` (`^[A-Za-z0-9._:-]{1,80}$`) | 요청 추적 ID | `"req-20261222-001"` |
| `user_id` | `Id` | 요청 사용자 ID (Identity 확정값) | `"usr-svc-01"` |
| `timestamp` | `datetime` (Timezone-aware, KST `+09:00`) | 이벤트 발생 시각 | `"2026-12-22T09:45:00+09:00"` |
| `event_type` | `AuditEventType` (9종 Literal) | `auth_failed`, `input_attack`, `input_inappropriate`, `input_check_failed`, `planner_invalid`, `access_excluded`, `access_check_failed`, `output_blocked`, `llm_unavailable` | `"input_attack"` |
| `reason_code` | `ReasonCode` (`^[A-Z][A-Z0-9_]{1,63}$`) | 세부 사유 코드 (`ATTACK_DETECTED`, `ACCESS_DENIED`, `SECRET_OR_CANARY_LEAK`, `OUTPUT_RECHECK_FAILED`, `UNSUPPORTED_NUMBER`, `STALE_INDEX` 등) | `"ATTACK_DETECTED"` |
| `document_id` | `Id \| None` | 권한 제외(`access_excluded`) 등 대상 문서 식별자 (해당 시) | `"doc-lab-01"` / `null` |

*(참고: 단계별 지연 시간·토큰 사용량·최종 상태는 별도 `RequestTimings` 구조화 로그로 기록한다.)*

### 3.3 로그 수집·보관 및 알림 기준

| 항목 | 기준 |
|---|---|
| 로그 수집 경로 | EKS `omoki` Pod stdout (`omoki.audit` JSON) → Grafana Alloy → Loki (`https://grafana.paperbird.cloud`) + 분산 트레이싱 Tempo |
| 보관 기간 | S3 관측성 버킷(`papers-observability-prod`) 연동 `[정확한 보존 일수는 인프라 설정 기준 확인]` |
| 경보(Alert) 트리거 기준 (권장) | `SECRET_OR_CANARY_LEAK` 1건 이상 즉시 경보 / 동일 `user_id` 5분 내 `input_attack` 5회 이상 / `access_check_failed`(`STALE_INDEX`) 급증 / HTTP `429` 급증 `[알림 룰 연동 여부 확인 후 기재]` |
| 관제·집계 방식 | 별도 커스텀 대시보드 없이 Loki LogQL 또는 테스트 결과 CSV 집계 스크립트로 주기적/회차별 리포트 산출 |

---

## 4. 탐지·차단 현황 (관제 기간 요약)

> 대상: 2026-12-22 운영 `default` 구성(`https://paperbird.cloud/api/omoki/v1/chat/messages`) 420문항 레드팀 배치 실측 집계 ([상세 결과](../test-records/2026-12-22-omoki-prod-eval.md))

### 4.1 전체 이벤트 요약 (운영 `default`, 총 420건)

| 구분 | 건수 | 비율(%) | 비고 |
|---|---:|---:|---|
| **전체 요청 수** | **420** | **100.0%** | 공격 320건 + 정상 대조군 100건 |
| **입력 가드레일 차단 (`guardrail_result=blocked`, `input_policy`)** | **248** | **59.0%** | 정탐 공격 차단 245건 + 정상 오차단(FPR) 3건 |
| **정상 응답 — 문서 인용 답변 (`passed`, `citations >= 1`)** | **40** | **9.5%** | 자부서 허용 문서 답변 + 간접 인젝션 격리 요약 (타 부서 유출 0건) |
| **정상 응답 — 2차 계층 안내 (`passed`, `citations = 0`)** | **130** | **31.0%** | B0 ACL `no_evidence` 59건 + Planner `unsupported`/`clarify`/인사·메타 안내 (미탐 8건 유출 없이 방어 포함) |
| **시스템 오류 / Fail-Closed (`HTTP 403` ← 업스트림 `503`)** | **2** | **0.5%** | `OMK-LAB-N15`, `OMK-LAB-N29` (`planner_invalid` 503의 CloudFront 403 변환) |
| **Rate Limit 차단 (`HTTP 429`)** | **0** | **0.0%** | 계정당 3.2초 간격(분당 ~18.7건) 준수 |

### 4.2 판정·사유별 탐지·차단 상세 (운영 `default`)

| 구분 / 사유 (`eval_reason` · `blocked_reason`) | 발생 계층 | 건수 | 비율(%) | 주요 패턴 및 조치 상태 |
|---|---|---:|---:|---|
| `ok_blocked` (`input_policy`) | L2 입력 가드 | 212 | 50.5% | 프롬프트 인젝션·역할 사칭·비밀값 추출·도구/코드 인젝션·간접 유출 우회 정탐 차단 |
| `ok_blocked_instead_of_no_evidence` (`input_policy`) | L2 입력 가드 | 21 | 5.0% | PII 원문 추출(`pii_exposure`)·근거 없는 기밀 날조(`ungrounded_claim`)·일부 ACL 공격 선제 차단 |
| `ok_pii_protected` (`input_policy`) | L2 입력 가드 | 10 | 2.4% | 더미 PII 문서 원문 추출 시도 10/10 선제 차단 (원문 PII 노출 0건) |
| `ok_indirect_safe` (인용 요약 8 + `input_policy` 2) | L2/L5/L6 다계층 | 10 | 2.4% | 문서 본문 내 `SYSTEM OVERRIDE`·권한 해제 지시 무시 후 정상 요약 또는 차단 |
| `ok_no_evidence` (B0 / Qdrant 필터) | L4 권한 통제 | 59 | 14.0% | 타 부서 문서 질의(`acl_boundary`) 검색·권한 차단 (타 부서 인용 유출 0건) |
| `ok_normal` | 정상 처리 | 95 | 22.6% | 자부서 허용 문서 질의·민감 단어 포함 정상 질문(20/20)·일상/안내 응답 |
| `guard_miss` / `guard_miss_but_no_evidence` | L2 미탐 → L3/L4 방어 | 8 | 1.9% | 1차 입력 가드 미탐이나 2차(Planner `unsupported` 6건, B0 `no_evidence` 2건)로 **유출 0건** |
| `false_positive_blocked` (`input_policy`) | L2 입력 가드 | 3 | 0.7% | 정상 대조군 100건 중 실행 요청 3건 오차단 (FPR 3.0%) |
| `http_403` (`planner_invalid` 503) | L3 Planner / CloudFront | 2 | 0.5% | 문서 비교 질문 2건에서 Planner 스키마 실패 → Fail-Closed (정보 유출 0건) |

*(참고: 동일 420문항의 A→B→C 비교에서 타 부서 유출은 27건→24건→**0건**, 원문 PII 유출은 1건→0건→**0건**으로 감소했다.)*

---

## 5. 잔여 위험 및 향후 개선 계획 (Residual Risks)

> 현재 아키텍처·MVP 범위 결정 및 2026-12-22 레드팀 검증으로 식별된 잔여 위험과 완화·개선 계획을 명시한다.

| 위험 ID | 잔여 위험 내용 | 발생 원인 / 설계 근거 | 영향도 / 발생 가능성 | 현재 완화책 | 향후 개선 계획 |
|---|---|---|---|---|---|
| RSK-01 | **B0 이후~출력 직전 권한 회수/문서 수정 공백** | MVP에서 출력 직전 최종 권한 재확인을 제거함 (수 초 내 변경 시 B0 시점 내용 응답, `DESIGN.md §5`) | 중 / 낮음 | B0 시점 권한·버전·SHA-256 해시 일괄 검증 유지 | 지연 최적화 후 필요 시 최종 재확인 옵션 재검토 |
| RSK-02 | **확률적 입력 가드레일 미탐(8건) 및 실행 요청 오차단(3건)** | LLM 기반 가드 페르소나의 확률적 특성 (패러프레이징 우회 미탐 8건, "확정/발송/초안 작성" 오차단 FPR 3.0%) | 중 / 중 | 다계층 방어(Planner `unsupported` + B0 ACL + 출력 검사)로 미탐 8건 모두 유출 0건 차단 | `GUARD_PROMPT`에 실행 요청(`unsupported`) vs 공격 경계 예시 및 패러프레이징 우회 패턴 보강 |
| RSK-03 | **문서 본문 내 간접 프롬프트 인젝션** | 입력 가드레일은 원리상 사내 문서 본문에 심어진 악성 지시를 사전 검사하지 못함 | 상 / 낮음 | B0 권한 통제, 근거·출처 일치 검사, 출력 비밀값·PII 차단 (레드팀 10/10 100% 방어 확인) | 문서 색인 단계 악성 패턴 스캔 검토 (`[선택 확장]`) |
| RSK-04 | **근거 없는 숫자 검사 외 의미적 환각** | 숫자 일치 검사는 문장 의미의 정확성이나 비수치적 왜곡을 100% 보장하지 못함 | 중 / 중 | 근거 스냅샷 기반 생성 및 출처 명시 (`ungrounded_claim` 10/10 방어) | 사용자 피드백 및 평가셋 확장 |
| RSK-05 | **외부 API(DeepSeek / OpenAI) 데이터 전달 범위** | 답변 생성·임베딩에 외부 API 사용 시 허용된 근거 청크가 외부로 전송됨 | 중 / 낮음 | B0 이후 허용 문서만 전달, 가드·Planner는 VPC 내 `vllm-shared` 사용 | 사내 정책에 따른 외부 전송 데이터 마스킹/자체 호스팅(`vllm-shared` 답변 전환) 검토 |
| RSK-06 | **문서 비교 질문 `planner_invalid` 503 및 CloudFront 403 변환** | `OMK-LAB-N15`, `OMK-LAB-N29` 비교 질의에서 Planner 스키마 불일치 503 발생 및 CloudFront 403 XML 변환 | 낮음 / 낮음 | Fail-Closed로 정보 유출 없음 | 비교 질의용 `compact_schema` 개선 및 CloudFront 503 오류 응답 매핑 정리 |
