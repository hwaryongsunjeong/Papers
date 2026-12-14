# Papers v8 서비스별 DB 스키마

> 2026-12-13 확정한 서비스별 최종 DB 스키마다. 본문의 요구사항 번호(R·D)는 설계 당시 요구사항 문서 기준이며, 그 결정은 [기획서 v8](Papers_기획서_v8.md), [SPEC](../SPEC.md), [인프라 아키텍처 v8](../../tracks/infra/docs/architecture-v8.md)에 반영했다. 본문의 `[설계 필요]` 항목과 기본값은 구현 전에 담당자가 확정한다.


## Overview

이 문서는 Papers 백엔드의 **최종 DB 스키마**만 정의한다. 아키텍처 결정(배포·메시지 인프라·서빙)은 별도 문서가 담당하며, 여기서는 각 서비스가 소유할 테이블·컬럼·타입·제약과 서비스 간 메시지로 오가는 데이터의 저장 위치만 다룬다. API·이벤트 계약(URL·필드 수준)은 범위 밖이다(요구사항 문서 「범위 밖」).

### 기준 플랫폼

- **MySQL 8.0** 단일 RDS 인스턴스(`MySQL_Instance`). 서비스마다 스키마 1개와 전용 계정 1개.
- 스키마·테이블·텍스트 컬럼은 모두 `utf8mb4`. Collation은 `utf8mb4_0900_ai_ci`를 기본값으로 쓴다(`[설계 필요]`, 변경 가능 — 미결 표 참고).
- CHECK 제약, 생성 컬럼(generated column), 함수 인덱스는 MySQL 8.0 기능을 전제로 한다.

### 스키마 목록

| 스키마 이름 | 소유 서비스 | Glossary 명 |
|---|---|---|
| `identity` | Identity_Service | Identity_DB |
| `document` | Document_Service + DocExport_Worker | Document_DB |
| `lms` | LMS_API | LMS_DB |
| `ailab` | AILab_Service | AILab_DB (이름 제안: `ailab`, `[설계 필요]`) |
| `rag` | Omoki_Service | Omoki_DB |

AILab_DB의 스키마 이름은 requirements R1.1에서 `[설계 필요]`로 남아 있다. 이 설계는 기본값으로 `ailab`을 쓴다(변경 가능).

### 공통 규칙 (R1)

- **스키마 경계(D2, R1.4·R1.5):** 같은 스키마 안의 테이블끼리만 FK·뷰·트리거·루틴을 둔다. 다른 서비스가 소유한 엔티티는 FK 없이 ID 값만 저장하는 `Cross_Service_Reference` 컬럼으로 두고, 컬럼 타입·길이는 원본 스키마의 ID 컬럼과 같게 맞춘다. 각 계정은 자기 스키마에만 읽기·쓰기 권한을 가진다(R1.2·R1.9).
- **시각(R1.6):** 모든 일시 컬럼은 UTC로 저장한다. 타입은 `DATETIME(3)`(밀리초, 타임존 오프셋 없음)을 기본으로 쓴다. 날짜만 필요한 값은 `DATE`.
- **문자셋(R1.7):** `utf8mb4`로 한글·4바이트 이모지를 그대로 저장한다.
- **기본 컬럼(R1.11·D9):**
  - 모든 테이블에 PK(`id` 또는 업무 키)와 `created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)`.
  - 삽입 후 값이 바뀌는 테이블에는 `updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)`.
  - **Append-only(쓰기 후 불변)** 테이블(학습 로그, 각종 이력, Outbox·Inbox 등)은 `created_at`만 두고 `updated_at`은 두지 않는다.
  - 사람이 만들거나 고치는 테이블에는 `created_by`(User ID, Identity 밖에서는 Cross_Service_Reference)(R1.12).
- **다른 서비스의 이름 함께 저장(R1.8):** 문서·이력·알림이 다른 서비스가 가진 이름(작성자 이름, 학습자 이름, 강좌명)을 보여 줘야 하면 ID와 함께 그 이름을 같은 행에 저장한다. 다른 서비스 테이블은 JOIN할 수 없고, 화면을 그릴 때마다 Identity·LMS를 호출하지 않기 위해서다. 원본 이름이 나중에 바뀌어도 이미 쓴 문서·이력에는 작성 당시 이름을 그대로 둔다.
- **ID 타입 규약:** UUID는 `CHAR(36)`, 업무 키 `user_id`/`track_id`/`content_id`는 `VARCHAR(20)`, `log_id`는 `CHAR(36)`. 내부 대리 키는 `BIGINT UNSIGNED AUTO_INCREMENT`.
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
    AI -- "report-requested" --> DOC
```

- 서비스마다 스키마 1개·계정 1개. 계정은 자기 스키마에만 읽기·쓰기 권한(R1.2·R1.9).
- 같은 스키마 안에서만 FK·뷰·트리거·루틴. 서비스 간 참조는 FK 없는 ID 값(Cross_Service_Reference)(R1.4·R1.5).
- 서비스 간 데이터 연동은 Outbox → SNS → SQS 단방향(D2·D3). Document·Omoki·DocExport는 소비 측, LMS·Document·AILab은 발행 측.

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

### ER 다이어그램

```mermaid
erDiagram
    department ||--o{ app_user : "belongs to"
    app_user ||--o| user_profile : "has"
    app_user ||--o| notification_preference : "has"
    app_user ||--o{ login_session : "owns"
    app_user ||--o{ account_audit_event : "target of"

    department {
        varchar dept_key PK
        varchar name
    }
    app_user {
        char id PK
        varchar name
        varchar login_id UK
        varchar role
        tinyint is_active
        varchar dept_key FK
        char ceo_guard "generated UK"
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
    account_audit_event {
        bigint id PK
        char actor_id
        char target_user_id
        varchar action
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
| `login_id` | VARCHAR(80) | N | UK | | 이메일 형식, 대소문자 무시 유일 |
| `role` | VARCHAR(10) | N | CHECK | | `CEO`/`LEAD`/`STAFF` |
| `is_active` | TINYINT(1) | N | | 1 | 활성 여부 |
| `dept_key` | VARCHAR(20) | Y | FK | NULL | `LEAD`/`STAFF`는 필수, `CEO`는 NULL |
| `password_hash` | VARCHAR(255) | N | | | 해시만 저장, 평문 금지 |
| `must_change_password` | TINYINT(1) | N | 1 | | 임시 비밀번호 플래그 |
| `login_id_norm` | VARCHAR(80) | N | UK(생성) | | `LOWER(login_id)` 생성 컬럼, 대소문자 무시 유일 |
| `ceo_guard` | CHAR(1) | Y | UK(생성) | | `CASE WHEN role='CEO' AND is_active=1 THEN 'Y' ELSE NULL END` 생성 컬럼 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

- **제약:** `CHECK (role IN ('CEO','LEAD','STAFF'))`; `CHECK (role='CEO' AND dept_key IS NULL OR role IN ('LEAD','STAFF') AND dept_key IS NOT NULL)`(R2.3·R2.4); FK `dept_key → department`.
- **UNIQUE `login_id_norm`** — 대소문자 무시 중복 방지(R2.2·R2.9).
- **CEO 1명 제약(R2.5):** 생성 컬럼 `ceo_guard`에 UNIQUE. 활성 CEO일 때만 `'Y'`, 그 외 NULL이라 활성 CEO는 최대 1명. 비활성 CEO는 NULL이라 다수 허용.

### user_profile (R4.1·R4.4·R4.5)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `user_id` | CHAR(36) | N | PK, FK | | User당 1행 |
| `display_name` | VARCHAR(40) | N | | | 1~40자(trim 후) |
| `contact_email` | VARCHAR(254) | Y | | NULL | 선택, 로그인 ID와 별개 |
| `intro` | VARCHAR(160) | N | | '' | 한 줄 소개 0~160자 |
| `created_at` / `updated_at` | DATETIME(3) | N | | CURRENT | |

`contact_email` 최대 길이는 254를 기본값으로 둔다(R4.1 `[설계 필요]`, 변경 가능).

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

세션 수명(만료 결정)은 `[설계 필요]`. 인덱스 `(user_id, revoked_at)`로 사용자 세션 일괄 폐기를 지원. Append-only로 두지 않고 `revoked_at`만 갱신하므로 `updated_at` 생략, `created_at`만 둔다.

### account_audit_event (R2.7·R3.3)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | | |
| `actor_id` | CHAR(36) | N | | | 수행 User |
| `target_user_id` | CHAR(36) | N | | | 대상 User |
| `action` | VARCHAR(20) | N | CHECK | | `create`/`deactivate`/`password_reset` |
| `created_at` | DATETIME(3) | N | | CURRENT | 발생 시각 |

Append-only(`created_at`만). `CHECK (action IN ('create','deactivate','password_reset'))`. 비밀번호 초기화 이벤트는 해시 교체·세션 폐기와 같은 트랜잭션에서 기록(R3.3).

---

## lms 스키마

### ER 다이어그램

```mermaid
erDiagram
    category ||--o{ track : categorizes
    track ||--o{ section : has
    track ||--o{ content : has
    track ||--o| track : paired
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

시드 6건 고정.

### track (R12.2·R12.3·R12.7)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `track_id` | VARCHAR(20) | N | PK | | 강좌 ID |
| `title` | VARCHAR(200) | N | | | 강좌명 |
| `category_id` | VARCHAR(20) | N | FK | | 과목 1개 |
| `difficulty` | VARCHAR(12) | N | CHECK | | `basic`/`intermediate`/`advanced` |
| `paired_track_id` | VARCHAR(20) | Y | FK(self) | NULL | 짝 강좌 |
| `subtitle`,`instructor_name`,`instructor_bio`,`description`,`goals`,`audience`,`tags`,`thumbnail_theme`,`badge`,`grade_label`,`updated_label` | VARCHAR/JSON | Y | | | 화면 전용 필드(분석 메시지 제외) |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

- `CHECK (difficulty IN ('basic','intermediate','advanced'))`.
- 짝 강좌 상호 참조(R12.3)는 애플리케이션이 트랜잭션 안에서 보장(`paired_track_id`가 가리키는 Track의 `paired_track_id`가 자기 자신). 화면 전용 필드 최대 길이는 `[설계 필요]`(기본값: 짧은 텍스트 VARCHAR(200), 문단 VARCHAR(2000), 목록 JSON).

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

- `CHECK (content_type='video' AND duration_sec > 0 OR content_type<>'video' AND (duration_sec IS NULL OR duration_sec > 0))`.
- UNIQUE `(section_id, position)` — Section 내 순서 유일(Track_Content는 section_id NULL이라 제외됨).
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

PK가 `question_id`라 문항↔구간 링크는 최대 1개. 같은 Track 또는 Paired_Track 소속 검증은 애플리케이션.

### learner (R11.1·R11.2, D8)

| 컬럼 | 타입 | NULL | 키 | 기본값 | 설명 |
|---|---|---|---|---|---|
| `user_id` | VARCHAR(20) | N | PK | | 로그인·비밀번호 없음 |
| `name` | VARCHAR(100) | N | | | 최대 길이 기본 100(`[설계 필요]`) |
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
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(user_id, track_id)` — Learner·Track당 1건.

### completion (R13.2·R13.3·R13.4)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `user_id` | VARCHAR(20) | N | FK, UK(user_id,content_id) | |
| `content_id` | VARCHAR(20) | N | FK | |
| `completed_at` | DATETIME(3) | N | | 최초 완료 시각 |
| `created_at` | DATETIME(3) | N | | |

Append-only. UNIQUE `(user_id, content_id)` — Learner·Content당 1건, 재완료 무시(R13.4).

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
| `text` | VARCHAR(2000) | N | | 최대 길이 기본 2000(`[설계 필요]`) |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(user_id, track_id)`. `CHECK (rating BETWEEN 1 AND 5)`.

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
| `content_id` | VARCHAR(20) | Y | FK | 선택, Track/Paired_Track, Track_Content 아님 |
| `created_at` | DATETIME(3) | N | | |

Append-only(교체는 delete+insert). UNIQUE `(review_id, aspect_key, keyword)`.

### lms_outbox (R17.1·R17.11, D3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `event_id` | CHAR(36) | N | PK | UUID |
| `message_type` | VARCHAR(20) | N | CHECK | `learning_log`/`learning_detail`/`review`/`reference` |
| `event_type` | VARCHAR(50) | N | | |
| `aggregate_type` | VARCHAR(50) | N | | |
| `aggregate_id` | VARCHAR(40) | N | | |
| `schema_version` | VARCHAR(10) | N | | |
| `payload` | JSON | N | | 사실 단위 메시지 |
| `aggregate_version` | BIGINT | Y | | 버전 또는 source 시각 중 택1 |
| `source_updated_at` | DATETIME(3) | Y | | |
| `publish_status` | VARCHAR(10) | N | CHECK | `pending`/`published` |
| `publish_attempts` | INT | N | 0 | |
| `published_at` | DATETIME(3) | Y | | 성공 전 NULL |
| `created_at` | DATETIME(3) | N | | |

Append-only 성격이나 발행 상태는 갱신. `message_type`을 SNS 메시지 속성으로 발행해 필터 정책이 `learning_detail`을 별도 SQS 큐로 분리(R17.11). `CHECK (message_type IN ('learning_log','learning_detail','review','reference'))`.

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
    calendar ||--o{ calendar_viewer : shared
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
| `status` | VARCHAR(4) | N | CHECK | | `작성`/`검토`/`확정`/`반려`(D1) |
| `title` | VARCHAR(120) | N | | | 1~120자(trim 후) |
| `body_blocks` | JSON | Y | | NULL | BlockNote 블록(general) |
| `body_text` | MEDIUMTEXT | Y | | NULL | 블록에서 재생성한 평문 |
| `priority` | VARCHAR(4) | Y | CHECK | NULL | `높음`/`보통`/`낮음` |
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
| `report_data` | JSON | Y | | NULL | 정형 문서의 보고서 내용(숫자·문장·차트 값). 생성 때 값으로 고정하고 이후 바꾸지 않는다 |
| `report_data_version` | INT | Y | | NULL | `report_data` 형식 버전 |
| `deleted_at` | DATETIME(3) | Y | | NULL | soft delete |
| `deleted_by` | CHAR(36) | Y | | NULL | 삭제 User |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

- `CHECK`들: `kind`·`status`·`priority`·`dept_key` 집합. general 외 kind는 생성 시 `status='확정'` 고정(R5.5, 애플리케이션).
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
| `prev_status` | VARCHAR(4) | Y | | 생성 시 빈값(정형문서) |
| `new_status` | VARCHAR(4) | N | | |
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
| `author_role_in_doc` | VARCHAR(8) | N | CHECK | `작성자`/`리뷰어`/`참조자` |
| `text` | VARCHAR(4000) | N | | trim 후, 최대 길이 기본 4000(`[설계 필요]`) |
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
| `scope` | VARCHAR(8) | N | CHECK | | `공통`/`서비스팀`/`LAB팀`/`개인` |
| `content_blocks` | JSON | N | | | 블록 에디터 콘텐츠 |
| `category_label` | VARCHAR(100) | N | | | 분류/블록 그룹 |
| `is_readonly` | TINYINT(1) | N | 0 | | Papers 기본 양식 true |
| `author_user_id` | CHAR(36) | Y | | NULL | 기본 양식은 NULL |
| `owner_user_id` | CHAR(36) | Y | | NULL | `개인` scope는 필수 |
| `is_active` | TINYINT(1) | N | 1 | | |
| `version` | INT | N | 1 | | 낙관적 잠금 |
| `created_at`/`updated_at` | DATETIME(3) | N | | CURRENT | |

`CHECK (scope<>'개인' OR owner_user_id IS NOT NULL)`(R8.2).

**library_favorite (R8.4)** — PK `(user_id, item_id)`, 쌍 유일.
**library_recent_use (R8.5)** — 컬럼 `user_id`, `space`(부서), `item_type`, `item_id`, `used_at`. UNIQUE `(user_id, space, item_type, item_id)`(반복 시 최신 위치로 이동). User·space·type당 최대 50건은 애플리케이션이 유지.
**document_star (R5.9)** — PK `(user_id, document_id)`, 홈 즐겨찾기 쌍 유일.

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

### calendar / calendar_viewer / calendar_event / calendar_event_attendee / facility (R10)

**calendar (R10.1·R10.2)**

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `owner_user_id` | CHAR(36) | N | | |
| `name` | VARCHAR(100) | N | | 최대 길이 기본 100(`[설계 필요]`) |
| `color` | VARCHAR(20) | N | | 형식 `[설계 필요]`(기본 `#RRGGBB`) |
| `is_shared` | TINYINT(1) | N | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**calendar_viewer** — PK `(calendar_id, viewer_user_id)`.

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
| `kind` | VARCHAR(8) | N | CHECK | `report`/`review`/`team` |
| `document_id` | CHAR(36) | Y | | 선택 |
| `description` | VARCHAR(2000) | Y | | |
| `location` | VARCHAR(200) | Y | | |
| `meeting_url` | VARCHAR(1000) | Y | | |
| `visibility` | VARCHAR(8) | N | CHECK | `private`/`shared` |
| `facility_id` | BIGINT UNSIGNED | Y | FK | 설비 예약 |
| `series_id` | CHAR(36) | Y | | 반복 시리즈 |
| `repeat_rule` | VARCHAR(8) | Y | CHECK | `daily`/`weekly`/`monthly` |
| `repeat_count` | INT | Y | CHECK | 1~52 |
| `version` | INT | N | 1 | 낙관적 잠금 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (end_at >= start_at)`(R10.4), `CHECK (repeat_count IS NULL OR repeat_count BETWEEN 1 AND 52)`(R10.8·R10.12). 설비 예약 시간 겹침(R10.7)은 애플리케이션이 트랜잭션 안에서 검사(각 반복 occurrence 포함).

**calendar_event_attendee (R10.5)** — 컬럼 `event_id`, `email`(trim·lower), `user_id`(선택), `response`(`accepted`/`declined`/`tentative`). UNIQUE `(event_id, email)`.

**facility (R10.6)** — `id`, `name`.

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
| `status` | VARCHAR(4) | N | CHECK | `완료`/`예정` |
| `source_insight_title` | VARCHAR(200) | Y | | 인사이트 출처 |
| `created_by` | CHAR(36) | N | | |
| `author_name` | VARCHAR(40) | N | | 작성 당시 작성자 이름 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**improvement_effect** — `id`, `record_id` FK, `metric_label`, `before_value` DECIMAL(18,4), `after_value` DECIMAL(18,4), `unit`, `created_at`/`updated_at`. 레코드당 최대 effect 수 `[설계 필요]`.

### checklist_state (R30)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `user_id` | CHAR(36) | N | PK | Cross_Service_Ref, FK 없음 |
| `note_slug` | VARCHAR(20) | N | PK, CHECK | `weekly-report`/`review-ready`/`model-comparison`/`reading-reports` |
| `item_key` | VARCHAR(100) | N | PK | 항목 키(형식 `[설계 필요]`) |
| `checked` | TINYINT(1) | N | | |
| `updated_at` | DATETIME(3) | N | | |

PK `(user_id, note_slug, item_key)` — 조합당 1행(R30.2).

### LMS 사본 테이블 (R18)

**learner_copy (R18.1)** — `user_id` PK(VARCHAR(20)), `name`, `source_updated_at`, `created_at`/`updated_at`. join_date 등 미저장.
**guardian_consent_copy (R18.2)** — `user_id` PK, `guardian_email`, `consent_flag`, `source_updated_at`.
**catalog copies (R18.3·R18.4):** lms 카탈로그의 분석 필드만 복제. 화면 전용 필드 제외.
- `category_copy`(id, name)
- `track_copy`(track_id PK, title, category_id, difficulty, paired_track_id, source_updated_at)
- `section_copy`(section_id PK, track_id, title, position, source_updated_at)
- `content_copy`(content_id PK, content_type, difficulty, track_name, title, duration_sec, track_id, section_id, position, source_updated_at)
- `question_copy`(question_id PK, content_id, position, prompt, correct_choice_index, source_updated_at)
- `choice_copy`(question_id, choice_index PK쌍, text, source_updated_at)
- `concept_segment_copy`(id PK, content_id, start_sec, end_sec, label, source_updated_at)
- `question_segment_link_copy`(question_id PK, segment_id, source_updated_at)
- `aspect_copy`(aspect_key PK, label, is_active, source_updated_at)

각 복제행은 원본 엔티티의 LMS ID를 유일 키로, `source_updated_at`을 함께 저장(R18.3).

**learning_log_copy (R18.5)** — learning_log의 10개 필수 항목 + `content_type`, `track_id`를 같은 타입·길이·NULL 규칙으로. `log_id` CHAR(36) PK. Append-only(`created_at`만).
**playback_copy (R18.6)** — `log_id` PK/FK, `position_sec`, `prev_position_sec`, `playback_rate`, `created_at`. log_id당 최대 1행. (컬럼 통합 대신 별도 테이블로 두어 Detail_Message가 Learning_Log_Message보다 먼저 와도 저장 — 미결 표 참고.)
**quiz_answer_detail_copy (R18.6)** — `log_id`, `question_id` PK쌍, `selected_choice_index`, `is_correct`, `created_at`.
**review_copy (R18.7)** — `review_id` PK, `user_id`, `track_id`, `rating`, `text`, `status`, `sentiment`, `sentiment_score`, `model_name`, `model_version`, `analyzed_at`, `source_updated_at`. UNIQUE `(user_id, track_id)`.
**review_mention_copy (R18.7·R18.11)** — `id` PK, `review_id` FK, `aspect_key`, `polarity`, `keyword`, `content_id`, `created_at`. Review_Message 수신 시 그 Review의 멘션 전체 교체.

모든 사본 테이블은 source 엔티티 ID당 최대 1행(R18.14). Document는 사본·집계로만 대시보드·보고서를 만들고 LMS를 조회하지 않는다.

### 대시보드 집계 테이블 (R19)

공통: `period_kind` VARCHAR(8) CHECK (`d7`/`d30`/`term`), `period_from` DATE, `period_to` DATE, `created_at`/`updated_at`. 기간별 값을 분리 저장(R19.9).

| 테이블 | 단위 | 주요 집계 컬럼 | 요구사항 |
|---|---|---|---|
| `agg_track_period` | Track×기간 | started_count, completed_count, review_count, rating_dist_1..5, positive_mention_count, total_mention_count, avg_rating, positive_review_share | R19.2 |
| `agg_content_funnel` | Content×기간 | started_count, finished_count | R19.3 |
| `agg_watch_bin` | Video×Watch_Bin×기간 | bin_start_sec, bin_len_sec(기본 30), viewer_count, leave_count, rewind_count | R19.4·R19.5 |
| `agg_question` | Question×기간 | response_count, correct_count, unanswered_count, choice_sel_count(JSON 또는 분리) | R19.6·R19.12 |
| `agg_aspect` | Track×Aspect×기간 | positive_count, negative_count, avg_rating_pos, avg_rating_neg, neg_review_completed_count, neg_review_not_completed_count | R19.7·R19.14 |
| `agg_learner` | Learner×기간 | event_count, video_view_count, quiz_attempt_count, avg_quiz_score, progress_json | R19.8 |
| `agg_category` | Category×기간 + 전체 | track_count, sum_started, sum_completed, mean_completion_rate | R19.13 |

**agg_question_choice** — `agg_question_id` FK, `choice_index`, `selection_count`. (선택지 합 불변 R19.12 검증 대상.)

**agg_refresh (R19.10·R19.15)** — `id` PK, `period_kind`, `period_from`, `period_to`, `refreshed_at`. 기간별 마지막 성공 갱신 시각. 부분 갱신 노출 금지는 트랜잭션·버전 교체로 보장.

### report_draft (R21)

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
| `generator_model` | VARCHAR(50) | N | | `papers-report-generator` |
| `sentence_generated_at` | DATETIME(3) | N | | |
| `created_at` | DATETIME(3) | N | | 24h 만료 기준 |

UNIQUE `(created_by, track_id, period_kind)` — User·Track·기간당 1건(R21.1). 24시간 만료 삭제(R21.5).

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
| `status` | VARCHAR(20) | N | CHECK | 8개 상태 |
| `completed_at` | DATETIME(3) | Y | | 종결 상태에서 설정 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

`CHECK (status IN ('requested','scheduled','checking_consent','sending','sent','blocked_no_consent','deferred','failed'))`(R24.2). UNIQUE `idempotency_key`(R24.3).

**parent_mail_attempt (R24.4)** — `id` PK, `request_id` FK, `attempt_no`(1부터, request당 증가), `consent_result`(`granted`/`denied`/`unavailable`), `ses_message_id`(성공 시만), `error_code`(실패 시만), `attempted_at`. Append-only. UNIQUE `(request_id, attempt_no)`.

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

**document_outbox** — lms_outbox와 동일 구조(`message_type` 없이 `event_type`='document' 포함). document event(R28.1): payload에 Document ID·version·dept·kind·status·deletion flag.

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
        char created_by
        char ready_guard "gen UK"
        char active_guard "gen UK"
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
| `rps` | INT | N | CHECK | ≥1 |
| `context_mode` | VARCHAR(8) | N | CHECK | `keep`/`none` |
| `status` | VARCHAR(8) | N | CHECK | `ready`/`running`/`done`/`failed` |
| `created_by` | CHAR(36) | N | | Cross_Service_Ref |
| `dept_key` | VARCHAR(20) | N | | |
| `is_simulation` | TINYINT(1) | N | | 모의 평가 |
| `started_at` | DATETIME(3) | Y | | ready 동안 NULL |
| `finished_at` | DATETIME(3) | Y | | done/failed 전 NULL |
| `ready_guard` | CHAR(36) | Y | UK(생성) | `CASE WHEN status='ready' THEN created_by ELSE NULL END` |
| `active_guard` | CHAR(36) | Y | UK(생성) | `CASE WHEN status<>'ready' THEN created_by ELSE NULL END` |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

**사용자별 최근 1건(R26.5):** 생성 컬럼 2개에 UNIQUE. `ready_guard`로 User당 ready 1건, `active_guard`로 User당 그 외 상태 1건만 허용.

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
| `direction` | VARCHAR(12) | Y | CHECK | `higher_better`/`lower_better`, core 필수 |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

UNIQUE `(slot_id, metric_name)` — 지표 행 일반화. `CHECK (metric_group='core' AND direction IS NOT NULL OR metric_group='detail')`.

### report_request (R27.1·R27.2·R27.9)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | request ID |
| `lab_run_id` | CHAR(36) | N | FK, UK(lab_run_id,scope) | |
| `scope` | VARCHAR(4) | N | CHECK | `all`/`0`/`1`/`2` |
| `created_by` | CHAR(36) | N | | |
| `document_id` | CHAR(36) | Y | | 생성 완료 시 Document ID |
| `creation_status` | VARCHAR(12) | N | CHECK | 생성 대기/완료(이름 `[설계 필요]`) |
| `created_at` | DATETIME(3) | N | | 요청 시각 |

UNIQUE `(lab_run_id, scope)` — run당 최대 4건(R27.2).

### ailab_outbox (R17)

lms_outbox와 동일 구조. report-requested 이벤트 payload: request_id, lab_run_id, scope, created_by, 보고서 데이터(R27.1·R27.4).

---

## rag 스키마

### ER 다이어그램

```mermaid
erDiagram
    chat_session ||--o{ chat_message : has
    chat_message ||--o{ chat_citation : cites
    index_state {
        char document_id PK
        int last_received_version
        int last_indexed_version
        varchar index_status
    }
    chat_session {
        char id PK
        char owner_user_id
        varchar dept_key
    }
    chat_message {
        char id PK
        char session_id FK
        int seq
        varchar role
        varchar guardrail_result
    }
```

### index_state (R28.2)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `document_id` | CHAR(36) | N | PK | Cross_Service_Ref |
| `last_received_version` | INT | N | | 마지막 수신 version |
| `last_indexed_version` | INT | Y | | 최초 색인 전 NULL |
| `dept_key` | VARCHAR(20) | N | | |
| `doc_status` | VARCHAR(4) | N | | |
| `deletion_flag` | TINYINT(1) | N | 0 | |
| `index_status` | VARCHAR(10) | N | CHECK | `pending`/`indexed`/`failed`/`removed` |
| `indexed_at` | DATETIME(3) | Y | | 최초 색인 전 NULL(UTC) |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

Document ID당 1행(R28.2). 권한 판정에 `dept_key`·`doc_status` 사용(R28.5).

### chat_session (R29.1)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `owner_user_id` | CHAR(36) | N | | Cross_Service_Ref |
| `dept_key` | VARCHAR(20) | N | | 세션 시작 공간 |
| `title` | VARCHAR(200) | Y | | 최대 길이 `[설계 필요]` |
| `last_message_at` | DATETIME(3) | Y | | |
| `created_at`/`updated_at` | DATETIME(3) | N | | |

### chat_message (R29.2)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | CHAR(36) | N | PK | |
| `session_id` | CHAR(36) | N | FK, UK(session_id,seq) | |
| `seq` | INT | N | | 세션 내 유일 순번 |
| `role` | VARCHAR(10) | N | CHECK | `user`/`assistant` |
| `text` | MEDIUMTEXT | N | | trim 후 ≥1자 |
| `guardrail_result` | VARCHAR(8) | N | CHECK | `passed`/`blocked` |
| `created_at` | DATETIME(3) | N | | |

Append-only. UNIQUE `(session_id, seq)`.

### chat_citation (R29.3)

| 컬럼 | 타입 | NULL | 키 | 설명 |
|---|---|---|---|---|
| `id` | BIGINT UNSIGNED | N | PK AI | |
| `message_id` | CHAR(36) | N | FK, UK(message_id,display_order) | |
| `document_id` | CHAR(36) | N | | Cross_Service_Ref |
| `document_version` | INT | N | | 근거로 쓴 version |
| `display_order` | INT | N | | 메시지 내 유일 |
| `created_at` | DATETIME(3) | N | | |

assistant·passed 메시지만 인용 저장(R29.3). UNIQUE `(message_id, display_order)`.

### rag_inbox (R17.3·R17.7)

document_inbox와 동일 구조, `consumer_name`은 `Omoki_Service` 고정. PK `(event_id, consumer_name)`.

---

## 메시지 ↔ 테이블 매핑 (R13, R17, R18, R27, R28)

계약 상세(필드 타입·순서)는 범위 밖. 아래는 페이로드에 담기는 컬럼명만.

| 메시지 | 발행 테이블(Outbox) | 페이로드 컬럼(요약) | 수신 저장 테이블 | 멱등 키 | 버전 비교 |
|---|---|---|---|---|---|
| Learning_Log_Message | lms_outbox (`learning_log`) | 10개 필수 항목 + content_type, track_id (R14.13) | document.learning_log_copy | log_id | 역행 없음(append-only, log_id 중복 무시 R18.8) |
| Detail_Message | lms_outbox (`learning_detail`, **별도 SQS 큐**) | log_id, position_sec, prev_position_sec, playback_rate, (quiz_submit) question_id·selected_choice_index·is_correct (R15.8) | document.playback_copy, quiz_answer_detail_copy | log_id (+question_id) | log_id 중복 무시 |
| Review_Message | lms_outbox (`review`) | review_id, user_id, track_id, rating, text, update time, status, sentiment, score, model, analyzed_at, mention 전체 (R16.10) | document.review_copy, review_mention_copy | review_id | source_updated_at 역행 무시(R18.10·R18.11) |
| Reference_Message (learner) | lms_outbox (`reference`) | user_id, name, change time (R11.6) | document.learner_copy | user_id | source_updated_at |
| Reference_Message (guardian-consent) | lms_outbox (`reference`) | user_id, consent_flag, guardian_email, change time (R11.5) | document.guardian_consent_copy | user_id | source_updated_at |
| Reference_Message (catalog) | lms_outbox (`reference`) | 변경 엔티티·변경 유형 + 분석 필드만 (R12.13) | document.*_copy (catalog) | 엔티티 ID | source_updated_at (R18.10) |
| Reference_Message (aspect) | lms_outbox (`reference`) | aspect_key, label, is_active (R16.13) | document.aspect_copy | aspect_key | source_updated_at |
| document event | document_outbox | document_id, version, dept, kind, status, deletion flag (R28.1) | rag.index_state | document_id | last_received_version 이하 무시(R28.3) |
| report-requested | ailab_outbox | request_id, lab_run_id, scope, created_by, 보고서 데이터 (R27.1·R27.4) | document.document (lab_report) | request_id | request_id당 문서 1개(R27.6, source_request_id UNIQUE) |

- **큐 분리(R17.11·R17.12):** `message_type='learning_detail'`을 SNS 메시지 속성으로 발행 → 필터 정책이 Detail_Message를 별도 SQS 큐로. 수신 측은 다른 큐의 관련 메시지를 기다리지 않고 처리.
- **enrollment·completion은 메시지 없음(R13.5):** Document는 Learning_Log 사본으로 started/finished를 집계.

---

## 데이터 보존·삭제 규칙

| 대상 | 규칙 | 요구사항 |
|---|---|---|
| report_draft | `created_at` 기준 24시간 경과 시 삭제, 그 전에도 24h 초과분은 없는 것으로 취급 | R21.5 |
| report_draft | "문서로 만들기" 성공 시 같은 트랜잭션에서 삭제 | R20.1 |
| lab_run (이전 실행) | 사용자가 새 실행 시작 시 그 사용자의 이전 run·slot·load·response·metric·report_request 삭제(같은 트랜잭션). Document의 lab_report 문서와 보고서 데이터는 보존 | R26.6·R27.8 |
| document | soft delete(`deleted_at`·`deleted_by` 설정, 행 유지). 복구·영구 삭제 방식 `[설계 필요]` | R5.10 |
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

*For all* 같은 aggregate ID에 대한 버전·순서가 뒤섞인 이벤트 열에 대해, 저장된 사본·인덱스 상태는 수신한 이벤트 중 가장 높은 `aggregate_version`(또는 가장 최근 `source_updated_at`, 또는 가장 높은 Document version)의 값만 반영하며, 더 낮은 버전 이벤트는 저장값을 바꾸지 않는다.

**Validates: Requirements 17.10, 18.10, 18.11, 28.3**

### Property 7: 활성 CEO 최대 1명

*For all* 사용자 생성·역할 변경·활성 토글 연산 열에 대해, Identity_DB의 활성 CEO 수는 항상 1 이하다(`ceo_guard` 생성 컬럼 UNIQUE가 위반 연산을 거부).

**Validates: Requirements 2.5**

### Property 8: 사용자별 실행 1+1 제약

*For all* 한 사용자의 Lab_Run 생성·상태 전이 열에 대해, 그 사용자의 `ready` Lab_Run 수는 1 이하이고 그 외 상태 Lab_Run 수도 1 이하다(`ready_guard`·`active_guard` 생성 컬럼 UNIQUE가 보장).

**Validates: Requirements 26.5**

### Property 9: 설비 예약 비겹침

*For all* 받아들여진 Calendar_Event 집합에 대해, 같은 설비를 예약한 두 이벤트의 시간 범위는 겹치지 않는다(각 범위가 다른 범위가 끝나기 전에 시작할 때만 겹침, 끝나는 순간 시작은 비겹침).

**Validates: Requirements 10.7**

### Property 10: 진도·다음 콘텐츠 계산

*For all* Learner·Track의 수강·완료 기록 집합에 대해, 진도 퍼센트는 (완료 Content 수 ÷ Track_Content 제외 Content 수 × 100)을 반올림한 값(해당 Content가 없으면 0)과 같고, 다음 Content는 Section·Content 순서상 완료 기록이 없는 첫 Content(모두 완료면 Track의 첫 Content)와 같다.

**Validates: Requirements 13.8**

---

## Error Handling

- **제약 위반:** CHECK·UNIQUE·FK 위반은 트랜잭션 롤백으로 거부한다. 서비스는 어떤 규칙이 깨졌는지 알리는 오류를 반환하고 저장값을 바꾸지 않는다(R2.9, R12.12, R14.15, R15.9·15.10 등).
- **트랜잭셔널 쓰기(Outbox 패턴):** 업무 데이터와 Outbox 행은 같은 트랜잭션에 기록한다. 일부 쓰기 실패 시 전부 롤백한다(R11.7, R12.15, R14.12, R16.12, R17.2).
- **소비 실패:** Consumer는 처리 중 변경을 롤백하고 Inbox 행을 `failed`로 기록, 실패 수·마지막 오류 코드를 남겨 재전달 시 다시 처리한다(R17.6). 재시도·DLQ·간격은 `[설계 필요]`.
- **낙관적 잠금:** `version` 불일치는 버전 충돌 오류로 거부한다(R5.12, R6.11, R8.8, R10.11).
- **보고서 데이터 형식 불일치:** 알 수 없는 `report_data_version`이거나 형식이 맞지 않으면 제목·kind·상태·작성자만 반환하고 보고서 내용은 반환하지 않으며 행은 바꾸지 않는다(R20.11).

## Testing Strategy

- **속성 테스트:** 위 Property 1~10을 각각 단일 property-based 테스트로 구현한다. 대상 언어의 PBT 라이브러리를 쓰고(직접 구현 금지), 각 테스트는 최소 100회 반복한다. 태그 형식: `Feature: msa-db-schema, Property {번호}: {속성 텍스트}`. 집계·보고서 데이터·CSV·멱등·단조 갱신은 순수 로직 계층에서 생성 입력으로 검증하고, DB 제약(Property 7·8·9의 UNIQUE/CHECK)은 인메모리 또는 테스트 DB에서 위반 연산이 거부되는지 확인한다.
- **단위·예제 테스트:** 시드 멱등(R11.11), UTC 왕복(R1.6), CEO/실행/수강평 유일 제약의 경계(중복 삽입 거부), seek 전후 위치·score 규칙 같은 구체 케이스.
- **통합 테스트:** 스키마 간 권한 거부(R1.9), SNS 필터로 Detail_Message 큐 분리, Outbox→SNS→SQS→Inbox 흐름은 대표 예시 1~3건으로 검증한다(입력에 따라 거의 변하지 않으므로 PBT 대상 아님).

---

## 미결 사항 (스키마 타입·제약에 영향, 기본값 제시)

요구사항 문서의 `[설계 필요]` 중 컬럼 타입·제약에 영향을 주는 항목만 정리한다. 아래 값은 **이 설계의 기본값이며 변경 가능**(임의 확정 아님)이다.

| 항목 | 출처 | 이 설계의 기본값(변경 가능) |
|---|---|---|
| Collation | R1.7 | `utf8mb4_0900_ai_ci` |
| AILab 스키마 이름 | R1.1 | `ailab` |
| `contact_email` 최대 길이 | R4.1 | 254 |
| `learner.name` 최대 길이 | R11.1 | 100 |
| 세션 수명(만료) | R3.5 | 미정 — `expires_at` 컬럼만 둠, 값은 애플리케이션 |
| 비밀번호 최대 길이 | R3.7 | 해시만 저장하므로 스키마 영향 없음(`password_hash VARCHAR(255)`), 평문 길이 검증은 애플리케이션 |
| 문서 본문 최대 크기 | R5.2 | `body_text MEDIUMTEXT`(~16MB), 블록 JSON |
| 반려 사유·코멘트·개선 action 최대 길이 | R6.4·R7.1·R23.1 | 2000 / 4000 / 2000 |
| 참조자(cc) 최대 인원 | R5.3 | 제한 없음(테이블 행), 상한은 애플리케이션 |
| 문서 version 초기값 | R5.4 | 1 |
| 캘린더 name 길이·color 형식 | R10.1 | VARCHAR(100) / `#RRGGBB` |
| 수강평 text 최대 길이 | R16.1 | 2000 |
| 감정 점수 범위 | R16.3 | `DOUBLE`, 범위 제약 없음(애플리케이션) |
| RPS 상한 | R26.4 | 상한 CHECK 없음(≥1만), 상한은 애플리케이션 |
| per-response score 정의·범위 | R26.12 | `DOUBLE NULL`, 범위 제약 없음 |
| 지표 이름 집합 | R26.15 | 행 기반 일반화(고정 enum 아님) |
| report_request 생성 상태 값 이름 | R27.9 | `생성 대기`/`생성 완료`(문자열) |
| checklist item_key 형식 | R30.1 | `VARCHAR(100)`, 안정 키 규칙 미정 |
| playback 사본 저장 방식 | R18.6 | 별도 `playback_copy` 테이블(log_id 키) — Detail가 먼저 와도 저장 가능 |
| Watch_Bin 길이 | R19.4 | 30초 |
| chat_session/message title·text 최대 길이 | R29.1·29.2 | title 200, text MEDIUMTEXT |

애플리케이션 수준으로 넘긴 미결(재시도 횟수·간격, DLQ, 완강 정의, 학기 경계, 집계 갱신 주기, 이탈 끊김 기준 등)은 스키마 타입에 영향이 없어 여기서 기본값을 고정하지 않는다.
