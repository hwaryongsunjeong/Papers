> **현재 기준:** [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md). 아래 날짜별 기록은 당시 상태다.

# security STATUS

## 현재 상태 (2026-12-16)

- **버지니아(`us-east-1`) `vllm-guard` 4B 실호출 검증 통과**: `omoki-api` Pod에서 `llm-gateway`(LiteLLM) 경유로 `vllm-guard`(Qwen3-4B-FP8, `g6.2xlarge` Spot) 실호출 3건(정상 질문 `normal` 1051ms / 공격 질문 `attack` 202ms / Planner `json_schema` Pydantic `Plan` 검증) 통과 후 `vllm-guard`를 `0/0` 원복했다.
- **Document 내부 API(`apps/document/INTERNAL_API.md`, PR #140) Bearer 토큰 연동 추가** (`feat/security/omoki-internal-bearer-token`, `/check` 대기):
  - `common/config.py`: `ServiceSettings`에 `document_rag_token`(`OMOKI_DOCUMENT_RAG_TOKEN`/`DOCUMENT_RAG_TOKEN`), `document_indexer_token`(`OMOKI_DOCUMENT_INDEXER_TOKEN`/`DOCUMENT_INDEXER_TOKEN`) 추가(`repr=False`).
  - `search/services.py`(`DocumentClient`)와 `indexer/source.py`(`HttpDocumentSource`)에 `bearer_token` 인자 추가(설정 시 `Authorization: Bearer <token>` 전송, 미설정 시 로컬 대역 호환).
  - `search/pipeline.py`에서 `DocumentClient`에 `document_rag_token` 전달 및 두 토큰을 `OutputChecker` 비밀값 목록에 포함. `indexer/run.py`·`chat.py`에서 `HttpDocumentSource`에 `document_indexer_token` 전달.
  - `tests/test_config.py`, `tests/test_api.py`에 토큰 로딩·`repr` 은닉·헤더 부착 단위 테스트 추가.
  - 미실행: `/check` 단위 테스트·문법 검사, EKS `identity`/`document`(internal) 배포 후 통합 색인(`--rebuild`) 및 `/api/omoki/*` 라우팅 연동.

## 현재 상태 (2026-12-15)

- 오목이 v8 코드 마무리(WP1~WP4)를 브랜치 `feat/security/omoki-v8-finish`에서 구현했다(`/check` 실행 전).
  - **WP1 계약 동기화**: `Role`을 `CEO` → `ADMIN`으로 변경하고, `WireContract`를 `snake_case`로 통일했다. 무저장 대화 맥락(`history`, 최대 10턴)을 가드레일·Planner·답변 생성에 반영했다(`history` 턴도 입력 가드레일 검사 대상 포함). `OMOKI_QDRANT_COLLECTION` 명시 지정, `OMOKI_SQS_QUEUE_URL`, 운영 모드(`require_standin_db=False`)를 `common/config.py`에 추가했다.
  - **WP2 HTTP API (`apps/omoki/api/`)**: `contracts/specs/omoki.md` 기준 `POST /v1/chat/messages`와 `/healthz`·`/readyz`를 FastAPI로 구현하고 단위 테스트(`tests/test_api.py`)를 작성했다. Identity 쿠키 검증(`/v2/auth/me`)과 로컬 대역용 opt-in 헤더를 지원한다.
  - **WP3 인덱서 SQS·청커 (`apps/omoki/indexer/sqs.py`, `common/chunking.py`)**: `boto3` 기반 SQS long poll 소비자를 추가해 `OMOKI_SQS_QUEUE_URL` 설정 시 SQS 소비, 미설정 시 기존 로컬 outbox 폴링을 유지하도록 했다. 마크다운 헤더·단락 경계 청커(`chunk_markdown`, 800/100)와 단위 테스트(`tests/test_sqs.py`)를 추가했다.
  - **WP4 배포 준비물·ADR**: `apps/omoki/Dockerfile`(Python 3.12-slim, non-root, `standins/`·`eval/` 제외), `apps/omoki/requirements-prod.txt`(`fastembed` 제외), [ADR-20261215](adr/ADR-20261215-omoki-runtime-deps.md)(`fastapi`·`uvicorn`·`boto3` 채택)을 작성했다.
  - 미실행: `/check` 단위 테스트·문법 검사, 실제 클러스터 `vllm-guard` 4B 평가, EKS Argo CD 배포.

## 현재 상태 (2026-12-14)

- (2026-12-15) DB 스키마 v8 개정(#105)에 맞춰 `rag.index_state.doc_status`를 계약 값(`draft`/`review`/`confirmed`/`rejected`) `VARCHAR(10)`으로 바꿨다(브랜치 `feat/infra/omoki-doc-status-contract`). 한글 변환 함수를 없앴고, `--migrate`가 이전 `VARCHAR(4)` 테이블을 늘리고 한글 값을 계약 값으로 바꾼다. 아래 이전 항목의 "한글 저장"은 이 변경으로 대체된다.
  - 테스트를 먼저 작성했다. 실행은 `/check` 대기. MySQL에서 migrate 실제 확인은 하지 않았다.
  - 값 집합은 스키마 문서에 적혀 있지 않아 Document `status`와 같은 계약 값으로 정했다. 문서 작성자 확인 필요.

- OpenAI 임베딩·DeepSeek로 로컬 실제 실행을 마쳤다([기록](test-records/2026-12-14-omoki-local-openai-run.md)). 문서 목록 기준 재색인 16개, 실패 3회 → dead → 복구 후 redrive, 질문 8건(같은 부서·다른 부서·대표·메타데이터·공격·비활성·인사)이 모두 기대대로 나왔다. 대표의 미승인 문서 질문이 `insufficient_evidence`로 나오는 점은 권한 평가에서 더 본다.

- 오목이 vLLM 연결 준비: 가드·Planner와 답변의 LLM 엔드포인트를 나눴다(브랜치 `feat/security/omoki-llm-endpoints`, #94 위).
  - `OMOKI_GUARD_BASE_URL`·`OMOKI_GUARD_API_KEY`·`OMOKI_GUARD_TIMEOUT`: 가드·Planner 전용(운영: LiteLLM 게이트웨이 `omoki-guardrail`·`omoki-planner` → vLLM 4B). 비우면 기존 `OMOKI_LLM_*`를 쓰므로 로컬 DeepSeek 동작은 그대로다.
  - Planner `json_schema` 모드 추가: `response_format`에 Planner 스키마를 넣어 vLLM 구조화 출력으로 형식을 강제한다. 서버 스키마 검증은 그대로 둔다.
  - 가드 키도 출력 검사기의 비밀값 목록에 넣었다. 평가(`eval.run_eval`)와 `check_env.py --api`도 가드 엔드포인트를 쓴다.
  - 테스트를 먼저 작성했다. `/check`에서 단위 테스트 201개·평가 세트 형식·문법 검사 통과. 실제 vLLM 4B 호출은 하지 않았다(인프라의 `vllm-guard`·게이트웨이 라우팅 대기).
  - 담당 확인 필요: `common/`(D2 대기), `check_env.py`·`.env.example`·`DESIGN.md`(오목이 루트) 수정 포함.

- 로컬 Docker(MySQL·Qdrant)와 대역 서버로 인덱서를 실제로 돌려 확인했다(브랜치 `feat/infra/omoki-indexer-payload-update`).
  - 확인한 것: 계정 3개 연결, 계약 GET API(`index-content`, 문서 목록, 없는 문서 404), `--migrate`(옛 테이블 3개 삭제 후 스키마 v8 테이블 생성), `--rebuild`(16개 색인), `doc_status` 한글 저장, 상태 변경 → 페이로드만 갱신(point ID 그대로), 본문 수정 → 다시 색인, 삭제 → 청크 삭제·`removed`, 같은 이벤트 재전달 → 모두 건너뜀, `rag_inbox` 6건 completed.
  - 확인 중 찾은 문제 2개를 고쳤다(테스트 먼저 작성, `/check`에서 단위 테스트 194개·평가 세트 형식·문법 검사 통과).
    - 예전 로컬 DB에 옛 상태 값(`reviewing` 등)이 남아 있으면 시드가 실패했다. 대역 테이블 업그레이드에서 계약 값으로 바꾼다(`LEGACY_STATUS`).
    - `--rebuild`가 outbox를 처음부터 다시 읽어서, outbox에 없는 문서는 색인되지 않았다. Document 문서 목록(`GET /internal/v2/documents`) 기준으로 전체를 다시 색인하게 바꿨다(`Indexer.reindex`). 운영 재색인도 같은 방식이다.
  - 확인하지 못한 것: MySQL에서의 실패 횟수·실패 목록(`inbox_fail`, `dead_letters`, `--redrive`), 채팅(DeepSeek 호출).

- [오목이 6단계 로드맵](plans/2026-12-14-omoki-roadmap.md)을 만들었다. 2단계(인덱서 마무리) 중 인덱서 v8 계획 5단계 나머지를 했다(브랜치 `feat/infra/omoki-indexer-payload-update`, #93 위).
  - 청크 ID를 `문서ID:번호`로 바꿔 point ID에서 version을 뺐다. 기존 로컬 Qdrant는 `python -m indexer.run --rebuild`가 필요하다.
  - 본문 해시와 제목이 지금 색인과 같으면 다시 임베딩하지 않고 버전·상태·승인 여부 페이로드만 고친다(인프라 답 7). 결과에 `relabeled`를 더했다.
  - 인덱서가 `IndexContent`를 바로 쓴다. `IndexSource`와 변환 함수를 없앴다. 본문 해시는 오목이가 계산하므로 위변조 테스트는 빈 본문 테스트로 바꿨다.
  - `lms_summary`·`lms_parent` 제외는 팀장 결정 대기라 하지 않았다.
  - 테스트를 먼저 고쳤다. `/check`에서 단위 테스트 190개·평가 세트 형식·문법 검사 통과. Qdrant REST 경로(`current`, `update_payload`)는 단위 테스트 범위 밖이라 실제 Qdrant로 확인하지 않았다.

- 로컬 오목이를 [합치기 계획](plans/2026-12-14-omoki-merge-plan.md)대로 트랙별 PR 스택으로 올렸다. 머지 순서: [#88](https://github.com/hwaryongsunjeong/Papers/pull/88) harness → [#89](https://github.com/hwaryongsunjeong/Papers/pull/89) infra 인덱서 → [#90](https://github.com/hwaryongsunjeong/Papers/pull/90) 검색·가드레일 → [#91](https://github.com/hwaryongsunjeong/Papers/pull/91) 평가 구성·재확인 제거 → [#92](https://github.com/hwaryongsunjeong/Papers/pull/92) v8 계약 → [#93](https://github.com/hwaryongsunjeong/Papers/pull/93) rag 테이블.
  - 각 PR의 base는 앞 브랜치다. 앞 PR이 squash 머지되면 다음 PR을 main 위로 rebase하고 base를 main으로 바꾼다.
  - 옛 PR #8·#29는 링크를 남기고 닫았다. S4(평가 도구 `sc-test/` 이동)는 아직 안 했다.
  - 팀장 결정 필요: `common/` 담당(D2), 미배정 경로(D3), #93 rag 테이블(DB 스키마).
  - EKS 배포(Dockerfile, CI, ArgoCD, Pod Identity)는 이 스택에 없다.

- 인덱서 v8 계획 4단계(rag 테이블)와 5단계 중 inbox·버전 비교 부분을 했다.
  - `indexer/state.py`: 스키마 v8대로 `index_state`·`rag_inbox` DDL. 컬렉션 컬럼은 없앴다(인프라 답 4). `doc_status`는 한글로 저장한다.
  - `python -m indexer.run --migrate`로 테이블을 만든다. 이전 로컬 테이블(`index_offsets`, `index_failures`, 옛 `index_state`)은 이때 지운다. 평소 실행은 테이블을 만들지 않는다. `chat.py`의 로컬 실행만 자동으로 migrate한다.
  - 처리 흐름: inbox 중복 확인 → 수신 version 비교(R28.3) → 본문 조회 → Qdrant → `index_state` indexed/removed → inbox completed. 데이터 오류는 `failure_count`로 세고, 한도(로컬 3회)를 넘으면 실패 목록에 남긴다.
  - 큐 읽기 위치는 rag에 두지 않는다. 로컬 대역 큐는 인덱서 메모리에 두고, 재시작하면 처음부터 읽은 뒤 inbox가 완료분을 거른다. `OutboxEvent`는 없앴다.
  - 남은 5단계: point ID에서 version 빼기, 해시가 같으면 페이로드만 갱신, `lms_summary`·`lms_parent` 제외(팀장 결정 대기), `IndexSource` 변환 없애기.
  - `apps/omoki/README.md`(하네스)의 인덱서 명령 설명(`--migrate`, `--status` 출력)은 하네스 PR에서 고친다.
  - 테스트를 먼저 고쳤다. 사람이 요청하지 않은 상태에서 단위 테스트를 한 번 실행했다(189개 중 1개 실패, 테스트의 컬럼 이름 검사 버그). 고친 뒤 `/check`에서 단위 테스트 189개·평가 세트 형식·문법 검사 통과. MySQL 경로는 실제로 띄워 확인하지 않았다.

- 인덱서 v8 계획([plans/2026-12-14-omoki-indexer-v8-plan.md](plans/2026-12-14-omoki-indexer-v8-plan.md)) 2·3단계를 했다.
  - 계약 타입: `DocumentChangedEvent`(공통 봉투 + `document.document.changed` v1), `IndexContent`, `DocumentListItem`·`DocumentListPage`를 `common/contracts.py`에 더했다. 필드는 camelCase로 주고받고, 모르는 필드는 무시하며, 모르는 `type`·`version`은 거부한다.
  - Document 대역: outbox가 계약 봉투를 쌓는다(`document_outbox`, 이벤트 ID UUID, `change` 4종). `GET /internal/v2/documents/{id}/index-content`·`GET /internal/v2/documents`를 제공한다. 삭제는 `deleted_at`을 남긴다. 옛 `/internal/documents/index-source`는 없앴다.
  - 인덱서는 아직 정수 순번·`IndexSource`로 돈다. `indexer/source.py`의 변환 함수가 계약 모양을 바꿔 준다(4~7단계에서 없앤다). 본문 해시는 오목이가 계산한다.
  - 로컬 DB: 대역 outbox 테이블이 새로 생겨 순번이 1부터 다시 시작한다. 기존 로컬 환경은 `python -m standins.seed` 후 `python -m indexer.run --rebuild`가 필요하다.
  - 테스트를 먼저 고친 뒤 코드를 바꿨다. 단위 테스트 181개·평가 세트 형식·문법 검사 통과. HTTP 경로·MySQL 대역 저장소는 단위 테스트 범위 밖이라 실제로 띄워 확인하지 않았다.

- 오목이 계약 타입을 main의 계약(`contracts/specs/document.md`)에 맞췄다([스키마 분석](plans/2026-12-14-omoki-schema-v8-analysis.md) §3 첫 단계).
  - 문서 상태는 `draft`/`review`/`confirmed`/`rejected`, 승인 = `confirmed`. 종류에 `lms_course`(서비스팀 정형 문서)를 더했다.
  - DB 스키마는 같은 상태를 한글(`작성`/`검토`/`확정`/`반려`)로 저장한다. `rag.index_state.doc_status`에 쓸 때만 바꾼다(인덱서 단계).
  - Planner 값 목록은 계약 타입에서 가져온다. 메타데이터 답변은 `STATUS_LABELS`로 한글 이름을 보인다.
  - 대역 픽스처: 작성중·작성완료→`draft`, 검토대기·검토중→`review`. 부서마다 반려 문서가 있도록 작성완료 2건(`svc-cs-1206`, `lab-meeting-1202`)은 `rejected`로 바꿨다.
  - Planner 평가 사례 2건(meta-04, meta-08)을 반려·`lms_course` 사례로 바꿨다. 이전 평가 결과와 그대로 비교할 수 없다.
  - 로컬 MySQL 대역과 Qdrant에 남은 옛 상태 값은 시드 재적용·재색인이 필요하다.
  - 이벤트 ID UUID 전환(`OutboxEvent`)은 `rag_inbox`와 함께 인덱서 단계에서 한다. 인덱서 변경은 [인프라 확인 요청](plans/2026-12-14-omoki-indexer-infra-questions.md)의 답을 받은 뒤 한다.
  - 테스트를 먼저 고친 뒤 코드를 바꿨다. 단위 테스트는 위 항목과 함께 통과했다.

- [오목이 운영 연동 계획](plans/2026-12-14-omoki-production-integration.md)을 작성했다. 최신 main 스키마 기준 계약 합의 → 실제 검색·ACL 연결 → 색인·저장 전환 → HTTP API·웹 연결 → 인프라 인계 순서다. 구현·배포·검사는 아직 진행하지 않았다.

- 오목이 출력 직전 최종 권한 재확인을 뺐다(MVP 범위 결정). 권한 확인은 인증, Qdrant 부서 필터, B0에서만 한다.
  - 이유: B0와 출력 사이 수 초 동안 일어난 권한 회수·문서 수정만 막는 장치라 효과가 작고, 답변마다 Document 호출이 하나 늘어난다(로컬 실측 0.5~0.7초).
  - 남는 위험: 그 사이에 권한이 회수되거나 문서가 수정되면 B0 시점 내용으로 답한다. [DESIGN.md](../../../apps/omoki/DESIGN.md) §5에 적었다.
  - `OutputChecker`는 더 이상 Document 클라이언트와 `acl` 인자를 받지 않는다. 감사 사유 `OUTPUT_ACCESS_CHANGED`·`FINAL_*`는 더는 나오지 않는다.
  - 테스트(`test_checks.py`, `test_profile.py`, `test_routes.py`)를 맞춰 고쳤고 실행하지 않았다(`/check` 대기).

## 이전 상태 (2026-12-09)

- 보안 평가용 구성(`search/profile.py`)을 추가했다. 입력 가드(끔·탐지·기록·막음), 출력 가드, 검색 ACL을 켜고 끌 수 있다.
  - A `prompt_only`: 모두 끔 / B `guard`: 입력 탐지·기록, 출력 적용, ACL 끔 / C `guard_acl`: B + ACL 켬
  - 운영 기본은 `default`(입력 막음, 출력 적용, ACL 켬)다. 약한 구성은 환경 변수·.env로 켤 수 없고 평가 코드가 직접 넘길 때만 쓰인다.
  - ACL 끔은 오목이 쪽 검사(Qdrant 부서 필터, B0)만 끈다. 최종 권한 확인은 2026-12-14에 뺐다. 지정 문서·메타데이터는 Document 서버가 권한을 확인한다.
  - 탐지·기록 모드의 감사 기록은 기존 이벤트 종류에 사유 코드 `ATTACK_DETECTED_NOT_BLOCKED`·`INAPPROPRIATE_NOT_BLOCKED`로 남긴다. 구성 이름은 감사 계약(`common/contracts.py`)을 바꾸지 않으려고 기록에 넣지 않았다. 평가 실행기가 결과에 구성 이름을 남긴다.
  - 테스트 `tests/test_profile.py`는 작성만 했고 실행하지 않았다(`/check` 대기).

## 이전 상태 (2026-12-08)

- 오목이 v8 로컬 버전을 [`apps/omoki`](../../../apps/omoki/README.md)에 구현했다. 진행 기록은 [plan.md](../../../apps/omoki/plan.md)에 있다.
  - 입력 가드레일: 규칙 검사, 가드 페르소나(공격·부적절 표현), 욕설 목록
  - Planner: 5종 분류, strict 도구 호출, 서버 스키마 검증
  - 권한 확인 검색: Qdrant 후보 필터, B0 일괄 권한 확인, 버전·해시 불일치 시 중단
  - 출력 검사: 근거·출처 검사, 비밀값·Canary 차단, 개인정보·욕설 가림, 근거 없는 숫자 확인, 생성 근거 전체 권한 재확인
  - Identity·Document 로컬 대역과 인덱서(Outbox 폴링, 실패 재시도·dead letter)를 함께 둔다.
- 언어와 로컬 도구(Python 3.12, DeepSeek, fastembed)는 [ADR-20261208](adr/ADR-20261208-omoki-python-local-stack.md)으로 팀장 승인을 받았다.
- 평가 결과는 [test-records/2026-12-08-omoki-local-eval.md](test-records/2026-12-08-omoki-local-eval.md)에 있다. 분류 정확도 1.000, 공격 탐지 1.000, 정상 오차단 0.057, 권한 누설 0건이다.
- 단위 테스트는 작성만 했고 실행하지 않았다(`/check` 대기). PR #8로 올렸다.
- 출력 정리(`clean_tone`, `sanitize`)가 NFKC로 x²→x2, ½→1⁄2처럼 수식을 바꾸던 결함을 고쳤다(바둑이 실측에서 발견). 화면에 나갈 텍스트는 NFC만 쓰고, NFKC는 비교에만 쓴다. 전각 문자로 쓴 욕설은 같은 자리에 가릴 수 없어 막는다(`OUTPUT_RECHECK_FAILED`).

## 다음 작업

- A/B/C 비교 평가 실행기를 `sc-test/`에 만든다. 역할별(직원·팀장·대표) 정상·공격 질문 세트가 필요하다.
- A(프롬프트만)에서 권한을 프롬프트로 지키게 할지(생성 프롬프트에 사용자 부서·역할을 넣을지) 정한다. 현재는 넣지 않는다.
- GPU 1(가드·Planner) 구성이 기획서·SPEC의 "오목이 답변 모델의 가드 페르소나"와 다르게 논의되었다. 바꾸면 ADR과 팀장 승인이 필요하다.

- `/check`로 단위 테스트를 실행한다.
- `indexer/`(infra)는 infra 트랙의 확인을 받는다. `api/`(fullstack)는 아직 비어 있다.
- 실제 Identity·Document와 오목이 계약(check-many, content-by-titles, metadata, 색인 원문)을 담당 트랙과 합의하고 `contracts/`에 올린다. 합의되면 `standins/`를 지운다.
- 가드 경계 사례("시발점" 같은 단어, 직함 언급)의 오차단을 줄인다.
- OpenAI 임베딩으로 바꿀 때 평가 세트를 늘리고 근거 선택 임계값을 다시 정한다.
- 운영 vLLM 가드 페르소나로 전환한다.
