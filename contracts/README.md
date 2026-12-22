# 서비스 계약

Papers v8의 사용자용 API, 서비스 간 내부 API, 서비스 간 이벤트를 정하는 곳이다. 상태는 모두 `[설계 필요]` 초안이며 팀장 승인을 받아야 확정된다.

[공개·내부 API별 OpenAPI 3.1과 로컬 Swagger UI](openapi/README.md)

## 2026-12-18 구현 대조

Identity·LMS·Document와 이벤트 명세의 경로 및 메시지 형식을 구현에 맞췄다. LMS 내부 조회의 쿼리와 응답은 [복구 스키마](../packages/schemas/src/lms/v1/recovery.ts)를 공유한다. 바둑이는 웹 목 응답으로만 동작한다. 공통 계약의 팀 승인 상태는 기존과 같다.

## 작업 순서

**화면 → 명세 → DB 스키마.** (2026-12-14 팀 결정)

1. 명세는 Papers 웹·미니 LMS **화면**을 보고 쓴다. 화면에 없는 기능은 넣지 않는다. 화면이 아직 없으면 각 명세의 "정할 것"에 남긴다.
2. DB 스키마는 이 **명세를 기준으로** 다시 쓴다. 지금의 [DB 스키마 초안](../docs/product/db-schema-v8.md)(#79)은 참고만 한다. 명세와 다르면 명세가 맞다.
3. 기획서 v8·SPEC·[인프라 아키텍처](../tracks/infra/docs/architecture-v8.md)의 `[확정]` 결정은 화면보다 앞선다.

## 읽는 순서

| 순서 | 문서 | 무엇을 정하나 |
|---|---|---|
| 1 | [공통 규칙](common-rules.md) | 이름, 경로·버전, 인증, 응답·오류 모양, 목록, 동시 수정·중복 요청, 이벤트 봉투와 전달 규칙 |
| 2 | [Identity](specs/identity.md) | 직원 로그인·세션, 부서·역할, 관리자의 계정 관리, 프로필·알림 설정 |
| 3 | [LMS](specs/lms.md) | 미니 LMS 학습자·강좌(섹션·콘텐츠)·학습 기록·퀴즈·수강평·동의, 완강 기준 |
| 4 | [Document](specs/document.md) | 문서·칸반·댓글·라이브러리·알림·캘린더, LMS 사본 대시보드, 정형 보고서, 내보내기·학부모 메일 |
| 5 | [AI Lab](specs/ailab.md) | 바둑이 후보 모델 A·B·C 비교 실행, 결과 지표, 보고서 요청 |
| 6 | [오목이](specs/omoki.md) | 사내 문서 검색·답변(대화는 저장하지 않음), 색인 갱신 |
| 7 | [이벤트](specs/events.md) | 서비스 사이 메시지 8종의 payload와 처리 규칙 |

## 서비스 지도

| 서비스 | 코드 · DB 스키마 | 원본으로 가진 것 | 사용자 API | 내부 API(다른 서비스용) | 보내는 이벤트 | 받는 이벤트 |
|---|---|---|---|---|---|---|
| Identity | `apps/identity` · `identity` | 직원 계정, 세션, 부서, 프로필·알림 설정 | `/v2/auth/*`, `/v2/me/*`, `/v2/users` | 직원 이름·부서·알림 설정 조회 | 없음 | 없음 |
| LMS | `apps/lms_api` · `lms` | 데모 학습자, 강좌 구조, 학습 로그, 수강평·감정 분석, 보호자 이메일·동의 | `/v1/tracks`, `/v1/learners/{user_id}/*` | 발송 직전 동의 확인, 기준 정보·로그 다시 받기 | `lms.*` 4종 | 없음 |
| Document | `apps/document` + `doc_export` 워커 · `document` | 문서·상태 이력·댓글, 라이브러리, 알림, 캘린더, LMS 사본과 집계, 정형 보고서, AI Lab 보고서 생성 상태, 내보내기·메일 이력 | `/v2/documents`, `/v2/dashboards/*`, `/v2/reports/*` 등 | 오목이 색인 본문·권한 확인, AI Lab 보고서 생성 상태 | `document.document.changed`, `document.export.requested`, `document.parent_mail.*` 3종 | `lms.*` 4종, `ailab.report.requested` |
| AI Lab | `apps/ailab` · `ailab` | 사용자별 최근 실행 1건, 슬롯별 응답·지표, 보고서 요청 | `/v1/models`, `/v1/datasets`, `/v1/runs` | 없음(Document의 보고서 상태 API를 부름) | `ailab.report.requested` | 없음 |
| 오목이 | `apps/omoki` · `rag` + Qdrant | 색인 상태(대화는 저장하지 않음) | `/v1/chat/messages` | 없음 | 없음 | `document.document.changed` |

- 화면: `apps/papers_web`(직원용 Papers)는 Identity·Document·AI Lab·오목이를, `apps/lms_web`(미니 LMS)은 LMS만 부른다.
- 서비스끼리 DB를 직접 읽거나 JOIN하거나 외래 키로 잇지 않는다. 필요한 데이터는 내부 API로 묻거나 이벤트로 사본을 받는다. `[확정]`
- 이벤트는 Outbox → SNS → SQS로 보내고, 실패하면 DLQ로 간다(공통 규칙 10장).

## 명세의 표시

| 표시 | 뜻 |
|---|---|
| `기존` | 지금 코드(서버 또는 화면)가 이미 이렇게 동작한다 |
| `기획` | 기획서·SPEC·인프라 문서에 적혀 있다 |
| `확정` | 기획서·SPEC·인프라 문서의 `[확정]` 또는 팀 결정(날짜를 함께 적음) |
| `제안` | 명세가 처음 내는 안. 합의 때 확인한다 |
| `[설계 필요]` | 다른 담당과 정해야 해서 비워 둔다 |

각 장의 **이유** 상자는 왜 그렇게 정했는지를 적는다. 바꾸고 싶으면 이유부터 확인한다.

## 구현자·AI에게 전달할 때

1. 이 README → 공통 규칙 → 담당 서비스 → 연결된 이벤트 순서로 읽는다. 데이터 사전은 이름을 찾는 색인이며 충돌 시 서비스 명세를 확인한다.
2. `기존`은 구현 현황이고 `제안`은 승인된 요구사항이 아니다. `[설계 필요]`의 값·권한·실패 정책을 임의로 확정하거나 스키마 제약으로 고정하지 않는다.
3. API 경로·필드·오류·권한, 이벤트 생산자·소비자·중복 키를 함께 확인한다. 화면만 완성되어 있어도 해당 API가 구현됐다고 가정하지 않는다.
4. 스키마 작성 전 공통 규칙 15장의 차이 목록을 반영하고, 서비스별 원본·사본 소유권을 유지한다. 이 문서의 초안을 기존 DB에 자동 적용하지 않는다.
5. 미정 사항은 각 명세의 "정할 것"에 담당과 함께 남긴다. 검토 페이지는 읽기용 전달본이며 저장소 Markdown이 원문이다.

## OUTDATED — 기존 OpenAPI 계약

`openapi/identity.v1.json`과 `openapi/document.v1.json`은 전환 전 회사·스페이스 기반 구현이다. v8의 기준이 아니며, 지금 돌아가는 옛 구현을 확인할 때만 본다. v8 명세가 합의되면 `openapi/*.v2.yaml`과 `events/*.schema.json`으로 옮긴다(공통 규칙 1장).

계약 변경은 `contracts` 트랙 브랜치·PR과 팀장 승인을 거친다([BOUNDARIES](../docs/BOUNDARIES.md)).
