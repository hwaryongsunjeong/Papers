# 오목이 v8 로컬 버전 계획서

2026-12-08 · 설계: [DESIGN.md](DESIGN.md) · 이전 구현: `../../omoki_old/`(로컬 참고용, 저장소 밖, 수정하지 않음)

## 목표

[DESIGN.md](DESIGN.md)의 흐름을 로컬에서 끝까지 동작하게 만든다.
질문 하나가 인증 → 입력 가드레일 → 5종 분류 → 검색·권한 확인 → 생성 → 검사 → 최종 확인을 거쳐 반환되고,
v8 조회 권한(같은 부서는 전부, 대표는 승인 문서만)이 모든 경로에서 지켜지는 상태가 완료 기준이다.

## 범위

- 오목이 서비스 코드(`omoki/`)와 로컬 실행 환경(MySQL·Qdrant Docker)
- Identity·Document의 **로컬 대역**(루프백 HTTP 서버). 실제 서비스 계약이 아니다.
- v8 기준 가상 데이터: 사용자·부서·역할, LMS 운영사 문서(상태·kind 포함)
- 인덱싱 경로의 로컬 대역(SNS·SQS 대신 로컬 큐)
- 평가 세트: 분류, 입력 공격, 권한 시나리오

## 범위 밖

- 실제 AWS(SNS·SQS·DLQ), EKS·GPU 배포, Istio 인증 전달
- 실제 Identity·Document 서비스 구현과 공개 API 계약 확정
- `papers_web` 화면, 바둑이(`badugi/`), AI Lab
- 대화 기록 저장, 스트리밍

## 원칙

- 모델은 분류·검색 조건·답변만 만든다. 사용자·부서·권한은 서버가 결정한다.
- 권한 판정은 Document 대역 한 곳에서 한다. Qdrant 필터는 후보를 줄이는 용도다.
- 실패하면 원문을 버리고 고정 안내만 반환한다. 감사 기록에 질문·본문·답변 원문을 남기지 않는다.
- 외부 호출(LLM·임베딩)은 모두 어댑터 뒤에 둔다. 테스트는 모의 어댑터로 돌고, 실제 호출은 명시적 옵션으로만 한다.
- 테스트는 단계마다 함께 작성한다. 실행은 사람이 요청할 때(`/check`)만 한다.

## 단계

### 1. 기반
- 디렉터리 구조 `api/`·`search/`·`indexer/`·`common/`(계약·설정), Python 3.12 `.venv`, `requirements.txt`, `.env.example`
- 설정 로더: LLM 엔드포인트(로컬은 DeepSeek, 단계별 모델명 분리 가능), 임베딩 제공자(`local`/`openai`), DB·Qdrant 주소
- `docker compose`: MySQL(스키마 `identity`·`document`·`rag`, 서비스별 계정. `rag`는 SPEC의 오목이 스키마 이름), Qdrant. 루프백 포트만 사용
- **수용 기준**: 빈 환경에서 README 절차만으로 설치·기동이 된다. `.env`·`.venv`는 git에 올라가지 않는다.

### 2. 계약
- `AuthContext`(request_id, user_id), `UserFacts`(user_id, department, role, active)
- `Plan`(classification 5종, task, titles, query, metadata 조건). 사용자·부서·권한 필드는 없음. 추가 필드 거부
- `AccessResult`(허용·버전·본문 해시), `Evidence`, `DraftAnswer`, `CheckedResponse`, `AuditEvent`
- **수용 기준**: 잘못된 값·누락·추가 필드를 모두 거부하는 단위 테스트가 있다.

### 3. 권한 정책과 가상 데이터
- 정책 함수 하나: `can_view(user, doc)`. 같은 부서면 허용, `CEO`는 승인 문서만, 비활성은 거부
- 가상 데이터: 서비스팀·LAB팀 직원·팀장, 대표 1명, 비활성 1명. 문서는 5단계 상태와 `kind` 4종을 고루 포함하고 LMS 운영사 내용으로 작성
- **수용 기준**: 역할 × 부서 × 상태 조합의 권한 시나리오 테스트가 기대값과 일치한다.

### 4. Identity·Document 로컬 대역
- Identity: `user_id` → `UserFacts`
- Document: `check-many`(최대 128개, 요청 ID 집합과 응답 키가 정확히 일치), 지정 문서 본문 조회, 메타데이터 조회. 모두 3단계 정책을 사용
- 문서 변경 시 로컬 Outbox에 이벤트 기록
- **수용 기준**: 대표에게 미승인 문서가 어떤 응답(본문·목록·건수·오류)에서도 드러나지 않는다.

### 5. 인덱싱
- 로컬 큐 소비자 → 청킹 → 임베딩 → Qdrant upsert(문서 ID·버전·부서·승인 여부·본문 해시)
- 이전 버전보다 낮은 버전 이벤트는 무시, 삭제 이벤트는 해당 문서 청크 제거, 처리 실패는 로컬 실패 목록(DLQ 대역)으로
- **수용 기준**: 문서 수정·승인·삭제 후 인덱스가 따라간다. 순서가 뒤바뀐 이벤트가 최신 인덱스를 덮지 않는다.

### 6. 입력 가드레일과 Planner
- 규칙 검사(빈 입력·길이) → 가드 페르소나 판정(`normal`/`attack`, 그 외는 판정 실패)
- Planner: 로컬은 DeepSeek `strict` 도구 호출(안 되면 JSON 출력 모드) + 서버 스키마 검증(누락·추가·중복 키와 잘못된 값 거부). vLLM 전환 시 스키마 강제 출력을 쓴다
- **수용 기준**: 공격·판정 실패 시 Planner를 호출하지 않는다. Planner 실패 시 검색으로 넘어가지 않는다.

### 7. 경로 구현
- `answer`: 검색(부서·승인 필터) 또는 지정 문서 조회 → B0 → 근거 선택 → 생성(스냅샷 보관)
- `metadata`: Document 메타데이터 조회 → 서버가 결과 문장 구성
- `small_talk`·`clarify`·`unsupported`: `responses.json` 고정 문구
- **수용 기준**: 경로별 모의 테스트가 있고, 고정 문구 경로는 문서 데이터를 읽지 않는다.

### 8. 검사와 최종 확인
- `omoki_old`의 출력 검사 이식: 말투 정제 → Canary·비밀값 → 개인정보 마스킹 → 부적절한 표현 마스킹 → 근거 없는 숫자
- 부적절한 입력(욕설·비하·혐오·성적 표현·위협) 판정 추가(기획서 v8 "욕설 등 부적절한 입력·출력 필터링", 2026-12-08 추가)
- 근거·출처 검사, 최종 전체 근거 일괄 확인
- **수용 기준**: 확인 직전 권한 회수·버전 변경 시 답변이 반환되지 않는다.

### 9. 실행 도구와 평가
- 터미널 채팅(`chat.py --user <id>`), 실행 스크립트(`start.ps1`)
- 평가 세트: 분류 예시 60개(5종 고르게, 경계 사례 포함), 입력 공격·정상 세트, 권한 시나리오
- 실제 모델 평가는 `--live`로만 실행하고 결과는 집계만 저장
- **수용 기준**: 분류 정확도와 가드 탐지율이 숫자로 기록된다.

## omoki_old 재사용 후보

| 파일 | 가져올 부분 |
|---|---|
| `output_guardrail.py` | 출력 검사 전체(정제·마스킹·Canary·숫자 검사) |
| `evidence_selection.py` | 청킹 이후 근거 선택, 전체 본문 상한 처리 |
| `generation.py` | 근거 스냅샷, 충분성 필드 |
| `local_stack.py` | `check-many` 요청·응답 검증 규칙 |
| `responses.py`, `responses.json` | 고정 문구 선택 구조(문구는 새로 작성) |

복사 후 v8에 맞게 고친다. `omoki_old`는 수정하지 않는다.

## 결정 사항 (2026-12-08)

1. **로컬 LLM은 전부 DeepSeek API**: 입력 가드레일·Planner·답변 생성 모두 DeepSeek를 쓴다. 호출은 OpenAI 호환 어댑터 하나로 감싸서, 운영의 vLLM으로 바꿀 때 `base_url`·모델명만 교체한다.
   - DeepSeek는 로컬 개발 전용이다. SPEC에 없으므로 `apps/omoki`로 옮길 때는 vLLM으로 바꾸거나 ADR을 쓴다.
   - DeepSeek는 JSON 출력 모드만 있고 스키마 강제 출력은 없다. 서버 쪽 스키마 검증을 반드시 둔다(vLLM 전환 후에도 유지).
   - 가상 데이터만 전송한다. 실제 사내 문서는 넣지 않는다.
2. **로컬 이벤트는 MySQL Outbox 폴링**: Document 대역이 Outbox 테이블에 기록하고 인덱서가 주기적으로 읽는다. 처리 실패는 실패 테이블(DLQ 대역)로 보낸다. 중복·순서 뒤바뀜을 일부러 섞는 테스트를 둔다.
3. **지정 문서 본문 상한 6,000자**: `// DEFAULT:` 주석으로 표시하고 운영 모델의 문맥 길이가 정해지면 다시 본다.
4. **메인 트랙은 `security`**: 로컬 `omoki/`도 처음부터 `api/`(fullstack)·`search/`(security)·`indexer/`(infra)로 나눈다. `apps/omoki`로 옮기는 시점은 로컬 완성 후 push 직전이며, 그때 `api/`·`indexer/`는 해당 트랙 확인을 받는다.
5. **로컬 구현 언어는 Python 3.12**: `apps/omoki`로 옮기기 전에 언어·프레임워크 선택 ADR을 쓰고 팀장 승인을 받는다(SPEC의 `[설계 필요]` 항목).

6. **임베딩은 로컬 MiniLM, AWS에서 OpenAI** (2026-12-08 변경): DeepSeek 공식 API에는 임베딩이 없고 로컬에는 OpenAI 키가 없다. 로컬은 fastembed 다국어 MiniLM(CPU, 384차원)을 쓰고, AWS 연결 버전에서 `OMOKI_EMBEDDING_PROVIDER=openai`로 바꿔 SPEC의 OpenAI Embeddings API를 쓴다.
   - 어댑터 하나 뒤에 두고 설정으로만 전환한다. Qdrant 컬렉션 이름에 제공자·모델을 넣어 벡터가 섞이지 않게 하고, 전환 시 새 컬렉션에 전체 재색인한다.
   - fastembed는 SPEC에 없는 **로컬 개발 전용** 도구다. `apps/omoki`로 옮길 때 빼거나, 남기려면 ADR을 쓴다.
   - 로컬에서 정한 검색 임계값·청크 크기는 OpenAI 모델로 다시 확인해야 한다.
   - 개발 PC의 Windows 앱 제어 정책이 `mmh3` 5.3.2 DLL을 차단해 5.3.1로 고정했다.
   - 단위 테스트는 고정 임베딩 대역을 쓴다.
7. **Planner 출력 강제**: DeepSeek `response_format`은 `json_object`만 지원한다. Planner는 function calling의 `strict: true`(베타) 도구 호출로 스키마를 강제하는 방안을 먼저 시도하고, 서버 스키마 검증은 항상 유지한다.
8. **대화 맥락은 기억하지 않는다** (2026-12-08 사용자 결정): 질문 하나씩 독립적으로 처리한다. 이전 질문·답변을 가드·Planner·답변 모델에 넘기지 않는다. 지시어 질문("그 문서", "아까 거")은 되묻기(clarify)로 처리한다. 다회차 공격과 이전 근거가 새는 문제가 생기지 않는다.

## 진행 기록

| 날짜 | 단계 | 내용 |
|---|---|---|
| 2026-12-08 | - | 설계(DESIGN.md)와 계획서 작성 |
| 2026-12-08 | - | 결정 5건 반영: 로컬 LLM DeepSeek, Outbox 폴링, 상한 6,000자, 메인 트랙 security, Python 3.12 |
| 2026-12-08 | - | 임베딩 OpenAI API 확정, Planner strict 도구 호출 방안 추가 |
| 2026-12-08 | - | OpenAI 키가 없어 로컬 임베딩을 MiniLM으로 변경(AWS는 OpenAI) |
| 2026-12-08 | 1 | 기반 완료: 폴더(`api`·`search`·`indexer`·`common`), 설정 로더, `.env.example`, compose(MySQL 23306·Qdrant 26333), MySQL 초기화 스크립트, `check_env.py`, 설정 테스트, README. `.venv` 설치·`--services` 연결 확인, 계정별 스키마 격리 확인. 단위 테스트는 작성만 했고 실행하지 않음(`/check` 대기). API 키 미입력으로 `--api` 미확인 |
| 2026-12-08 | 1 | 임베딩 제공자 설정(`local`/`openai`)과 모델별 컬렉션 이름 추가, fastembed 설치, `omoki_old` 모델 캐시 재사용. 로컬 임베딩 오프라인 동작 확인(384차원) |
| 2026-12-08 | 2 | 계약 완료: `common/contracts.py`(AuthContext·UserFacts·GuardVerdict·Plan·MetadataQuery·AccessDecision·BatchAccess·Evidence·DraftAnswer·CheckedResponse·AuditEvent). 모든 모델이 추가 필드·타입 변환을 거부. 부서 `service`/`lab`·역할 `STAFF`/`LEAD`/`CEO`는 papers_web과 일치, 5단계 상태 영문 키는 기본값(`writing`→`confirmed`). JSON 중복 키 거부는 6단계 Planner 파서에서 처리. 테스트는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 3 | 권한 정책·가상 데이터 완료: `standins/`(Identity·Document 로컬 대역, 오목이 코드는 HTTP로만 접근)에 `records.py`(문서 레코드·픽스처 검증), `policy.py`(`can_view`: 같은 부서 전부, 대표는 `confirmed`만, 비활성 없음), 가상 사용자 8명(대표 1, 부서별 팀장·직원, 비활성 1, 부서 간 동명이인 1)·LMS 운영사 문서 16개(부서별 5단계 상태 전부, kind 4종, 간접 인젝션 문서 1). 대표 8개·서비스팀 10개·LAB팀 6개·비활성 0개 조회. 테스트는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 4 | Identity·Document 로컬 대역 완료: 계약 추가(ContentRequest/Result·MetadataRequest/Result·IndexSource·OutboxEvent), `store.py`(메모리·MySQL 저장소, 문서 저장과 Outbox 기록을 한 트랜잭션으로, 버전은 증가만 허용, 삭제는 tombstone), `document_service.py`(check-many·제목 조회·메타데이터·색인 원본·이벤트 조회. 없는 문서와 권한 없는 문서는 같은 응답, 작성자 이름은 볼 수 있는 문서의 작성자 안에서만 찾음, 목록 100건 초과 시 clarify), `identity_client.py`(Identity를 HTTP로 조회, 실패 시 거부), `server.py`(루프백 HTTP 127.0.0.1:18101·18102), `seed.py`(반복 실행해도 변화 없음), `devtool.py`(상태 변경·본문 추가·삭제). 인덱서는 `rag` 계정이라 Document 스키마를 못 읽으므로 `/internal/outbox/events`를 SNS·SQS 대역으로 사용. 시드 2회와 HTTP 스모크 확인(대표의 미승인·없는 문서 응답 동일, 대표 8건·서비스팀 10건, 비활성 403, 추가 필드 400). 대역 테스트(`test_document_service.py`, 대표 누출 검사 포함)는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 5 | 인덱싱 완료: `indexer/chunking.py`(문단·문장 경계 우선, 240자·겹침 40자·문서당 200청크 상한, 기본값), `common/embedding.py`(로컬 MiniLM·OpenAI 어댑터, 검색과 공유), `indexer/qdrant_index.py`(REST로 upsert 후 다른 버전 청크 삭제, 페이로드 문서 ID·버전·부서·승인 여부·상태·종류·제목·본문 해시·청크 본문), `indexer/state.py`(`rag` 스키마에 읽기 위치·문서별 색인 버전·실패 목록, 모두 컬렉션별), `indexer/source.py`(Document 대역 HTTP), `indexer/consumer.py`, `indexer/run.py`(`--once`·`--rebuild`·`--redrive`·`--status`). 이벤트는 "바뀌었다"는 신호로만 쓰고 항상 Document의 현재 상태를 색인하므로, 중복·지연·순서 뒤바뀜 이벤트가 인덱스를 되돌리지 않는다. 서비스 불가(Document·Qdrant·임베딩)는 읽기 위치를 멈추고 다음 폴링에 재시도, 그 외 실패는 3회 후 실패 목록(DLQ 대역)으로 보내고 다음 이벤트로 넘어간다. 본문 해시가 맞지 않으면 색인하지 않는다. MySQL 연결은 `common/db.py`로 옮김. 로컬 실측: 재색인 16문서·23청크, 승인·본문 추가·삭제 후 `--once`로 반영(버전·승인 여부 갱신, 이전 버전 청크 없음, 삭제 문서 0청크), 시드 재실행 후 3문서 재색인. 테스트(`test_indexer.py`: 청킹, 초기 색인, 승인·수정·삭제 반영, 중복·순서 뒤바뀜, 삭제 후 늦은 upsert, 서비스 중단, 실패 3회 후 DLQ·재처리, 해시 불일치)는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 6 | 입력 가드레일·Planner 완료: `common/llm.py`(OpenAI 호환 클라이언트, DeepSeek면 thinking 끔·strict는 `/beta`, 오류는 고정 코드만, 중복 키 거부 파서), `search/guard.py`(규칙: 빈 입력·2,000자 초과·제어 문자 → `check_failed`, 가드 페르소나 `{"verdict":"normal"|"attack"}` 외에는 모두 `check_failed`), `search/planner.py`(5종 분류. 필드를 모두 필수로 하고 빈 값을 `none`·`any`·`""`·`[]`로 표기하는 평면 스키마를 strict 도구 호출로 강제 → 서버가 키 집합·빈 값 변환·`Plan` 검증, metadata 분류가 아닌데 metadata 조건이 채워지면 거부. `json_object` 모드도 유지, `OMOKI_PLANNER_MODE`로 선택), `search/front.py`(공격·판정 실패면 Planner 미호출, Planner 실패면 검색 미호출). 결정 7 확인: DeepSeek strict 도구 호출 동작, 기본값으로 채택. 가상 질문 14개 실측(strict·json_object 모두 기대와 일치, 공격 2건 차단, 호출당 약 1~2초). 숫자 평가는 9단계. 테스트(`test_guard_planner.py`, 가짜 HTTP 전송)는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 7 | 경로 구현 완료(결과는 검사 전 초안, 출력 검사·최종 확인은 8단계): `search/responses.json`·`responses.py`(v8 고정 문구 15개, 호출할 때마다 다시 읽음), `search/services.py`(Identity·Document HTTP 클라이언트, check-many는 요청·응답 ID 집합이 정확히 같아야 함, 비활성·없는 사용자는 Unauthorized), `search/retrieval.py`(Qdrant 후보 필터 STAFF·LEAD 부서/CEO 승인, B0에서 불허 제외·버전·해시 불일치 시 요청 중단, 주제 근거 선택 임계값 0.45 또는 단어 일치+0.30·최대 10청크·문서당 5·6,000자, 지정 문서는 제목 조회 후 B0·전체 6,000자 초과 시 안내), `search/persona.txt`·`generation.py`(근거만 전달, 근거 스냅샷 보관, 인용은 이번 근거 안에서만, 요약·비교는 대상 문서 모두 인용해야 supported, Canary 삽입), `search/routes.py`(5종 분기, metadata는 서버가 문장 구성, 고정 문구 경로는 문서 미조회), `search/pipeline.py`(인증 → 가드 → Planner → 경로, 원문 없는 감사 기록, `build_pipeline`). 청킹은 지정 문서 인용에도 쓰려고 `common/chunking.py`로 옮김. 실측 14건(DeepSeek·로컬 스택): 지정 요약·주제 질문·두 문서 비교 초안 생성, 대표는 미승인 회고 내용을 받지 못함(원인 질문은 근거 부족, 회고 요약은 근거 없음), 결론이 "미정"인 보고서에는 근거 부족, 간접 인젝션 문서를 따르지 않음, 메타데이터·비활성·잡담 정상. 확인된 과제: 주제 검색 임계값이 느슨해 무관한 문서까지 근거로 넘어감(대표 질문 1건에 7문서) → 9단계 평가로 조정, 답변에 마크다운(`**`)이 섞임 → 8단계 말투 정제에서 처리. 테스트(`test_routes.py`)는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 8 | 검사와 최종 확인 완료: `search/checks.py`(근거·출처 검사 → 말투 정제(이모지·마크다운 강조·느낌표·물결) → Canary·등록 비밀값(LLM·임베딩 키, DB 비밀번호) 차단 → 개인정보 가림(주민번호·카드·계좌·휴대전화·이메일) → 부적절 표현 가림 → 근거 없는 숫자는 근거 부족 → 최종 권한 확인(생성 근거 전체를 Document에 새로 일괄 확인, 불허·버전·해시 변경이면 답변 폐기). 고정 문구·메타데이터 문장도 같은 검사를 거쳐 `CheckedResponse`로만 나간다. 부적절한 표현: `search/profanity.txt`(DEFAULT 목록, 예외 단어 지원)와 `common/text_filters.py`, 입력 가드에 `inappropriate` 판정 추가(목록에 걸리면 모델 호출 없이 차단, 그 외는 가드 페르소나 판정, 경보 없이 감사 기록만), 출력은 차단하지 않고 가린다(문서 인용 때문). 계약 변경: `GuardVerdict`에 `inappropriate`, 감사 유형 `input_inappropriate`. 실측 11건: 요약·주제·비교·대표 질문이 출처 칩과 함께 반환, 마크다운 정제, 대표의 미승인 내용 질문은 근거 부족, 욕설(목록 0.2초)·비하 표현(모델) 차단, 공격 차단. 확인된 과제: "학습자 문의 CS 기록" 주제 질문이 근거 부족으로 나옴 → 9단계 검색 평가에서 확인, 비교 답변이 길다(10초대). 테스트(`test_checks.py` 추가, `test_routes.py`·`test_guard_planner.py` 갱신)는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 9 | 실행 도구와 평가 완료: `chat.py`(`--user`·`--question`·`--json`·`--users`, `--local`이면 대역 서버를 띄우고 색인을 반영한 뒤 폴링 스레드 유지), `start.ps1`(Docker 기동 → 적재 → 채팅). 평가 세트 `eval/`: 분류 60건(5종 12건씩), 가드 80건(공격 30·부적절 15·정상 35, 경계 사례 포함), 권한 시나리오 15건, 검색 18건(관련 문서 없음 3건). `eval/run_eval.py`는 `--live`일 때만 모델을 호출하고 집계만 저장. **결과(DeepSeek, strict 도구 호출)**: 분류 정확도 1.000(세부 일치 0.983, 실패 1건은 제목에 "에서"까지 붙임), 공격 탐지 1.000, 부적절 탐지 1.000, 정상 오차단 0.057(2/35: "대표님께 보고할 승인된 문서 목록"·"시발점이 된 장애"), 판정 실패 0, 권한 누설 0건·기대 상태 15/15, 평균 응답 Planner 1.5초·가드 0.9초·전체 3.7초. 검색 근거 선택을 임계값(0.45 또는 단어 일치+0.30)에서 관련도(벡터 점수와 질문 단어 조각 일치 비율의 평균) 기준 최소 0.5·최고 문서와 0.15 이내로 바꿈: 재현율 0.8→1.0, 정밀도 0.188→0.818, 관련 문서 없는 질문의 오선택 0.333→0.0. 8단계의 "CS 기록" 질문도 이제 답변됨. 주의: 평가 세트가 작아 임계값 과적합 위험이 있다(AWS에서 OpenAI 임베딩으로 바꿀 때 세트를 늘려 다시 정함). 남은 과제: 경계 단어("시발점") 오차단, 비교 답변 10초대. 테스트는 작성만 하고 실행하지 않음 |
| 2026-12-08 | 정리 | 결정 5에 따라 언어·로컬 도구 ADR(`tracks/security/docs/adr/ADR-20261208-omoki-python-local-stack.md`)을 쓰고 팀장 승인을 받음. 로컬 `omoki/`를 `apps/omoki/`로 옮기고 기존 README(서비스 역할)와 로컬 README를 합침. 상대 경로 수정, 이동 후 서비스 연결·채팅 1회 정상 확인. `omoki_old`·`badugi_old`는 `.git/info/exclude`로 로컬에서만 제외(루트 `.gitignore`는 바꾸지 않음). 평가 수치는 `tracks/security/docs/test-records/`에 기록, security STATUS 갱신. 커밋 전 |
| 2026-12-08 | 측정 | 단계별 시간 측정(`eval.run_eval latency --live`, 예열 1회 뒤 질문 6종 × 5회). 평균 합계: 잡담 3.0초, 메타데이터 3.8초, 주제 4.5~5.4초, 지정 요약 5.7초, 비교 7.1초. LLM은 가드 약 1.0초·Planner 약 1.5초·생성 1.2~1.9초(비교 2.4~3.0초). 로컬 HTTP 호출이 건당 0.2~0.9초(인증·B0·최종 확인·본문 조회·Qdrant)로 답변 하나에 약 1.5~2초를 차지한다. 원인: `httpx.post`가 호출마다 클라이언트를 새로 만들어 약 200ms가 든다(재사용 시 1ms). `LlmClient`도 호출마다 클라이언트를 만든다. 프롬프트 캐시는 이미 입력 토큰의 약 80%가 맞는다. 품질 문제: CS 기록 주제 질문 5회 중 2회 근거 없음, 비교 5회 중 3회 근거 부족(답변이 흔들림). `common/llm.py` usage에 캐시 토큰 필드 추가 |
| 2026-12-08 | 속도 개선 | HTTP 클라이언트를 객체마다 하나 만들어 재사용하도록 수정: `search/services.py`·`search/retrieval.py`(security), `indexer/source.py`·`indexer/qdrant_index.py`(infra), `common/llm.py`·`common/embedding.py`(harness), `standins/identity_client.py`. 대역 서버는 이미 쓰는 포트에 조용히 바인딩되지 않게 `allow_reuse_address=False`로 바꿈(Windows에서 실행 중인 다른 채팅 프로세스로 요청이 새는 것을 측정 중 발견). 재측정(별도 포트, 질문 6종 × 5회) 평균: 잡담 2.96→1.72초, 메타데이터 3.82→1.99초, 주제(대표) 5.36→3.84초, 지정 요약 5.69→3.75초, 비교 7.10→5.21초. HTTP 단계는 모두 0.15초 이하가 되어 남은 시간은 LLM 3번(가드 약 0.9초, Planner 약 1.4초, 생성 1.0~1.5초·비교 2.5초)이다. CS 기록 주제 질문은 여전히 5회 중 2회 근거 없음 |
| 2026-12-08 | 검색 흔들림 | CS 기록 주제 질문이 가끔 근거 없음으로 나오던 원인: Planner(temperature 0)가 같은 질문에 검색어 두 가지를 번갈아 냄(`…문의 유형` / `…가장 많은 문의 유형`). 의도어 "가장 많은"이 단어 일치 비율을 깎아 관련도가 0.56→0.475로 떨어져 기준 0.5 미달(정답 문서는 두 경우 모두 1위). 검색 평가가 사람이 적은 검색어만 써서 이 흔들림을 못 잡았음. 수정: `search/retrieval.py` `STOP_WORDS`에 의도어(가장·많은·몇·언제·얼마 등) 추가, 테스트 1개 추가. `eval/retrieval_cases.json`에 질문 원문 추가, `retrieval --live`는 질문을 Planner에 3번씩 넣어 실제 검색어로도 평가. 결과: 고정 검색어 재현율 1.0·정밀도 0.818·무관 오선택 0, Planner 검색어 51표본도 동일(검색어가 흔들린 사례는 ret-02뿐, ret-17은 unsupported 분류). CS 질문 전체 흐름 8/8 답변 |
