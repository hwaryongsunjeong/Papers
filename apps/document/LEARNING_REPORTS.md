# 학습 정형 보고서 생성

## 구현 범위

v2에는 정형 문서 kind/report_data 저장·조회·편집 차단만 있었으며 서버 생성 경로는 없었다. 이번 변경은 `lms_summary`·`lms_parent` 생성과 고정 본문 렌더링을 제공한다. UI 생성 버튼 연결, PDF/CSV, 이메일 발송은 별도다. 문서 메타데이터의 한 줄 요약 필드는 추가하지 않는다.

- `lms_course`: 후속으로 [강좌 분석 집계·조회](COURSE_ANALYTICS.md)와 [초안 재사용·24시간 정리·확정 API](COURSE_REPORTS.md)를 구현했다. 실제 생성기 게이트웨이·운영 마이그레이션/배포·프론트 연결은 별도이며 미설정/실패 시 template 출처를 기록한다.
- `lab_report`: 기존 웹의 모의 결과 보고서와 kind/저장 형식은 있지만 실제 AI Lab 평가 결과 수신·검증·생성 경로가 남아 있다. 신뢰할 수 없는 브라우저 수치를 받아 확정 문서로 저장하는 API는 만들지 않는다.
- 오목이 metadata/by-titles는 사용자 지시에 따라 오목이 담당자 작업이며 이번 범위에 포함하지 않는다.

## API

`POST /v2/reports/learning` (웹 프록시 `/api/document/v2/reports/learning`)

Identity 세션 쿠키, 허용된 Origin, `x-csrf-token` 필수. 활성 서비스팀 STAFF/LEAD만 생성한다. ADMIN은 생성할 수 없으며 생성된 확정 문서는 기존 문서 API로 조회한다.

```json
{
  "request_id": "6a03f131-4ee7-4a94-bcc9-89879e900a43",
  "kind": "lms_parent",
  "period": "d7",
  "user_id": "u1"
}
```

- `kind`: `lms_summary` 또는 `lms_parent`.
- `period`: `d7`/`d30`(기본)/`term`. 기존 집계 기간과 같은 KST 반개구간. term은 명시적 설정/집계 필요.
- `user_id`: 통합본은 선택 필터, 학부모용은 필수 LMS 학습자 ID.
- `request_id`: 클라이언트가 생성한 UUID. 네트워크 실패 재시도 시 유지한다. 다른 보고서를 새로 만들 때 새 UUID를 사용한다.
- 브라우저가 지표·본문·승인 상태를 보낼 수 없다.

201 응답(재시도도 동일 응답):

```json
{
  "document_id": "f307929e-644b-4d08-9f91-03bf585365eb",
  "kind": "lms_parent",
  "status": "confirmed",
  "version": 1
}
```

`GET /v2/documents/:id`로 본문과 구조화된 `report_data`를 조회하고 기존 문서 목록에서 `kind`/`confirmed`로 찾는다. 상세의 `editable=false`, `actions=[]`이며 PATCH/검토 요청으로 수정할 수 없다. 본문, 생성 시점 데이터, 확정 이력, `document.document.changed` Outbox 기록을 같은 트랜잭션으로 저장한다. Outbox 외부 전송은 기존 publisher 운영에 따른다.

## 데이터와 동시성

- 문서에는 집계 기간·갱신 시각·생성 시각과 당시 수치를 고정 저장한다. 이후 재집계/기준 정보 변경이 기존 보고서를 바꾸지 않는다.
- 학부모용은 선택한 한 명의 진도·기간 내 퀴즈 제출별 점수·평균과 수치 기반 설명을 제공한다. 재응시도 각각 포함하며 점수 없음(null)과 0점을 구분한다. AI 평가/요약 모델을 호출하지 않는다.
- 퀴즈 목록은 집계 워커가 같은 트랜잭션에 저장한 `document_learning_quiz_rollup`에서 읽는다. 새로 도착한 원본 로그를 이미 발행된 집계와 섞지 않는다.
- 생성은 repeatable-read로 한 집계 세대를 읽는다. `(actor_user_id,request_id)` 고유 키 잠금으로 동시 중복 생성을 막는다. 같은 키에 다른 필터/종류는 409, 삭제된 문서의 재시도도 409. 실패한 생성은 요청 키까지 롤백되어 재시도 가능하다.
- 보호자 이메일·동의·원본 log_id/device_os/batch_id를 저장하지 않는다. 동의가 없어도 문서는 생성 가능하며 이 API는 발송하지 않는다. 향후 발송 직전에 LMS의 최신 동의를 별도 확인해야 한다.
- 진행률·완강·강좌 코호트 정의와 현재 기준 정보의 역사 복원 한계는 [학습로그 ADR](../../tracks/fullstack/docs/adr/ADR-20261216-learning-dashboard.md)을 따른다.

주요 오류:

| 상태    | 코드                                                      | 의미                                       |
| ------- | --------------------------------------------------------- | ------------------------------------------ |
| 400     | INVALID_INPUT                                             | 계약 위반, 학부모용 학습자 누락            |
| 400     | TERM_NOT_AVAILABLE                                        | 학기 집계 미설정/미생성                    |
| 401/403 | 인증/권한/CSRF 코드                                       | 로그인·역할·부서·요청 출처 확인 실패       |
| 409     | NO_LEARNING_DATA                                          | 선택 범위에 로그 없음(없는 학습자도 동일)  |
| 409     | IDEMPOTENCY_CONFLICT / REPORT_DELETED                     | 재시도 키 충돌/생성 문서 삭제              |
| 422     | REPORT_TOO_LARGE                                          | 출력 크기/본문 복잡도 초과, 범위 축소 필요 |
| 503     | LEARNING_AGGREGATE_NOT_READY / REPORT_AGGREGATE_NOT_READY | 집계 준비 필요                             |
| 503     | IDENTITY_UNAVAILABLE                                      | 현재 권한 확인 실패                        |

## 배포 순서·검증

2026-12-16 공용 RDS에 010·011을 적용하고 실제 MySQL/HTTP 격리 검증을 완료했다. 운영 최초 집계·API/워커 배포는 아직 실행하지 않았다.

1. 선행 010 및 011 마이그레이션 적용. 011은 퀴즈 스냅샷·중복 요청 테이블과 report_ready 기본 false를 추가한다.
2. 새 집계 워커 코드로 `aggregate:learning`을 명시적으로 실행한다. 당일 집계가 있으면 watch 모드가 재집계를 건너뛸 수 있으므로 최초 강제 실행이 필요하다.
3. 새 API와 집계 워커 배포. 운영 계정에 새 테이블 최소 권한 부여. UI는 공유 요청/응답 계약으로 별도 연결한다.

공유 스키마·Document 빌드 후 DB 환경을 안전하게 주입해 `node apps/document/scripts/check-learning-dashboard.mjs` 실행. 이 스크립트는 랜덤 접두어 격리 테이블만 생성·사용·삭제하며 실제 DB SQL/HTTP를 검증한다. Identity HTTP 응답은 테스트 대역이다. 원본 서비스 테이블·마이그레이션 이력·실제 사용자 데이터는 수정하지 않는다.
