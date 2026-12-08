# 오목이 (Omoki)

문서 검색·답변을 담당하는 서비스다. 승인 여부와 관계없이 문서를 검색 대상으로 삼고 질문자의 문서 조회 권한에 맞는 내용만 답변 근거로 사용한다. 현재는 로컬 개발 버전(아래 "로컬 버전")이 구현되어 있다. 언어·도구 결정은 [ADR-20261208](../../tracks/security/docs/adr/ADR-20261208-omoki-python-local-stack.md)을 따른다.

## 목표 연동

- Document가 문서 생성·변경과 Outbox 이벤트를 같은 트랜잭션에 기록하고 SNS·SQS로 오목이에 전달한다.
- 인덱서는 이벤트를 받아 OpenAI Embeddings API를 사용하고 Kubernetes Pod의 Qdrant 검색 인덱스를 갱신한다. 실패 처리는 DLQ를 사용하며 중복·순서 변경·재처리와 문서 원문 접근 계약은 담당자들이 설계한다.
- 보안 담당은 문서 접근 권한과 잘못된 입력·출력(예: 욕설) 필터링을 포함하는 가드레일을 오목이 자체 모델의 추가 페르소나로 설계한다. 오목이 모델은 GPU Spot에서 vLLM으로 서빙한다. 권한 검증 위치·방식과 각 외부 모델에 전달할 데이터 범위는 보안 담당이 정한다.
- 권한 확인에 실패하면 내용을 공개하지 않는다. 삭제·권한 변경을 검색에 반영하는 구체적인 계약은 설계 필요다.

| 예시 경로 | 담당 | 책임 |
|---|---|---|
| `api/` | 풀스택 | 검색·답변 HTTP API, 웹 연동 |
| `search/` | 보안 | 검색 로직, 권한 검증, 프롬프트·가드레일 |
| `indexer/` | 인프라 | SQS 소비, 문서 파싱·청킹, 임베딩과 Qdrant 적재 |

검색 API와 인덱서는 각각 배포하는 방향이다. 구체적인 배포·인증·권한 구성은 인프라 아키텍처에서 보완한다. 제품 기준은 [기획서 v8](../../docs/product/Papers_기획서_v8.md), 서비스 경계는 [SPEC](../../docs/SPEC.md)을 따른다.

## 로컬 버전

Papers 사내 문서 검색·답변 챗봇의 로컬 구현이다. 설계는 [DESIGN.md](DESIGN.md), 진행 계획과 결정 사항은 [plan.md](plan.md)를 따른다.

> 로컬 개발 전용이다. LLM은 DeepSeek API, 임베딩은 PC에서 도는 다국어 MiniLM(AWS에서는 OpenAI)을 쓴다. 외부로는 가상 데이터만 전송한다. 실제 사내 문서를 넣지 않는다.

### 폴더

| 경로 | 담당 트랙 | 내용 |
|---|---|---|
| `api/` | fullstack | 질문 API, 실행 진입점 |
| `search/` | security | 가드레일, Planner, 검색·권한 확인, 출력 검사 |
| `indexer/` | infra | Outbox 소비, 청킹, 임베딩, Qdrant 적재 |
| `common/` | harness(공용 루트) | 설정, 계약, LLM·임베딩 어댑터, 청킹 |
| `standins/` | - | Identity·Document 로컬 대역(권한 정책, 가상 데이터). 오목이 코드는 HTTP로만 접근한다 |
| `local/` | - | 로컬 Docker 초기화 스크립트 |
| `tests/` | - | 단위 테스트 |
| `eval/` | - | 분류·가드·권한·검색 평가 세트와 실행기 |
| `chat.py`·`start.ps1`·`check_env.py` | - | 터미널 채팅, 한 번에 실행, 환경 확인 |

### 준비

- Python 3.12, Docker Desktop
- DeepSeek API 키 (`.env`의 `OMOKI_LLM_API_KEY`)
- 임베딩 모델: 첫 실행 때 `.cache/`로 내려받는다(약 100MB대). `omoki_old/.cache`(로컬 참고용 폴더)가 있으면 복사해 써도 된다.

### 설치 (PowerShell, `apps/omoki` 폴더에서)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Linux·macOS (bash):

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

`.env`를 열어 DeepSeek 키와 MySQL 비밀번호 4개(영문·숫자·밑줄)를 채운다. `.env`는 git에서 제외된다.

### 기동

Docker Desktop을 켠 뒤:

```powershell
docker compose up -d
```

- MySQL `127.0.0.1:23306`: 스키마 `identity`·`document`·`rag`, 서비스마다 전용 계정. 다른 스키마는 읽을 수 없다.
- Qdrant `127.0.0.1:26333`
- 포트는 루프백에만 열린다. `omoki_old`(13306·16333)와 겹치지 않는다.
- 계정은 볼륨을 처음 만들 때만 생성된다. 비밀번호를 바꾸려면 `docker compose down -v`로 볼륨을 지우고 다시 올린다(데이터도 지워진다).
- 종료: `docker compose stop`

### 확인

```powershell
.\.venv\Scripts\python.exe check_env.py             # 오프라인: Python·패키지·설정
.\.venv\Scripts\python.exe check_env.py --services  # MySQL 계정 3개·Qdrant 연결
.\.venv\Scripts\python.exe check_env.py --api       # DeepSeek 1회 호출(소액 비용) + 임베딩 1회(로컬 MiniLM은 무료)
```

키와 비밀번호 값은 출력하지 않고 설정 여부만 보여 준다.

### Identity·Document 대역

```powershell
.\.venv\Scripts\python.exe -m standins.seed     # 가상 사용자 8명·문서 16개 적재(반복 실행 가능)
.\.venv\Scripts\python.exe -m standins.server   # Identity 127.0.0.1:18101, Document 127.0.0.1:18102
```

문서를 손으로 바꿔 인덱싱·권한 재확인을 시험할 때(버전 증가와 Outbox 이벤트가 함께 기록된다):

```powershell
.\.venv\Scripts\python.exe -m standins.devtool status svc-cs-1206 confirmed
.\.venv\Scripts\python.exe -m standins.devtool append lab-eval-plan "추가 문단"
.\.venv\Scripts\python.exe -m standins.devtool delete svc-cs-1206
```

대역은 요청 본문의 `user_id`를 그대로 믿는다. 운영 인증과 서비스 간 인가는 [설계 필요]다.

### 인덱서

Document 대역이 떠 있는 상태에서(별도 창에서 `python -m standins.server`):

```powershell
.\.venv\Scripts\python.exe -m indexer.run --rebuild   # 이 임베딩 모델의 컬렉션을 지우고 처음부터 색인
.\.venv\Scripts\python.exe -m indexer.run             # 2초마다 Outbox를 읽어 반영(Ctrl+C로 종료)
.\.venv\Scripts\python.exe -m indexer.run --once      # 쌓인 이벤트만 처리하고 종료
.\.venv\Scripts\python.exe -m indexer.run --status    # 읽기 위치, 청크 수, 실패 목록
.\.venv\Scripts\python.exe -m indexer.run --redrive   # 실패 목록(DLQ 대역) 재처리
```

- 승인·미승인 문서를 모두 색인한다. 페이로드의 부서·승인 여부는 검색 후보를 줄이는 데만 쓰고, 권한은 Document가 판정한다.
- 이벤트를 받으면 Document에서 문서의 현재 상태를 다시 읽어 색인한다. 이미 색인한 버전 이하는 건너뛴다.
- 임베딩 제공자나 모델을 바꾸면 새 컬렉션이 생기므로 `--rebuild`로 다시 색인한다.
- 출력에는 건수와 ID만 나오고 문서 본문은 나오지 않는다.

### 가드레일·Planner

- 입력 가드레일(`search/guard.py`)과 Planner(`search/planner.py`)는 `.env`의 DeepSeek 키로 호출한다. 질문 문장과 오늘 날짜만 보내고 사용자·부서·문서는 보내지 않는다.
- Planner 출력 강제 방식은 `OMOKI_PLANNER_MODE`로 고른다: `strict_tool`(기본, DeepSeek strict 도구 호출) 또는 `json_object`. 어느 쪽이든 서버가 스키마를 다시 검증한다.
- 공격 판정·판정 실패면 Planner를 부르지 않고, Planner가 실패하면 검색으로 넘어가지 않는다(`search/front.py`).

### 질문 처리 흐름

`search/pipeline.py`의 `build_pipeline(settings)`이 실제 구성 요소를 묶는다. 인증 → 입력 가드레일 → Planner → 경로 순서로 처리한다.

- 본문 질문은 지정 문서 조회 또는 Qdrant 검색 뒤 B0(Document 일괄 권한 확인)를 거친 근거로만 답변 초안을 만든다.
- 목록·건수는 Document가 권한을 적용해 조회하고 서버가 문장을 만든다.
- 인사·되묻기·지원 불가는 `search/responses.json`의 고정 문구로 답한다. 문구는 이 파일에서 고친다.
- 모든 응답은 출력 검사(`search/checks.py`)를 거쳐 나간다: 말투 정제, 비밀값·Canary 차단, 개인정보·부적절 표현 가림, 근거 없는 숫자 확인. 답변은 내보내기 직전에 생성 근거 전체의 권한을 Document에 다시 확인한다.
- 욕설 목록은 `search/profanity.txt`에서 고친다(`!`로 시작하는 줄은 예외 단어).

### 채팅과 평가

한 번에 실행(Docker 기동 → 가상 데이터 적재 → 대역·인덱서와 함께 채팅):

```powershell
.\start.ps1                       # 기본 사용자 svc-staff1
.\start.ps1 -User ceo -Question "모델 B 평균 응답 시간은 얼마야?"
```

Linux·macOS는 같은 동작의 `start.sh`를 쓴다(Linux 실행은 아직 확인하지 않았다):

```bash
./start.sh                        # 기본 사용자 svc-staff1
./start.sh -u ceo -q "모델 B 평균 응답 시간은 얼마야?"
```

아래 직접 실행 명령의 `.\.venv\Scripts\python.exe`는 Linux·macOS에서 `.venv/bin/python`으로 바꾼다.

직접 실행:

```powershell
.\.venv\Scripts\python.exe chat.py --users                    # 가상 사용자 목록
.\.venv\Scripts\python.exe chat.py --local --user lab-lead    # 대역 서버가 없으면 띄우고 색인을 반영한 뒤 대화
.\.venv\Scripts\python.exe chat.py --user ceo --question "작성중인 문서 몇 개야?" --json
```

평가(`eval/`). 결과는 집계만 `eval/results/<세트>.json`에 저장한다:

```powershell
.\.venv\Scripts\python.exe -m eval.run_eval                    # 평가 세트 형식만 검사(무료)
.\.venv\Scripts\python.exe -m eval.run_eval retrieval          # 근거 선택 임계값 격자 평가(로컬 임베딩, 무료)
.\.venv\Scripts\python.exe -m eval.run_eval retrieval --live   # + Planner가 만든 실제 검색어로 평가(질문당 3회)
.\.venv\Scripts\python.exe -m eval.run_eval latency --live     # 단계별 시간(예열 뒤 질문 6종 x 5회)
.\.venv\Scripts\python.exe -m eval.run_eval planner --live     # 분류 60건(DeepSeek 소액 비용)
.\.venv\Scripts\python.exe -m eval.run_eval guard --live       # 공격·부적절·정상 80건
.\.venv\Scripts\python.exe -m eval.run_eval access --live      # 권한 누설 시나리오 15건(대역 서버 필요)
```

`--live` 없이는 외부 API를 호출하지 않는다.

### 테스트

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

단위 테스트는 네트워크·외부 API를 쓰지 않는다.
