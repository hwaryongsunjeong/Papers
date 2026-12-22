# Papers v8 서비스별 DB 스키마

2026-12-22 · [SPEC](../SPEC.md) · [기획서](Papers_기획서_v8.md) · [공개·내부 API](../../contracts/openapi/README.md)

## 적용 범위

| 서비스 | 기준 SQL | 주요 변경 |
| --- | --- | --- |
| [Identity](#identity-스키마) | [001~006](../../apps/identity/migrations-v2) | 초기화 이력, 비활성 계정 삭제 기한과 처리자 |
| [LMS](#lms-스키마) | [001~008](../../apps/lms_api/migrations) | 기준 정보 종료·삭제와 수강평 분석 대기열 |
| [Document](#document-스키마) | [001~025](../../apps/document/migrations-v2) | SES 전달 이벤트, 기준 정보 삭제 시각, 강좌 초안과 자동 보고서 비동기 작업 |

풀스택의 물리 구조는 위 SQL을 순서대로 적용한 결과를 기준으로 한다. 각 서비스의 마이그레이션 관리 테이블은 업무 목록에서 제외했다. AI Lab·RAG 절은 담당 트랙의 설계 범위로 유지한다. [이전 논리 설계](https://github.com/hwaryongsunjeong/Papers/blob/7e0ebadf/docs/product/db-schema-v8.md)의 R·D 번호는 요구사항 추적용이다.

[수강평 분석](#수강평과-항목별-감정-분석) · [문서 검토](#문서와-검토-이력) · [보고서 생성](#서비스팀-보고서-생성) · [내보내기와 메일](#내보내기와-학부모-전달)

### 업무 규칙

- LMS 강좌 난이도는 `basic`/`intermediate`/`advanced`를 쓰고 화면에는 초급/중급/고급으로 표시한다. LMS의 강사 이름은 Document로 복제해 강좌 분석 보고서에 저장한다.
- 수강평 작성자의 완강 여부는 후기 최초 작성 시점을 기준으로 저장한다. 강좌 완강은 최신 계약대로 완료한 영상·퀴즈 수를 전체 영상·퀴즈 수로 나눈 진도율(정수 내림)이 90% 이상인 때다. 최초 완강 시각을 보존하며 취소하지 않는다. 전체 콘텐츠가 0개이면 진도는 0%다.
- 대시보드는 한국 시간으로 전일까지 최근 7일·30일을 매일 09:00에 집계한다. 늦게 도착한 이벤트가 영향을 준 기간은 다음 집계에서 재계산한다. 학기 경계는 별도 설정한다.
- 영상 구간은 30초 단위로 집계하며, 일시정지를 제외한 구간별 재생 시간이 해당 구간 길이 이상이면 정상, 부족하면 이탈로 분류한다. 배속을 반영한 영상 재생 길이로 판정하므로 30초 구간을 2배속으로 15초 동안 전부 시청하면 정상이다. 기존의 5분 일시정지 기준은 사용하지 않는다.
- 보고서의 수치는 사본·집계에서 계산하고 생성 모델은 설명·개선 가설을 작성한다. 표본 10건 미만이면 표본 부족을 표시한다. 학생 통합본과 학부모용은 기획대로 유지하며 학습 로그의 사용자 지정 10개 필드를 원천으로 사용한다. 10개 항목의 백엔드 활용과 보고서의 화면 표시를 분리하며, 학부모용 화면은 기존 기획의 요약 구성을 따른다.
- 기준 정보 등 변경 가능한 원본은 엔티티별 단조 증가 버전으로 소비 순서를 판정한다. 일시 실패는 최대 5회 처리 시도 후 DLQ에 보내고, 운영자가 원인을 확인한 뒤 기존 이벤트 ID로 재처리한다. 이벤트 계약의 기존 시간값과 세부 envelope는 계약 담당과 정합시킨다.
- 메일 워커는 예약 시각이 지난 요청을 선점하고 발송 직전에 LMS 동의를 확인한다. SES 접수와 전달·반송은 별도 상태로 관리한다.
- AI Lab 지표는 고정 6개로 제한하지 않는다. 정의되지 않은 응답 점수는 NULL이다. 보고서 요청은 대기·처리 중·완료·실패를 구분하고 같은 요청 ID로 재시도한다. 보고서 요청 처리 중에는 새 실험을 시작할 수 없다. 생성 결과는 최신 계약대로 화면이 Document API를 폴링해 확인하며 완료 이벤트는 사용하지 않는다(사용자 결정).
- `ADMIN` 역할, 영문 enum과 JSON `snake_case`를 사용한다. 관리자 비밀번호 초기화와 직원 삭제는 각각 최소 처리 이력을 남긴다. 오목이의 대화와 인용은 영구 저장하지 않는다.
- `ADMIN` 역할, 영문 enum 및 JSON `snake_case`, 오목이 대화·인용 무저장은 기존 결정을 유지한다. 2026-12-18부터 관리자 비밀번호 초기화에 한해 최소 이력을 기록한다([Identity 계약](../../contracts/specs/identity.md), [설계 결정](../../tracks/fullstack/docs/adr/ADR-20261218-identity-password-reset-events.md)).

### 기준 플랫폼

- **MySQL 8.0** 단일 RDS 인스턴스(`MySQL_Instance`). 서비스마다 스키마 1개와 전용 계정 1개.
- 스키마·테이블·텍스트 컬럼은 `utf8mb4`를 사용한다. 일반 이름·검색 텍스트와 로그인 이메일은 `utf8mb4_0900_ai_ci`, 정확히 일치해야 하는 기술 식별자·이벤트 키·체크리스트 키는 `utf8mb4_0900_bin`을 사용한다(사용자 결정). 같은 값을 참조하는 FK 및 서비스 간 사본은 타입·길이·collation을 일치시킨다. UUID는 입력 시 소문자 표준 형식으로 검증한다.
- CHECK 제약, 생성 컬럼(generated column), 함수 인덱스는 MySQL 8.0 기능을 전제로 한다.

### 스키마 목록

| 스키마 이름 | 소유 서비스 | Glossary 명 |
|---|---|---|
| `identity` | Identity_Service | Identity_DB |
| `document` | Document_Service + DocExport_Worker | Document_DB |
| `lms` | LMS_API | LMS_DB |
| `ailab` | AILab_Service | AILab_DB |
| `rag` | Omoki_Service | Omoki_DB |

AILab_DB의 스키마 이름은 사용자 결정에 따라 `ailab`을 사용한다.

### 공통 규칙 (R1)

- **스키마 경계(D2, R1.4·R1.5):** 같은 스키마 안의 테이블끼리만 FK·뷰·트리거·루틴을 둔다. 다른 서비스가 소유한 엔티티는 FK 없이 ID 값만 저장하는 `Cross_Service_Reference` 컬럼으로 두고, 컬럼 타입·길이는 원본 스키마의 ID 컬럼과 같게 맞춘다. 각 계정은 자기 스키마에만 읽기·쓰기 권한을 가진다(R1.2·R1.9).
- **시각(R1.6):** 모든 일시 컬럼은 UTC로 저장한다. 타입은 `DATETIME(3)`(밀리초, 타임존 오프셋 없음)을 기본으로 쓴다. 날짜만 필요한 값은 `DATE`.
- **문자셋(R1.7):** `utf8mb4`로 한글·4바이트 이모지를 그대로 저장한다.
- 기본 키는 업무에 맞게 단일 키나 복합 키를 사용한다. 생성·갱신·발생·수신 시각은 테이블마다 구분한다.
- 이름은 사용자 ID와 함께 저장해 일반적인 개명 후에도 작성 당시 값을 유지한다. 직원 계정 삭제는 예외로, 삭제 UUID와 일치하는 구조화된 표시 이름만 교체한다.
- **ID 타입 규약:** UUID는 `CHAR(36)`, 업무 키 `user_id`/`track_id`/`content_id`는 `VARCHAR(20)`, `log_id`는 `CHAR(36)`. 내부 대리 키는 `BIGINT UNSIGNED AUTO_INCREMENT`.
- **API·이벤트 JSON:** 최신 계약의 `snake_case` 필드명과 영문 enum을 사용한다. 아래 화면 코드에서 인용한 camelCase 보고서 구조는 화면의 현행 표현이며 서버 JSON 계약이 아니다.
- 고정된 상태는 DB 제약과 애플리케이션 스키마로 검사한다. 수강평 분석 항목은 LMS 코드에서 관리한다.

---

## Architecture

배포·메시지 인프라·서빙 아키텍처는 별도 문서([인프라 아키텍처 v8](../../tracks/infra/docs/architecture-v8.md))가 담당한다. 이 문서의 아키텍처 관점은 **데이터 소유권과 스키마 경계**로 한정한다.

```mermaid
flowchart LR
    subgraph RDS["MySQL_Instance (RDS MySQL 8.0)"]
        ID[(identity)]
        DOC[(document)]
        LMS[(lms)]
        AI[(ailab)]
        RAG[(rag)]
    end
    ID -- "세션·사용자·삭제 UUID 조회 응답" --> DOC
    LMS -- "학습 로그·상세·후기·기준 정보" --> DOC
    DOC -- "문서 변경" --> RAG
    DOC -- "export / mail request" --> WORKER[DocExport_Worker]
    AI -- "report-requested" --> DOC
```

- 서비스마다 스키마 1개·계정 1개. 계정은 자기 스키마에만 읽기·쓰기 권한(R1.2·R1.9).
- 같은 스키마 안에서만 FK·뷰·트리거·루틴. 서비스 간 참조는 FK 없는 ID 값(Cross_Service_Reference)(R1.4·R1.5).
- 데이터 흐름의 화살표는 API·메시지 관계다. 서비스 간 직접 JOIN은 허용하지 않는다. 내보내기와 메일은 별도 SQS 큐를 소비한다.

## Components and Interfaces

API·이벤트의 URL·필드 수준 계약은 범위 밖이다(요구사항 문서 「범위 밖」). 여기서는 각 서비스가 소유하는 스키마와 데이터 인터페이스(메시지)만 식별한다.

| 서비스 | 소유 스키마 | 발행(Outbox) | 소비(Inbox) |
|---|---|---|---|
| Identity_Service | `identity` | 없음 | 없음 |
| Document_Service | `document` | 문서 변경·내보내기·메일 이벤트 | LMS 4종 메시지, AI Lab 보고서 요청 |
| 내보내기·메일 워커 | `document` | 메일 실행 요청 | 전용 작업 큐와 SES 전달 이벤트 |
| LMS_API | `lms` | Learning_Log·Detail·Review·Reference | 없음 |
| AILab_Service | `ailab` | report-requested | 없음 |
| Omoki_Service | `rag` | 없음 | document event |

서비스 간 데이터 인터페이스의 저장 위치는 아래 「메시지 ↔ 테이블 매핑」에 정리한다.

## Data Models

LMS와 Document는 업무별 요약 표에 기본 키와 유일 키를 표시한다. 각 표 아래에서 컬럼·타입·NULL 허용 여부·기본값·참조·인덱스를 펼쳐 볼 수 있다. 기본값의 —는 명시한 값이 없음을 뜻한다. 생성식·복합 FK·CHECK의 정확한 조건은 연결한 SQL을 따른다.

---

## identity 스키마

2026-12-22 기준 [Identity v2 마이그레이션 001~006](../../apps/identity/migrations-v2)에 맞췄다. 계정·세션과 초기화 이력은 아래 관계를 따른다. 인증 요청 제한과 [멱등 요청 저장](#api-멱등-요청-저장)은 별도 테이블이며 계정 외래 키를 두지 않는다.

### ER 다이어그램

```mermaid
erDiagram
    department ||--o{ app_user : "belongs to"
    app_user ||--o| user_profile : "has"
    app_user ||--o| notification_preference : "has"
    app_user ||--o{ login_session : "owns"
    app_user ||--o{ password_reset_events : "target_user_id"
    app_user ||--o{ password_reset_events : "reset_by"

    department {
        varchar dept_key PK
        varchar name
    }
    app_user {
        char id PK
        varchar name
        varchar login_id
        varchar login_id_norm UK
        varchar role
        tinyint is_active
        datetime deletion_due_at
        datetime deleted_at
        char deleted_by "manual admin UUID"
        varchar dept_key FK
        char admin_guard "generated UK"
    }
    user_profile {
        char user_id PK, FK
        varchar display_name
        varchar contact_email
        varchar intro
    }
    notification_preference {
        char user_id PK, FK
        tinyint comments
        tinyint review
        tinyint summary
    }
    login_session {
        char id PK
        char user_id FK
        datetime expires_at
        datetime revoked_at
    }
    password_reset_events {
        bigint id PK
        char target_user_id FK
        char reset_by FK
        datetime created_at
    }
```

### department (R2.1)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `dept_key` | VARCHAR(20) | N | PK | | 부서 키. 시작값 `service`, `lab` |
| `name` | VARCHAR(40) | N | | | 표시명(서비스팀/LAB팀) |
| `created_at` | DATETIME(3) | N | | CURRENT | |
| `updated_at` | DATETIME(3) | N | | CURRENT | |

시드: `('service','서비스팀')`, `('lab','LAB팀')`.

### app_user (R2.2~2.6, R2.11, R3)

`user`는 예약어이므로 테이블명은 `app_user`.

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | | User ID(UUID) |
| `name` | VARCHAR(40) | N | | | 1~40자(trim 후), 애플리케이션에서 trim |
| `login_id` | VARCHAR(80) | N | | | 삭제 전 이메일, 삭제 후 로그인 불가능한 `retired:<UUID>` |
| `role` | VARCHAR(10) | N | CHECK | | `ADMIN`/`LEAD`/`STAFF` |
| `is_active` | TINYINT(1) | N | | 1 | 활성 여부 |
| `deletion_due_at` | DATETIME(3) | Y | IDX | NULL | 직원·팀장 비활성화 30일 후. 재활성화 또는 삭제 완료 시 NULL |
| `deleted_at` | DATETIME(3) | Y | IDX | NULL | 삭제 완료 시각. 사용자 목록·로그인·계정 수정에서 제외 |
| `deleted_by` | CHAR(36) | Y | | NULL | 수동 삭제 관리자 UUID. 자동 처리 시 NULL이며 물리 FK 없음 |
| `version` | INT | N | | 1 | 계정 변경 시 증가하는 낙관적 잠금 버전 |
| `dept_key` | VARCHAR(20) | Y | FK | NULL | `LEAD`/`STAFF`는 필수, `ADMIN`는 NULL |
| `password_hash` | VARCHAR(255) | N | | | 로그인용 해시. 삭제하면 빈 문자열로 대체 |
| `must_change_password` | TINYINT(1) | N | | 1 | 임시 비밀번호 플래그 |
| `login_id_norm` | VARCHAR(80) | N | UK(생성) | | `LOWER(login_id)` 생성 컬럼, 대소문자 무시 유일 |
| `admin_guard` | CHAR(1) | Y | UK(생성) | | `CASE WHEN role='ADMIN' AND is_active=1 THEN 'Y' ELSE NULL END` 생성 컬럼 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

- **제약:** `CHECK (role IN ('ADMIN','LEAD','STAFF'))`; `CHECK (role='ADMIN' AND dept_key IS NULL OR role IN ('LEAD','STAFF') AND dept_key IS NOT NULL)`(R2.3·R2.4); FK `dept_key → department`.
- **UNIQUE `login_id_norm`** — 대소문자 무시 중복 방지(R2.2·R2.9).
- **ADMIN 1명 제약(R2.5):** 생성 컬럼 `admin_guard`에 UNIQUE. 활성 ADMIN일 때만 `'Y'`, 그 외 NULL이라 활성 ADMIN는 최대 1명. 비활성 ADMIN는 NULL이라 다수 허용.

### 비활성화와 계정 삭제

[006](../../apps/identity/migrations-v2/006_account_retirement.sql)은 비활성 시각을 알 수 없는 기존 직원·팀장에게 적용일부터 30일을 부여한다. 비활성화 즉시 세션을 폐기한다. 재활성화는 기한 전에만 가능하다. 이름 변경이나 반복 비활성화는 기한을 연장하지 않는다.

- `app_user_due (is_active, deleted_at, deletion_due_at, id)`로 만기 대상을 찾는다. Identity는 기동 시와 1분 간격으로 최대 100건씩 처리한다. `app_user_retired (deleted_at, id)`는 삭제 상태와 ID에 대한 인덱스다.
- `app_user_retired_state`는 삭제된 행에 비활성, 직원·팀장 역할, 예약 기한 NULL을 요구한다. 관리자의 즉시 삭제는 비활성 대상의 버전·이메일을 대조한다. 자동 삭제는 쓰기 직전 기한을 다시 확인한다.
- 한 트랜잭션에서 로그인 ID와 이름을 대체하고 비밀번호 해시를 제거한다. 세션·프로필·알림 설정 행은 삭제한다. UUID, 부서·역할, 비밀번호 초기화 이력은 보존한다. 같은 이메일을 재사용해도 새 UUID가 발급된다.
- Document는 내부 삭제 목록을 한 번에 100건씩 순회한다. [동기화 대상](../../apps/document/src/v2/retired-users.ts)은 문서의 작성자·검토자·확정자·참조자, 상태 이력, 댓글, 자료실, 캘린더·일정, 개선 기록과 메일 요청·이력의 이름이다. 표시 이름은 ‘퇴사한 사용자’로 바꾸며 본문·PDF·백업·결재 담당자는 변경하지 않는다. [운영 확인](../../tracks/fullstack/docs/operations/2026-12-22-account-retirement-production.md)

### user_profile (R4.1·R4.4·R4.5)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `user_id` | CHAR(36) | N | PK, FK | | User당 1행 |
| `display_name` | VARCHAR(40) | N | | | 1~40자(trim 후) |
| `contact_email` | VARCHAR(254) | Y | | NULL | 선택, 로그인 ID와 별개 |
| `intro` | VARCHAR(160) | N | | '' | 한 줄 소개 0~160자 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

`contact_email` 최대 길이는 사용자 결정에 따라 254자로 둔다.

### notification_preference (R4.2·R4.3·R4.6)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `user_id` | CHAR(36) | N | PK, FK | | User당 1행 |
| `comments` | TINYINT(1) | N | | 1 | 코멘트·답글 |
| `review` | TINYINT(1) | N | | 1 | 검토 결과 |
| `summary` | TINYINT(1) | N | | 0 | 업무 요약 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

행이 없을 때 기본값 `comments=1, review=1, summary=0`은 애플리케이션이 반환한다(R4.3).

### login_session (R3.4·R3.5·R3.6·R3.10)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | | 세션 ID |
| `session_id_hash` | VARCHAR(255) | N | UK | | 세션 ID 해시 |
| `user_id` | CHAR(36) | N | FK | | |
| `created_at` | DATETIME(3) | N | | CURRENT | 생성 시각 |
| `expires_at` | DATETIME(3) | N | | | 만료 시각 |
| `revoked_at` | DATETIME(3) | Y | | NULL | 폐기 시각(미폐기 시 NULL) |

세션 수명은 생성 시점부터 최대 12시간이며 활동으로 연장하지 않는다(사용자 결정). 인덱스 `(user_id, revoked_at)`로 사용자 세션 일괄 폐기를 지원. Append-only로 두지 않고 `revoked_at`만 갱신하므로 `updated_at` 생략, `created_at`만 둔다.

비활성화와 관리자 비밀번호 초기화는 대상의 모든 세션을 폐기한다. 본인이 비밀번호를 변경하면 현재 세션만 유지한다. 만료 조회용 인덱스는 `login_session_expiry (expires_at)`다.

### password_reset_events

[005_password_reset_events.sql](../../apps/identity/migrations-v2/005_password_reset_events.sql)에서 추가한 관리자 비밀번호 초기화 이력이다. 성공한 초기화마다 한 행을 추가한다. 계정 생성·비활성화·본인 비밀번호 변경은 기록 대상에서 제외한다.

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK | AUTO_INCREMENT | 내부 행 식별자 |
| `target_user_id` | CHAR(36) | N | FK | | 초기화 대상 `app_user.id` |
| `reset_by` | CHAR(36) | N | FK | | 요청 시 권한을 재확인한 관리자 `app_user.id` |
| `created_at` | DATETIME(3) | N | | CURRENT_TIMESTAMP(3) | DB가 기록한 초기화 시각 |

- `password_reset_target_time (target_user_id, created_at)`으로 대상별 이력을 조회한다. 두 외래 키는 모두 같은 스키마의 `app_user`를 참조한다. MySQL은 관리자 외래 키에 `password_reset_actor_fk (reset_by)` 인덱스를 생성한다.
- 새 비밀번호 해시 저장, `must_change_password=1`, 계정 버전 증가, 기존 세션 폐기, 이력 추가와 멱등 기록을 한 트랜잭션으로 처리한다. 이력 저장이 실패하면 전체를 롤백한다.
- 이력에 비밀번호·해시·세션·멱등 키를 저장하지 않는다. 동일 요청 재전송 시 추가 행을 만들지 않는다. 005 적용 전 초기화는 소급 기록하지 않는다.

### auth_rate_buckets

[001_auth.sql](../../apps/identity/migrations-v2/001_auth.sql)의 인증 요청 제한 테이블이다. 기본키는 `(scope, key_hash)`이며 `auth_rate_expiry (expires_at)` 인덱스를 둔다.

| 컬럼 | 타입 | NULL | 설명 |
|---|---|---|---|
| `scope` | VARCHAR(24) | N | 제한 종류, ASCII 이진 비교 |
| `key_hash` | CHAR(64) | N | 제한 대상의 해시, ASCII 이진 비교 |
| `window_start` | DATETIME(3) | N | 집계 시작 시각 |
| `count` | INT UNSIGNED | N | 집계 구간 내 횟수 |
| `expires_at` | DATETIME(3) | N | 집계 구간 만료 시각 |

---

## lms 스키마

[LMS 마이그레이션](../../apps/lms_api/migrations)으로 생성되는 업무 테이블 19개다. 아래 그림은 주요 관계를 나타낸다.

```mermaid
erDiagram
    category ||--o{ track : contains
    track ||--o{ section : contains
    section |o--o{ content : organizes
    content ||--o{ question : contains
    question ||--o{ choice : offers
    learner ||--o| guardian_consent : controls
    learner ||--o{ guardian_consent_history : changes
    learner ||--o{ enrollment : enrolls
    track ||--o{ enrollment : includes
    learner ||--o{ learning_log : produces
    learning_log ||--o{ quiz_response : records
    learner ||--o{ course_review : writes
    track ||--o{ course_review : receives
    course_review ||--o{ review_request : deduplicates
```

### 강좌와 평가 문항

강좌의 소속과 난이도, 강사명을 저장한다. 섹션 안에서 콘텐츠 순서를 관리한다. 문항은 콘텐츠에, 보기는 문항에 속한다. 종료된 강좌의 `retired_at`과 이미 발생한 로그를 보존한다. `content`의 섹션 참조는 강좌와 섹션을 함께 검사한다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `category` | `id` | `name` | [001](../../apps/lms_api/migrations/001_catalog.sql) |
| `track` | `track_id` | — | [001](../../apps/lms_api/migrations/001_catalog.sql) · [007](../../apps/lms_api/migrations/007_reference_lifecycle.sql) |
| `section` | `section_id` | `section_id, track_id` · `track_id, position` | [001](../../apps/lms_api/migrations/001_catalog.sql) |
| `content` | `content_id` | `section_id, position` · `track_content_guard` | [001](../../apps/lms_api/migrations/001_catalog.sql) |
| `question` | `question_id` | `content_id, position` | [001](../../apps/lms_api/migrations/001_catalog.sql) |
| `choice` | `question_id, choice_index` | — | [001](../../apps/lms_api/migrations/001_catalog.sql) |

<details>
<summary>강좌와 평가 문항 컬럼과 인덱스</summary>

**`category`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | VARCHAR(20) | N | — |  |
| `name` | VARCHAR(40) | N | — |  |

**`track`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `track_id` | VARCHAR(20) | N | — |  |
| `title` | VARCHAR(200) | N | — |  |
| `category_id` | VARCHAR(20) | N | — | `category.id` |
| `difficulty` | VARCHAR(12) | N | — |  |
| `instructor_name` | VARCHAR(200) | Y | NULL |  |
| `subtitle` | VARCHAR(200) | Y | NULL |  |
| `instructor_bio` | VARCHAR(2000) | Y | NULL |  |
| `description` | JSON | N | — |  |
| `goals` | JSON | N | — |  |
| `audience` | JSON | N | — |  |
| `tags` | JSON | N | — |  |
| `thumbnail_theme` | VARCHAR(20) | Y | NULL |  |
| `badge` | VARCHAR(20) | Y | NULL |  |
| `grade_label` | VARCHAR(100) | Y | NULL |  |
| `updated_label` | VARCHAR(100) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `retired_at` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `category_id`

**`section`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `section_id` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — | `track.track_id` |
| `title` | VARCHAR(200) | N | — |  |
| `position` | INT | N | — |  |

**`content`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `content_id` | VARCHAR(20) | N | — |  |
| `content_type` | VARCHAR(20) | N | — |  |
| `difficulty` | VARCHAR(12) | N | — |  |
| `track_name` | VARCHAR(200) | N | — |  |
| `track_id` | VARCHAR(20) | N | — | `track.track_id`, `section.track_id` |
| `section_id` | VARCHAR(20) | Y | NULL | `section.section_id` |
| `position` | INT | Y | NULL |  |
| `title` | VARCHAR(200) | N | — |  |
| `duration_sec` | INT | Y | NULL |  |
| `summary` | VARCHAR(2000) | Y | NULL |  |
| `track_content_guard` | VARCHAR(20) | Y | NULL | STORED GENERATED |

일반 인덱스 `section_id, track_id` · `track_id`

**`question`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `question_id` | VARCHAR(20) | N | — |  |
| `content_id` | VARCHAR(20) | N | — | `content.content_id` |
| `position` | INT | N | — |  |
| `prompt` | VARCHAR(2000) | N | — |  |
| `correct_choice_index` | INT | N | — |  |
| `explanation` | VARCHAR(2000) | Y | NULL |  |

**`choice`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `question_id` | VARCHAR(20) | N | — | `question.question_id` |
| `choice_index` | INT | N | — |  |
| `text` | VARCHAR(1000) | N | — |  |

</details>

### 학습자와 보호자 동의

데모 학습자는 Papers 직원과 별도다. 보호자 이메일과 동의 원본은 학습자당 한 행이다. 동의 변경 시 요청 ID로 중복을 막고, 기대 버전과 변경 전후 값·시각을 이력에 기록한다. 동의 철회는 계정 삭제와 독립적이다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `learner` | `user_id` | — | [002](../../apps/lms_api/migrations/002_learners.sql) |
| `guardian_consent` | `user_id` | — | [002](../../apps/lms_api/migrations/002_learners.sql) · [005](../../apps/lms_api/migrations/005_consent_reference.sql) |
| `guardian_consent_history` | `request_id` | `user_id, version` | [005](../../apps/lms_api/migrations/005_consent_reference.sql) |

<details>
<summary>학습자와 보호자 동의 컬럼과 인덱스</summary>

**`learner`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | VARCHAR(20) | N | — |  |
| `name` | VARCHAR(100) | N | — |  |
| `join_date` | DATETIME(3) | N | — |  |
| `activity_level` | VARCHAR(4) | N | — |  |
| `monthly_sessions` | INT | N | — |  |
| `preferred_device_os` | VARCHAR(20) | N | — |  |

**`guardian_consent`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `guardian_email` | VARCHAR(254) | N | — |  |
| `consent_flag` | TINYINT(1) | N | — |  |
| `consent_updated_at` | DATETIME(3) | N | — |  |
| `version` | INT UNSIGNED | N | 1 |  |

**`guardian_consent_history`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `request_id` | CHAR(36) | N | — |  |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `granted` | TINYINT(1) | N | — |  |
| `previous_granted` | TINYINT(1) | N | — |  |
| `expected_version` | INT UNSIGNED | N | — |  |
| `version` | INT UNSIGNED | N | — |  |
| `changed_at` | DATETIME(3) | N | — |  |

</details>

### 수강·진도와 로그

수강은 학습자·강좌별, 완료와 영상 진도는 학습자·콘텐츠별로 관리한다. 이벤트 수신 시각과 활동 시각을 구분하고 재전송한 로그는 `log_id`와 요청 해시로 판별한다. 퀴즈 응답은 로그와 문항에 연결된다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `enrollment` | `id` | `user_id, track_id` | [002](../../apps/lms_api/migrations/002_learners.sql) · [003](../../apps/lms_api/migrations/003_learning.sql) |
| `completion` | `id` | `user_id, content_id` | [002](../../apps/lms_api/migrations/002_learners.sql) |
| `content_progress` | `user_id, content_id` | — | [003](../../apps/lms_api/migrations/003_learning.sql) |
| `learning_lock` | `user_id` | — | [003](../../apps/lms_api/migrations/003_learning.sql) |
| `learning_log` | `log_id` | — | [003](../../apps/lms_api/migrations/003_learning.sql) |
| `quiz_response` | `log_id, question_id` | — | [003](../../apps/lms_api/migrations/003_learning.sql) |

<details>
<summary>수강·진도와 로그 컬럼과 인덱스</summary>

**`enrollment`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `track_id` | VARCHAR(20) | N | — | `track.track_id` |
| `enrolled_at` | DATETIME(3) | N | — |  |
| `last_content_id` | VARCHAR(20) | Y | NULL | `content.content_id` |
| `completed_at` | DATETIME(3) | Y | NULL |  |
| `last_event_time` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `last_content_id` · `track_id`

**`completion`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `content_id` | VARCHAR(20) | N | — | `content.content_id` |
| `completed_at` | DATETIME(3) | N | — |  |

일반 인덱스 `content_id`

**`content_progress`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `content_id` | VARCHAR(20) | N | — | `content.content_id` |
| `position_sec` | DOUBLE | N | 0 |  |
| `watched_sec` | DOUBLE | N | 0 |  |
| `event_time` | DATETIME(3) | N | — |  |

일반 인덱스 `content_id`

**`learning_lock`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |

**`learning_log`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `log_id` | CHAR(36) | N | — |  |
| `event_time` | DATETIME(3) | N | — |  |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `content_id` | VARCHAR(20) | N | — | `content.content_id` |
| `event_name` | VARCHAR(30) | N | — |  |
| `progress_status` | INT | N | — |  |
| `score` | INT | Y | NULL |  |
| `schema_version` | VARCHAR(10) | N | — |  |
| `batch_id` | VARCHAR(20) | Y | NULL |  |
| `device_os` | VARCHAR(20) | N | — |  |
| `content_type` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `position_sec` | DOUBLE | Y | NULL |  |
| `previous_position_sec` | DOUBLE | Y | NULL |  |
| `playback_rate` | DOUBLE | Y | NULL |  |
| `received_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `request_hash` | CHAR(64) | N | — |  |
| `result` | JSON | N | — |  |

일반 인덱스 `content_id` · `user_id, track_id, event_time`

**`quiz_response`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `log_id` | CHAR(36) | N | — | `learning_log.log_id` |
| `question_id` | VARCHAR(20) | N | — | `question.question_id` |
| `choice_index` | INT | Y | NULL |  |
| `correct` | TINYINT(1) | N | — |  |

일반 인덱스 `question_id`

</details>

### 수강평과 항목별 감정 분석

학습자·강좌별 후기 한 건에 별점(1~5), 본문, 최초 작성 시점 완강 여부를 저장한다. 전체 감정은 `analysis`, 항목별 반응은 `mentions` JSON이다. 13개 항목은 [워커 정의](../../apps/lms_api/src/absa/model.ts)를 따른다.

- `analysis_status`는 JSON 상태를 읽는 생성 컬럼이다. 워커는 이 값과 `analysis_due_at`으로 대상 행을 찾고 `analysis_attempts`로 시도를 관리한다.
- `text_version`으로 뒤늦게 온 이전 본문 분석을 걸러 낸다. 분석만 갱신해도 이벤트 버전이 증가하므로 사용자 편집 버전은 `version - analysis_revisions`로 계산한다. [재처리 절차](../../apps/lms_api/REVIEWS.md)를 따른다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `course_review` | `review_id` | `user_id, track_id` | [006](../../apps/lms_api/migrations/006_reviews.sql) · [008](../../apps/lms_api/migrations/008_review_analysis.sql) |
| `review_request` | `request_id` | — | [006](../../apps/lms_api/migrations/006_reviews.sql) |

<details>
<summary>수강평과 항목별 감정 분석 컬럼과 인덱스</summary>

**`course_review`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `review_id` | CHAR(36) | N | — |  |
| `user_id` | VARCHAR(20) | N | — | `learner.user_id` |
| `track_id` | VARCHAR(20) | N | — | `track.track_id` |
| `rating` | TINYINT UNSIGNED | N | — |  |
| `text` | VARCHAR(2000) | N | — |  |
| `completed_at_review` | TINYINT(1) | N | — |  |
| `version` | INT UNSIGNED | N | — |  |
| `text_version` | INT UNSIGNED | N | — |  |
| `analysis` | JSON | N | — |  |
| `mentions` | JSON | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `analysis_revisions` | INT UNSIGNED | N | 0 |  |
| `analysis_attempts` | TINYINT UNSIGNED | N | 0 |  |
| `analysis_due_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `analysis_status` | VARCHAR(12) | Y | NULL | STORED GENERATED |

일반 인덱스 `analysis_status, analysis_due_at, review_id` · `track_id, created_at, review_id` · `track_id, rating, created_at, review_id`

**`review_request`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `request_id` | CHAR(36) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `review_id` | CHAR(36) | N | — | `course_review.review_id` |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `review_id`

</details>

### 기준 정보와 이벤트 발행

엔티티 키별로 `revision`, 내용 해시와 제거 시각을 유지한다. 기준 정보의 삭제도 버전이 있는 변경으로 전달한다. 원본 변경과 Outbox 기록은 한 트랜잭션에 둔다. 학습 로그 외 이벤트에는 `log_id`가 없을 수 있다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `lms_reference_state` | `entity_kind, entity_id` | — | [005](../../apps/lms_api/migrations/005_consent_reference.sql) · [007](../../apps/lms_api/migrations/007_reference_lifecycle.sql) |
| `lms_outbox` | `event_id` | `log_id, event_type` | [003](../../apps/lms_api/migrations/003_learning.sql) · [004](../../apps/lms_api/migrations/004_outbox_delivery.sql) · [005](../../apps/lms_api/migrations/005_consent_reference.sql) |

<details>
<summary>기준 정보와 이벤트 발행 컬럼과 인덱스</summary>

**`lms_reference_state`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `entity_kind` | VARCHAR(20) | N | — |  |
| `entity_id` | VARCHAR(20) | N | — |  |
| `revision` | INT UNSIGNED | N | 0 |  |
| `source_hash` | CHAR(64) | N | '' |  |
| `removed_at` | DATETIME(3) | Y | NULL |  |

**`lms_outbox`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `event_id` | CHAR(36) | N | — |  |
| `log_id` | CHAR(36) | Y | NULL | `learning_log.log_id` |
| `event_type` | VARCHAR(50) | N | — |  |
| `payload` | JSON | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `published_at` | DATETIME(3) | Y | NULL |  |
| `attempts` | INT | N | 0 |  |
| `available_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `lease_token` | CHAR(36) | Y | NULL |  |
| `leased_until` | DATETIME(3) | Y | NULL |  |
| `blocked_at` | DATETIME(3) | Y | NULL |  |
| `last_error_code` | VARCHAR(40) | Y | NULL |  |

일반 인덱스 `published_at, blocked_at, available_at, leased_until`

</details>

## document 스키마

[Document 마이그레이션](../../apps/document/migrations-v2)으로 생성되는 업무 테이블 41개다. 그림에서 실선은 물리 참조, 점선은 애플리케이션이 관리하는 연결이다.

```mermaid
erDiagram
    document ||--o{ document_cc : references
    document ||--o{ document_status_history : transitions
    document ||--o{ comment : receives
    document ||--o{ notification : triggers
    document |o..o| document_automatic_report : produces
    document |o--o| document_lab_report : produces
    document_lab_report ||--o{ document_lab_report_inbox : receives
    document_course_report_receipt ||--o| document_course_report_job : schedules
    document_course_report_receipt ||--o| document_course_report_draft : stores
    document_course_report_receipt |o..o| document : converts
    document ||..o{ document_export : exports
    document ||..o{ document_parent_mail : sends
    document_parent_mail ||--o{ document_parent_mail_history : transitions
    document_parent_mail ||--o{ document_parent_mail_delivery_event : receives
```

### 문서와 검토 이력

일반 문서는 블록 JSON(`body_blocks`)과 검색용 평문(`body_text`)을 저장한다. 업로드 미리보기는 DB에 쓰지 않는다. 사용자가 저장한 AI 초안도 `general`이다. 원본 파일을 저장하는 별도 테이블은 없다.

| 문서 | 생성 상태 | 허용되는 처리 |
| --- | --- | --- |
| `general` | `draft` | 작성·반려 중 수정 → 검토 요청 → 승인 또는 사유 있는 반려. 반려 후 다시 요청 가능 |
| `lms_summary` · `lms_parent` · `lms_course` · `lab_report` | `review` | 같은 부서 팀장이 확정 또는 반려. `report_data`는 생성 당시 값으로 고정하며 반려 후 새 요청으로 생성 |

승인 시에만 `confirmer_user_id`, `confirmer_name`, `confirmed_at`을 기록한다. 반려 사유는 문서·상태 이력·반려 댓글에 남는다. `document.status`가 결재의 기준이다. 작성자·검토자·참조자는 Identity UUID로 연결하고 당시 이름을 함께 저장한다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document` | `id` | `source_course_draft_id` | [001](../../apps/document/migrations-v2/001_documents.sql) · [020](../../apps/document/migrations-v2/020_course_report_drafts.sql) |
| `document_cc` | `document_id, cc_user_id` | — | [001](../../apps/document/migrations-v2/001_documents.sql) |
| `document_star` | `document_id, user_id` | — | [001](../../apps/document/migrations-v2/001_documents.sql) |
| `document_status_history` | `id` | — | [002](../../apps/document/migrations-v2/002_document_workflow.sql) |
| `comment` | `id` | — | [002](../../apps/document/migrations-v2/002_document_workflow.sql) · [003](../../apps/document/migrations-v2/003_comment_deletion.sql) |
| `notification` | `id` | — | [002](../../apps/document/migrations-v2/002_document_workflow.sql) |

<details>
<summary>문서와 검토 이력 컬럼과 인덱스</summary>

**`document`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `dept_key` | VARCHAR(20) | N | — |  |
| `kind` | VARCHAR(20) | N | general |  |
| `status` | VARCHAR(10) | N | draft |  |
| `title` | VARCHAR(120) | N | — |  |
| `body_blocks` | JSON | Y | NULL |  |
| `body_text` | MEDIUMTEXT | Y | NULL |  |
| `priority` | VARCHAR(10) | Y | NULL |  |
| `reviewer_user_id` | CHAR(36) | Y | NULL |  |
| `reviewer_name` | VARCHAR(40) | Y | NULL |  |
| `template_id` | BIGINT UNSIGNED | Y | NULL |  |
| `author_user_id` | CHAR(36) | N | — |  |
| `author_name` | VARCHAR(40) | N | — |  |
| `confirmer_user_id` | CHAR(36) | Y | NULL |  |
| `confirmer_name` | VARCHAR(40) | Y | NULL |  |
| `confirmed_at` | DATETIME(3) | Y | NULL |  |
| `rejection_reason` | VARCHAR(2000) | Y | NULL |  |
| `version` | INT | N | 1 |  |
| `report_data` | JSON | Y | NULL |  |
| `deleted_at` | DATETIME(3) | Y | NULL |  |
| `deleted_by` | CHAR(36) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `source_course_draft_id` | CHAR(36) | Y | NULL |  |

일반 인덱스 `dept_key, status, deleted_at` · `updated_at, id`

**`document_cc`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `document_id` | CHAR(36) | N | — | `document.id` |
| `cc_user_id` | CHAR(36) | N | — |  |
| `cc_name` | VARCHAR(40) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

**`document_star`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `document_id` | CHAR(36) | N | — | `document.id` |
| `user_id` | CHAR(36) | N | — |  |

**`document_status_history`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `document_id` | CHAR(36) | N | — | `document.id` |
| `prev_status` | VARCHAR(10) | Y | NULL |  |
| `new_status` | VARCHAR(10) | N | — |  |
| `actor_user_id` | CHAR(36) | N | — |  |
| `actor_name` | VARCHAR(40) | N | — |  |
| `rejection_reason` | VARCHAR(2000) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `document_id, id`

**`comment`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `document_id` | CHAR(36) | N | — | `document.id` |
| `author_user_id` | CHAR(36) | N | — |  |
| `author_name` | VARCHAR(40) | N | — |  |
| `author_role_in_doc` | VARCHAR(8) | Y | NULL |  |
| `text` | VARCHAR(4000) | N | — |  |
| `parent_comment_id` | BIGINT UNSIGNED | Y | NULL | `comment.id` |
| `comment_type` | VARCHAR(10) | N | — |  |
| `edited_at` | DATETIME(3) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `deleted_at` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `document_id, parent_comment_id, deleted_at` · `document_id, id` · `parent_comment_id`

**`notification`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `recipient_user_id` | CHAR(36) | N | — |  |
| `document_id` | CHAR(36) | N | — | `document.id` |
| `document_title` | VARCHAR(120) | N | — |  |
| `type` | VARCHAR(16) | N | — |  |
| `read_at` | DATETIME(3) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `document_id` · `recipient_user_id, read_at`

</details>

### 자료실·업무 노트와 강좌 개선

자료실 항목은 공개 범위와 작성자를 보유한다. 즐겨찾기와 최근 사용은 개인별로 분리하고 최근 사용은 부서도 구분한다. 개선 기록은 작성자별 요청 ID로 중복 생성을 막는다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `library_item` | `id` | — | [001](../../apps/document/migrations-v2/001_documents.sql) · [004](../../apps/document/migrations-v2/004_library.sql) |
| `library_favorite` | `user_id, library_item_id` | — | [004](../../apps/document/migrations-v2/004_library.sql) |
| `library_recent_use` | `user_id, department_key, library_item_id` | — | [001](../../apps/document/migrations-v2/001_documents.sql) · [004](../../apps/document/migrations-v2/004_library.sql) |
| `work_note_check` | `user_id, note_slug, item_id` | — | [013](../../apps/document/migrations-v2/013_work_note_checks.sql) |
| `course_improvement` | `id` | `author_user_id, request_id` | [014](../../apps/document/migrations-v2/014_course_improvements.sql) |

<details>
<summary>자료실·업무 노트와 강좌 개선 컬럼과 인덱스</summary>

**`library_item`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `item_type` | VARCHAR(10) | N | — |  |
| `name` | VARCHAR(120) | N | — |  |
| `scope` | VARCHAR(20) | N | — |  |
| `author_user_id` | CHAR(36) | Y | NULL |  |
| `content_blocks` | JSON | N | — |  |
| `deleted_at` | DATETIME(3) | Y | NULL |  |
| `description` | VARCHAR(1000) | N | '' |  |
| `category_label` | VARCHAR(120) | N | 일반 |  |
| `readonly` | TINYINT(1) | N | 0 |  |
| `author_name` | VARCHAR(40) | Y | NULL |  |
| `version` | INT | N | 1 |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

일반 인덱스 `scope, author_user_id, deleted_at`

**`library_favorite`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | CHAR(36) | N | — |  |
| `library_item_id` | BIGINT UNSIGNED | N | — | `library_item.id` |

일반 인덱스 `library_item_id`

**`library_recent_use`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | CHAR(36) | N | — |  |
| `library_item_id` | BIGINT UNSIGNED | N | — | `library_item.id` |
| `used_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `department_key` | VARCHAR(20) | N | service |  |

일반 인덱스 `library_item_id`

**`work_note_check`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | CHAR(36) | N | — |  |
| `note_slug` | VARCHAR(40) | N | — |  |
| `item_id` | VARCHAR(40) | N | — |  |
| `checked_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

**`course_improvement`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `content_id` | VARCHAR(20) | Y | NULL |  |
| `action` | TEXT | N | — |  |
| `action_date` | DATE | N | — |  |
| `status` | VARCHAR(12) | N | — |  |
| `author_user_id` | CHAR(36) | N | — |  |
| `author_name` | VARCHAR(40) | N | — |  |
| `version` | INT UNSIGNED | N | 1 |  |
| `request_id` | CHAR(36) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `deleted_at` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `track_id, deleted_at, action_date, id`

</details>

### 일정과 설비

캘린더와 일정, 설비를 연결한다. 참석 응답은 일정·이메일 단위, 즐겨찾기는 사용자·이메일 단위다. 일정 변경 경합은 쓰기 잠금으로 제어한다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `calendar` | `id` | `builtin_key` | [012](../../apps/document/migrations-v2/012_calendar.sql) |
| `calendar_event` | `id` | — | [012](../../apps/document/migrations-v2/012_calendar.sql) |
| `calendar_event_attendee` | `event_id, email` | — | [012](../../apps/document/migrations-v2/012_calendar.sql) |
| `calendar_member_favorite` | `user_id, email` | — | [012](../../apps/document/migrations-v2/012_calendar.sql) |
| `calendar_write_lock` | `id` | — | [012](../../apps/document/migrations-v2/012_calendar.sql) |
| `facility` | `id` | — | [012](../../apps/document/migrations-v2/012_calendar.sql) |

<details>
<summary>일정과 설비 컬럼과 인덱스</summary>

**`calendar`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `name` | VARCHAR(100) | N | — |  |
| `color` | CHAR(7) | N | — |  |
| `scope` | VARCHAR(10) | N | — |  |
| `department_key` | VARCHAR(20) | Y | NULL |  |
| `owner_user_id` | CHAR(36) | N | — |  |
| `owner_name` | VARCHAR(40) | N | — |  |
| `builtin_key` | VARCHAR(50) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

일반 인덱스 `scope, department_key, owner_user_id`

**`calendar_event`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `calendar_id` | CHAR(36) | N | — | `calendar.id` |
| `title` | VARCHAR(300) | N | — |  |
| `start_at` | DATETIME(3) | N | — |  |
| `end_at` | DATETIME(3) | N | — |  |
| `all_day` | TINYINT(1) | N | — |  |
| `kind` | VARCHAR(10) | N | — |  |
| `document_id` | CHAR(36) | Y | NULL |  |
| `description` | VARCHAR(4000) | Y | NULL |  |
| `location` | VARCHAR(300) | Y | NULL |  |
| `meeting_url` | VARCHAR(2000) | Y | NULL |  |
| `facility_id` | CHAR(36) | Y | NULL | `facility.id` |
| `series_id` | CHAR(36) | Y | NULL |  |
| `repeat_rule` | VARCHAR(10) | Y | NULL |  |
| `repeat_count` | INT | Y | NULL |  |
| `author_user_id` | CHAR(36) | N | — |  |
| `author_name` | VARCHAR(40) | N | — |  |
| `version` | INT | N | 1 |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

일반 인덱스 `facility_id, start_at, end_at` · `series_id` · `calendar_id, start_at, end_at`

**`calendar_event_attendee`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `event_id` | CHAR(36) | N | — | `calendar_event.id` |
| `email` | VARCHAR(254) | N | — |  |
| `response` | VARCHAR(10) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`calendar_member_favorite`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | CHAR(36) | N | — |  |
| `email` | VARCHAR(254) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`calendar_write_lock`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | INT | N | — |  |

**`facility`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `name` | VARCHAR(100) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

</details>

### LMS 사본과 이벤트 처리

Inbox는 이벤트·소비자 단위로 중복을 구분한다. 로그와 재생·응답 상세는 도착 순서가 달라질 수 있어 `log_id`로 연결하되 두 사본 사이에 FK를 두지 않는다. 기준 정보의 `revision`과 수강평의 `source_version`으로 역순 갱신을 방지한다. `removed_at`은 삭제된 기준 정보의 과거 이벤트가 다시 반영되는 것을 막는다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document_inbox` | `event_id, consumer_name` | — | [006](../../apps/document/migrations-v2/006_learning_inbox.sql) |
| `document_lms_reference` | `entity_kind, entity_id` | — | [007](../../apps/document/migrations-v2/007_lms_reference.sql) · [023](../../apps/document/migrations-v2/023_lms_reference_lifecycle.sql) |
| `document_learning_log` | `log_id` | — | [006](../../apps/document/migrations-v2/006_learning_inbox.sql) · [010](../../apps/document/migrations-v2/010_learning_dashboard.sql) |
| `document_learning_detail` | `log_id` | — | [006](../../apps/document/migrations-v2/006_learning_inbox.sql) |
| `document_lms_review` | `review_id` | `user_id, track_id` | [008](../../apps/document/migrations-v2/008_lms_reviews.sql) |
| `document_outbox` | `event_id` | — | [001](../../apps/document/migrations-v2/001_documents.sql) · [009](../../apps/document/migrations-v2/009_document_outbox_delivery.sql) |

<details>
<summary>LMS 사본과 이벤트 처리 컬럼과 인덱스</summary>

**`document_inbox`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `event_id` | CHAR(36) | N | — |  |
| `consumer_name` | VARCHAR(50) | N | — |  |
| `event_type` | VARCHAR(100) | N | — |  |
| `source_hash` | CHAR(64) | N | — |  |
| `processed_at` | DATETIME(3) | Y | NULL |  |

**`document_lms_reference`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `entity_kind` | VARCHAR(20) | N | — |  |
| `entity_id` | VARCHAR(20) | N | — |  |
| `revision` | INT UNSIGNED | N | — |  |
| `payload` | JSON | N | — |  |
| `source_hash` | CHAR(64) | N | — |  |
| `occurred_at` | DATETIME(3) | N | — |  |
| `removed_at` | DATETIME(3) | Y | NULL |  |

**`document_learning_log`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `log_id` | CHAR(36) | N | — |  |
| `event_time` | DATETIME(3) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `content_id` | VARCHAR(20) | N | — |  |
| `event_name` | VARCHAR(30) | N | — |  |
| `progress_status` | INT | N | — |  |
| `score` | INT | Y | NULL |  |
| `schema_version` | VARCHAR(10) | N | — |  |
| `batch_id` | VARCHAR(20) | Y | NULL |  |
| `device_os` | VARCHAR(20) | N | — |  |
| `content_type` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `received_at` | DATETIME(3) | N | — |  |
| `source_hash` | CHAR(64) | N | — |  |
| `copied_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `user_id, track_id, content_id, event_name, event_time` · `event_time, log_id` · `track_id, event_time` · `user_id, event_time`

**`document_learning_detail`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `log_id` | CHAR(36) | N | — |  |
| `playback` | JSON | Y | NULL |  |
| `answers` | JSON | Y | NULL |  |
| `source_hash` | CHAR(64) | N | — |  |
| `copied_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

**`document_lms_review`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `review_id` | CHAR(36) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `rating` | TINYINT UNSIGNED | N | — |  |
| `text` | VARCHAR(2000) | N | — |  |
| `completed_at_review` | TINYINT(1) | N | — |  |
| `source_version` | INT UNSIGNED | N | — |  |
| `source_created_at` | DATETIME(3) | N | — |  |
| `source_updated_at` | DATETIME(3) | N | — |  |
| `analysis` | JSON | N | — |  |
| `mentions` | JSON | N | — |  |
| `source_hash` | CHAR(64) | N | — |  |

일반 인덱스 `track_id, source_created_at`

**`document_outbox`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `event_id` | CHAR(36) | N | — |  |
| `event_type` | VARCHAR(100) | N | — |  |
| `aggregate_id` | CHAR(36) | N | — |  |
| `payload` | JSON | N | — |  |
| `occurred_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `published_at` | DATETIME(3) | Y | NULL |  |
| `attempts` | INT | N | 0 |  |
| `available_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `lease_token` | CHAR(36) | Y | NULL |  |
| `leased_until` | DATETIME(3) | Y | NULL |  |
| `blocked_at` | DATETIME(3) | Y | NULL |  |
| `last_error_code` | VARCHAR(40) | Y | NULL |  |

일반 인덱스 `published_at, blocked_at, available_at, leased_until` · `published_at, occurred_at`

</details>

### 학습·강좌 대시보드 집계

기간별 학습자·진도·퀴즈 집계와 최초 완강을 구분한다. 강좌 집계는 기간별 세대와 갱신 시각을 기록하고 기간·강좌별 JSON을 조회한다. 집계가 바뀌어도 저장된 보고서는 바뀌지 않는다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document_learning_period` | `kind` | — | [010](../../apps/document/migrations-v2/010_learning_dashboard.sql) · [011](../../apps/document/migrations-v2/011_learning_reports.sql) |
| `document_learning_user_rollup` | `period_kind, user_id` | — | [010](../../apps/document/migrations-v2/010_learning_dashboard.sql) |
| `document_learning_progress_rollup` | `period_kind, user_id, track_id` | — | [010](../../apps/document/migrations-v2/010_learning_dashboard.sql) |
| `document_learning_quiz_rollup` | `period_kind, user_id, log_id` | — | [011](../../apps/document/migrations-v2/011_learning_reports.sql) |
| `document_learning_track_completion` | `user_id, track_id` | — | [010](../../apps/document/migrations-v2/010_learning_dashboard.sql) |
| `document_course_analytics_period` | `kind` | — | [019](../../apps/document/migrations-v2/019_document_course_analytics.sql) |
| `document_course_analytics` | `period_kind, track_id` | — | [019](../../apps/document/migrations-v2/019_document_course_analytics.sql) |

<details>
<summary>학습·강좌 대시보드 집계 컬럼과 인덱스</summary>

**`document_learning_period`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `kind` | VARCHAR(10) | N | — |  |
| `from_at` | DATETIME(3) | N | — |  |
| `to_at` | DATETIME(3) | N | — |  |
| `refreshed_at` | DATETIME(3) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `report_ready` | TINYINT(1) | N | 0 |  |

**`document_learning_user_rollup`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `period_kind` | VARCHAR(10) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `name` | VARCHAR(100) | N | — |  |
| `consent_granted` | TINYINT(1) | N | — |  |
| `events` | BIGINT UNSIGNED | N | — |  |
| `video_views` | BIGINT UNSIGNED | N | — |  |
| `quiz_attempts` | BIGINT UNSIGNED | N | — |  |
| `score_sum` | BIGINT UNSIGNED | N | — |  |
| `score_count` | BIGINT UNSIGNED | N | — |  |
| `last_event_at` | DATETIME(3) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`document_learning_progress_rollup`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `period_kind` | VARCHAR(10) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `title` | VARCHAR(200) | N | — |  |
| `progress` | INT UNSIGNED | N | — |  |
| `completed` | TINYINT(1) | N | — |  |
| `in_cohort` | TINYINT(1) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

일반 인덱스 `period_kind, track_id, in_cohort`

**`document_learning_quiz_rollup`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `period_kind` | VARCHAR(10) | N | — |  |
| `user_id` | VARCHAR(20) | N | — |  |
| `log_id` | CHAR(36) | N | — |  |
| `title` | VARCHAR(200) | N | — |  |
| `track_title` | VARCHAR(200) | N | — |  |
| `submitted_at` | DATETIME(3) | N | — |  |
| `score` | INT | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`document_learning_track_completion`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `user_id` | VARCHAR(20) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `completed_at` | DATETIME(3) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`document_course_analytics_period`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `kind` | VARCHAR(10) | N | — |  |
| `generation` | CHAR(36) | N | — |  |
| `from_at` | DATETIME(3) | N | — |  |
| `to_at` | DATETIME(3) | N | — |  |
| `refreshed_at` | DATETIME(3) | N | — |  |

**`document_course_analytics`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `period_kind` | VARCHAR(10) | N | — |  |
| `track_id` | VARCHAR(20) | N | — |  |
| `payload` | JSON | N | — |  |

</details>

### 서비스팀 보고서 생성

`document_report_request`는 학습 보고서의 요청 중복을 막는다. 비동기 자동 생성은 `document_automatic_report`에 사용자와 요청 ID, 조건 해시를 저장한다. 같은 키로 다른 조건을 보내면 거부한다.

| 작업 DB 상태 | API 상태 | snapshot | document_id | error_code |
| --- | --- | --- | --- | --- |
| `queued` / `running` | 같은 값 | 필수 | NULL | NULL |
| `confirmed` | `completed` | NULL | 필수 | NULL |
| `failed` | `failed` | NULL | NULL | 필수 |

[025의 작업 완료값](../../apps/document/migrations-v2/025_automatic_reports.sql)은 [API에서 completed로 변환](../../apps/document/src/reports/automatic.ts)한다. 이때 새 문서는 `review`이고 확정자는 없다. 성공 시 문서와 검토 이력, Outbox, 작업 완료를 함께 기록한다. 작업의 `document_id`는 유일하지만 물리 FK는 없다.

별도 강좌 초안 경로는 접수 행, 생성 작업, 초안 본문을 분리한다. `document.source_course_draft_id`의 유일 키로 같은 초안에서 문서를 중복 생성하지 않는다. 미사용 초안은 24시간 후 정리한다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document_report_request` | `actor_user_id, request_id` | `document_id` | [011](../../apps/document/migrations-v2/011_learning_reports.sql) |
| `document_automatic_report` | `id` | `actor_user_id, request_id` · `document_id` | [025](../../apps/document/migrations-v2/025_automatic_reports.sql) |
| `document_course_report_receipt` | `id` | `document_id` · `reuse_key` | [020](../../apps/document/migrations-v2/020_course_report_drafts.sql) |
| `document_course_report_job` | `id` | — | [024](../../apps/document/migrations-v2/024_course_report_queue.sql) |
| `document_course_report_draft` | `id` | — | [020](../../apps/document/migrations-v2/020_course_report_drafts.sql) |

<details>
<summary>서비스팀 보고서 생성 컬럼과 인덱스</summary>

**`document_report_request`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `actor_user_id` | CHAR(36) | N | — |  |
| `request_id` | CHAR(36) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `document_id` | CHAR(36) | N | — |  |
| `kind` | VARCHAR(20) | N | — |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`document_automatic_report`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `actor_user_id` | CHAR(36) | N | — |  |
| `request_id` | CHAR(36) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `kind` | VARCHAR(20) | N | — |  |
| `state` | VARCHAR(10) | N | queued |  |
| `snapshot` | JSON | Y | NULL |  |
| `attempts` | INT UNSIGNED | N | 0 |  |
| `available_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `error_code` | VARCHAR(32) | Y | NULL |  |
| `document_id` | CHAR(36) | Y | NULL |  |

일반 인덱스 `state, available_at, created_at`

**`document_course_report_receipt`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `actor_user_id` | CHAR(36) | N | — |  |
| `reuse_key` | CHAR(64) | Y | NULL |  |
| `expires_at` | DATETIME(3) | N | — |  |
| `document_id` | CHAR(36) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `expires_at`

**`document_course_report_job`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — | `document_course_report_receipt.id` |
| `state` | VARCHAR(10) | N | queued |  |
| `snapshot` | JSON | Y | NULL |  |
| `attempts` | INT UNSIGNED | N | 0 |  |
| `available_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `error_code` | VARCHAR(32) | Y | NULL |  |

일반 인덱스 `state, available_at, created_at`

**`document_course_report_draft`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — | `document_course_report_receipt.id` |
| `title` | VARCHAR(120) | N | — |  |
| `report_data` | JSON | N | — |  |
| `body_blocks` | JSON | N | — |  |
| `generator_model` | VARCHAR(50) | Y | NULL |  |
| `sentence_generated_at` | DATETIME(3) | N | — |  |

</details>

### AI Lab 보고서 접수

실험과 범위(`all`, `0`, `1`, `2`) 조합은 유일하다. 요청 상태는 `pending`, `processing`, `completed`, `failed`, `cancelled`를 구분한다. 이벤트 ID와 요청 ID는 별개다. 완료 후 `document_id`로 검토 문서를 찾는다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document_lab_report` | `request_id` | `document_id` · `lab_run_id, scope` | [021](../../apps/document/migrations-v2/021_lab_reports.sql) |
| `document_lab_report_inbox` | `event_id` | — | [021](../../apps/document/migrations-v2/021_lab_reports.sql) |

<details>
<summary>AI Lab 보고서 접수 컬럼과 인덱스</summary>

**`document_lab_report`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `request_id` | CHAR(36) | N | — |  |
| `lab_run_id` | CHAR(36) | N | — |  |
| `scope` | VARCHAR(3) | N | — |  |
| `actor_user_id` | CHAR(36) | N | — |  |
| `status` | VARCHAR(12) | N | — |  |
| `document_id` | CHAR(36) | Y | NULL | `document.id` |
| `event_id` | CHAR(36) | Y | NULL |  |
| `attempt_count` | INT | N | 0 |  |
| `last_error_code` | VARCHAR(80) | Y | NULL |  |
| `lease_token` | CHAR(36) | Y | NULL |  |
| `lease_until` | DATETIME(3) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |

**`document_lab_report_inbox`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `event_id` | CHAR(36) | N | — |  |
| `request_id` | CHAR(36) | N | — | `document_lab_report.request_id` |
| `payload_hash` | CHAR(64) | N | — |  |
| `attempt_count` | INT | N | 0 |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `request_id`

</details>

### 내보내기와 학부모 전달

내보내기와 메일은 각각 요청자·요청 ID로 중복을 방지한다. 내보내기는 요청 당시 버전·스냅샷과 S3 객체 버전·크기·만료를 관리한다. 메일은 확정된 학부모 문서의 수신자·동의 버전과 스냅샷을 저장한다.

- 요청 상태는 `queued`, `scheduled`, `processing`, `sent`, `failed`, `blocked`, `cancelled`다. 이력은 메일 ID와 버전별로 한 건이다.
- 발송 직전에 LMS 동의와 주소를 다시 확인한다. `send_started_at` 이후 결과가 불명확하면 중복 발송을 피한다. `sent`는 SES 접수이며 최종 전달 여부는 별도다.
- [022](../../apps/document/migrations-v2/022_document_parent_mail_delivery.sql)는 이벤트의 `dedup_key`로 중복을 차단한다. 요청의 `delivery_status`는 결과가 없으면 NULL이며 이후 `delayed`, `delivered`, `bounced`, `rejected`, `complained`로 구분한다. [메일 워커 동작](../../apps/document/PARENT_MAIL_WORKER.md)을 참고한다.

| 테이블 | 기본 키 | 유일 키 | 생성·변경 SQL |
| --- | --- | --- | --- |
| `document_export` | `id` | `requested_by, request_id` | [015](../../apps/document/migrations-v2/015_document_exports.sql) · [016](../../apps/document/migrations-v2/016_document_export_worker.sql) |
| `document_parent_mail` | `id` | `requested_by, request_id` | [017](../../apps/document/migrations-v2/017_document_parent_mail.sql) · [018](../../apps/document/migrations-v2/018_document_parent_mail_worker.sql) · [022](../../apps/document/migrations-v2/022_document_parent_mail_delivery.sql) |
| `document_parent_mail_history` | `id` | `mail_id, version` | [017](../../apps/document/migrations-v2/017_document_parent_mail.sql) |
| `document_parent_mail_delivery_event` | `id` | `dedup_key` | [022](../../apps/document/migrations-v2/022_document_parent_mail_delivery.sql) |

<details>
<summary>내보내기와 학부모 전달 컬럼과 인덱스</summary>

**`document_export`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `document_id` | CHAR(36) | N | — |  |
| `source_version` | INT UNSIGNED | N | — |  |
| `format` | VARCHAR(3) | N | — |  |
| `requested_by` | CHAR(36) | N | — |  |
| `request_id` | CHAR(36) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `snapshot` | JSON | N | — |  |
| `status` | VARCHAR(12) | N | queued |  |
| `size_bytes` | BIGINT UNSIGNED | Y | NULL |  |
| `object_version_id` | VARCHAR(1024) | Y | NULL |  |
| `error_code` | VARCHAR(32) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `expires_at` | DATETIME(3) | N | — |  |
| `attempts` | INT UNSIGNED | N | 0 |  |
| `lease_token` | CHAR(36) | Y | NULL |  |
| `leased_until` | DATETIME(3) | Y | NULL |  |
| `cleaned_at` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `cleaned_at, expires_at` · `document_id` · `expires_at`

**`document_parent_mail`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | — |  |
| `document_id` | CHAR(36) | N | — |  |
| `source_version` | INT UNSIGNED | N | — |  |
| `learner_user_id` | VARCHAR(20) | N | — |  |
| `requested_by` | CHAR(36) | N | — |  |
| `requested_by_name` | VARCHAR(40) | N | — |  |
| `request_id` | CHAR(36) | N | — |  |
| `request_hash` | CHAR(64) | N | — |  |
| `recipient_email` | VARCHAR(254) | N | — |  |
| `recipient_revision` | INT UNSIGNED | N | — |  |
| `consent_version` | INT UNSIGNED | N | — |  |
| `consent_updated_at` | DATETIME(3) | N | — |  |
| `snapshot` | JSON | N | — |  |
| `status` | VARCHAR(12) | N | — |  |
| `scheduled_at` | DATETIME(3) | Y | NULL |  |
| `version` | INT UNSIGNED | N | 1 |  |
| `error_code` | VARCHAR(32) | Y | NULL |  |
| `sent_at` | DATETIME(3) | Y | NULL |  |
| `cancelled_at` | DATETIME(3) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `updated_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) | on update CURRENT_TIMESTAMP(3) |
| `attempts` | INT UNSIGNED | N | 0 |  |
| `available_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `lease_token` | CHAR(36) | Y | NULL |  |
| `leased_until` | DATETIME(3) | Y | NULL |  |
| `dispatch_version` | INT UNSIGNED | N | 0 |  |
| `dispatch_after` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |
| `send_started_at` | DATETIME(3) | Y | NULL |  |
| `provider_message_id` | VARCHAR(200) | Y | NULL |  |
| `last_error_code` | VARCHAR(32) | Y | NULL |  |
| `last_consent_version` | INT UNSIGNED | Y | NULL |  |
| `last_consent_checked_at` | DATETIME(3) | Y | NULL |  |
| `delivery_status` | VARCHAR(12) | Y | NULL |  |
| `delivery_detail` | VARCHAR(40) | Y | NULL |  |
| `delivery_updated_at` | DATETIME(3) | Y | NULL |  |

일반 인덱스 `status, dispatch_after, available_at` · `document_id, created_at, id` · `status, scheduled_at` · `document_id, source_version, status` · `status, leased_until`

**`document_parent_mail_history`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `mail_id` | CHAR(36) | N | — | `document_parent_mail.id` |
| `version` | INT UNSIGNED | N | — |  |
| `action` | VARCHAR(20) | N | — |  |
| `status` | VARCHAR(12) | N | — |  |
| `actor_user_id` | CHAR(36) | Y | NULL |  |
| `actor_name` | VARCHAR(40) | Y | NULL |  |
| `error_code` | VARCHAR(32) | Y | NULL |  |
| `created_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `mail_id, id`

**`document_parent_mail_delivery_event`**

| 컬럼 | 타입 | NULL | 기본값 | 참조·자동 처리 |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | N | — | auto_increment |
| `mail_id` | CHAR(36) | N | — | `document_parent_mail.id` |
| `provider_message_id` | VARCHAR(200) | N | — |  |
| `event_type` | VARCHAR(12) | N | — |  |
| `occurred_at` | DATETIME(3) | N | — |  |
| `detail` | VARCHAR(40) | Y | NULL |  |
| `dedup_key` | CHAR(64) | N | — |  |
| `received_at` | DATETIME(3) | N | CURRENT_TIMESTAMP(3) |  |

일반 인덱스 `mail_id, occurred_at, id`

</details>

## ailab 스키마

### ER 다이어그램

```mermaid
erDiagram
    candidate_model ||--o{ lab_run_slot : used
    prompt_dataset ||--o{ lab_run : feeds
    lab_run ||--o{ lab_run_slot : has
    lab_run_slot ||--o{ model_load_record : loads
    lab_run_slot ||--o{ lab_response : responds
    lab_run_slot ||--o{ metric_result : measures
    lab_run ||--o{ report_request : reports

    lab_run {
        char id PK
        char dataset_id FK
        tinyint guardrail
        int rps
        varchar context_mode
        varchar status
        char created_by UK
    }
```

### candidate_model (R26.1)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `display_name` | VARCHAR(100) | N | | |
| `model_id` | VARCHAR(200) | N | | |
| `model_revision` | VARCHAR(100) | N | | 고정 revision |
| `runtime_image_digest` | VARCHAR(200) | N | | |
| `default_inference_options` | JSON | N | | |
| `is_active` | TINYINT(1) | N | 1 | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

### prompt_dataset (R26.2·R26.3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `source` | VARCHAR(10) | N | CHECK | `prepared`/`uploaded` |
| `file_name` | VARCHAR(255) | N | | `.csv` |
| `file_size_bytes` | BIGINT | N | CHECK | >0 |
| `prompt_count` | INT UNSIGNED | N | CHECK | CSV 검증 후 프롬프트 수 |
| `storage_location` | VARCHAR(500) | N | | |
| `created_by` | CHAR(36) | Y | | prepared는 NULL |
| `uploaded_at` | DATETIME(3) | N | | |
| `created_at` | DATETIME(3) | N | | |

### lab_run (R26.4·R26.5)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `dataset_id` | CHAR(36) | N | FK | |
| `guardrail` | TINYINT(1) | N | | ON/OFF |
| `rps` | INT | N | CHECK | 1~100 정수(최신 화면·계약 기준) |
| `context_mode` | VARCHAR(8) | N | CHECK | `keep`/`none` |
| `status` | VARCHAR(8) | N | CHECK | `running`/`done`/`failed` |
| `created_by` | CHAR(36) | N | | Cross_Service_Ref |
| `dept_key` | VARCHAR(20) | N | | |
| `is_simulation` | TINYINT(1) | N | | 모의 평가 |
| `started_at` | DATETIME(3) | N | | 실행 시작 시각 |
| `finished_at` | DATETIME(3) | Y | | done/failed 전 NULL |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**사용자별 최근 1건(R26.5):** `created_by`에 UNIQUE. 실행 생성 시 바로 `running`이며 별도의 `ready` 상태는 없다. 기존 실행이 진행 중이거나 기존 실행의 보고서 요청이 처리 중이면 새 실행을 거부한다. 그렇지 않으면 이전 실행과 관련 행을 제거한 뒤 새 실행을 생성한다.

### lab_run_slot (R26.8·R26.11)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `lab_run_id` | CHAR(36) | N | FK, UK(lab_run_id,slot_order) | |
| `slot_order` | TINYINT | N | CHECK | 0=A,1=B,2=C |
| `candidate_model_id` | CHAR(36) | N | FK | 같은 모델 중복 허용 |
| `status` | VARCHAR(12) | N | CHECK | `waiting`/`running`/`interrupted`/`done`/`failed` |
| `started_at` | DATETIME(3) | Y | | |
| `finished_at` | DATETIME(3) | Y | | |
| `exec_model_id` | VARCHAR(200) | Y | | 최초 시작 시 캡처 |
| `exec_model_revision` | VARCHAR(100) | Y | | |
| `exec_runtime_image_digest` | VARCHAR(200) | Y | | |
| `exec_inference_options` | JSON | Y | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(lab_run_id, slot_order)` — run당 슬롯 3개. `CHECK (slot_order IN (0,1,2))`.

### model_load_record (R26.9)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `slot_id` | CHAR(36) | N | FK | |
| `load_attempt_no` | INT | N | | 1부터 |
| `model_loading_sec` | DOUBLE | N | | |
| `warmup_sec` | DOUBLE | N | | |
| `created_at` | DATETIME(3) | N | | |

Append-only. 응답 시간과 분리.

### lab_response (R26.12)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `slot_id` | CHAR(36) | N | FK, UK(slot_id,prompt_no) | |
| `prompt_no` | INT | N | | |
| `prompt_text` | MEDIUMTEXT | N | | 원문 |
| `conversation_id` | VARCHAR(40) | N | | 대화 구분 |
| `turn_no` | INT | N | | |
| `response_text` | MEDIUMTEXT | N | | 원문 |
| `response_ms` | INT | N | | 응답 시간 |
| `input_tokens` | INT | N | | |
| `output_tokens` | INT | N | | |
| `guardrail_result` | VARCHAR(8) | Y | CHECK | `passed`/`blocked`/NULL(OFF) |
| `error_code` | VARCHAR(50) | Y | | 성공 시 NULL |
| `score` | DOUBLE | Y | | 정의 `[설계 필요]` |
| `created_at` | DATETIME(3) | N | | |

Append-only. UNIQUE `(slot_id, prompt_no)`. 큰 원문은 AILab_DB에만 두고 보고서 데이터에는 대표 응답만 담는다(D14).

### metric_result (R26.15)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `slot_id` | CHAR(36) | N | FK, UK(slot_id,metric_name) | |
| `metric_name` | VARCHAR(100) | N | | 정의 `[설계 필요]` |
| `metric_group` | VARCHAR(8) | N | CHECK | `core`/`detail` |
| `value` | DOUBLE | N | | |
| `unit` | VARCHAR(10) | N | | `%`/`%p`/`초` 등 |
| `direction` | VARCHAR(13) | Y | CHECK | `higher_better`/`lower_better`, core 필수 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(slot_id, metric_name)` — 지표 행 일반화. `CHECK (metric_group='core' AND direction IS NOT NULL OR metric_group='detail')`.

### lab_owner_lock

`created_by CHAR(36) NOT NULL` PK(Identity 참조), `created_at DATETIME(3) NOT NULL`. 동일 사용자의 실행 시작·보고서 요청·취소 경합은 이 행을 기준으로 직렬화한다. 최초 요청은 행을 멱등 생성한 뒤 잠근다. 외부 Document 조회는 시간 제한을 두고 실패 시 새 실행을 거부하며, 해당 상태는 이 잠금 행에 캐시하지 않는다.

### report_request (R27.1·R27.2·R27.9)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | request ID |
| `lab_run_id` | CHAR(36) | N | FK, UK(lab_run_id,scope) | |
| `scope` | VARCHAR(4) | N | CHECK | `all`/`0`/`1`/`2` |
| `created_by` | CHAR(36) | N | | 요청자 Identity ID |
| `author_name` | VARCHAR(40) | N | | 요청 당시 작성자 표시 이름 스냅샷 |
| `created_at` | DATETIME(3) | N | | 요청 시각 |

UNIQUE `(lab_run_id, scope)` — run당 최대 4건(R27.2). 요청·Outbox는 같은 트랜잭션에서 저장한다. AILab은 Document의 문서 ID나 생성 상태를 복제하지 않고, 화면이 `GET /v2/lab-reports/{request_id}`로 Document를 조회한다. 같은 범위의 재요청에는 기존 요청 ID를 반환한다.

보고서 요청이 처리 중이면 새 실행 시작을 거부한다(사용자 결정). 실행 시작은 AILab의 사용자별 직렬화 아래 기존 요청들을 Document에 확인하며, 아직 수신되지 않은 요청은 처리 중으로 취급한다. Document에 닿지 못하거나 결과를 확인할 수 없으면 새 실행을 허용하지 않는다. 실패한 요청은 같은 ID로 재시도하거나 Document에서 취소가 확정된 뒤 새 실행을 시작한다. 상태 확인은 Document `POST /internal/v2/lab-reports/status`, 재시도는 AI Lab `POST /v1/runs/{run_id}/reports/{request_id}/retry`, 새 실행 거부 코드는 `409 REPORT_IN_PROGRESS`다(2026-12-15 계약 반영). 완료·취소 후 늦게 도착한 중복 이벤트가 다시 생성하지 않도록 Document가 요청 ID 기준으로 조건부 상태 전이와 멱등성을 보장한다. 완료 문서는 Document에 보존한다.

### ailab_outbox (R17)

lms_outbox와 동일 구조. report-requested 이벤트 payload: request_id, lab_run_id, scope, created_by, author_name, 보고서 데이터(R27.1·R27.4).

---

## rag 스키마

### ER 다이어그램

```mermaid
erDiagram
    index_state {
        char document_id PK
        int last_received_version
        int last_indexed_version
        varchar index_status
    }
    rag_inbox {
        char event_id PK
        varchar consumer_name PK
        varchar status
    }
```

오목이의 질문·답변·대화 기록·인용은 서버나 DB에 저장하지 않는다(2026-12-14 최신 팀 결정). 대화 맥락은 화면이 요청 시 전달하고, 인용은 해당 응답에서만 제공한다. `chat_session`, `chat_message`, `chat_citation` 테이블은 두지 않는다. 색인 메타데이터와 Inbox만 저장한다.

### index_state (R28.2)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `document_id` | CHAR(36) | N | PK | Cross_Service_Ref |
| `last_received_version` | INT | N | | 마지막 수신 version |
| `last_indexed_version` | INT | Y | | 최초 색인 전 NULL |
| `dept_key` | VARCHAR(20) | N | | |
| `doc_status` | VARCHAR(10) | N | | |
| `deletion_flag` | TINYINT(1) | N | 0 | |
| `index_status` | VARCHAR(10) | N | CHECK | `pending`/`indexed`/`failed`/`removed` |
| `indexed_at` | DATETIME(3) | Y | | 최초 색인 전 NULL(UTC) |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

Document ID당 1행(R28.2). `dept_key`·`doc_status`는 검색 후보 필터용 사본이며 이것만으로 최종 권한을 부여하지 않는다. 현재 사용자 역할·부서와 문서의 최신 조회 권한을 확인하고 확인에 실패하면 근거를 노출하지 않는다(R28.5).

### rag_inbox (R17.3·R17.7)

document_inbox와 동일 구조, `consumer_name`은 `Omoki_Service` 고정. PK `(event_id, consumer_name)`.

---

## 보고서 스냅샷과 화면 표시

서비스팀의 학습·강좌 보고서와 LAB팀의 평가 보고서는 생성 후 검토 상태로 등록된다. 관리자는 확정된 문서만 조회한다. `document.report_data` JSON으로 생성 당시 값을 보존한다. 별도 `report_data_version` 컬럼은 없다. 저장된 형식의 해석은 [공유 스키마](../../packages/schemas/src/document/v2)를 따른다.

- **강의별 분석 `lms_course`:** [`courseReportSchema`](../../apps/papers_web/src/features/course-logs/utils/report.ts)는 생성 시각·기간, 강좌 식별자·제목·과목·난이도와 선택적인 섹션/영상/퀴즈 개수, 시작·완강·비교 기준·평점·후기 수, 단계별 흐름, 영상 구간, 후기 측면·키워드와 근거, 퀴즈 문항, 인사이트·개선 기록을 포함한다. 화면의 강사 이름은 LMS에서 Document 사본으로 전달한다(사용자 결정). 2026-12-14 이전 스냅샷에는 `course.outline`이 없을 수 있다.
- **모델 평가 `lab_report`:** [`labReportSchema`](../../apps/papers_web/src/features/ai-lab/utils/report.ts)는 실행 시각·입력 파일명·가드레일 설정과 모델별 이름·슬롯·핵심 및 상세 지표를 표시한다. 실제 실행 결과의 `simulation` 값을 보존해 모의 실행 여부를 구분한다.
- **`lms_summary`·`lms_parent`:** 서버가 선택한 기간과 학습자 범위의 집계를 고정해 저장한다. 10개 원본 필드는 집계 입력이며 학부모 화면 노출은 아래 요약 구조를 따른다.

서버·API의 `report_data`는 `{kind, version, data}` 봉투와 snake_case 필드를 사용한다. 아래 학생 보고서 구조는 서버 계약이고, 이어지는 강좌·AI Lab 구조는 현재 화면의 camelCase 대조 자료다. 화면과 서버 사이의 변환을 구현한다. `?`는 과거 스냅샷에도 없는 선택 필드이고 `null`은 값이 없음을 나타낸다.

최신 Document 계약의 학생 보고서 `data` 구조는 다음과 같다. 두 보고서 모두 생성 당시 값을 스냅샷으로 보존한다.

```text
lms_summary v1 data
  generated_at, period { kind, from, to }
  totals { logs, learners, video_views, quiz_attempts }
  learners[] { user_id, name, events, video_views, quiz_attempts, average_score: number | null }
  tracks[] { track_id, title, learners, completed, average_progress }

lms_parent v1 data
  generated_at, period { kind, from, to }, learner { user_id, name }
  tracks[] { track_id, title, progress, completed }
  quizzes[] { content_id, title, track_title, section_title, attempts, best_score, last_score, last_submitted_at }
  average_score: number | null, summary, text_source: model | template
```

```text
lms_course v1
  version, generatedAt, period { from, to }
  course { id, title, category, level, instructor, outline? { sections, videos, quizzes } }
  summary { started, completed, completion, base { label, value }, rating, reviews, positiveShare }
  stages[] { key, label, count, share, drop, lessonId? }
  video: null | { short, title, seconds, bins[] { viewers, leaves, rewinds },
                  leaves[] { from, to, rate, ratio }, rewinds[] { from, to, rate, ratio } }
  aspects[] { aspect, positive, negative, satisfaction, impact, sparse }
  keywords { positive[], negative[] }  # 각각 { keyword, count, aspect, evidence }
  quizItems[] { label, prompt, correct, topWrongShare, topWrongChoice }
  insights[] { title, symptom, evidence[] { text, target, quote? }, hypothesis, suggestions[], confidence }
  improvements[] { date, status, action, effect[]? { label, before, after, unit } }

lab_report 화면 v1
  version, simulation, fileName, guardrail, createdAt,
  models[] { name, slot?, metrics[] { name, value, unit }, details[] { name, value, unit } }
```

`instructor`는 강좌 분석 시점의 `track_copy.instructor_name`을 보고서에 고정한다. 원본에 강사 이름이 없을 때 화면 v1의 문자열 필드는 빈 문자열로 반환한다. 모델 평가의 서버 스냅샷은 화면 필드 외에도 실행 옵션·대표 응답 등 기획된 데이터를 보존해야 하며, 세부 지표와 버전 계약은 AI 담당과 정한다. 화면 v1을 실제 실행 전체의 완결된 계약으로 간주하지 않는다.

보고서 숫자는 생성 당시 스냅샷이며, 원본 집계나 개선 기록이 나중에 바뀌어도 과거 문서를 다시 계산하지 않는다. 화면의 직렬화 형식과 서버 저장 형식의 버전 전환은 구현 시 명시한다.

---

## API 멱등 요청 저장

Identity의 계정 생성·관리자 초기화는 `Idempotency-Key`를 받아 아래 `idempotency_record`에 기록한다. Document는 요청별 전용 테이블과 요청 ID·해시를 사용한다. 예를 들어 자동 보고서는 `(actor_user_id, request_id)`, 메일과 내보내기는 각각 `(requested_by, request_id)`로 중복을 막는다.

| 컬럼 | 타입 | NULL | 설명 |
|---|---|---|---|
| `actor_user_id` | CHAR(36) | N | 요청 사용자 ID |
| `operation` | VARCHAR(100) | N | API 동작을 구분하는 안정 키 |
| `idempotency_key` | CHAR(36) | N | 요청 UUID |
| `request_hash` | CHAR(64) | N | 정규화된 요청의 HMAC-SHA-256. 키는 DB 밖에서 관리하며 비밀번호 평문·가역 값 저장 금지 |
| `status` | VARCHAR(12) | N | `processing`/`completed` |
| `response_status` | SMALLINT UNSIGNED | Y | 완료 전 NULL |
| `response_reference` | VARCHAR(200) | Y | 생성된 리소스 ID 등 응답 재구성에 필요한 비밀 없는 값 |
| `created_at` / `updated_at` | DATETIME(3) | N | 공통 기본값 |
| `expires_at` | DATETIME(3) | N | 기본 보관 24시간(계약 기본안) |

PK `(actor_user_id, operation, idempotency_key)`. 같은 키·같은 요청은 최초 결과를 재현하고 다른 요청은 충돌로 거부한다. 업무 데이터·멱등 기록을 같은 트랜잭션으로 처리한다.

Identity는 `app_user.password_hash`에 해시만 저장하고 `response_reference`에는 대상 계정 ID만 기록한다. 평문 임시 비밀번호는 최초 성공 응답에만 포함한다. 같은 키와 같은 내용으로 재전송하면 계정 생성은 사용자 정보와 `temporary_password: null`을, 초기화는 `{ temporary_password: null }`만 반환한다. 같은 키로 다른 내용을 보내면 409로 거부한다. 응답을 잃은 경우 새 키로 초기화를 요청한다. Identity는 만료 예정 시각을 24시간 후로 기록하지만 자동 삭제나 만료 후 재실행은 하지 않는다.

---

## 메시지 ↔ 테이블 매핑

| 전달 내용 | 발행 측 | 소비 측 저장 위치 | 중복·순서 기준 |
| --- | --- | --- | --- |
| 학습 로그 | `lms_outbox` | `document_learning_log` | 로그 ID와 원본 해시 |
| 재생·퀴즈 응답 상세 | `lms_outbox` | `document_learning_detail` | 로그 ID, 로그와 별도 큐 |
| 수강평·분석 | `lms_outbox` | `document_lms_review` | 후기 ID와 원본 버전 |
| 학습자·동의·강좌 등 기준 정보 | `lms_outbox` | `document_lms_reference` | 엔티티 종류·ID와 revision |
| AI Lab 보고서 요청 | AI Lab Outbox | `document_lab_report_inbox`, `document_lab_report` | 이벤트 ID, 요청 ID와 실험·범위 |
| 문서 생성·변경·삭제 | `document_outbox` | 오목이 색인 상태 | 문서 ID와 버전 |
| 내보내기·메일 실행 | `document_outbox` | `document_export`, `document_parent_mail` | 작업 ID와 상태·선점 정보 |
| SES 결과 | SES → SNS → 메일 큐 | `document_parent_mail_delivery_event` | 공급자 메시지 연결과 중복 방지 키 |

Document는 소비자별 Inbox로 재전달을 구분한다. 사용자 권한·삭제 UUID와 발송 직전 동의는 내부 API로 조회한다. [이벤트 계약](../../contracts/specs/events.md)과 [메일 실행 절차](../../apps/document/PARENT_MAIL_WORKER.md)를 함께 확인한다.

---

## 데이터 보존·삭제 규칙

| 대상 | 규칙 | 요구사항 |
|---|---|---|
| `app_user` | 비활성화 30일 후 또는 관리자 즉시 삭제 시 식별·인증 정보 제거, 기존 UUID와 이력 유지 | Identity 006 |
| `document_course_report_draft` | 24시간 경과한 미사용 초안은 정리하며 접수 기록과 구분 | R21.5 |
| lab_run (이전 실행) | 사용자가 새 실행 시작 시 그 사용자의 이전 run·slot·load·response·metric·report_request 삭제(같은 트랜잭션). Document의 lab_report 문서와 보고서 데이터는 보존 | R26.6·R27.8 |
| document | soft delete(`deleted_at`·`deleted_by` 설정, 행 유지). 복구 화면 없음; 영구 삭제·보존 정책은 별도 결정 | R5.10, 사용자 결정 |
| `library_item` | `deleted_at`으로 삭제 표시, 기존 문서 본문 불변 | R8.3 |
| 정형 문서의 보고서 데이터 | 생성 후 불변(복제·집계·개선 기록 변경에도 유지) | R20.15·R27.8 |
| Cross_Service_Reference | 원본 삭제·비활성화돼도 저장된 ID 값 유지, DB cascade 없음 | R1.10·R2.11 |
| `library_recent_use` | 사용자·부서·자료별 최근 사용 시각 저장 | R8.5 |
| Velero 백업 대상 아님 | 모든 테이블 RDS. (백업 정책은 인프라 문서) | — |

---

## Correctness Properties

*속성(property)은 시스템의 모든 유효한 실행에서 참이어야 하는 특성이다. 사람이 읽는 명세와 기계가 검증하는 정확성 보증을 잇는 형식 진술이며, 아래 속성은 스키마가 보장해야 할 데이터 불변식과 사본·집계·보고서 데이터 로직을 대상으로 한다.*

프로퍼티 리플렉션: 멱등 처리(17.4·14.14·18.8)는 하나로 합쳤고, 버전 역행 무시(17.10·18.10·28.3)도 하나로 합쳤으며, 보고서 데이터 왕복(20.10·27.7)은 kind별 중복을 하나의 왕복 속성으로 통합했다.

### Property 1: 집계 재계산 일치

*For all* 기간 내 Learning_Log·Quiz_Answer_Detail·Review·Review_Mention 사본 집합에 대해, 사본으로부터 다시 계산한 모든 count 집계는 저장된 count와 정확히 같고, 저장된 모든 평균·비율은 같은 행의 저장된 count로부터 계산한 값과 같다.

**Validates: Requirements 19.11, 19.2, 19.8**

### Property 2: 선택지 선택 합 불변

*For all* 문항별 집계(`agg_question`)에 대해, 보기별 선택 수(`agg_question_choice.selection_count`)의 합은 응답 수에서 미응답 수를 뺀 값과 같다.

**Validates: Requirements 19.12, 19.6**

### Property 3: 보고서 데이터 왕복

*For all* 저장된 `lms_course`·`lab_report`·`lms_summary`·`lms_parent` Report_Data 값에 대해, 직렬화한 뒤 다시 파싱하면 동일한 Report_Data이 나온다. `lab_report`의 경우 저장된 보고서 데이터는 소비한 이벤트의 보고서 데이터과 필드 단위로 같다.

**Validates: Requirements 20.10, 27.7, 22.3, 22.6**

### Property 4: 학습 로그 CSV 왕복

*For all* 내보내기에 포함된 Learning_Log 사본(쉼표·큰따옴표·줄바꿈을 포함한 값 포함)에 대해, 생성된 CSV를 파싱하면 10개 컬럼이 원본 사본과 같은 행이 나오고, 빈 `score` 필드는 NULL로 되돌아온다.

**Validates: Requirements 25.4, 25.2, 25.3**

### Property 5: 이벤트 멱등 처리

*For all* 메시지 집합과 전달 순서·중복에 대해, 같은 `event_id`(또는 사본 테이블의 `log_id`) 메시지를 두 번 이상 처리한 뒤의 사본 상태는 한 번만 처리한 상태와 같고, 중복 행이 생기지 않는다.

**Validates: Requirements 17.4, 14.14, 18.8**

### Property 6: 버전 역행 무시 (단조 갱신)

*For all* 같은 aggregate ID에 대한 버전·순서가 뒤섞인 이벤트 열에 대해, 저장된 사본·인덱스 상태는 수신한 이벤트 중 가장 높은 `aggregate_version`(또는 가장 높은 Document version)의 값만 반영하며, 더 낮은 버전 이벤트는 저장값을 바꾸지 않는다.

**Validates: Requirements 17.10, 18.10, 18.11, 28.3**

### Property 7: 활성 ADMIN 최대 1명

*For all* 사용자 생성·역할 변경·활성 토글 연산 열에 대해, Identity_DB의 활성 ADMIN 수는 항상 1 이하다(`admin_guard` 생성 컬럼 UNIQUE가 위반 연산을 거부).

**Validates: Requirements 2.5**

### Property 8: 사용자별 최근 실행 1건

*For all* 한 사용자의 Lab_Run 생성·상태 전이 열에 대해, 해당 사용자의 실행 행은 최대 1건이다(`created_by` UNIQUE). 실행 중 또는 보고서 요청 처리 중인 기존 실행은 교체하지 않는다.

**Validates: Requirements 26.5**

### Property 9: 설비 예약 비겹침

*For all* 받아들여진 Calendar_Event 집합에 대해, 같은 설비를 예약한 두 이벤트의 시간 범위는 겹치지 않는다(각 범위가 다른 범위가 끝나기 전에 시작할 때만 겹침, 끝나는 순간 시작은 비겹침).

**Validates: Requirements 10.7**

### Property 10: 진도·완강·다음 콘텐츠 계산

*For all* Learner·Track의 수강·완료 기록 집합에 대해, 진도 퍼센트는 (완료한 영상·퀴즈 수 ÷ 전체 영상·퀴즈 수 × 100)을 내림한 값(대상 Content가 없으면 0)과 같고, 다음 Content는 Section·Content 순서상 완료 기록이 없는 첫 Content(모두 완료면 Track의 첫 Content)와 같다.

**Validates: Requirements 13.8**

---

## Error Handling

- **제약 위반:** CHECK·UNIQUE·FK 위반은 트랜잭션 롤백으로 거부한다. 서비스는 어떤 규칙이 깨졌는지 알리는 오류를 반환하고 저장값을 바꾸지 않는다(R2.9, R12.12, R14.15, R15.9·15.10 등).
- **트랜잭셔널 쓰기(Outbox 패턴):** 업무 데이터와 Outbox 행은 같은 트랜잭션에 기록한다. 일부 쓰기 실패 시 전부 롤백한다(R11.7, R12.15, R14.12, R16.12, R17.2).
- **소비 실패** 시 처리 중 변경을 롤백한다. 재전달은 소비자별 이벤트 키와 처리 여부를 확인한다. 큐의 재시도 한도에 도달하면 DLQ에서 원인을 확인한다.
- **낙관적 잠금:** `version` 불일치는 버전 충돌 오류로 거부한다(R5.12, R6.11, R8.8, R10.11).
- **보고서 호환성**은 저장 당시 JSON과 종류별 스키마를 기준으로 판단한다. 과거 스냅샷에 새 필드가 없더라도 원본 값을 임의로 덮어쓰지 않는다.

## Testing Strategy

- **속성 테스트:** 위 Property 1~10을 각각 단일 property-based 테스트로 구현한다. 대상 언어의 PBT 라이브러리를 쓰고(직접 구현 금지), 각 테스트는 최소 100회 반복한다. 태그 형식: `Feature: msa-db-schema, Property {번호}: {속성 텍스트}`. 집계·보고서 데이터·CSV·멱등·단조 갱신은 순수 로직 계층에서 생성 입력으로 검증하고, DB 제약(Property 7·8·9의 UNIQUE/CHECK)은 인메모리 또는 테스트 DB에서 위반 연산이 거부되는지 확인한다.
- **단위·예제 테스트:** 시드 멱등(R11.11), UTC 왕복(R1.6), ADMIN/실행/수강평 유일 제약의 경계(중복 삽입 거부), seek 전후 위치·score 규칙 같은 구체 케이스.
- **통합 테스트:** 스키마 간 권한 거부(R1.9), SNS 필터로 Detail_Message 큐 분리, Outbox→SNS→SQS→Inbox 흐름은 대표 예시 1~3건으로 검증한다(입력에 따라 거의 변하지 않으므로 PBT 대상 아님).

---

## 미결 사항

아래 항목은 아직 세부 기준이나 관련 계약이 확정되지 않았다. 이미 결정된 이름·길이·기본값은 각 테이블 정의와 「사용자 결정 및 최신 main 대조」에 남겨 두었다.

| 항목 | 현재 상태 | 남은 결정 |
|---|---|---|
| 비밀번호 최대 길이 | DB는 비밀번호 해시만 저장 | 평문 길이 상한을 애플리케이션에서 결정 |
| 문서 본문 최대 크기 | 평문은 `MEDIUMTEXT`, 블록은 JSON | API 요청·본문 크기 제한을 결정 |
| 참조자(cc) 최대 인원 | 별도 행으로 저장 | 애플리케이션 상한을 결정 |
| 문항당 보기 수 | 최소 2개, 정답은 보기 범위 안 | 최대 보기 수를 결정 |
| AI Lab 응답 점수 | `DOUBLE NULL`; 미정의 시 NULL | AI 담당자가 점수의 의미·범위를 결정 |
| AI Lab 지표 | 고정 enum 없이 행으로 저장 | AI 담당자가 지표 이름·계산 기준과 CSV 형식을 결정 |
| 학기 기간 | `term` 기간을 저장 | 학기 시작·종료일과 설정 방식을 결정 |
| 영상 구간 재생 | 30초 구간, 배속 반영, 일시정지 제외 | 반복 재생·seek의 중복 시간과 구간 판정 세부 규칙을 결정 |
| AI Lab 보고서 상태 API | 조회·취소·내부 묶음 조회·재시도 API 정의(2026-12-15) | 화면의 "다시 시도"·"취소" 버튼 구현 |
| 데이터 보존·영구 삭제 | 문서는 논리 삭제, 복구 화면 없음 | 영구 삭제 및 로그·메일·채팅 등 데이터별 보존 정책을 결정. 오목이 대화는 저장하지 않음 |
