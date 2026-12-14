# DB 스키마 v8 전체 분석: 오목이 변경 사항

작성: 2026-12-14 · 상태: 분석 (코드 변경 전) · 메인 트랙: security

- **기준**: `main` `3cde2a2e`의 [DB 스키마 v8](../../../../docs/product/db-schema-v8.md)(5개 스키마 전체), [기획서 v8](../../../../docs/product/Papers_기획서_v8.md)의 정형 문서 구성(238~239·293·382~385행)
- **대조 대상**: `feat/security/omoki-guard-toggles`의 `apps/omoki/` 코드
- **관련 문서**: [연동 계획](2026-12-14-omoki-production-integration.md), [배포 설계](2026-12-14-omoki-deployment-design.md)

## 1. 스키마 전체와 오목이의 관계

| 스키마·테이블 | 오목이와의 관계 | 결론 |
|---|---|---|
| `rag.*` (index_state, chat_session, chat_message, chat_citation, rag_inbox) | **오목이 소유** | 코드가 직접 쓴다. §2.1 |
| `identity.app_user`, `department` | API로 읽음(사용자 사실) | 값 집합이 일치한다. 대역만 UUID로 바꾼다 |
| `identity.login_session` | API로 간접 사용(세션 확인) | 비밀번호 초기화·비활성화 시 세션이 폐기되므로, 요청마다 세션을 확인하면 따라간다 |
| `identity.user_profile`, `notification_preference`, `account_audit_event` | 무관 | — |
| `document.document` | API로 읽음(B0·본문·메타데이터·색인 원문) | 상태·종류·시간대·평문 차이. §2.2 |
| `document.document_outbox` | 이벤트로 받음 | 이벤트 ID·페이로드 차이. §2.3 |
| `document.document_cc` | 간접 | 참조자가 다른 부서일 때 열람 가능한지 v8 권한표에 없다. §4-⑤ |
| `document.report_draft`, `report_draft_source` | 색인하지 않음 | 초안은 문서가 아니고 24시간 뒤 삭제된다. 확정 문서가 되면 document event로 들어온다 |
| `document.comment` | 색인하지 않음(첫 배포) | 반려 사유도 본문에 없다. 검색 대상 확대는 나중에 결정 |
| `document.document_status_history`, `notification`, `document_star` | 무관 | — |
| `document.library_item` 등(템플릿·블록) | 색인하지 않음 | 문서가 아니며, 범위(`공통`/`서비스팀`/`LAB팀`/`개인`)가 문서 권한과 다르다 |
| `document.calendar*`, `facility`, `improvement_*`, `checklist_state` | 무관 | — |
| `document.parent_mail_*`, `export_job` | 무관 | 학부모 이메일은 `lms_parent` 본문이 아니라 여기에 있다 |
| `document`의 LMS 사본·집계 테이블 | 간접(정형 문서 내용의 원천) | 오목이는 직접 읽지 않는다. 내용은 `report_data`로 고정되어 들어온다. §2.4 |
| `lms.*` 전체 | 무관(직접 접근 금지) | 학습자 ID는 `VARCHAR(20)`으로, Papers 사용자 UUID와 체계가 다르다 |
| `ailab.*` 전체 | 무관 | `lab_report`의 대표 응답만 `report_data`로 들어온다. §5-② |

## 2. 스키마와 현재 코드의 차이

### 2.1 `rag` 스키마 (오목이 소유)

| 테이블 | 스키마 v8 | 현재 코드 | 바꿀 것 |
|---|---|---|---|
| `index_state` | PK `document_id`. `last_received_version`, `last_indexed_version`(NULL 가능), `dept_key`, `doc_status`(한글 4자), `deletion_flag`, `index_status`(`pending`/`indexed`/`failed`/`removed`), `indexed_at`, `created_at`/`updated_at` | PK `(collection, document_id)`. `version`, `deleted`, `chunks`, `indexed_at` | `indexer/state.py` DDL·쿼리 전면 교체. **해시 컬럼이 없어** "해시가 같으면 다시 임베딩하지 않기"는 Qdrant 페이로드의 `content_hash`와 비교한다. 컬렉션 구분 없음 → §4-① |
| `index_offsets` | 없음 | 정수 오프셋 | 삭제(SQS로 대체) |
| `index_failures` | 없음 | 자체 DLQ | 삭제. 실패 횟수는 `rag_inbox.failure_count`, 최종 실패는 SQS DLQ |
| `rag_inbox` | `document_inbox`와 같은 구조. PK `(event_id CHAR(36), consumer_name='Omoki_Service')`, `event_type`, `source_service`, `status`(`processing`/`completed`/`failed`), `failure_count`, `last_error_code`, `aggregate_version`, `source_updated_at`, `received_at`, `processed_at` | 없음 | 새로 만든다. 처리 순서: inbox 행 삽입 → 처리 → 같은 트랜잭션에서 `index_state`·inbox를 `completed`로 커밋 → SQS 삭제 |
| `chat_session` | `id` UUID, `owner_user_id`, `dept_key` NOT NULL, `title` 200, `last_message_at` | 없음 | 새로 만든다. 제목은 첫 질문을 잘라 쓰고 LLM은 쓰지 않는다(기본안). CEO는 `dept_key`가 없다 → §4-② |
| `chat_message` | `id`, `session_id`, `seq`(세션 내 UK), `role`(`user`/`assistant`), `text`(1자 이상), `guardrail_result`(`passed`/`blocked`), append-only | 없음 | 새로 만든다. 컬럼 해석은 §4-③ |
| `chat_citation` | `message_id`, `document_id`, `document_version`, `display_order`. **제목 없음** | 출처 칩 `SourceChip(document_id, version, title)` | 저장할 때 제목을 버린다. 과거 대화를 다시 열면 Document에서 제목을 다시 받아야 하므로, 이때 현재 권한도 함께 확인된다(재확인이 자연스럽게 들어간다) |

### 2.2 `document.document` (API로 읽는 값)

| 항목 | 스키마 v8 | 현재 코드(`common/contracts.py` 등) | 바꿀 것 |
|---|---|---|---|
| 상태 | `작성`/`검토`/`확정`/`반려` (`VARCHAR(4)`) | `DocumentStatus` 영문 5단계, `APPROVED_STATUS="confirmed"` | 한글 4종으로 교체, 승인 = `확정`. Planner 프롬프트의 상태 목록, `routes.py`의 `STATUS_LABELS`, 대역 시드, 테스트도 함께 바꾼다 |
| 종류 | `general`/`lms_summary`/`lms_parent`/`lms_course`/`lab_report` | `DocumentKind`에 `lms_course` 없음 | 추가. Planner 프롬프트(메타데이터 `kind` 필터)도 바꾼다 |
| ID | `CHAR(36)` UUID | `Id` 패턴(최대 80자, UUID 허용) | 타입은 그대로 둔다. 대역·시드·테스트 데이터를 UUID로 바꾼다 |
| 제목 | 1~120자 | `Title` 최대 200 | 그대로 둬도 된다(상위 집합). 120을 넘는 응답은 Document 쪽 오류로 볼 수 있게 120으로 줄이는 것을 권장 |
| 작성자 이름 | `author_name` 40자(작성 당시 이름) | `MetadataRecord.author`(`Name` 80) | 대응된다. 메타데이터 "작성자: 나" 필터는 Document가 `author_user_id`로 처리한다 |
| 본문 | `general`: `body_text`(블록에서 재생성한 평문). 정형 문서: `report_data` JSON, `body_text`는 NULL일 수 있음 | `content` 평문 하나 | 정형 문서의 평문은 Document가 만들어 준다(§2.4). 오목이는 평문만 받는다 |
| 해시 | 컬럼 없음 | B0가 `content_hash`(SHA-256) 일치를 요구 | Document API가 색인용 평문에서 계산해 준다(기본안. 스키마 변경 없음) |
| version | 낙관적 잠금. 상태·우선순위·리뷰어 변경에도 오른다 | 색인 버전과 B0 버전이 다르면 `StaleIndex` | 인덱서가 해시가 같은 version 증가는 페이로드만 갱신해 빠르게 따라가게 한다 |
| 삭제 | soft delete(`deleted_at`) | `IndexSource.deleted` | 대응된다. B0는 삭제 문서를 불허로 돌려줘야 한다(계약에 명시) |
| 시각 | UTC `DATETIME(3)` | `MetadataRecord.created_at` 문자열 앞 10자를 날짜로 출력. 메타데이터 날짜 필터는 KST 기준 | **UTC 문자열을 그대로 자르면 날짜가 하루 어긋날 수 있다.** 받은 값을 KST로 바꾼 뒤 표시한다. 날짜 필터는 "KST 날짜를 Document가 UTC 범위로 바꾼다"를 계약에 명시한다 |
| 그 밖의 컬럼 | `priority`, `reviewer_user_id`, `confirmer_user_id`, `confirmed_at`, `rejection_reason` | 쓰지 않음 | 첫 배포에서는 쓰지 않는다. 메타데이터 질문 확장 후보("검토 중인 내 문서") |

### 2.3 document event (`document_outbox` → SNS·SQS → 오목이)

| 항목 | 스키마 v8 | 현재 코드(`OutboxEvent`) | 바꿀 것 |
|---|---|---|---|
| 이벤트 ID | `event_id CHAR(36)` UUID | `event_id: int`, 오프셋 비교 | 문자열 UUID로 바꾸고 순서 비교를 없앤다. 멱등은 `rag_inbox`가 맡는다 |
| 페이로드 | `document_id`, `version`, `dept`, `kind`, `status`, deletion flag | `document_id`, `version`, `event_type`(`upserted`/`deleted`) | 삭제 여부는 deletion flag로 판단한다. dept·status는 `index_state`에 먼저 기록하되, **색인 내용은 항상 Document에서 다시 조회한 값**을 쓴다 |
| 공통 필드 | `aggregate_type`, `aggregate_id`, `schema_version`, `aggregate_version`, `source_updated_at` (`lms_outbox`와 같은 구조) | 없음 | `schema_version`을 모르는 값이면 처리하지 않고 실패로 남긴다(DLQ) |
| 순서 | 보장 없음. `last_received_version` 이하는 무시(R28.3) | 오프셋 순서 처리 | 버전 비교로 바꾼다. 삭제 이벤트는 버전과 관계없이 Document에 현재 상태를 확인한 뒤 반영한다 |

### 2.4 정형 문서의 색인용 평문 (Document가 만들어 오목이에 주는 값)

기획서 238~239·293·382~385행 기준으로 각 문서에 담기는 내용은 다음과 같다. `report_data`의 필드 형식(R20·R22·R27)은 스키마 문서에 정의되지 않아 Document 담당에게 받아야 한다.

| 종류 | 부서 | 내용 | 개인정보·위험 | 평문 변환 요청(기본안) |
|---|---|---|---|---|
| `lms_summary` | 서비스팀 | 기간, 학습자별 표(이름·이벤트 수·영상 시청 수·퀴즈 응시 수·평균 점수), 강좌별 진도 요약 | **학습자 이름과 점수**(학생, 미성년자일 수 있음) | 표를 "학습자 · 항목: 값" 줄로 펼친다 |
| `lms_parent` | 서비스팀 | 학습자 이름, 기간, 수강 강좌·진도, 퀴즈 점수와 평균, 한 줄 요약. 학부모 이메일과 로그 원본은 넣지 않는다 | **학습자 1명의 이름과 성적** | 같음. 외부 전송 범위(§5-①)가 정해지기 전에는 색인하지 않는다 |
| `lms_course` | 서비스팀 | 강좌 집계 숫자, LLM이 생성한 근거·제안 문장 | 수강평 인용이 들어갈 수 있다 | 섹션 제목 + 문장 + 수치 |
| `lab_report` | LAB팀 | 실험 요약(실행 시각·작성자·CSV 파일명), 모델 비교 표, 지표, **모델별 대표 응답**(기본 최대 3건) | 대표 응답은 외부 모델의 출력과 평가용 프롬프트다(§5-②) | 대표 응답은 별도 구획으로 표시한다 |

## 3. 오목이 코드 변경 목록 (스키마 정합)

| 파일 | 변경 | 담당 경로 |
|---|---|---|
| `common/contracts.py` | `DocumentStatus` 한글 4종, `APPROVED_STATUS="확정"`, `DocumentKind`+`lms_course`, `OutboxEvent`(UUID·deletion flag·dept·kind·status·schema_version), `IndexSource`(변경 없음 또는 `report_data_version` 정보), `Title` 120 검토 | 미배정(연동 계획 0단계에서 결정) |
| `common/config.py` | 운영은 `rag` 계정만. 대역용 identity·document 계정은 로컬 전용으로 분리 | 미배정 |
| `search/planner.py` | 프롬프트·스키마의 상태·종류 목록 | security |
| `search/routes.py` | `STATUS_LABELS` 제거(값이 이미 한글), 메타데이터 날짜 KST 변환 | security |
| `search/retrieval.py` | Qdrant 후보 필터(`approved` = `확정`, 부서 `service`/`lab`), 문서 ID 지정 조회 경로 | security |
| `search/services.py` | Document·Identity 실제 계약으로 교체(5단계) | security |
| `indexer/state.py` | `index_state` v8, `rag_inbox` 신설, `index_offsets`·`index_failures` 삭제 | infra |
| `indexer/consumer.py` | 버전 비교 방식, 해시가 같으면 페이로드만 갱신, 삭제 처리 | infra |
| `indexer/source.py` | SQS 소비(운영), 대역 폴링(로컬) | infra |
| `indexer/qdrant_index.py` | 페이로드 `status` 한글, 페이로드만 갱신하는 연산 추가 | infra |
| `standins/*` | 사용자 UUID, CEO 부서 NULL, 문서 상태·종류 v8, `body_text`/`report_data` 흉내, outbox UUID와 페이로드, soft delete | 미배정 |
| `eval/`, `tests/` | 위 값 변경 반영 | 미배정·security |
| 신규 대화 저장 모듈 | `chat_session`·`chat_message`·`chat_citation` 저장·조회(소유자 확인) | fullstack(`api/`) |

**순서**: 계약 타입(`contracts.py`)과 대역을 먼저 바꾼다. 그다음 search·indexer를 고친다. 테스트는 사람이 `/check`를 요청할 때 확인한다.

## 4. 스키마 해석·변경이 필요한 곳 (팀장·담당 확인)

1. **`index_state` 컬렉션 구분**: 문서당 1행이라 임베딩 모델을 바꿀 때 블루그린 재색인을 할 수 없다. 둘 중 하나를 정한다.
   - `collection` 컬럼을 PK에 추가한다(스키마 변경).
   - 모델 교체 시 중단하고 전체를 재색인한다.
2. **`chat_session.dept_key` NOT NULL**: CEO는 부서가 없어 세션을 만들 수 없다. 둘 중 하나를 정한다.
   - NULL을 허용한다(스키마 변경).
   - CEO용 값을 약속한다(예: `all`). `dept_key` CHECK가 `service`/`lab`만 허용하는지 원본 정의를 확인해야 한다.
3. **`chat_message.guardrail_result`의 해석**
   - 해석안
     - user 메시지: 입력 가드 결과(`passed`/`blocked`)
     - assistant 메시지: 출력 검사 결과
     - 고정 문구 응답(근거 없음·사용 불가 등): `passed` + 해당 문구
   - 이렇게 해석하면 스키마 변경 없이 저장할 수 있다. 다만 "근거 없음"과 "사용 불가"를 구분할 수 없다.
   - 구분이 필요한지(화면에서 재시도 버튼을 보일지 등) 풀스택과 정한다.
   - 공격으로 차단된 질문 원문을 DB에 남길지도 보안 결정이 필요하다. 기본안은 남기되 화면에는 보이지 않는 것이다.
4. **보안 감사 저장소**: `rag`에 감사 테이블이 없다. 기본안은 Loki 구조화 로그다(스키마 변경 없음).
5. **참조자(`document_cc`)의 열람 범위**: v8 권한표는 부서 기준뿐인데, 스키마는 다른 부서 사용자도 참조자로 넣을 수 있다. Document가 참조자에게 열람을 허용하면, 오목이의 Qdrant 부서 필터가 그 문서를 후보에서 빼서 검색이 안 될 뿐이다. 유출은 아니다. 열람 허용 여부를 풀스택에 확인하고, 허용한다면 후보 필터를 "부서 또는 참조자"로 넓힐지 정한다.
6. **`report_data` 형식**: 스키마 문서 밖(R20·R22·R27)이다. Document 담당에게 형식과 평문 변환 책임을 확인한다.
7. **MySQL 버전**: 스키마 문서는 8.0을 전제하는데 RDS는 8.4다. 오목이 DDL에는 영향이 없지만 인프라에 알린다.

## 5. 보안 관점에서 스키마가 드러낸 것

1. **학생 개인정보**: `lms_summary`·`lms_parent`는 학습자 이름과 성적을 담는다. 색인하면 OpenAI(임베딩)로 가고, 근거로 쓰이면 DeepSeek(생성)로 간다. 기본안은 전송 범위 결정 전에는 두 종류를 색인에서 빼는 것이다. 서비스팀 내부 질문에서 이 문서들은 검색되지 않는다.
2. **`lab_report` 대표 응답은 신뢰할 수 없는 텍스트다**: 후보 모델의 출력과 평가용 프롬프트(공격 프롬프트일 수 있음)가 그대로 들어간다. 근거로 검색되면 간접 프롬프트 주입 경로가 된다.
   - 생성 단계는 근거를 데이터로만 다루고(지금의 canary·출처 검사 유지), 평문 변환 시 대표 응답 구획을 표시해 Planner·생성 프롬프트가 구분할 수 있게 한다.
   - `eval/`에 "근거 안의 지시문" 사례를 추가한다.
3. **`general` 문서도 사용자가 쓴 자유 텍스트다**: 같은 간접 주입 위험이 있다. 2번과 같은 방어를 공통으로 적용한다.
4. **보존**: 대화 이력(`chat_*`)의 보존 기간·삭제 규칙이 스키마의 보존 표에 없다. 공격 질문 원문까지 저장되므로 보존 기간을 정해야 한다(보안 결정).
