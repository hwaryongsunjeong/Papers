# Papers v8 서비스별 DB 스키마

> 화면 변경을 반영하여 개정 중인 서비스별 DB 스키마다. 화면과 기존 기획의 충돌은 확인 후 반영하며, 개정이 끝나기 전에는 최종 확정본으로 취급하지 않는다. 기존 설계는 2026-12-13 기준이며, 2026-12-14 최신 main의 ADMIN 역할 및 오목이 대화 비저장 결정을 반영한다. 2026-12-15에 API·이벤트 계약과 서로 대조해 「최신 API·이벤트 계약 대조」의 정합 대기 항목을 계약에 반영했다. 본문의 요구사항 번호(R·D)는 설계 당시 요구사항 문서 기준이며, 그 결정은 [기획서 v8](Papers_기획서_v8.md), [SPEC](../SPEC.md), [인프라 아키텍처 v8](../../tracks/infra/docs/architecture-v8.md)에 반영했다. 본문의 `[설계 필요]` 항목과 기본값은 구현 전에 담당자가 확정한다.


## Overview

이 문서는 Papers 백엔드의 목표 DB 스키마 **초안**을 정의한다. 실제 DB에 적용할 실행 SQL이나 마이그레이션은 아니며, 계약 정합과 구현·검증을 거쳐야 한다. 아키텍처 결정(배포·메시지 인프라·서빙)은 별도 문서가 담당하며, 여기서는 각 서비스가 소유할 테이블·컬럼·타입·제약과 서비스 간 메시지로 오가는 데이터의 저장 위치만 다룬다. API·이벤트 계약(URL·필드 수준)은 범위 밖이다(요구사항 문서 「범위 밖」).

### 사용자 결정 및 최신 main 대조 (2026-12-14)

최신 원격 `main`의 계약과 화면을 대조한다(기준 커밋 `f953bcf`). 작업 브랜치의 계약 파일이 이 커밋보다 오래될 수 있으므로 구현 시 최신 계약을 다시 확인한다. 아래는 대화에서 합의된 값이며 충돌 항목은 확인 전까지 양쪽 근거를 보존한다.

- LMS 강좌 난이도는 `basic`/`intermediate`/`advanced`를 쓰고 화면에는 초급/중급/고급으로 표시한다. LMS의 강사 이름은 Document로 복제해 강좌 분석 보고서에 저장한다.
- 수강평 작성자의 완강 여부는 후기 최초 작성 시점을 기준으로 저장한다. 강좌 완강은 최신 계약대로 완료한 영상·퀴즈 수를 전체 영상·퀴즈 수로 나눈 진도율(정수 내림)이 90% 이상인 때다. 최초 완강 시각을 보존하며 취소하지 않는다. 전체 콘텐츠가 0개이면 진도는 0%다.
- 대시보드는 한국 시간으로 전일까지 최근 7일·30일을 매일 09:00에 집계한다. 늦게 도착한 이벤트가 영향을 준 기간은 다음 집계에서 재계산한다. 학기 경계는 별도 설정한다.
- 영상 구간은 30초 단위로 집계하며, 일시정지를 제외한 구간별 재생 시간이 해당 구간 길이 이상이면 정상, 부족하면 이탈로 분류한다. 배속을 반영한 영상 재생 길이로 판정하므로 30초 구간을 2배속으로 15초 동안 전부 시청하면 정상이다. 기존의 5분 일시정지 기준은 사용하지 않는다.
- 보고서의 수치는 사본·집계에서 계산하고 생성 모델은 설명·개선 가설을 작성한다. 표본 10건 미만이면 표본 부족을 표시한다. 학생 통합본과 학부모용은 기획대로 유지하며 학습 로그의 사용자 지정 10개 필드를 원천으로 사용한다. 10개 항목의 백엔드 활용과 보고서의 화면 표시를 분리하며, 학부모용 화면은 기존 기획의 요약 구성을 따른다.
- 기준 정보 등 변경 가능한 원본은 엔티티별 단조 증가 버전으로 소비 순서를 판정한다. 일시 실패는 최대 5회 처리 시도 후 DLQ에 보내고, 운영자가 원인을 확인한 뒤 기존 이벤트 ID로 재처리한다. 이벤트 계약의 기존 시간값과 세부 envelope는 계약 담당과 정합시킨다.
- 예약 메일은 `doc_export`가 1분 주기로 만기 작업을 잠금·선점하며, 발송 직전 LMS 동의를 확인한다. SES 접수 성공과 실제 전달·반송은 별도 상태로 취급하며 확인 불가 상태는 성공으로 단정하지 않는다. 외부 발송 결과 불명 시 자동 중복 재발송을 피한다.
- AI Lab 지표는 고정 6개로 제한하지 않는다. 정의되지 않은 응답 점수는 NULL이다. 보고서 요청은 대기·처리 중·완료·실패를 구분하고 같은 요청 ID로 재시도한다. 보고서 요청 처리 중에는 새 실험을 시작할 수 없다. 생성 결과는 최신 계약대로 화면이 Document API를 폴링해 확인하며 완료 이벤트는 사용하지 않는다(사용자 결정).
- 세션 최대 수명은 12시간이다. 개인 캘린더는 소유자만 조회한다. 팀 캘린더는 최신 계약대로 같은 부서만 조회하며 부서가 없는 관리자는 팀 캘린더를 조회하지 않는다. 문서는 논리 삭제하고 복구 화면은 만들지 않는다.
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
- **기본 컬럼(R1.11·D9):**
  - 모든 테이블에 PK(`id` 또는 업무 키)와 `created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)`.
  - 삽입 후 값이 바뀌는 테이블에는 `updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)`.
  - **Append-only(쓰기 후 불변)** 테이블(학습 로그, 각종 이력 등)은 `created_at`만 두고 `updated_at`은 두지 않는다.
  - Outbox·Inbox는 이벤트 식별자와 내용은 불변이지만 발행·처리 상태는 갱신한다.
  - 사람이 만들거나 고치는 테이블에는 `created_by`(User ID, Identity 밖에서는 Cross_Service_Reference)(R1.12).
- **다른 서비스의 이름 함께 저장(R1.8):** 문서·이력·알림이 다른 서비스가 가진 이름(작성자 이름, 학습자 이름, 강좌명)을 보여 줘야 하면 ID와 함께 그 이름을 같은 행에 저장한다. 다른 서비스 테이블은 JOIN할 수 없고, 화면을 그릴 때마다 Identity·LMS를 호출하지 않기 위해서다. 원본 이름이 나중에 바뀌어도 이미 쓴 문서·이력에는 작성 당시 이름을 그대로 둔다.
- **ID 타입 규약:** UUID는 `CHAR(36)`, 업무 키 `user_id`/`track_id`/`content_id`는 `VARCHAR(20)`, `log_id`는 `CHAR(36)`. 내부 대리 키는 `BIGINT UNSIGNED AUTO_INCREMENT`.
- **API·이벤트 JSON:** 최신 계약의 `snake_case` 필드명과 영문 enum을 사용한다. 아래 화면 코드에서 인용한 camelCase 보고서 구조는 화면의 현행 표현이며 서버 JSON 계약이 아니다.
- **enum 성격 값:** 고정 집합은 `VARCHAR` + `CHECK`로, 바뀔 수 있는 분류(Aspect)는 기준 테이블로 둔다(D10).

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
    LMS -- "Outbox → SNS → SQS" --> DOC
    LMS -- "Reference/Review/Log/Detail" --> DOC
    DOC -- "document event" --> RAG
    DOC -- "export / mail request" --> WORKER[DocExport_Worker]
    AI -- "report-requested" --> DOC
```

- 서비스마다 스키마 1개·계정 1개. 계정은 자기 스키마에만 읽기·쓰기 권한(R1.2·R1.9).
- 같은 스키마 안에서만 FK·뷰·트리거·루틴. 서비스 간 참조는 FK 없는 ID 값(Cross_Service_Reference)(R1.4·R1.5).
- LMS·Document·AILab의 서비스 간 이벤트는 Outbox → SNS → SQS를 사용한다. 최신 계약에서 `doc_export` 작업은 Outbox → SQS 직통이며, 기획서의 SNS 경유 설명과 차이는 계약·인프라 담당이 정합해야 한다.

## Components and Interfaces

API·이벤트의 URL·필드 수준 계약은 범위 밖이다(요구사항 문서 「범위 밖」). 여기서는 각 서비스가 소유하는 스키마와 데이터 인터페이스(메시지)만 식별한다.

| 서비스 | 소유 스키마 | 발행(Outbox) | 소비(Inbox) |
|---|---|---|---|
| Identity_Service | `identity` | 없음 | 없음 |
| Document_Service | `document` | document event | LMS 4종 메시지, report-requested |
| DocExport_Worker | `document`(공유) | 없음 | (없음, 작업 큐) |
| LMS_API | `lms` | Learning_Log·Detail·Review·Reference | 없음 |
| AILab_Service | `ailab` | report-requested | 없음 |
| Omoki_Service | `rag` | 없음 | document event |

서비스 간 데이터 인터페이스의 저장 위치는 아래 「메시지 ↔ 테이블 매핑」에 정리한다.

## Data Models

이하 각 스키마의 ER 다이어그램과 테이블 정의가 이 기능의 데이터 모델이다. 서비스별로 ER 다이어그램, 테이블 정의(컬럼·타입·NULL·키·기본값·설명), 인덱스·UNIQUE·CHECK 제약, 요구사항 번호를 제시한다.

---

## identity 스키마

2026-12-18 기준 [Identity v2 마이그레이션 001~005](../../apps/identity/migrations-v2)에 맞췄다. 계정·세션과 초기화 이력은 아래 관계를 따른다. 인증 요청 제한과 [멱등 요청 저장](#api-멱등-요청-저장)은 별도 테이블이며 계정 외래 키를 두지 않는다.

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
| `login_id` | VARCHAR(80) | N | | | 이메일 형식. 유일성은 `login_id_norm`에서 검사 |
| `role` | VARCHAR(10) | N | CHECK | | `ADMIN`/`LEAD`/`STAFF` |
| `is_active` | TINYINT(1) | N | | 1 | 활성 여부 |
| `version` | INT | N | | 1 | 계정 변경 시 증가하는 낙관적 잠금 버전 |
| `dept_key` | VARCHAR(20) | Y | FK | NULL | `LEAD`/`STAFF`는 필수, `ADMIN`는 NULL |
| `password_hash` | VARCHAR(255) | N | | | 해시만 저장, 평문 금지 |
| `must_change_password` | TINYINT(1) | N | | 1 | 임시 비밀번호 플래그 |
| `login_id_norm` | VARCHAR(80) | N | UK(생성) | | `LOWER(login_id)` 생성 컬럼, 대소문자 무시 유일 |
| `admin_guard` | CHAR(1) | Y | UK(생성) | | `CASE WHEN role='ADMIN' AND is_active=1 THEN 'Y' ELSE NULL END` 생성 컬럼 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

- **제약:** `CHECK (role IN ('ADMIN','LEAD','STAFF'))`; `CHECK (role='ADMIN' AND dept_key IS NULL OR role IN ('LEAD','STAFF') AND dept_key IS NOT NULL)`(R2.3·R2.4); FK `dept_key → department`.
- **UNIQUE `login_id_norm`** — 대소문자 무시 중복 방지(R2.2·R2.9).
- **ADMIN 1명 제약(R2.5):** 생성 컬럼 `admin_guard`에 UNIQUE. 활성 ADMIN일 때만 `'Y'`, 그 외 NULL이라 활성 ADMIN는 최대 1명. 비활성 ADMIN는 NULL이라 다수 허용.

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

### ER 다이어그램

```mermaid
erDiagram
    category ||--o{ track : categorizes
    track ||--o{ section : has
    track ||--o{ content : has
    section ||--o{ content : contains
    content ||--o{ question : "quiz has"
    question ||--o{ choice : has
    content ||--o{ concept_segment : "video has"
    question ||--o| question_segment_link : links
    learner ||--o| guardian_consent : has
    learner ||--o{ guardian_consent_history : logs
    learner ||--o{ enrollment : enrolls
    learner ||--o{ completion : completes
    learner ||--o{ learning_log : generates
    learning_log ||--o{ quiz_answer_detail : "quiz detail"
    learner ||--o{ review : writes
    review ||--o| review_analysis : analyzed
    review ||--o{ review_mention : mentions
    aspect ||--o{ review_mention : classifies

    learning_log {
        char log_id PK
        datetime event_time
        varchar user_id
        varchar content_id
        varchar event_name
        double progress_status
        float score
        varchar schema_version
        varchar batch_id
        varchar device_os
    }
    content {
        varchar content_id PK
        varchar content_type
        varchar difficulty
        varchar track_name
    }
    learner {
        varchar user_id PK
        varchar name
        datetime join_date
        varchar activity_level
        int monthly_sessions
        varchar preferred_device_os
    }
```

### category (R12.1)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | VARCHAR(20) | N | PK | |
| `name` | VARCHAR(40) | N | UK | 수학·영어·과학·코딩·국어·사회 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

시드 6건 고정. LMS 화면은 사회를 포함하므로 Papers의 강좌 분석도 6개 과목을 처리하며, 화면 필터의 과목 목록에 사회를 추가한다.

### track (R12.2·R12.3·R12.7)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `track_id` | VARCHAR(20) | N | PK | | 강좌 ID |
| `title` | VARCHAR(200) | N | | | 강좌명 |
| `category_id` | VARCHAR(20) | N | FK | | 과목 1개 |
| `difficulty` | VARCHAR(12) | N | CHECK | | `basic`/`intermediate`/`advanced` |
| `instructor_name` | VARCHAR(200) | Y | | NULL | 강사 이름. 강좌 분석 화면·보고서용 기준 정보 메시지에 포함 |
| `subtitle` | VARCHAR(200) | Y | | NULL | 부제 |
| `instructor_bio` | VARCHAR(2000) | Y | | NULL | 강사 소개, LMS 화면 전용 |
| `description` | JSON | Y | | NULL | 강좌 소개 문단의 문자열 배열 |
| `goals` | JSON | Y | | NULL | 학습 목표 문자열 배열 |
| `audience` | JSON | Y | | NULL | 추천 대상 문자열 배열 |
| `tags` | JSON | Y | | NULL | 태그 문자열 배열 |
| `thumbnail_theme` | VARCHAR(20) | Y | | NULL | 썸네일 테마 키 |
| `badge` | VARCHAR(20) | Y | | NULL | 화면 배지 |
| `grade_label` | VARCHAR(100) | Y | | NULL | 강좌의 대상 학년 표시, 학습자 학년이 아님 |
| `updated_label` | VARCHAR(100) | Y | | NULL | 화면 표시 문구 |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

- `CHECK (difficulty IN ('basic','intermediate','advanced'))`. 화면 표시 매핑은 각각 `초급`, `중급`, `고급`이다(사용자 결정). 최신 main의 LMS 화면도 이 표시로 변경되었다.
- 최신 LMS 계약은 짝 강좌를 두지 않는다. 화면 전용 필드 길이는 위 컬럼을 따른다.

### section (R12.4)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `section_id` | VARCHAR(20) | N | PK | |
| `track_id` | VARCHAR(20) | N | FK | |
| `title` | VARCHAR(200) | N | | |
| `position` | INT | N | UK(track_id,position) | Track 내 순서 유일 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

### content (R12.5·R12.6·R12.7·R12.8, D8)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `content_id` | VARCHAR(20) | N | PK | | |
| `content_type` | VARCHAR(20) | N | CHECK | | `track`/`video`/`quiz`/`reading`/`lab` 등 |
| `difficulty` | VARCHAR(12) | N | | | Track difficulty와 동일 유지 |
| `track_name` | VARCHAR(200) | N | | | Track title과 동일 유지 |
| `title` | VARCHAR(200) | N | | | |
| `duration_sec` | INT | Y | CHECK | NULL | Video는 >0 필수, 그 외 NULL 허용 |
| `track_id` | VARCHAR(20) | N | FK | | |
| `section_id` | VARCHAR(20) | Y | FK | NULL | Track_Content는 NULL |
| `position` | INT | Y | | NULL | Section 내 순서, Track_Content는 NULL |
| `summary` | VARCHAR(2000) | Y | | NULL | 화면 전용 |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

- `CHECK ((content_type='video' AND duration_sec IS NOT NULL AND duration_sec > 0) OR (content_type<>'video' AND (duration_sec IS NULL OR duration_sec > 0)))`.
- UNIQUE `(section_id, position)` — Section 내 순서 유일(Track_Content는 section_id NULL이라 제외됨).
- `track` 타입은 section_id·position이 모두 NULL, 그 밖의 콘텐츠는 둘 다 NOT NULL이다. section이 속한 track과 content.track_id가 같은지는 애플리케이션 트랜잭션에서 검증한다.
- **Track_Content 1건/Track(R12.6):** 생성 컬럼 `track_content_guard` = `CASE WHEN content_type='track' THEN track_id ELSE NULL END` 에 UNIQUE → Track당 `content_type='track'` 최대 1건.

### question / choice (R12.9)

**question**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `question_id` | VARCHAR(20) | N | PK | |
| `content_id` | VARCHAR(20) | N | FK | Quiz_Content |
| `position` | INT | N | UK(content_id,position) | 문항 순서 |
| `prompt` | VARCHAR(2000) | N | | |
| `correct_choice_index` | INT | N | CHECK | 0부터 |
| `explanation` | VARCHAR(2000) | Y | | 해설(화면 전용) |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**choice**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `question_id` | VARCHAR(20) | N | PK, FK | |
| `choice_index` | INT | N | PK | 0부터, Question 내 유일 |
| `text` | VARCHAR(1000) | N | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

문항당 보기 ≥2, `0 ≤ correct_choice_index ≤ 보기수-1`는 애플리케이션이 검증(R12.9). 보기 최대 수는 `[설계 필요]`.

### concept_segment (R12.10)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | VARCHAR(20) | N | PK | |
| `content_id` | VARCHAR(20) | N | FK | Video_Content |
| `start_sec` | INT | N | CHECK | 0 이상 |
| `end_sec` | INT | N | CHECK | start < end ≤ duration_sec |
| `label` | VARCHAR(200) | N | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (start_sec >= 0 AND start_sec < end_sec)`. `end_sec ≤ duration_sec`는 FK 넘는 비교라 애플리케이션 검증.

### question_segment_link (R12.11)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `question_id` | VARCHAR(20) | N | PK, FK | 문항당 최대 1개 |
| `segment_id` | VARCHAR(20) | N | FK | Concept_Segment |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

PK가 `question_id`라 문항↔구간 링크는 최대 1개. 같은 Track 소속 검증은 애플리케이션.

### learner (R11.1·R11.2, D8)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `user_id` | VARCHAR(20) | N | PK | | 로그인·비밀번호 없음 |
| `name` | VARCHAR(100) | N | | | 최대 100자(사용자 결정) |
| `join_date` | DATETIME(3) | N | | | ISO 8601 UTC |
| `activity_level` | VARCHAR(4) | N | CHECK | | `low`/`mid`/`high` |
| `monthly_sessions` | INT | N | CHECK | | 0 이상 |
| `preferred_device_os` | VARCHAR(20) | N | CHECK | | device_os 값 집합(R14.11) |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

학년 컬럼·로그인 자격 컬럼 없음(R11.2). `CHECK (activity_level IN ('low','mid','high'))`, `CHECK (monthly_sessions >= 0)`, `CHECK (preferred_device_os IN ('Windows','macOS','Linux','Android','iOS','Other'))`.

### guardian_consent (R11.3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `user_id` | VARCHAR(20) | N | PK, FK | Learner당 1행 |
| `guardian_email` | VARCHAR(254) | N | | 필수, 254자 이하 |
| `consent_flag` | TINYINT(1) | N | | NULL 불가 |
| `consent_updated_at` | DATETIME(3) | N | | 동의 변경 시각 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

### guardian_consent_history (R11.4)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `user_id` | VARCHAR(20) | N | FK | |
| `prev_value` | TINYINT(1) | N | | 직전 값 |
| `new_value` | TINYINT(1) | N | | 바뀐 값 |
| `created_at` | DATETIME(3) | N | | 변경 시각 |

Append-only(`created_at`만). 플래그 갱신과 같은 트랜잭션에 추가(R11.4).

### enrollment (R13.1·R13.6·R13.7)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `user_id` | VARCHAR(20) | N | FK, UK(user_id,track_id) | |
| `track_id` | VARCHAR(20) | N | FK | |
| `enrolled_at` | DATETIME(3) | N | | 수강 시작 |
| `last_content_id` | VARCHAR(20) | Y | FK | 마지막 조회 콘텐츠 |
| `completed_at` | DATETIME(3) | Y | | 진도 90%에 최초 도달한 시각, 이후 취소하지 않음 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(user_id, track_id)` — Learner·Track당 1건. 완강은 영상·퀴즈 완료 수 ÷ 전체 영상·퀴즈 수의 정수 내림 진도가 90% 이상인 경우다. 강좌 콘텐츠가 0개면 진도 0%다.

### completion (R13.2·R13.3·R13.4)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `user_id` | VARCHAR(20) | N | FK, UK(user_id,content_id) | |
| `content_id` | VARCHAR(20) | N | FK | |
| `completed_at` | DATETIME(3) | N | | 최초 완료 시각 |
| `created_at` | DATETIME(3) | N | | |

Append-only. UNIQUE `(user_id, content_id)` — Learner·Content당 1건, 재완료 무시(R13.4). 현재 LMS 화면은 영상의 90% 이상 재생 시 최초 완료로 기록한다.

### learning_log (R14, R15.1~5, D5·D7)

사용자 지정 10개 항목을 이름·타입·길이 그대로 포함.

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `log_id` | CHAR(36) | N | PK | | UUID(10개 중 1) |
| `event_time` | DATETIME(3) | N | | | 발생 일시 UTC(2) |
| `user_id` | VARCHAR(20) | N | FK | | Learner 참조(3) |
| `content_id` | VARCHAR(20) | N | FK | | Content 참조(4) |
| `event_name` | VARCHAR(50) | N | CHECK | | (5) |
| `progress_status` | DOUBLE | N | CHECK | | 0~100(6) |
| `score` | FLOAT | Y | CHECK | NULL | 컬럼 필수·값 NULL 허용(7) |
| `schema_version` | VARCHAR(10) | N | | '1.0' | (8) |
| `batch_id` | VARCHAR(20) | Y | | NULL | 선택(9), 지금은 NULL(D6) |
| `device_os` | VARCHAR(20) | N | CHECK | | (10) |
| `content_type` | VARCHAR(20) | N | | | 참조 Content와 동일 |
| `track_id` | VARCHAR(20) | N | | | 참조 Content와 동일 |
| `position_sec` | DOUBLE | Y | CHECK | NULL | Video_Event만 값 |
| `prev_position_sec` | DOUBLE | Y | CHECK | NULL | video_seek만 값 |
| `playback_rate` | FLOAT | Y | CHECK | NULL | Video_Event만 값 |
| `received_at` | DATETIME(3) | N | | | 서버 수신 시각 |
| `created_at` | DATETIME(3) | N | | CURRENT | |

- Append-only: `updated_at` 없음(R14.2).
- `CHECK (event_name IN ('course_start','video_start','video_pause','video_resume','video_seek','video_rate_change','video_heartbeat','video_complete','video_replay','progress_update','quiz_start','quiz_submit','quiz_retry'))`(R14.4).
- `CHECK (progress_status BETWEEN 0 AND 100)`(R14.6).
- `CHECK (score IS NULL OR score BETWEEN 0 AND 100)`(R14.10). `event_name='quiz_submit'` ↔ `score` NOT NULL 관계는 애플리케이션이 검증(R14.9·R14.10).
- `CHECK (device_os IN ('Windows','macOS','Linux','Android','iOS','Other'))`(R14.11).
- `CHECK (position_sec IS NULL OR position_sec >= 0)`, `CHECK (playback_rate IS NULL OR playback_rate IN (1,1.5,2,8))`(R15.4). `position_sec/prev_position_sec ≤ duration_sec`, seek 전후 위치 관계는 애플리케이션 검증(R15.9).
- 인덱스: `(user_id, content_id, event_time)`(이탈·진도 계산), `(content_id, event_name)`, `(track_id)`.

### quiz_answer_detail (R15.6·R15.7)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `log_id` | CHAR(36) | N | PK, FK | quiz_submit log |
| `question_id` | VARCHAR(20) | N | PK, FK | 그 로그 Quiz_Content의 문항 |
| `selected_choice_index` | INT | Y | | 미응답 NULL, 0부터 |
| `is_correct` | TINYINT(1) | N | | 선택=정답일 때만 true |
| `created_at` | DATETIME(3) | N | | |

Append-only. PK `(log_id, question_id)` — 로그·문항당 1행. 문항 전부(미응답 포함) 1행씩(R15.6).

### review (R16.1)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | Review ID |
| `user_id` | VARCHAR(20) | N | FK, UK(user_id,track_id) | |
| `track_id` | VARCHAR(20) | N | FK | |
| `rating` | TINYINT | N | CHECK | 1~5 정수 |
| `text` | VARCHAR(2000) | N | | 최대 2000자(사용자 결정) |
| `completed_at_review` | TINYINT(1) | N | CHECK | 후기 최초 작성 시 해당 강좌 완강 여부 스냅샷 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(user_id, track_id)`. `CHECK (rating BETWEEN 1 AND 5)` 및 `CHECK (completed_at_review IN (0,1))`. 후기 최초 생성 트랜잭션에서 LMS가 당시 완강 여부를 확정해 저장하고 이후 후기 수정·학습 진도 변경 때 값은 바꾸지 않는다. 완강 판정은 수강 현황의 최초 90% 도달 기준을 따른다.

### aspect (R16.2, D10)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `aspect_key` | VARCHAR(20) | N | PK | |
| `label` | VARCHAR(100) | N | | 표시 레이블 |
| `is_active` | TINYINT(1) | N | 1 | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

시드: `pace`,`length`,`example`,`quiz`,`delivery`,`quality`,`etc`. 기준 테이블이라 스키마 변경 없이 항목 추가·폐기 가능.

### review_analysis (R16.3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `review_id` | BIGINT UNSIGNED | N | PK, FK | Review당 1행 |
| `status` | VARCHAR(10) | N | CHECK | `pending`/`completed`/`failed` |
| `retry_count` | INT | N | | 0부터 |
| `model_name` | VARCHAR(100) | Y | | 완료 전 NULL |
| `model_version` | VARCHAR(50) | Y | | |
| `analyzed_at` | DATETIME(3) | Y | | |
| `sentiment` | VARCHAR(10) | Y | CHECK | `positive`/`negative`/`neutral` |
| `sentiment_score` | DOUBLE | Y | | 범위 `[설계 필요]` |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (status IN ('pending','completed','failed'))`, `CHECK (sentiment IS NULL OR sentiment IN ('positive','negative','neutral'))`.

### review_mention (R16.4)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `review_id` | BIGINT UNSIGNED | N | FK, UK(review_id,aspect_key,keyword) | |
| `aspect_key` | VARCHAR(20) | N | FK | Aspect_Table |
| `polarity` | VARCHAR(10) | N | CHECK | `positive`/`negative` |
| `keyword` | VARCHAR(200) | N | | 비어 있지 않음 |
| `content_id` | VARCHAR(20) | Y | FK | 선택, 같은 Track, Track_Content 아님 |
| `created_at` | DATETIME(3) | N | | |

Append-only(교체는 delete+insert). UNIQUE `(review_id, aspect_key, keyword)`.

### source_entity_version — LMS 원본 이벤트 버전

변경 가능한 기준 정보와 수강평의 순서 판정에 사용하는 원본 버전이다. `entity_type VARCHAR(50) NOT NULL`, `entity_id VARCHAR(100) NOT NULL`, `version BIGINT UNSIGNED NOT NULL`, `deleted TINYINT(1) NOT NULL DEFAULT 0`, `created_at`/`updated_at DATETIME(3) NOT NULL`; PK `(entity_type, entity_id)`. `entity_id`는 각 이벤트 계약이 정하는 안정 원본 키다.

엔티티 변경·이 행의 버전 증가·Outbox 기록을 동일 트랜잭션에서 수행한다. 수강평 본문과 감정 분석 결과 변경은 같은 `review` 버전을 증가시킨다. 삭제해도 버전 행과 삭제 표시를 유지한다. 같은 ID를 다시 사용하면 남은 버전보다 큰 값으로 증가시켜 사본의 과거 이벤트가 새 상태를 덮지 못하게 한다. 이벤트 봉투의 형식 버전과는 별개다. 기존 계약에 원본 버전 필드가 없어 계약 정합이 필요하다.

### lms_outbox (R17.1·R17.11, D3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `event_id` | CHAR(36) | N | PK | UUID |
| `message_type` | VARCHAR(20) | N | CHECK | `learning_log`/`learning_detail`/`review`/`reference` |
| `event_type` | VARCHAR(50) | N | | 봉투 `type` |
| `envelope_version` | INT UNSIGNED | N | | 봉투 `version`, payload 형식 버전 |
| `occurred_at` | DATETIME(3) | N | | 원본 이벤트 발생 시각 |
| `producer` | VARCHAR(30) | N | | 생산 서비스 |
| `traceparent` | VARCHAR(255) | Y | | 추적 컨텍스트 없으면 NULL |
| `aggregate_type` | VARCHAR(50) | N | | |
| `aggregate_id` | VARCHAR(40) | N | | |
| `payload` | JSON | N | | 사실 단위 메시지 |
| `aggregate_version` | BIGINT | Y | | 수정 가능한 엔티티의 단조 증가 버전 필수. 불변 로그·상세에는 NULL 허용 |
| `source_updated_at` | DATETIME(3) | Y | | |
| `publish_status` | VARCHAR(10) | N | CHECK | `pending`/`published` |
| `publish_attempts` | INT | N | 0 | |
| `published_at` | DATETIME(3) | Y | | 성공 전 NULL |
| `created_at` | DATETIME(3) | N | | |

봉투의 `envelope_version`은 정수 형식 버전이다. 학습 로그의 `schema_version`(예: `1.0`)은 로그 payload에만 있으며 별개다. 이벤트 내용은 불변이고 발행 상태는 갱신한다. `message_type`을 SNS 메시지 속성으로 발행해 필터 정책이 `learning_detail`을 별도 SQS 큐로 분리(R17.11). `CHECK (message_type IN ('learning_log','learning_detail','review','reference'))`.

---

## document 스키마

### ER 다이어그램 (업무 테이블)

```mermaid
erDiagram
    document ||--o{ document_status_history : logs
    document ||--o{ comment : has
    document ||--o{ notification : triggers
    document ||--o{ document_star : starred
    library_item ||--o{ library_favorite : favorited
    library_item ||--o{ library_recent_use : used
    calendar ||--o{ calendar_event : contains
    calendar_event ||--o{ calendar_event_attendee : invites
    facility ||--o{ calendar_event : booked
    improvement_record ||--o{ improvement_effect : measures
    document ||--o| report_draft_source : from_draft
    document ||--o{ parent_mail_request : mailed
    parent_mail_request ||--o{ parent_mail_attempt : attempts

    document {
        char id PK
        varchar dept_key
        varchar kind
        varchar status
        varchar title
        int version
        json report_data
        int report_data_version
    }
```

### ER 다이어그램 (LMS 사본·집계)

```mermaid
erDiagram
    learner_copy ||--o| guardian_consent_copy : has
    track_copy ||--o{ content_copy : has
    learning_log_copy ||--o| playback_copy : detail
    learning_log_copy ||--o{ quiz_answer_detail_copy : detail
    review_copy ||--o{ review_mention_copy : mentions
    agg_refresh ||--o{ agg_track_period : refreshes

    learning_log_copy {
        char log_id PK
        datetime event_time
        varchar user_id
        varchar content_id
        varchar event_name
        double progress_status
        float score
    }
    agg_track_period {
        bigint id PK
        varchar track_id
        varchar period_kind
        int started_count
        int completed_count
    }
```

### document (R5, R20, R22, R27)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | | |
| `dept_key` | VARCHAR(20) | N | CHECK | | `service`/`lab`(Cross_Service_Ref) |
| `kind` | VARCHAR(20) | N | CHECK | | `general`/`lms_summary`/`lms_parent`/`lms_course`/`lab_report` |
| `status` | VARCHAR(10) | N | CHECK | | `draft`/`review`/`confirmed`/`rejected` (화면: 작성/검토/확정/반려) |
| `title` | VARCHAR(120) | N | | | 1~120자(trim 후) |
| `body_blocks` | JSON | Y | | NULL | 일반 문서 본문. `sections` 배열의 순서·각 `heading`·`blocks`를 보존하는 버전 있는 JSON |
| `body_text` | MEDIUMTEXT | Y | | NULL | 블록에서 재생성한 평문 |
| `priority` | VARCHAR(10) | Y | CHECK | NULL | `high`/`normal`/`low` |
| `reviewer_user_id` | CHAR(36) | Y | | NULL | 리뷰어(Cross_Service_Ref) |
| `template_id` | BIGINT UNSIGNED | Y | | NULL | 생성에 쓴 양식 |
| `author_user_id` | CHAR(36) | N | | | 작성자(Cross_Service_Ref) |
| `author_name` | VARCHAR(40) | N | | | 작성 당시 작성자 이름(Identity 조회 없이 표시) |
| `confirmer_user_id` | CHAR(36) | Y | | NULL | 확정자 |
| `confirmed_at` | DATETIME(3) | Y | | NULL | 확정 시각 |
| `rejection_reason` | VARCHAR(2000) | Y | | NULL | 현재 반려 사유 |
| `version` | INT | N | | 1 | 낙관적 잠금 |
| `source_lab_run_id` | CHAR(36) | Y | | NULL | lab_report 출처(Cross_Service_Ref) |
| `source_request_id` | CHAR(36) | Y | UK | NULL | lab_report·report_request 멱등 키 |
| `report_data` | JSON | Y | | NULL | 정형 문서의 `{kind, version, data}` 스냅샷. 필드명은 snake_case. 생성 때 고정 |
| `report_data_version` | INT | Y | | NULL | `report_data.version`과 동일한 형식 버전. 저장 시 애플리케이션에서 일치 검증 |
| `deleted_at` | DATETIME(3) | Y | | NULL | soft delete |
| `deleted_by` | CHAR(36) | Y | | NULL | 삭제 User |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

- `CHECK`들: `kind`·`status`·`priority`·`dept_key` 집합. general 외 kind는 생성 시 `status='confirmed'` 고정(R5.5, 애플리케이션).
- `source_request_id` UNIQUE — lab_report는 request_id당 문서 1개(R27.6). `source_draft_id`(아래 참고)는 `report_draft_source` 분리 테이블로 두어 lms_course 멱등 보장.
- 참조자(cc)는 `document_cc` 분리 테이블.
- 인덱스: `(dept_key, status, deleted_at)`.

**document_cc (R5.3)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `document_id` | CHAR(36) | N | PK, FK | |
| `cc_user_id` | CHAR(36) | N | PK | 참조자(Cross_Service_Ref), 쌍 유일 |
| `created_at` | DATETIME(3) | N | | |

**report_draft_source (R20.1·R20.14, lms_course 멱등)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `document_id` | CHAR(36) | N | PK, FK | |
| `draft_id` | CHAR(36) | N | UK | Report_Draft ID, draft당 문서 1개 |
| `created_at` | DATETIME(3) | N | | |

### document_status_history (R6.5·R6.6·R6.8)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `document_id` | CHAR(36) | N | FK | |
| `prev_status` | VARCHAR(10) | Y | | 생성 시 빈값(정형문서) |
| `new_status` | VARCHAR(10) | N | | |
| `actor_user_id` | CHAR(36) | N | | Cross_Service_Ref |
| `rejection_reason` | VARCHAR(2000) | Y | | 반려일 때만 |
| `created_at` | DATETIME(3) | N | | 변경 시각 |

Append-only. 상태 변경과 같은 트랜잭션에 추가.

### comment (R7)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `document_id` | CHAR(36) | N | FK | |
| `author_user_id` | CHAR(36) | N | | Cross_Service_Ref |
| `author_name` | VARCHAR(40) | N | | 작성 당시 작성자 이름 |
| `author_role_in_doc` | VARCHAR(8) | N | CHECK | `author`/`reviewer`/`cc` |
| `text` | VARCHAR(4000) | N | | trim 후, 최대 4000자(사용자 결정) |
| `parent_comment_id` | BIGINT UNSIGNED | Y | FK(self) | 최상위 댓글만 가리킴 |
| `comment_type` | VARCHAR(10) | N | CHECK | `general`/`rejection` |
| `edited_at` | DATETIME(3) | Y | | 최초 수정 전 NULL |
| `created_at` | DATETIME(3) | N | | |

작성자 답글 1개 제약(R7.4)은 애플리케이션. `updated_at` 대신 `edited_at`만 두고 본문 변경 시 설정.

### library_item (R8.1·R8.7)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | | |
| `item_type` | VARCHAR(10) | N | CHECK | | `template`/`block` |
| `name` | VARCHAR(120) | N | | | 1~120자 |
| `description` | VARCHAR(1000) | N | | '' | 0~1000자 |
| `scope` | VARCHAR(8) | N | CHECK | | `common`/`service`/`lab`/`personal` |
| `content_blocks` | JSON | N | | | 블록 에디터 콘텐츠. 템플릿은 섹션 제목·순서와 블록을 보존하는 버전 있는 JSON |
| `category_label` | VARCHAR(100) | N | | | 분류/블록 그룹 |
| `is_readonly` | TINYINT(1) | N | 0 | | Papers 기본 양식 true |
| `author_user_id` | CHAR(36) | Y | | NULL | 기본 양식은 NULL |
| `owner_user_id` | CHAR(36) | Y | | NULL | `personal` scope는 필수 |
| `is_active` | TINYINT(1) | N | 1 | | |
| `version` | INT | N | 1 | | 낙관적 잠금 |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

`CHECK (scope<>'personal' OR owner_user_id IS NOT NULL)`(R8.2).

**library_favorite (R8.4)** — `user_id CHAR(36) NOT NULL`, `item_id BIGINT UNSIGNED NOT NULL` FK → library_item, `created_at DATETIME(3) NOT NULL`; PK `(user_id, item_id)`.
**library_recent_use (R8.5)** — `user_id CHAR(36) NOT NULL`, `space VARCHAR(20) NOT NULL`(부서), `item_type VARCHAR(10) NOT NULL`, `item_id BIGINT UNSIGNED NOT NULL` FK → library_item, `used_at DATETIME(3) NOT NULL`, `created_at`/`updated_at`; 위 UNIQUE 컬럼을 복합 PK로 둔다. UNIQUE `(user_id, space, item_type, item_id)`(반복 시 최신 위치로 이동). User·space·type당 최대 50건은 애플리케이션이 유지.
**document_star (R5.9)** — `user_id CHAR(36) NOT NULL`, `document_id CHAR(36) NOT NULL` FK → document, `created_at DATETIME(3) NOT NULL`; PK `(user_id, document_id)`.

### notification (R9)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `recipient_user_id` | CHAR(36) | N | | Cross_Service_Ref |
| `document_id` | CHAR(36) | N | FK | |
| `document_title` | VARCHAR(120) | N | | 생성 시 문서 제목 |
| `type` | VARCHAR(16) | N | CHECK | `review-request`/`approve`/`reject`/`comment` |
| `read_at` | DATETIME(3) | Y | | 미읽음 NULL |
| `created_at` | DATETIME(3) | N | | |

인덱스 `(recipient_user_id, read_at)`.

### calendar / calendar_event / calendar_event_attendee / calendar_member_favorite / facility (R10)

**calendar (R10.1·R10.2)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `owner_user_id` | CHAR(36) | N | | |
| `name` | VARCHAR(100) | N | | 최대 100자(사용자 결정) |
| `color` | VARCHAR(20) | N | | `#RRGGBB` 형식(사용자 결정) |
| `dept_key` | VARCHAR(20) | Y | | 팀 캘린더는 소속 부서, 개인 캘린더는 NULL |
| `built_in` | TINYINT(1) | N | | 서버 제공 기본 캘린더 여부 |
| `scope` | VARCHAR(8) | N | CHECK | `team`/`personal` |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`scope=team`은 같은 부서의 구성원만 조회하며 부서가 없는 관리자는 조회하지 않는다. `scope=personal`은 소유자만 조회한다. 캘린더 생성 후 `scope`는 변경하지 않는다.

**calendar_member_favorite** — `user_id CHAR(36) NOT NULL` Cross_Service_Ref, `member_email VARCHAR(254) NOT NULL`(소문자로 정규화, `utf8mb4_0900_bin`), `created_at DATETIME(3) NOT NULL`; PK `(user_id, member_email)`. 캘린더 화면의 "구성원 일정" 즐겨찾기다. 즐겨찾기는 조회 범위를 넓히지 않으며, 그 구성원이 참석자인 일정 중 조회자가 볼 수 있는 일정만 보인다(계약 `GET /v2/me/calendar-member-favorites`, 2026-12-15). 이전 초안의 캘린더 즐겨찾기(`calendar_favorite`)는 화면에 없어 뺐다.

**calendar_event (R10.3·R10.4·R10.8)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `calendar_id` | BIGINT UNSIGNED | N | FK | |
| `author_user_id` | CHAR(36) | N | | |
| `title` | VARCHAR(300) | N | | 1~300자(trim) |
| `start_at` | DATETIME(3) | N | | |
| `end_at` | DATETIME(3) | N | CHECK | `end_at >= start_at` |
| `all_day` | TINYINT(1) | N | | |
| `kind` | VARCHAR(8) | N | CHECK | `report`/`review`/`general` |
| `document_id` | CHAR(36) | Y | | 선택 |
| `description` | VARCHAR(2000) | Y | | |
| `location` | VARCHAR(200) | Y | | |
| `meeting_url` | VARCHAR(1000) | Y | | |
| `facility_id` | BIGINT UNSIGNED | Y | FK | 설비 예약 |
| `series_id` | CHAR(36) | Y | | 반복 시리즈 |
| `repeat_rule` | VARCHAR(8) | Y | CHECK | `daily`/`weekly`/`monthly` |
| `repeat_count` | INT | Y | CHECK | 1~52 |
| `version` | INT | N | 1 | 낙관적 잠금 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (end_at >= start_at)`(R10.4), `CHECK (repeat_count IS NULL OR repeat_count BETWEEN 1 AND 52)`(R10.8·R10.12). 설비 예약 시간 겹침(R10.7)은 애플리케이션이 같은 `facility` 행을 `SELECT ... FOR UPDATE`로 잠근 트랜잭션 안에서 검사한다(각 반복 occurrence 포함). 예약 생성·변경·취소가 모두 같은 잠금 규칙을 따라야 한다.

**calendar_event_attendee (R10.5)** — `event_id BIGINT UNSIGNED NOT NULL` FK → calendar_event, `email VARCHAR(254) NOT NULL`(trim·lower), `user_id CHAR(36) NULL`(Identity 참조), `response VARCHAR(10) NULL`(`accepted`/`declined`/`tentative` 또는 미응답 NULL), `created_at`/`updated_at`; PK `(event_id, email)`.

**facility (R10.6)** — `id BIGINT UNSIGNED AUTO_INCREMENT` PK, `name VARCHAR(100) NOT NULL`, `created_at`/`updated_at`.

### improvement_record / improvement_effect (R23)

**improvement_record**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `track_id` | VARCHAR(20) | N | | Cross_Service_Ref |
| `content_id` | VARCHAR(20) | Y | | Cross_Service_Ref |
| `segment_id` | VARCHAR(20) | Y | | Cross_Service_Ref |
| `record_date` | DATE | N | | 시각 없는 날짜 |
| `action_text` | VARCHAR(2000) | N | | 비어 있지 않음, 최대 기본 2000(`[설계 필요]`) |
| `status` | VARCHAR(8) | N | CHECK | `done`/`planned` |
| `source_insight_title` | VARCHAR(200) | Y | | 인사이트 출처 |
| `created_by` | CHAR(36) | N | | |
| `author_name` | VARCHAR(40) | N | | 작성 당시 작성자 이름 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**improvement_effect** — `id BIGINT UNSIGNED AUTO_INCREMENT` PK, `record_id BIGINT UNSIGNED NOT NULL` FK → improvement_record, `metric_label VARCHAR(200) NOT NULL`, `before_value DECIMAL(18,4) NOT NULL`, `after_value DECIMAL(18,4) NOT NULL`, `unit VARCHAR(20) NOT NULL`, `created_at`/`updated_at`. 레코드당 최대 effect 수 `[설계 필요]`.

### checklist_state (R30)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `user_id` | CHAR(36) | N | PK | Cross_Service_Ref, FK 없음 |
| `note_slug` | VARCHAR(20) | N | PK, CHECK | `weekly-report`/`review-ready`/`model-comparison`/`reading-reports` |
| `item_key` | VARCHAR(100) | N | PK | 표시 문구와 분리된 고정 영문 항목 키(사용자 결정) |
| `checked` | TINYINT(1) | N | | |
| `created_at` | DATETIME(3) | N | | |
| `updated_at` | DATETIME(3) | N | | |

PK `(user_id, note_slug, item_key)` — 조합당 1행(R30.2). 항목의 표시 문구가 바뀌어도 기존 키를 유지하고 다른 항목에 재사용하지 않는다.

### LMS 사본 테이블 (R18)

**learner_copy (R18.1)** — `user_id` PK(VARCHAR(20)), `name`, `source_updated_at`, `created_at`/`updated_at`. join_date 등 미저장.
**guardian_consent_copy (R18.2)** — `user_id` PK, `guardian_email`, `consent_flag`, `source_updated_at`.
**catalog copies (R18.3·R18.4):** lms 카탈로그의 분석 필드와 강좌 분석 화면·보고서에 쓰는 `instructor_name`을 복제한다.
- `category_copy`(id, name)
- `track_copy`(track_id PK, title, category_id, difficulty, instructor_name VARCHAR(200) NULL, source_updated_at)
- `section_copy`(section_id PK, track_id, title, position, source_updated_at)
- `content_copy`(content_id PK, content_type, title, duration_sec, track_id, section_id, position, source_updated_at)
- `question_copy`(question_id PK, content_id, position, prompt, correct_choice_index, source_updated_at)
- `choice_copy`(question_id, choice_index PK쌍, text, source_updated_at)
- `concept_segment_copy`(id PK, content_id, start_sec, end_sec, label, source_updated_at)
- `question_segment_link_copy`(question_id PK, segment_id, source_updated_at)
- `aspect_copy`(aspect_key PK, label, is_active, source_updated_at)

각 기준정보·수강평 복제행은 원본 엔티티의 LMS ID를 유일 키로, `source_updated_at`과 `source_version BIGINT UNSIGNED NOT NULL`을 함께 저장한다. 원본 변경과 버전 증가는 Outbox 저장과 같은 트랜잭션에서 처리한다. 이벤트 계약의 `source_version` 필드로 전달한다(2026-12-15 계약 반영).

**learning_log_copy (R18.5)** — learning_log의 10개 필수 항목 + `content_type`, `track_id`, `received_at`을 같은 타입·길이·NULL 규칙으로. `log_id` CHAR(36) PK. Append-only(`created_at`만).
**playback_copy (R18.6)** — `log_id` PK (FK 없음), `position_sec`, `prev_position_sec`, `playback_rate`, `created_at`. log_id당 최대 1행. (별도 테이블과 FK 없는 `log_id`로 Detail_Message가 Learning_Log_Message보다 먼저 와도 저장한다.)
**quiz_answer_detail_copy (R18.6)** — `log_id`, `question_id` PK쌍(선행 도착을 허용하기 위해 사본에 대한 FK 없음), `selected_choice_index`, `is_correct`, `created_at`.
**review_copy (R18.7)** — `review_id` PK, `user_id`, `track_id`, `rating`, `text`, `completed_at_review`, `status`, `sentiment`, `sentiment_score`, `model_name`, `model_version`, `analyzed_at`, `source_created_at`, `source_updated_at`. UNIQUE `(user_id, track_id)`.
**review_mention_copy (R18.7·R18.11)** — `id` PK, `review_id` (사본 간 FK 없음), `aspect_key`, `polarity`, `keyword`, `content_id`, `created_at`. Review_Message 수신 시 그 Review의 멘션 전체 교체.

#### 사본 컬럼의 타입과 제약

아래 표는 위 사본 요약을 구체화한다. 별도 표기가 없으면 컬럼은 NOT NULL, 원본과 같은 타입·길이를 사용한다. `created_at`과 변경 가능한 사본의 `updated_at`은 공통 규칙을 따른다. 기준정보·수강평 사본은 `source_updated_at DATETIME(3) NOT NULL`로 원본 갱신 시각을 보존한다. 변경 가능한 기준정보·수강평 사본은 공통으로 `source_version BIGINT UNSIGNED NOT NULL`을 가진다. 서로 다른 메시지의 도착 순서를 보장하지 않으므로 사본 간 참조는 FK 없이 값으로 저장하고 소비기가 재정렬·결측을 처리한다.

| 사본 | 컬럼 정의와 키 |
|---|---|
| `learner_copy` | `user_id VARCHAR(20)` PK, `name VARCHAR(100)`, `source_updated_at` |
| `guardian_consent_copy` | `user_id VARCHAR(20)` PK, `guardian_email VARCHAR(254)`, `consent_flag TINYINT(1)`, `source_updated_at` |
| `category_copy` | `id VARCHAR(20)` PK, `name VARCHAR(40)`, `source_updated_at` |
| `track_copy` | `track_id VARCHAR(20)` PK, `title VARCHAR(200)`, `category_id VARCHAR(20)`, `difficulty VARCHAR(12)`, `instructor_name VARCHAR(200) NULL`, `source_updated_at` |
| `section_copy` | `section_id VARCHAR(20)` PK, `track_id VARCHAR(20)`, `title VARCHAR(200)`, `position INT`, `source_updated_at` |
| `content_copy` | `content_id VARCHAR(20)` PK, `content_type VARCHAR(20)`, `title VARCHAR(200)`, `duration_sec INT NULL`, `track_id VARCHAR(20)`, `section_id VARCHAR(20) NULL`, `position INT NULL`, `source_updated_at` |
| `question_copy` | `question_id VARCHAR(20)` PK, `content_id VARCHAR(20)`, `position INT`, `prompt VARCHAR(2000)`, `correct_choice_index INT`, `source_updated_at` |
| `choice_copy` | `question_id VARCHAR(20)`, `choice_index INT`, `text VARCHAR(1000)`, `source_updated_at`; PK `(question_id, choice_index)` |
| `concept_segment_copy` | `id VARCHAR(20)` PK, `content_id VARCHAR(20)`, `start_sec INT`, `end_sec INT`, `label VARCHAR(200)`, `source_updated_at` |
| `question_segment_link_copy` | `question_id VARCHAR(20)` PK, `segment_id VARCHAR(20)`, `source_updated_at` |
| `aspect_copy` | `aspect_key VARCHAR(20)` PK, `label VARCHAR(100)`, `is_active TINYINT(1)`, `source_updated_at` |
| `learning_log_copy` | `log_id CHAR(36)` PK; `event_time`, `user_id`, `content_id`, `event_name`, `progress_status`, `score`, `schema_version`, `batch_id`, `device_os`, `content_type`, `track_id`, `received_at`은 LMS `learning_log`와 타입·NULL 동일. `created_at`만 보유 |
| `playback_copy` | `log_id CHAR(36)` PK, `position_sec DOUBLE NULL`, `prev_position_sec DOUBLE NULL`, `playback_rate FLOAT NULL`, `created_at` |
| `quiz_answer_detail_copy` | `log_id CHAR(36)`, `question_id VARCHAR(20)`, `selected_choice_index INT NULL`, `is_correct TINYINT(1)`, `created_at`; PK `(log_id, question_id)` |
| `review_copy` | `review_id BIGINT UNSIGNED` PK, `user_id VARCHAR(20)`, `track_id VARCHAR(20)`, `rating TINYINT`, `text VARCHAR(2000)`, `completed_at_review TINYINT(1)`, `status VARCHAR(10)`, `sentiment VARCHAR(10) NULL`, `sentiment_score DOUBLE NULL`, `model_name VARCHAR(100) NULL`, `model_version VARCHAR(50) NULL`, `analyzed_at DATETIME(3) NULL`, `source_created_at DATETIME(3) NOT NULL`, `source_updated_at`; UNIQUE `(user_id, track_id)` |
| `review_mention_copy` | `id BIGINT UNSIGNED` PK, `review_id BIGINT UNSIGNED`, `aspect_key VARCHAR(20)`, `polarity VARCHAR(10)`, `keyword VARCHAR(200)`, `content_id VARCHAR(20) NULL`, `created_at` |

인덱스: `learning_log_copy(user_id,event_time)`, `(track_id,event_time)`, `(content_id,event_name,event_time)`; `review_copy(track_id,source_updated_at)`; `review_mention_copy(review_id)`, `(aspect_key,polarity)`; 각 카탈로그 사본의 부모 ID. 로그·상세는 중복 삽입을 무시하고, 기준정보와 수강평은 원본 버전이 더 최신인 경우에만 갱신한다. `source_version`이 더 큰 경우에만 반영한다. 동일 버전은 동일 내용의 중복만 허용하고 내용이 다르면 오류로 기록한다. 이벤트 계약도 `source_version`으로 순서를 판정한다(2026-12-15 계약 반영).

Document는 사본·집계로만 대시보드·보고서를 만들고 LMS를 조회하지 않는다.

### 대시보드 집계 테이블 (R19)

공통: `period_kind` VARCHAR(8) CHECK (`d7`/`d30`/`term`), `period_from` DATE, `period_to` DATE, `created_at`/`updated_at`. 기간별 값을 분리 저장(R19.9).

| 테이블 | 단위 | 주요 집계 컬럼 | 요구사항 |
|---|---|---|---|
| `agg_track_period` | Track×기간 | started_count, completed_count, review_count, rating_dist_1..5, positive_mention_count, total_mention_count, avg_rating, positive_review_share (긍정 언급 수 / 전체 언급 수) | R19.2 |
| `agg_content_funnel` | Content×기간 | started_count, finished_count | R19.3 |
| `agg_watch_bin` | Video×Watch_Bin×기간 | bin_start_sec, bin_len_sec(기본 30), viewer_count, leave_count, rewind_count | R19.4·R19.5 |
| `agg_question` | Question×기간 | response_count, correct_count, unanswered_count (선택지 수는 `agg_question_choice`에 저장) | R19.6·R19.12 |
| `agg_aspect` | Track×Aspect×기간 | positive_count, negative_count, avg_rating_pos, avg_rating_neg, completed_review_count, not_completed_review_count, neg_review_completed_count, neg_review_not_completed_count | R19.7·R19.14 |
| `agg_learner` | Learner×기간 | event_count, video_view_count, quiz_attempt_count, avg_quiz_score, progress_json | R19.8 |
| `agg_category` | Category×기간 + 전체 | track_count, sum_started, sum_completed, mean_completion_rate | R19.13 |

**agg_question_choice** — `agg_question_id` FK, `choice_index`, `selection_count`. (선택지 합 불변 R19.12 검증 대상.)

**agg_refresh (R19.10·R19.15)** — `id` PK, `period_kind`, `period_from`, `period_to`, `refreshed_at`. 기간별 마지막 성공 갱신 시각. 부분 갱신 노출 금지는 트랜잭션·버전 교체로 보장.

#### 집계 저장 컬럼과 키 (구현 기준 초안)

다음 타입·기본값은 구현을 위한 제안이며 집계 산식의 미결 항목을 확정하지 않는다. 모든 집계는 `id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`, 위 공통 기간·시각 컬럼을 가진다. 카운트는 `BIGINT UNSIGNED NOT NULL DEFAULT 0`, 평균·비율은 `DOUBLE NULL`(표본이 없어 계산할 수 없을 때 NULL), JSON은 `JSON NOT NULL`로 저장한다. 기간 범위는 `period_from <= period_to`; KST 날짜는 종료일을 포함하고 UTC 조회 시 종료일 다음 날 00:00 미만까지 변환한다. 각 UNIQUE에는 아래 식별 컬럼과 `period_kind, period_from, period_to`를 포함한다.

| 테이블 | 식별 컬럼과 UNIQUE | 추가 컬럼 |
|---|---|---|
| `agg_track_period` | `track_id VARCHAR(20)` | `started_count`, `completed_count`, `review_count`, `rating_dist_1`~`rating_dist_5`, `positive_mention_count`, `total_mention_count`, `avg_rating`, `positive_review_share` |
| `agg_content_funnel` | `content_id VARCHAR(20)` | `started_count`, `finished_count` |
| `agg_watch_bin` | `content_id VARCHAR(20)`, `bin_start_sec INT UNSIGNED`, `bin_len_sec INT UNSIGNED` | `viewer_count`, `leave_count`, `rewind_count`; 길이 > 0 |
| `agg_question` | `question_id VARCHAR(20)` | `response_count`, `correct_count`, `unanswered_count` |
| `agg_aspect` | `track_id VARCHAR(20)`, `aspect_key VARCHAR(20)` | `positive_count`, `negative_count`, `avg_rating_pos`, `avg_rating_neg`, `completed_review_count`, `not_completed_review_count`, `neg_review_completed_count`, `neg_review_not_completed_count` |
| `agg_learner` | `user_id VARCHAR(20)` | `event_count`, `video_view_count`, `quiz_attempt_count`, `avg_quiz_score`, `progress_json` |
| `agg_category` | `scope_key VARCHAR(20)` | `track_count`, `sum_started`, `sum_completed`, `mean_completion_rate`; `scope_key`는 과목 ID 또는 전체를 나타내는 예약 키. 예약 키는 과목 ID와 충돌하지 않아야 한다 |

집계 산식은 최신 데이터 사전을 따른다. 영상 시청 수는 기간에 시작한 서로 다른 영상 수이며 재생 반복은 더하지 않는다. 퀴즈 응시 수는 `quiz_submit` 횟수로 재응시를 포함한다. 퀴즈 점수는 정답 수 ÷ 문항 수 × 100이고 미응답은 오답이다. 학부모용 평균 점수는 기간 안 각 퀴즈의 마지막 점수를 평균한다. 기간별 강좌 완강률은 기간 안 처음 `course_start`한 학습자를 분모로 하고, 그중 기간 종료까지 완강한 학습자를 분자로 한다. 기간이 KST 날짜라 실제 UTC 조회 범위는 시작일 00:00 이상, 종료일 다음 날 00:00 미만으로 변환한다.

완강·미완강 후기 비교는 각 후기의 불변 `completed_at_review`로 집단을 나눈다. `completed_review_count`와 `not_completed_review_count`는 각 집단 전체의 서로 다른 후기 수이며, 부정 후기 수 역시 동일 후기의 중복 언급을 한 번만 센다. 분모가 0이면 비율은 NULL이다.

식별 컬럼은 모두 NOT NULL이며 LMS의 원본에 대한 교차 스키마 FK를 두지 않는다. `agg_question_choice`는 `agg_question_id BIGINT UNSIGNED NOT NULL` FK → `agg_question.id`, `choice_index INT NOT NULL`, `selection_count BIGINT UNSIGNED NOT NULL DEFAULT 0`, `created_at`/`updated_at`을 두고 `(agg_question_id, choice_index)`를 PK로 한다. `agg_refresh`는 `id BIGINT UNSIGNED AUTO_INCREMENT` PK, 공통 기간 컬럼과 `refreshed_at DATETIME(3) NOT NULL`, `created_at`/`updated_at`을 두며 기간 3개 컬럼의 UNIQUE를 둔다.


### lab_report_creation — AI Lab 보고서 생성 상태

Document가 소유하는 요청 처리 원장이다. AI Lab의 요청 ID로 조회하며 Document가 받기 전에는 행이 없을 수 있다. 사용자에게 존재하는 AI Lab 요청에 대한 미수신 상태는 대기로 표시한다.

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `request_id` | CHAR(36) | N | PK | AI Lab 요청 ID, Cross_Service_Ref |
| `requested_by` | CHAR(36) | N | | AI Lab 요청자, Cross_Service_Ref |
| `status` | VARCHAR(12) | N | CHECK | `processing`/`completed`/`failed`/`cancelled` |
| `document_id` | CHAR(36) | Y | FK, UK | 완료 시 생성된 Document ID |
| `attempt_count` | INT UNSIGNED | N | | 처리 시도 수, 기본 0 |
| `last_error_code` | VARCHAR(100) | Y | | 최근 처리 오류 |
| `created_at`/`updated_at` | DATETIME(3) | N | | 공통 규칙 |

상태는 행 잠금·조건부 변경으로 전이하며 `completed`와 `cancelled`는 종결 상태다. 완료 시 문서 생성·`source_request_id` 유일성·원장 갱신은 한 트랜잭션이다. Document가 요청 이벤트를 받기 전에 취소가 확정되면 `cancelled` 행을 먼저 만들어 늦게 도착한 이벤트도 거부한다. 실패는 같은 request ID로 재시도한다. 상태 조회 `GET /v2/lab-reports/{request_id}`, 취소 `POST /v2/lab-reports/{request_id}/cancel`, AI Lab용 묶음 조회 `POST /internal/v2/lab-reports/status`, 재시도(AI Lab이 같은 request ID로 이벤트 재발행)는 Document·AI Lab 계약에 정의했다(2026-12-15 계약 반영). 처리 실패의 DLQ 반영은 공통 이벤트 규칙을 따른다. 이 표에는 보고서의 원문을 중복 보관하지 않는다.

### document_automatic_report — 서비스팀 자동 보고서 작업

[Document 025](../../apps/document/migrations-v2/025_automatic_reports.sql) 기준. 강좌 분석·학습 통합본·학부모용 보고서를 생성 버튼으로 접수할 때 한 행을 저장한다. 작업이 끝나도 본인 상태 조회와 중복 요청 판정을 위해 행을 유지한다. AI Lab 요청 원장과 수동 강좌 초안은 별도다.

| 컬럼 | 타입 | NULL | 키 | 설명 |
| --- | --- | --- | --- | --- |
| `id` | CHAR(36) | N | PK | 서버 발급 작업 UUID. 확정 시 문서 ID로도 사용 |
| `actor_user_id` | CHAR(36) | N | UK 쌍 | 요청자 Identity ID |
| `request_id` | CHAR(36) | N | UK 쌍 | 호출자가 보낸 요청 UUID |
| `request_hash` | CHAR(64) | N | | 종류·기간·강좌 또는 학습자 선택 조건의 해시 |
| `kind` | VARCHAR(20) | N | | `lms_course`, `lms_summary`, `lms_parent` |
| `state` | VARCHAR(10) | N | IDX 1 | 기본 `queued`. 상태별 제약은 아래 표 참조 |
| `snapshot` | JSON | Y | | 접수 시 고정한 강좌 집계와 개선 기록 또는 학습 보고서 데이터 |
| `attempts` | INT UNSIGNED | N | | 기본 0. 선점할 때마다 증가 |
| `available_at` | DATETIME(3) | N | IDX 2 | 대기 작업의 처리 가능 시각 또는 실행 작업의 선점 만료 시각 |
| `created_at` | DATETIME(3) | N | IDX 3 | 접수 시각 |
| `updated_at` | DATETIME(3) | N | | 행 변경 시 자동 갱신 |
| `error_code` | VARCHAR(32) | Y | | 최종 실패 코드 |
| `document_id` | CHAR(36) | Y | UK | 확정 문서 ID. 물리 외래 키는 없다. |

세 시각의 기본값은 `CURRENT_TIMESTAMP(3)`이다. 복합 UNIQUE는 `(actor_user_id, request_id)`, 인덱스 `automatic_pending`은 `(state, available_at, created_at)` 순서다. 같은 사용자의 동일 요청 ID에 다른 조건을 보내면 거부한다.

| CHECK로 제한하는 상태 | snapshot | document_id | error_code |
| --- | --- | --- | --- |
| queued, running | 필수 | NULL | NULL |
| confirmed | NULL | 필수 | NULL |
| failed | NULL | NULL | 필수 |

워커가 행을 선점한 뒤 외부 호출은 트랜잭션 밖에서 수행한다. 선점은 60초 후 만료되며, 일시 오류는 5초 후 한 번 재시도한다. 저장 전 행 잠금과 시도 번호로 현재 실행인지 확인한다. 문서·확정 이력·변경 Outbox 삽입과 작업 확정은 함께 커밋한다. 종료 시 작업 스냅샷을 지우며 확정 문서는 `document.report_data`에 생성 당시 값을 보존한다.

### report_draft (R21, 수동 초안 경로)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | draft ID |
| `created_by` | CHAR(36) | N | UK(created_by,track_id,period_kind) | 요청 User |
| `track_id` | VARCHAR(20) | N | | Cross_Service_Ref |
| `period_kind` | VARCHAR(8) | N | CHECK | `d7`/`d30`/`term` |
| `period_from`/`period_to` | DATE | N | | |
| `agg_refreshed_at` | DATETIME(3) | N | | 쓴 집계 갱신 시각 |
| `report_data` | JSON | N | | 초안의 보고서 내용(R20 형식). 문서로 만들 때 그대로 옮긴다 |
| `report_data_version` | INT | N | | |
| `generator_model` | VARCHAR(50) | Y | | 생성 성공 시 모델명, 템플릿 대체 시 NULL |
| `sentence_generated_at` | DATETIME(3) | N | | |
| `text_source` | VARCHAR(8) | N | CHECK | `model`/`template` |
| `created_at` | DATETIME(3) | N | | 24h 만료 기준 |

UNIQUE `(created_by, track_id, period_kind)` — User·Track·기간 종류당 캐시 1건(R21.1). 재사용 시 `period_from`, `period_to`, `agg_refreshed_at`과 만료 여부도 모두 비교하고, 하나라도 다르면 기존 초안을 삭제하고 새 draft ID로 교체한다. 확정 요청은 사용자가 확인한 draft ID를 전달하며 삭제·만료된 ID는 거부한다. 같은 ID의 내용을 교체하지 않는다. 동시 생성과 확정은 이 유일 키를 기준으로 직렬화한다. 24시간 만료 삭제(R21.5). 생성 모델 호출 실패 시 템플릿 문장으로 대체하고 `text_source=template`을 기록한다(최신 Document 계약).

### parent_mail_request / parent_mail_attempt (R24)

**parent_mail_request**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `document_id` | CHAR(36) | N | FK | lms_parent 문서 |
| `learner_user_id` | VARCHAR(20) | N | | Cross_Service_Ref |
| `recipient_email` | VARCHAR(254) | N | | 요청 시 동의 사본에서 복사, 수정 불가 |
| `mode` | VARCHAR(10) | N | CHECK | `manual`/`scheduled` |
| `scheduled_at` | DATETIME(3) | Y | | scheduled일 때 필수 |
| `requested_by` | CHAR(36) | N | | Cross_Service_Ref |
| `idempotency_key` | VARCHAR(100) | N | UK | 전역 유일 |
| `status` | VARCHAR(20) | N | CHECK | 접수·예약·동의 확인·발송 처리 상태 |
| `delivery_status` | VARCHAR(20) | N | CHECK | `unknown`/`delivered`/`bounced` (기본 `unknown`) |
| `next_attempt_at` | DATETIME(3) | Y | | 재시도 예정 시각 |
| `claim_token` | CHAR(36) | Y | | 작업 선점 토큰 |
| `claim_expires_at` | DATETIME(3) | Y | | 선점 만료 시각 |
| `completed_at` | DATETIME(3) | Y | | 종결 상태에서 설정 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (status IN ('requested','scheduled','checking_consent','sending','sent','blocked_no_consent','deferred','failed','result_unknown'))`(R24.2). UNIQUE `idempotency_key`(R24.3). `sent`는 SES 접수 성공이며 실제 전달은 `delivery_status`로 구분한다. SES 결과 불명은 `result_unknown`으로 분리해 자동 재발송하지 않는다. 워커는 만기 행을 잠그고 토큰·만료를 기록한 뒤 토큰을 확인하여 처리한다. 발송 자체가 진행 중인 작업은 선점 만료만을 이유로 재전송하지 않는다. 인덱스 `(status, scheduled_at)`, `(status, next_attempt_at)`.

**parent_mail_attempt (R24.4)** — `id BIGINT UNSIGNED AUTO_INCREMENT` PK, `request_id CHAR(36) NOT NULL` FK → parent_mail_request, `attempt_no INT NOT NULL`(1부터), `consent_result VARCHAR(11) NOT NULL`(`granted`/`denied`/`unavailable`), `ses_message_id VARCHAR(255) NULL`, `error_code VARCHAR(100) NULL`, `attempted_at DATETIME(3) NOT NULL`, `created_at DATETIME(3) NOT NULL`. Append-only. UNIQUE `(request_id, attempt_no)`.

### export_job (R25)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `job_type` | VARCHAR(20) | N | CHECK | `document_pdf`/`learning_log_csv` |
| `target_document_id` | CHAR(36) | Y | | pdf 대상 |
| `csv_filter` | JSON | Y | | csv 필터(시각 범위·학습자) |
| `requested_by` | CHAR(36) | N | | Cross_Service_Ref |
| `idempotency_key` | VARCHAR(100) | N | UK | |
| `status` | VARCHAR(10) | N | CHECK | `requested`/`running`/`completed`/`failed` |
| `s3_object_key` | VARCHAR(500) | Y | | completed에서만 |
| `file_name` | VARCHAR(200) | N | | |
| `error_code` | VARCHAR(50) | Y | | |
| `completed_at` | DATETIME(3) | Y | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

상태 전이 `requested→running→completed/failed`(R25.8)는 애플리케이션. UNIQUE `idempotency_key`.

### document_outbox / document_inbox (R17, R28)

**document_outbox** — lms_outbox와 동일 구조(`message_type` 제외). `event_type`으로 `document.document.changed`(오목이 색인), `document.export.requested`, `document.mail.requested`를 구분한다. `export_job` 또는 `parent_mail_request` 생성과 작업 이벤트는 같은 트랜잭션에서 저장하며, payload에는 각각의 요청 ID와 이벤트 ID를 넣고 워커는 해당 행을 조회한다. 예약 발송은 최초 메시지로 요청을 등록하고 `doc_export`가 1분 주기로 DB에서 만기 작업을 선점한다(사용자 결정). 문서 생성·변경 이벤트에는 Document ID·version·dept·kind·status·deletion flag를 담는다. 이벤트별 큐 라우팅 및 메시지 계약은 별도 확정한다.

**document_inbox (R17.3·R17.7)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `event_id` | CHAR(36) | N | PK쌍 | |
| `consumer_name` | VARCHAR(30) | N | PK쌍 | `Document_Service`/`DocExport_Worker` |
| `event_type` | VARCHAR(50) | N | | |
| `source_service` | VARCHAR(30) | N | | |
| `status` | VARCHAR(10) | N | CHECK | `processing`/`completed`/`failed` |
| `failure_count` | INT | N | 0 | |
| `last_error_code` | VARCHAR(50) | Y | | |
| `aggregate_version` | BIGINT | Y | | 역행 무시 비교 |
| `source_updated_at` | DATETIME(3) | Y | | |
| `received_at` | DATETIME(3) | N | | |
| `processed_at` | DATETIME(3) | Y | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | 공통 규칙 |

PK `(event_id, consumer_name)` — 같은 이벤트 중복 행 방지(R17.3). Document_Service와 DocExport_Worker가 consumer_name으로 구분.

---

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

## 화면 대조: 보고서 스냅샷 (개정 중)

현재 메뉴의 보고서 동선은 서비스팀 강좌 로그 → 분석·미리보기 → 확정 문서, LAB의 AI Lab → 모델 비교·단일 모델 보고서 → 확정 문서, 관리자의 `/reports` → 확정 문서 조회다. 학생 로그 화면은 통합본·학부모용 미리보기를 제공한다. 서비스팀 세 종류는 생성 요청을 서버에 저장하고 브라우저 연결과 무관하게 확정한다. 각 보고서의 확정 스냅샷은 `document.report_data`에 저장하고 `report_data_version`으로 해석한다. 기존 문서를 읽을 때 당시 버전과 선택 필드의 호환성을 보존한다.

- **강의별 분석 `lms_course`:** [`courseReportSchema`](../../apps/papers_web/src/features/course-logs/utils/report.ts)는 생성 시각·기간, 강좌 식별자·제목·과목·난이도와 선택적인 섹션/영상/퀴즈 개수, 시작·완강·비교 기준·평점·후기 수, 단계별 흐름, 영상 구간, 후기 측면·키워드와 근거, 퀴즈 문항, 인사이트·개선 기록을 포함한다. 화면의 강사 이름은 LMS에서 Document 사본으로 전달한다(사용자 결정). 2026-12-14 이전 스냅샷에는 `course.outline`이 없을 수 있다.
- **모델 평가 `lab_report`:** [`labReportSchema`](../../apps/papers_web/src/features/ai-lab/utils/report.ts)는 실행 시각·입력 파일명·가드레일 설정과 모델별 이름·슬롯·핵심 및 상세 지표를 표시한다. 현 화면의 `simulation=true`와 핵심 지표 6개는 모의 화면의 제약이므로 실제 평가 결과 전체의 DB 제약으로 확정하지 않는다. 실험 옵션과 대표 응답은 기존 기획의 보고서 데이터에도 포함한다.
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

최신 공통 계약은 통합본·학부모용 보고서, 내보내기·메일, 계정 생성·비밀번호 초기화, AI Lab 실행 시작에 `Idempotency-Key`를 요구한다. 해당 처리를 소유한 `identity`, `document`, `ailab` 스키마마다 아래 구조의 `idempotency_record`를 별도로 둔다. 교차 서비스 DB 접근은 하지 않는다.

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

## 최신 API·이벤트 계약 대조 (2026-12-18 Identity 갱신)

2026-12-15에 계약 브랜치 `docs/contracts/backend-final-alignment`에서 아래 정합 대기 항목을 계약에 반영했다. 처음 대조 기준은 원격 `main`의 `f953bcf`에 있는 `contracts/common-rules.md`, `contracts/specs/{identity,lms,document,ailab,omoki,events}.md`다. 현재 작업 브랜치의 계약 파일은 더 오래될 수 있다. 사용자에 따르면 외부 artifact의 원문은 저장소 계약 문서와 데이터 사전이다. artifact 화면 자체의 표시 내용은 직접 열 수 없어 별도로 검증하지 못했다. 데이터 사전은 `origin/main:tracks/fullstack/docs/design/2026-12-13-data-dictionary.md`를 기준으로 확인했다. 계약 수정과 승인 없이 아래 정합 대기를 완료된 계약으로 취급하지 않는다.

| 항목 | 최신 main 계약 | 이 문서·사용자 결정 | 상태 |
|---|---|---|---|
| API·이벤트 필드 | `snake_case`, 상태 영문 enum | 같은 기준을 적용. 화면 코드의 camelCase 스냅샷은 변환 필요 | 구현·전환 필요 |
| 관리자 비밀번호 초기화 이력 | [Identity 계약](../../contracts/specs/identity.md)에 따라 관리자·대상·시각 기록 | Identity 005, 같은 요청의 중복 기록 방지 | 일치(2026-12-18) |
| 계정 임시 비밀번호 | 해시만 저장. 같은 멱등 키 재요청은 `temporary_password: null` | 해시만 저장, 재전달 불가 시 새 초기화 | 일치(2026-12-15 계약 반영) |
| 수강 진도·완강 | 영상·퀴즈 진도 정수 내림 90% 이상 | 같은 기준 채택, 최초 완강 시각 보존 | 일치 |
| 기준 정보 `lms.reference.changed` | `instructor_name` 포함, `source_version`으로 순서 판정 | `instructor_name` 복제, `source_version`으로 순서 판정 | 일치(2026-12-15 계약 반영) |
| 수강평 `lms.review.changed` | `completed_at_review`, `source_created_at`, `source_version` 전달 | 작성 시점 완강 스냅샷, 작성 시각, `source_version` 전달 | 일치(2026-12-15 계약 반영) |
| AI Lab 보고서 생성 결과 확인 방식 | 화면이 Document `GET /v2/lab-reports/{request_id}`를 주기적으로 조회. AI Lab에 완료 이벤트를 보내지 않음 | 동일한 Document API 조회 방식 채택(사용자 결정) | 확인 방식 일치 |
| AI Lab 보고서 상태·재시도·취소 | 상태 조회·취소·내부 묶음 조회·재시도 API와 `409 REPORT_IN_PROGRESS` 정의 | Document `lab_report_creation`, AI Lab 사용자별 잠금 | 일치(2026-12-15 계약 반영) |
| `doc_export` 작업 전달 | `document.export.requested`, `document.mail.requested`를 SQS에 직통 | 작업 행과 Outbox를 같은 트랜잭션에 저장; 기획서의 SNS 경유와 불일치 | 라우팅을 계약·인프라 담당과 확정 |
| 오목이 | 대화·응답·인용 비저장, 색인 상태·Inbox 유지 | 같은 기준 채택 | 일치. 기존 구현의 역할·상태값은 전환 필요 |
| 캘린더 | 팀은 같은 부서만 조회, 개인은 소유자만 조회 | 같은 기준 채택 | 일치 |

## 메시지 ↔ 테이블 매핑 (R13, R17, R18, R27, R28)

계약 상세(필드 타입·순서)는 범위 밖. 아래는 페이로드에 담기는 컬럼명만.

| 메시지 | 발행 테이블(Outbox) | 페이로드 컬럼(요약) | 수신 저장 테이블 | 멱등 키 | 버전 비교 |
|---|---|---|---|---|---|
| Learning_Log_Message | lms_outbox (`learning_log`) | 10개 필수 항목 + content_type, track_id (R14.13) | document.learning_log_copy | log_id | 역행 없음(append-only, log_id 중복 무시 R18.8) |
| Detail_Message | lms_outbox (`learning_detail`, **별도 SQS 큐**) | log_id, position_sec, prev_position_sec, playback_rate, (quiz_submit) question_id·selected_choice_index·is_correct (R15.8) | document.playback_copy, quiz_answer_detail_copy | log_id (+question_id) | log_id 중복 무시 |
| Review_Message | lms_outbox (`review`) | review_id, user_id, track_id, rating, text, completed_at_review, 작성 시각·변경 시각, status, sentiment, score, model, analyzed_at, mention 전체 (R16.10) | document.review_copy, review_mention_copy | review_id | source_version 역행 무시(계약 반영) |
| Reference_Message (learner) | lms_outbox (`reference`) | user_id, name, change time (R11.6) | document.learner_copy | user_id | source_version (계약 반영) |
| Reference_Message (guardian-consent) | lms_outbox (`reference`) | user_id, consent_flag, guardian_email, change time (R11.5) | document.guardian_consent_copy | user_id | source_version (계약 반영) |
| Reference_Message (catalog) | lms_outbox (`reference`) | 변경 엔티티·변경 유형 + 분석 필드와 강사 이름 (R12.13, 사용자 결정, 계약 반영) | document.*_copy (catalog) | 엔티티 ID | source_version (계약 반영) |
| Reference_Message (aspect) | lms_outbox (`reference`) | aspect_key, label, is_active (R16.13) | document.aspect_copy | aspect_key | source_version (계약 반영) |
| document event | document_outbox | document_id, version, dept, kind, status, deletion flag (R28.1) | rag.index_state | document_id | last_received_version 이하 무시(R28.3) |
| export_requested / parent_mail_requested | document_outbox | 작업 요청 ID | document.export_job / parent_mail_request (doc_export 워커) | event_id + 요청 ID | 작업 상태 검사 |
| report-requested | ailab_outbox | request_id, lab_run_id, scope, created_by, author_name, 보고서 데이터 (R27.1·R27.4) | document.document (lab_report) | request_id | request_id당 문서 1개(R27.6, source_request_id UNIQUE; `author_name`은 요청 당시 스냅샷) |

- **큐 분리(R17.11·R17.12):** `message_type='learning_detail'`을 SNS 메시지 속성으로 발행 → 필터 정책이 Detail_Message를 별도 SQS 큐로. 수신 측은 다른 큐의 관련 메시지를 기다리지 않고 처리.
- **enrollment·completion은 메시지 없음(R13.5):** Document는 Learning_Log 사본으로 started/finished를 집계.

---

## 데이터 보존·삭제 규칙

| 대상 | 규칙 | 요구사항 |
|---|---|---|
| report_draft | `created_at` 기준 24시간 경과 시 삭제, 그 전에도 24h 초과분은 없는 것으로 취급 | R21.5 |
| report_draft | "문서로 만들기" 성공 시 같은 트랜잭션에서 삭제 | R20.1 |
| lab_run (이전 실행) | 사용자가 새 실행 시작 시 그 사용자의 이전 run·slot·load·response·metric·report_request 삭제(같은 트랜잭션). Document의 lab_report 문서와 보고서 데이터는 보존 | R26.6·R27.8 |
| document | soft delete(`deleted_at`·`deleted_by` 설정, 행 유지). 복구 화면 없음; 영구 삭제·보존 정책은 별도 결정 | R5.10, 사용자 결정 |
| library_item | 폐기·삭제 시 `is_active=false`, 행 유지, 기존 문서 본문 불변 | R8.3 |
| 정형 문서의 보고서 데이터 | 생성 후 불변(복제·집계·개선 기록 변경에도 유지) | R20.15·R27.8 |
| Cross_Service_Reference | 원본 삭제·비활성화돼도 저장된 ID 값 유지, DB cascade 없음 | R1.10·R2.11 |
| library_recent_use | User·space·type당 최대 50건 유지(초과분 제거) | R8.5 |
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
- **소비 실패:** Consumer는 처리 중 변경을 롤백하고 Inbox 행을 `failed`로 기록, 실패 수·마지막 오류 코드를 남겨 재전달 시 다시 처리한다(R17.6). 최대 5회 처리 시도 후 DLQ로 보내고 운영자가 원인 확인 후 같은 이벤트 ID로 재처리한다. 재시도 간격은 `[설계 필요]`.
- **낙관적 잠금:** `version` 불일치는 버전 충돌 오류로 거부한다(R5.12, R6.11, R8.8, R10.11).
- **보고서 데이터 형식 불일치:** 알 수 없는 `report_data_version`이거나 형식이 맞지 않으면 제목·kind·상태·작성자만 반환하고 보고서 내용은 반환하지 않으며 행은 바꾸지 않는다(R20.11).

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
| 개선 기록 내용 길이 | `action_text VARCHAR(2000)`을 기본안으로 사용 | 최대 길이를 확정 |
| 개선 기록당 효과 수 | 효과를 별도 행으로 저장 | 최대 효과 수를 결정 |
| 감정 점수 범위 | `DOUBLE NULL` | 감정 분석 담당자가 점수의 의미·범위를 결정 |
| AI Lab 응답 점수 | `DOUBLE NULL`; 미정의 시 NULL | AI 담당자가 점수의 의미·범위를 결정 |
| AI Lab 지표 | 고정 enum 없이 행으로 저장 | AI 담당자가 지표 이름·계산 기준과 CSV 형식을 결정 |
| 학기 기간 | `term` 기간을 저장 | 학기 시작·종료일과 설정 방식을 결정 |
| 영상 구간 재생 | 30초 구간, 배속 반영, 일시정지 제외 | 반복 재생·seek의 중복 시간과 구간 판정 세부 규칙을 결정 |
| 이벤트·API 계약 정합 | 강사명·완강 스냅샷·단조 버전·임시 비밀번호·AI Lab 보고서 상태를 계약에 반영(2026-12-15) | 남은 차이는 작업 큐 라우팅뿐 |
| AI Lab 보고서 상태 API | 조회·취소·내부 묶음 조회·재시도 API 정의(2026-12-15) | 화면의 "다시 시도"·"취소" 버튼 구현 |
| 작업 큐 라우팅 | 최신 계약은 doc_export SQS 직통, 기획서는 SNS 경유 | 계약·인프라 담당자가 경로를 정합 |
| 재시도 간격과 메일 결과 | 5회 처리 시도 후 DLQ, SES 접수와 실제 전달을 구분 | 재시도 간격, 전달·반송 결과 수집과 결과 불명 복구를 설계 |
| 데이터 보존·영구 삭제 | 문서는 논리 삭제, 복구 화면 없음 | 영구 삭제 및 로그·메일·채팅 등 데이터별 보존 정책을 결정. 오목이 대화는 저장하지 않음 |
