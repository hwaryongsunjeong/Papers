# 오목이 구현 언어와 로컬 개발용 모델·임베딩

2026-12-08 팀장 승인.

## 배경

SPEC은 오목이의 서비스 프레임워크, 임베딩 모델·차원, 서빙 런타임을 `[설계 필요]`로 둔다. 로컬에서 v8 오목이(입력 가드레일, Planner, 권한 확인 검색·답변, 출력 검사, 인덱서)를 먼저 완성했고, 이를 `apps/omoki`로 옮기려면 언어와 SPEC에 없는 도구를 정해야 한다.

## 결정

1. **구현 언어는 Python 3.12**로 한다.
   - 의존성은 `httpx`, `pydantic`, `pymysql`, `python-dotenv`이다. `requirements.txt`와 `requirements-lock.txt`로 고정한다.
   - HTTP 서비스 프레임워크는 아직 정하지 않는다. 검색·답변 HTTP API는 `api/`(fullstack)에서 정하고 별도 ADR로 남긴다.
2. **로컬 LLM은 DeepSeek API**(입력 가드, Planner, 답변 생성)로 한다.
   - OpenAI 호환 어댑터(`common/llm.py`) 하나로 감싼다. 운영의 GPU Spot vLLM으로 바꿀 때는 `base_url`과 모델명만 교체한다.
   - 로컬 개발 전용이다. 가상 데이터만 보낸다.
   - Planner 출력은 strict 도구 호출로 강제한다. 서버 스키마 검증은 모델과 상관없이 항상 둔다.
3. **로컬 임베딩은 fastembed 다국어 MiniLM**(384차원, CPU)으로 한다.
   - AWS 연결 버전은 `OMOKI_EMBEDDING_PROVIDER=openai`로 SPEC의 OpenAI Embeddings API를 쓴다.
   - Qdrant 컬렉션 이름에 제공자와 모델을 넣어 벡터가 섞이지 않게 한다. 제공자를 바꾸면 새 컬렉션에 전체 재색인한다.
   - fastembed는 로컬 개발 전용이다. 개발 PC의 앱 제어 정책 때문에 `mmh3`를 5.3.1로 고정한다.
4. **디렉터리 배치**: `apps/omoki`에 다음처럼 둔다.
   - 기존 트랙 경로: `search/`(security), `indexer/`(infra), `api/`(fullstack, 현재 비어 있음).
   - 공용 루트(harness): `common/`(설정·계약·LLM·임베딩·청킹), `README.md`, `requirements*.txt`, `compose.yaml`, `local/`, `.gitignore`.
   - 로컬 개발 도구: `standins/`(Identity·Document 대역), `eval/`, `tests/`, `chat.py`, `start.ps1`, `check_env.py`, `plan.md`, `DESIGN.md`.
   - `standins/`는 실제 `apps/identity`·`apps/document`가 오목이 계약을 제공하면 삭제한다.

## 영향

- 로컬 임계값(근거 선택 관련도 0.5, 차이 0.15, 청크 240자)은 MiniLM으로 정했다. OpenAI 임베딩으로 바꾸면 평가 세트를 늘려 다시 정한다.
- DeepSeek와 fastembed를 운영에 쓰려면 새 ADR이 필요하다.
- `.env`와 모델 캐시(`.cache/`), 가상환경(`.venv/`)은 커밋하지 않는다.
