# LMS 기준 정보 종료·삭제 동기화 설계

- 상태: 설계 승인(사용자, 2026-12-18). 구현 전이며 DB 스키마·공개 API·이벤트 계약 변경은 팀장 확인 후 시작한다(§6).
- 결정 기록: [ADR-20261218-lms-reference-lifecycle](../adr/ADR-20261218-lms-reference-lifecycle.md)
- 트랙: fullstack (`apps/lms_api`, `apps/lms_web`, `apps/document`, `packages/schemas`)
- 선행: [LMS 보호자 동의와 기준 정보 동기화](../adr/ADR-20261216-lms-consent-reference.md), `apps/lms_api/CONSENT_REFERENCE.md`

## 1. 목적

LMS 기준 정보(학습자·강좌·섹션·콘텐츠·문항)는 **upsert 스냅샷**으로만 Document에 전달된다. 항목이 사라지거나 강좌가 종료돼도 Document에는 알려지지 않고 사본이 영구히 남는다. 이를 다음 두 시나리오에 맞게 처리한다.

1. **이력 없는 항목 정정**: 잘못 만든 강좌·섹션·콘텐츠·문항을 LMS에서 지운다(이력이 없을 때만 가능).
2. **이력 있는 강좌의 종료**: 과거 집계·보고서·학습 이력은 보존하고, 신규 수강·신규 개선 기록·활성 목록에서만 제외한다.

**원칙: Document 사본은 절대 지우지 않는다.** 집계기는 로그가 가리키는 콘텐츠가 사본에 없으면 `COURSE_REFERENCE_INCOMPLETE`로 집계 전체를 실패시킨다. 삭제는 사본에 "종료/삭제됨" 표시를 붙이는 것으로만 전달한다.

## 2. 범위

**목표**
- 이력 없는 항목의 삭제와 강좌 종료/복원이 Document에 순서·중복·유실에 안전하게 전달된다.
- Document의 과거 집계·보고서·개선 기록은 종료/삭제 이후에도 읽힌다.
- 종료된 강좌는 LMS 목록과 신규 수강, Document의 신규 개선 기록 대상에서 제외된다.
- 배포 직후 불필요한 이벤트가 쏟아지지 않는다(기존 항목은 변경 없음).

**비목표 (후속)**
- **학습자 삭제·탈퇴·개인정보 파기**(별도 설계, 보안 담당 협의). 이 설계는 학습자 누락을 감지하면 **중단**한다.
- 섹션·콘텐츠·문항의 "종료"(강좌 안에서 콘텐츠 교체). 이들은 이력이 없을 때의 삭제만 다룬다.
- LMS 관리 UI·편집 API. 쓰기 경로는 운영 CLI다.
- Document 데이터(로그·후기·보고서)의 보관·파기 기한 정책.
- 종료 강좌를 이용한 신규 수강평·퀴즈 제한 등 세부 LMS 정책 변경.

**안티 목표**
- 이력 있는 항목을 사라진 것처럼 보이게 하거나 과거 보고서를 바꾸지 않는다.
- 운영 실수(빈 DB 대상 실행 등)로 대량 삭제 이벤트가 나가지 않는다.
- 새 기능이 배포 순서를 어길 때 데이터를 오염시키지 않는다.

## 3. 현재 상태 (코드로 확인한 사실)

| 항목 | 현재 |
|---|---|
| 동기화 | `sync-reference.ts`가 학습자·강좌·섹션·콘텐츠·문항을 엔터티별 전체 스냅샷으로 `enqueueReference`한다. `lms_reference_state`는 해시와 revision만 갖는다. 내용이 같으면 이벤트 없음. **삭제를 감지하지 않는다.** |
| LMS 편집 | 카탈로그 편집 API·관리 UI 없음. 시드나 직접 SQL로 변경하고 CLI를 다시 실행한다. |
| 삭제 가능성 | `learning_log`·`content_progress`·`completion`·`enrollment`·`course_review`가 학습자·강좌·콘텐츠를 외래키(RESTRICT)로 참조한다. **이력이 있는 항목은 하드 삭제할 수 없고**, 종료를 표현할 상태 컬럼도 없다. |
| Document 사본 | `document_lms_reference(entity_kind, entity_id, revision, payload, source_hash, occurred_at)`. 수신기는 더 큰 revision만 반영하고 같은 revision의 다른 내용은 오류다. 지우는 경로가 없다. |
| 사본 소비자 | 강좌 분석 집계기(전체 사본 읽음, 참조 누락 시 실패), 학습 대시보드 집계기(강좌 맵), 개선 기록(`improvements/service.ts`: 강좌 목록·강좌·콘텐츠 조회), 학부모 메일(학습자만). |
| 이벤트 계약 | `packages/schemas/src/lms/v1/reference.ts`의 `lmsReferenceSchema`(비엄격 `z.object`). `lms.reference.updated`는 SNS `message_type=reference`로 기본 큐에 전달된다. |
| 수강 시작 | `learning.ts`의 `course_start`(콘텐츠 종류 `track`)가 `enrollment`를 만든다. |
| 정책 문서 | 기획서에 기준 정보 삭제·종료 정책이 없다(점검표에 "보관·파기 기한" 칸만 존재). 따라서 이 설계는 `[설계 필요]` 항목이다. |

## 4. 접근 방식

| | 내용 | 장점 | 단점 |
|---|---|---|---|
| **A (선택)** | 종료/삭제를 **수명주기 표시**로 기준 정보 스냅샷 revision에 실어 보낸다. Document는 사본을 유지하고 표시만 붙인다. | 기존 revision·중복·역순 규칙 재사용. 사본이 사라지지 않아 집계기 안전 | 컬럼 3개와 계약 확장이 필요 |
| B | 전체 스냅샷을 보내고 "이번에 없으면 삭제"로 추론 | 스키마 변경이 적다 | 지연·부분 실패 시 누락과 삭제를 구분할 수 없다. 스냅샷 완결 표지·세대 관리가 새로 필요 |
| C | Document 사본 하드 삭제(이력 없을 때만) | 단순 | 종료를 표현할 수 없고 이력 있는 항목은 어차피 못 지운다. 사본 재생성과 충돌 |

A를 선택한다(사용자 승인).

**승인된 설명에서 단순화한 점**: 처음에는 LMS 동기화 상태 테이블에 마지막 payload를 보관하는 안을 말했지만, **Document가 이미 마지막 payload를 사본으로 가지고 있어** 삭제 신호에 데이터가 필요 없다. 그래서 LMS 상태 테이블에는 `removed_at`만 추가한다.

## 5. 설계

### 5.1 수명주기 모델

| 상태 | 의미 | 표현 |
|---|---|---|
| `active` | 정상 | 기본 |
| `retired` | 이력은 있고 강좌만 종료 | 강좌(track) 기준 정보의 `retired_at` |
| `removed` | LMS에서 삭제됨(이력 없음) | `document_lms_reference.removed_at` |

- 종료(`retired`)는 **강좌 단위만**이다. 섹션·콘텐츠·문항은 소속 강좌가 종료되면 소비자가 상속해 비활성으로 본다.
- `removed`는 강좌·섹션·콘텐츠·문항에 쓴다. 학습자는 대상이 아니다.
- 복원: 종료 해제(`retired_at` 제거) 또는 같은 ID의 재생성은 **더 높은 revision의 일반 스냅샷**으로 표시를 푼다.

### 5.2 이벤트 계약 (`packages/schemas/src/lms/v1`)

- `lmsReferenceSchema`의 `track` 데이터에 선택 필드 `retired_at: ISO8601`을 추가한다. **값이 없으면 필드 자체를 넣지 않는다**(null을 넣지 않는다). 그래야 기존 강좌의 canonical payload 해시가 바뀌지 않아 배포 직후 revision 증가·이벤트가 생기지 않는다.
- 삭제용 변형을 추가한다: `{ entity_id, revision, kind: 'track'|'section'|'content'|'question', removed_at: ISO8601 }`. `data`가 없다. 같은 `lms.reference.updated` 이벤트의 payload를 이 둘의 union으로 정의한다.
- `learner` kind는 삭제 변형을 허용하지 않는다.
- 스키마 테스트: 종료/삭제/복원 라운드트립, 학습자 삭제 거부, 기존 payload가 그대로 통과(하위 호환), `retired_at: null` 거부.

### 5.3 LMS 변경 (`apps/lms_api`)

**마이그레이션 007**

```sql
ALTER TABLE track ADD COLUMN retired_at DATETIME(3) NULL;
ALTER TABLE lms_reference_state ADD COLUMN removed_at DATETIME(3) NULL;
```

**운영 CLI**

- `retire:track -- <track_id> [--restore]`: 한 트랜잭션에서 `track.retired_at`을 설정(복원은 NULL)하고 `enqueueReference`로 강좌 스냅샷을 새 revision으로 기록한다. 이미 같은 상태면 아무것도 하지 않는다(멱등).
- `sync:references`: 기존 upsert 후 **삭제 감지 단계**를 추가한다.
  - `lms_reference_state`에 있고 `removed_at IS NULL`인데 원본에 없는 `track·section·content·question`을 삭제 후보로 본다.
  - 기본 동작은 **후보를 출력하고 비정상 종료 코드로 끝낸다(적용 안 함)**. `--apply-removals`를 줘야 삭제 이벤트를 기록한다. 빈 DB나 잘못된 환경에서 실행해 대량 삭제가 나가는 사고를 막는다.
  - 적용 시 엔터티마다 revision을 올리고 `source_hash = digest('removed')`, `removed_at = now`를 기록하고 삭제 변형을 Outbox에 넣는다.
  - 원본에 다시 나타난 엔터티는 일반 upsert 경로가 해시 차이로 새 revision을 만들고 `removed_at`을 비운다.
  - `learner` kind의 상태 행이 원본에 없으면 **즉시 중단**(오류 `LEARNER_MISSING`, 이벤트 없음). 개인정보 파기 설계 전까지의 안전장치다.
- 삭제 후보 판단은 `lms_reference_state`와 원본 ID 집합 비교만 쓴다. 이력 있는 항목은 원본 외래키 때문에 원본에서 사라질 수 없으므로 삭제 후보가 되지 않는다.

**공개 API·동작**

- 카탈로그 목록·검색은 종료된 강좌를 제외한다(`retired_at IS NULL`). 강좌 상세는 ID로 계속 조회되며 응답에 선택 필드 `retired_at`을 포함한다.
- `course_start`: 종료된 강좌에 **기존 수강 이력이 없는 학습자**의 시작은 409 `TRACK_RETIRED`. 이미 수강 중인 학습자의 학습 기록은 계속 받는다.
- LMS 웹(`apps/lms_web`): 종료 강좌 상세에 "종료된 강좌" 표시와 신규 시작 비활성만 추가한다. 기존 디자인·토큰 유지.

### 5.4 Document 변경 (`apps/document`)

**마이그레이션** (번호는 구현 시점의 다음 번호. 022는 [메일 전달 결과 설계](2026-12-18-parent-mail-delivery-events.md)가 예약했다)

```sql
ALTER TABLE document_lms_reference ADD COLUMN removed_at DATETIME(3) NULL;
```

**수신기 (`learning/receiver.ts`)**

- 일반 스냅샷(higher revision): 기존대로 payload·해시·revision을 갱신하고 **`removed_at`을 비운다**. `retired_at`은 payload 안에 있다.
- 삭제 변형:
  - 사본이 있고 `copy.revision < event.revision`: `removed_at` 설정, `revision`·`source_hash` 갱신, **payload는 그대로 유지**.
  - `copy.revision >= event.revision`: 이미 처리됨(과거 이벤트). 같은 revision인데 해시가 다르면 기존처럼 오류(`REFERENCE_CONTENT_CONFLICT`).
  - **사본이 아직 없으면** 오류 `REFERENCE_NOT_YET_RECEIVED`를 던져 ACK하지 않는다. 큐 재전달 후 정상 수신되며 5회 초과 시 DLQ. LMS는 상태 행이 있는(= 이미 동기화된) 엔터티에 대해서만 삭제를 보내므로 영구 미도착은 정상 경로에서 없다.
- 순서 뒤바뀜: revision 비교만으로 결정되므로 "삭제 → 이전 갱신" 도착도 무시된다.
- 배포 전 구버전 수신기는 새 payload union을 파싱하지 못해 DLQ로 보낸다. 그래서 §5.8 배포 순서가 중요하다.

**소비자별 처리** (`lifecycle` 도우미 하나로 계산: `removed_at` 있음 → `removed`, 강좌 `retired_at` 있음 → `retired`, 그 외 `active`. 섹션·콘텐츠·문항은 소속 강좌 상태를 상속)

| 소비자 | 처리 |
|---|---|
| 강좌 분석 집계기 | 사본은 그대로 읽으므로 `COURSE_REFERENCE_INCOMPLETE` 위험이 없다. 결과에 **로그가 있거나 `active`인 강좌만** 포함한다(`removed`이면서 로그가 없는 강좌는 제외). 응답 요약·상세에 선택 필드 `lifecycle: 'active'|'retired'|'removed'`를 추가한다(비엄격 스키마, 하위 호환). 비교 완강률 계산은 변경하지 않는다. |
| 학습 대시보드 집계기 | 이력 집계에 필요하므로 사본을 그대로 쓴다. 동작 변경 없음. 종료/삭제 사본이 섞인 입력에서 결과가 같음을 회귀 테스트로 확인한다. |
| 개선 기록 | 강좌 목록(`courses()`)은 활성 강좌만 반환한다. 새 기록 생성은 종료/삭제된 강좌·그 콘텐츠에 409 `COURSE_RETIRED`. **기존 기록 조회·수정은 그대로**(사본 payload로 이름을 해석). |
| 강좌 분석 보고서 초안·확정 | 종료 강좌도 허용(과거 분석이 필요할 수 있음). 집계 응답의 `lifecycle`이 데이터에 실려 보고서가 종료 강좌임을 표시할 수 있다(표시 변경은 후속). |
| 학부모 메일 | 학습자 사본만 사용하므로 영향 없음. |

### 5.5 오류와 경계 사례

- **중복 이벤트**: 같은 revision·같은 해시는 처리 완료로 기록하고 변경 없음.
- **재생성(같은 ID)**: 삭제 후 같은 ID가 다시 생기면 일반 스냅샷이 더 높은 revision으로 삭제 표시를 푼다. 기존 로그와 연결이 되살아나므로 이력 없는 정정만 쓰는 정책상 드문 경우다.
- **대량 삭제 사고**: `--apply-removals` 없이는 적용되지 않는다. 적용 시 건수와 목록을 출력한다.
- **부분 실패**: 삭제 감지는 동기화 트랜잭션 안에서 기록하므로 상태와 Outbox가 함께 롤백된다.
- **종료 중인 강좌에 후기·수강평**: 변경 없음(과거 이력 보존이 우선).

### 5.6 DB·API·권한 영향

| 항목 | 변경 |
|---|---|
| LMS DB | `track.retired_at`, `lms_reference_state.removed_at` (마이그레이션 007) |
| Document DB | `document_lms_reference.removed_at` |
| 이벤트 계약 | `lms.reference.updated` payload에 종료 필드와 삭제 변형 추가(`packages/schemas`) |
| LMS 공개 API | 목록·검색 필터, 상세 `retired_at`, `TRACK_RETIRED` 409 |
| Document 공개 API | 강좌 분석 `lifecycle` 선택 필드, 개선 기록 `COURSE_RETIRED` 409 |
| DB 권한 | 운영 CLI 계정에 `track(retired_at)` UPDATE와 `lms_reference_state` UPDATE. 공개 API 계정은 `track` SELECT만 추가 |
| 인프라 | 변경 없음(기존 SNS/SQS/DLQ 재사용) |

### 5.7 검증 계획

- **스키마**: 5.2의 테스트.
- **LMS 단위/통합(실제 MySQL 격리 테이블)**: 종료/복원 멱등, 같은 상태 재실행 무이벤트, 삭제 감지(후보만 출력/적용), 재생성, 학습자 누락 중단, 빈 DB 보호, 기존 강좌 해시 불변(이벤트 0건), 목록 제외·상세 `retired_at`, `course_start` 409와 수강 중 학습자 허용.
- **Document 수신기**: revision 순서 조합(갱신→삭제, 삭제→갱신, 중복, 같은 revision 다른 해시), 사본 없음 재시도 후 성공, 표시 해제, 사본 payload 유지.
- **소비자**: 종료/삭제 사본이 섞인 입력에서 집계 결과 동일성(기존 강좌 payload 바이트 동일), 개선 기록 409와 기존 기록 조회, 로그 없는 삭제 강좌 제외.
- **전달 검증**: 기존 `check-reference-delivery.mjs`(LocalStack SNS/SQS)에 삭제·종료 이벤트 추가.
- **프론트(lms_web)**: 종료 표시·시작 비활성·모바일 390px·기존 디자인 유지.

### 5.8 배포 순서

1. `packages/schemas` + Document 마이그레이션 + Document 수신기·소비자 배포(새 payload를 받을 수 있게). **이 단계가 먼저**다.
2. LMS 마이그레이션 007, LMS API/웹 배포.
3. 운영 CLI로 필요한 `retire:track` 또는 `sync:references`(삭제 후보 확인 후 `--apply-removals`) 실행.
4. Document에서 반영 확인(집계 `lifecycle`, 개선 기록 목록).

배포 직후에는 기존 항목의 해시가 변하지 않으므로 이벤트가 새로 생기지 않는다.

## 6. 팀장 확인이 필요한 항목

루트 CLAUDE.md §3에 따라 구현 시작 전에 확인한다.

- DB 스키마: LMS `track.retired_at`·`lms_reference_state.removed_at`, Document `document_lms_reference.removed_at`.
- 공개 API 계약: LMS 카탈로그 목록 필터·상세 `retired_at`·`TRACK_RETIRED` 409, Document 강좌 분석 `lifecycle`, 개선 기록 `COURSE_RETIRED` 409.
- 서비스 간 이벤트 계약 변경(`lms.reference.updated` payload 확장)과 배포 순서 제약.
- DB 계정 권한 추가(운영 CLI 계정). 보안·인프라 담당과 연결.

## 7. 제 판단으로 정한 값 (바로잡아 주세요)

| 항목 | 정한 값 | 이유 |
|---|---|---|
| 종료 단위 | 강좌(track)만, 하위는 상속 | 콘텐츠 교체는 완강 판정이 흔들려 후속 |
| 삭제 적용 안전장치 | 기본은 후보 출력, `--apply-removals`로만 적용 | 빈 DB·잘못된 환경 사고 방지 |
| 학습자 누락 | 중단(`LEARNER_MISSING`) | 개인정보 파기 설계 전 안전장치 |
| 종료 강좌 신규 시작 | 이력 없는 학습자만 409, 수강 중이면 허용 | 진행 중인 학습을 막지 않는다 |
| 사본이 없는 삭제 이벤트 | 재시도(최대 5회 후 DLQ) | 순서 역전을 흡수하되 사본을 임의 생성하지 않는다 |
| 종료 필드 | 값이 없으면 필드 자체를 생략 | 기존 해시 불변 → 배포 직후 이벤트 폭주 방지 |
| 집계 포함 규칙 | 로그가 있거나 활성인 강좌만 | 로그 없는 삭제 강좌가 목록에 남지 않게 |
| 보고서 초안 | 종료 강좌도 허용 | 과거 분석 수요 |
| 사본 payload 보관 위치 | LMS가 아니라 Document 사본 | Document가 이미 갖고 있어 LMS 컬럼 불필요 |
| LMS 상세 응답 | 종료 강좌도 조회 가능 | 수강 중 학습자 열람 유지 |

## 8. 열린 사항 (구현 단계에서 확정)

- Document 마이그레이션 번호(메일 전달 결과 설계와의 선후).
- LMS 웹 "종료된 강좌" 표시 문구·위치(기존 디자인 안에서).
- 종료 강좌의 후기 작성 허용 여부(현재는 변경 없음).
- 운영 CLI 실행 절차를 인계 문서에 추가(실행 계정, 확인 순서).
