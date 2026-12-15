# 오목이 인덱서 v8 전환 실행 계획

작성: 2026-12-14 · 근거: [인프라 답](2026-12-14-omoki-indexer-infra-questions.md), main의 `rag` 스키마·`contracts/specs/events.md`·`document.md`

## 목표
인덱서가 계약 모양의 이벤트를 받아 `rag` 스키마 테이블에 상태를 남기며 Qdrant를 갱신하게 한다. 로컬(가짜 Document)과 운영(SQS)을 같은 코드로 돌린다.

**범위 밖**: 질문 API, 대화 저장, B0 권한 확인 변경, 배포 설정.

## 순서

진행: 1~4단계 완료, 5단계 중 inbox·버전 비교 완료(2026-12-14). 단위 테스트 통과.

| # | 할 일 | 바꾸는 곳 | 끝난 기준 |
|---|---|---|---|
| 1 | 상태 값 변경 확인·커밋 | (작업 완료) | `/check` 통과, 커밋 |
| 2 | 이벤트·본문 계약 타입 | `common/contracts.py` | 봉투(`eventId` UUID, `type`, `version`, `occurredAt`, `producer`, `payload`)와 `document.document.changed` payload를 그대로 검증한다. `index-content` 응답 모양을 받는다 |
| 3 | 가짜 Document를 계약 모양으로 | `standins/` | outbox가 UUID 봉투를 만든다. `GET /internal/v2/documents/{id}/index-content`, `GET /internal/v2/documents`(재색인 목록)를 제공한다 |
| 4 | rag 테이블과 `migrate` | `indexer/state.py`, `indexer/run.py` | 스키마대로 `index_state`·`rag_inbox`를 만든다. `index_offsets`·`index_failures`는 없앤다. `doc_status`는 한글로 저장한다(2026-12-15 스키마 개정으로 계약 값 VARCHAR(10)으로 변경) |
| 5 | 처리 흐름 | `indexer/consumer.py`, `indexer/qdrant_index.py` | inbox → 버전 비교 → 원문 조회 → Qdrant → DB 커밋 → 메시지 삭제. 해시가 같으면 페이로드만 갱신한다. point ID에서 버전을 뺀다. `lms_summary`·`lms_parent`는 색인하지 않는다 |
| 6 | 큐 두 가지 | `indexer/source.py` | `SqsQueue`(boto3, 롱폴링 20초, 처리 중 30초마다 가시성 연장)와 `LocalQueue`(가짜 outbox). 일시 오류는 지우지 않고 백오프한다 |
| 7 | 운영 명령 | `indexer/run.py` | `run`, `once`, `reindex`(목록과 버전 비교), `redrive`(DLQ → 원래 큐), `status`, `migrate` |
| 8 | 청크 | `common/chunking.py` | 마크다운 제목으로 먼저 나누고, 긴 구획은 800자·겹침 100자 |
| 9 | 문서 | ADR(boto3), `DESIGN.md`, `README.md`, STATUS | boto3 ADR 초안 작성. `requirements.txt`는 harness 파일이라 PR에서 따로 표시한다 |

- 각 단계는 테스트를 먼저 고친 뒤 코드를 바꾼다. 테스트 실행은 사람이 `/check`를 요청할 때 한다.
- 2와 3은 같이 바뀌어야 로컬이 돈다. 4~7은 한 묶음으로 한다.

## PR

| PR | 내용 | 리뷰 |
|---|---|---|
| 인덱서 v8 | 위 2~9 | 인프라(indexer), 팀장(`common/`·harness 파일) |
| Pod Identity | `infra/terraform/foundation/omoki-workloads.tf`(IAM 역할: SQS Receive·Delete·ChangeMessageVisibility, Secrets Manager 읽기, 역할 ARN SSM), `infra/terraform/cluster/workloads.tf`(연결), `infra/argocd/applications/omoki/`(ServiceAccount) | 인프라 |
| Qdrant API 키 | Qdrant values에 키 설정, Secrets Manager 키를 ExternalSecret으로 Qdrant와 오목이에 넣는다. 읽기·쓰기 키를 나눈다 | 인프라 |

- 로컬 오목이는 아직 main에 없다([PR #8](https://github.com/hwaryongsunjeong/Papers/pull/8)). 인덱서 v8 PR은 [합치기 계획](2026-12-14-omoki-merge-plan.md)의 PR들 위에 올린다.
- Pod Identity·Qdrant 키 PR은 main에서 바로 딴다. 서로 독립적이다.
- push·PR 생성은 각각 사람이 확인한 뒤 한다.

## 기다리는 것 (이 계획을 막지 않음)
- MySQL `rag` 계정 (인프라)
- 학생 이름 문서 범위 (팀장). 그 전까지는 색인하지 않는다
