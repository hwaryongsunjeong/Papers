# Document → 오목이 연결 (2026-12-16)

## 실행

공개 Document 프로세스와 별도로 `pnpm --filter @papers/document start:internal`을 실행한다. 먼저 공유 패키지와 Document를 빌드한다. 내부 API는 공개 `main.ts`에 등록되지 않는다.

실행 환경에 다음을 주입한다. 키 값은 저장소·브라우저·로그에 넣지 않는다.

- `DOCUMENT_INTERNAL_HOST` 기본 `127.0.0.1`, `DOCUMENT_INTERNAL_PORT` 기본 `4021`
- `DOCUMENT_INDEXER_TOKEN`, `DOCUMENT_RAG_TOKEN`: 서로 다른 32자 이상 랜덤 비밀키. 각각 색인기와 권한 조회 서비스에만 전달한다.
- `DOCUMENT_DB_HOST/PORT/NAME/USER/PASSWORD`, 선택 `DOCUMENT_DB_CA`: v2 Document DB. 내부 조회 프로세스 계정에는 해당 스키마 SELECT만 부여한다.
- `IDENTITY_INTERNAL_URL`: 현재 Identity의 `/internal/v2/users` 제공 주소. 기존 로컬 런처는 `http://127.0.0.1:4011`이다.

기존 로컬 런처는 이 프로세스를 자동 기동하지 않는다. 운영용 서비스 배포·비밀키 배포·mTLS/네트워크 정책은 이번 변경에 포함하지 않는다. Identity 내부 사용자 API는 현재 로컬 전용이므로 운영에서는 보호된 서비스 간 경로가 먼저 필요하다. 내부 포트는 공용 Ingress나 웹 프록시에 노출하지 않는다.

## API

모든 호출에 `Authorization: Bearer <해당 서비스 키>`가 필요하다.

| 호출                                           | 키      | 응답/제한                                                                                         |
| ---------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| GET `/health`                                  | indexer | DB 연결 확인                                                                                      |
| GET `/internal/v2/documents`                   | indexer | `{items,next_cursor}`, limit 1–500, 기본 100                                                      |
| GET `/internal/v2/documents/:id/index-content` | indexer | id, version, department_key, kind, status, title, text, updated_at, deleted, approved, deleted_at |
| POST `/internal/v2/documents/readable`         | rag     | `{user:{id,role,department_key},document_ids}` 최대 50 → `{readable:[{id,title,version}]}`        |
| POST `/document/access/check-many`             | rag     | 기존 Omoki `{auth:{request_id,user_id},document_ids}` 최대 128 → `{results:{id:{allowed,...}}}`   |

목록은 `updated_after`(UTC ISO, 초과), `include_deleted=true|false`(기본 true), `cursor`를 받는다. 기존 `HttpDocumentSource`의 `includeDeleted`도 허용하지만 두 값이 다르면 400이다. 정렬은 updated_at/id이며 서명된 커서는 필터에 묶인다. 동시 수정 중 목록은 스냅샷이 아니므로 이후 증분 조회 또는 이벤트 재처리가 필요하다. `updated_after` 경계는 겹쳐 조회하고 버전으로 중복을 제거할 것을 권장한다.

미삭제 본문은 저장된 body_text, 정형 보고서는 report_data JSON, 빈 초안은 제목을 사용한다. 삭제 문서는 `deleted=true`, `deleted_at`과 빈 text를 제공한다. 없는 문서는 404다. 호환용 approved/deleted_at 필드는 현재 Omoki Pydantic 모델이 사용하는 필드다.

권한은 매 호출 Identity에서 활성 여부·현재 역할·부서를 조회하여 공개 Document와 동일한 규칙을 적용한다. 직원/팀장은 자기 부서 전체, ADMIN은 전체 부서의 confirmed만 허용한다. 삭제 문서와 없는 문서는 거부한다. 전달된 역할·부서가 현재 정보와 다르면 403, Identity 장애/잘못된 응답은 503이다. `check-many`는 허용된 문서에만 version과 SHA-256(text) content_hash를 반환한다. 거부 결과는 `{allowed:false}`뿐이다.

rag 키는 신뢰된 검색 서비스 전용이다. 해당 서비스가 먼저 사용자 세션을 검증하고 user_id를 주입해야 한다. request_id나 요청 본문의 user_id 자체는 로그인 증명이 아니다. 색인기는 모든 부서 본문에 접근하므로 rag 키와 분리한다.

## 기존 오목이 작업자 연결

기존 `HttpDocumentSource`와 `DocumentClient`는 생성 후 공개된 httpx client에 헤더를 지정하면 이 서버와 연결된다. 기존 오목이 파일은 변경하지 않았다.

```python
source = HttpDocumentSource(document_internal_url)
source.client.headers['Authorization'] = 'Bearer ' + indexer_token
permissions = DocumentClient(document_internal_url)
permissions.client.headers['Authorization'] = 'Bearer ' + rag_token
# 최초 전체 색인: Indexer(source, index, embedder, state).reindex(...)
# 후보 문서: permissions.check_many(auth, document_ids)
```

실제 운영 state 저장소를 사용한다. 테스트의 MemoryState는 실행 간 영속성이 없어서 변경 검증 시 기존 색인 상태를 복원한다. 버전/해시가 후보 청크와 다르면 검색 계층에서 오래된 청크를 제외해야 한다.

아직 연결하지 않은 항목:

- Outbox → SNS/SQS 발행·소비와 자동 증분 색인. 현재 `HttpDocumentSource.events()`의 `/internal/outbox/events`는 대역용이며 이 서버는 제공하지 않는다.
- 기존 검색 클라이언트의 `/document/content/by-titles`, `/document/metadata` 및 Identity 대역 경로의 실서비스 어댑터. 이 변경은 전체 RAG 답변 경로 완료가 아니다.
- 실제 임베딩 모델·LLM 답변 품질, 배포 환경의 서비스 간 인증/통신 정책.

## 재현 검증

Node 공유 패키지·Identity·Document 빌드와 Docker가 필요하다. 일반 `pnpm --filter @papers/document test:v2`는 격리 MySQL/실제 Identity·Document HTTP에서 내부 인증·권한·커서와 기존 문서 API 회귀를 검증한다.

기존 Omoki 의존성이 설치된 Python 경로를 다음과 같이 지정하면 일회용 `qdrant/qdrant:v1.15.4`까지 실행한다. Python에서는 설정 로더와 .env를 읽지 않고 외부 모델을 호출하지 않는다.

```sh
DOCUMENT_TEST_OMOKI_PYTHON=/path/to/venv/bin/python pnpm --filter @papers/document test:v2
```

`check-omoki-index.py`는 기존 Omoki source/indexer/chunker/QdrantIndex/DocumentClient를 직접 사용한다. 실제 API로 생성한 문서를 페이지 조회하여 색인하고 Qdrant 질의와 권한/해시 일치를 검사한다. 수정·삭제 후 명시적 sync로 해시/버전 변경·청크 제거도 확인한다. 임베딩은 결정적 테스트 벡터이며 의미 검색 품질을 검증하지 않는다. DB/벡터 컨테이너와 자식 서버는 종료 후 제거한다.
