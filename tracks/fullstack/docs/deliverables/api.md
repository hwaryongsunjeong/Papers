# API 명세서

직원 로그인부터 보고서 생성과 검토, 발송 결과 조회까지의 연동 기준이다. 공개 API와 내부 전용 API의 인증 및 포트를 구분한다.

## 1. API 개요

| 항목 | 내용 |
|---|---|
| 프로젝트 및 팀 | Papers · 풀스택팀 |
| 공개 Base URL | Identity http://localhost:4010 · Document http://localhost:4020 · LMS http://localhost:4030 |
| 내부 포트 | Identity 4011 · Document 4021 · LMS 4031 |
| 인증 | 직원용 pb_session 쿠키, 변경 요청에 허용 Origin 및 X-CSRF-Token. 미니 LMS와 내부 인증은 각 작업의 security 기준 |
| 명세서 | [Swagger UI 실행 방법](#swagger) · [공통 계약](#rules-current) |
| 문서 버전 | 2026.12.22 · Identity v2, Document v2, LMS v1 · OpenAPI 3.1 |

### 공통 응답 형식

성공 시 엔드포인트별 객체를 직접 반환한다. 빈 응답은 해당 HTTP 상태를 따른다. 아래는 Document 오류 예시이며 일부 입력 오류에는 field_errors가 추가된다.

~~~json
{"code":"PARENT_REPORT_REQUIRED","message":"확정된 학부모용 보고서만 발송할 수 있습니다.","trace_id":"demo-trace-001"}
~~~

## 2. API 목록

서비스와 메서드를 선택하거나 경로·기능·권한으로 검색한다. 행을 열면 요청 헤더와 파라미터, 본문, 응답 코드와 참조 스키마를 확인할 수 있다. 실제 호출은 실행하지 않는다.

<div id="operations"></div>

## 3. 주요 API 상세

### 3-1. 학부모 보고서 생성 요청

| 항목 | 내용 |
|---|---|
| Endpoint | POST /v2/reports/jobs |
| 설명 | 기간과 학습자 ID로 자동 생성 작업을 접수한다. 같은 요청의 재시도에는 같은 request_id를 쓴다. |
| 필요 권한 | 서비스팀 STAFF 또는 LEAD · 로그인, Origin, CSRF |
| 상태 조회 | GET /v2/reports/jobs/{id} · 요청 ID 사용 |

요청 예시

~~~json
{"request_id":"e6819b17-36ea-4e77-b285-40a6ef822217","kind":"lms_parent","period":"d7","user_id":"demo01"}
~~~

응답 예시 · HTTP 202

~~~json
{"request_id":"e6819b17-36ea-4e77-b285-40a6ef822217","kind":"lms_parent","status":"queued"}
~~~

### 3-2. 확정된 보고서 전달

| 항목 | 내용 |
|---|---|
| Endpoint | POST /v2/documents/{id}/parent-mails |
| 필요 권한 | 서비스팀 STAFF 또는 LEAD, 확정된 lms_parent, 유효한 동의와 발송 활성 설정 |
| 사전 조회 | GET /v2/documents/{id}/parent-mails/preview의 source_version과 reference_revision을 사용한다. |
| 결과 확인 | GET /v2/parent-mails/{id} 및 GET /v2/parent-mails/{id}/history · 메일 ID 사용 |

즉시 발송 요청 예시 · 예약하려면 scheduled_at에 밀리초를 포함한 UTC 시각을 추가한다.

~~~json
{"request_id":"266c6fca-4de7-4995-97ee-bb4a47c119f8","expected_version":3,"expected_recipient_revision":7}
~~~

응답 예시 · HTTP 202

~~~json
{
  "id":"88fef9d9-bdca-4343-bd51-4c1f233592ed",
  "document_id":"1a70421d-8340-4922-91ca-951bdd199078",
  "source_version":3,
  "learner_user_id":"demo01",
  "requested_by":{"id":"92f621be-1eac-41bf-a436-fc6cc0eb2850","name":"김담당"},
  "recipient_email_masked":"p***@example.invalid",
  "scheduled_at":null,
  "status":"queued",
  "version":1,
  "can_cancel":true,
  "created_at":"2026-12-22T06:00:00.000Z",
  "updated_at":"2026-12-22T06:00:00.000Z"
}
~~~

sent는 SES가 발송을 접수한 상태다. 실제 전달·반송·불만은 별도 delivery 필드로 확인한다. 주소가 변경되면 미리보기를 다시 받아 사용자가 재확인한다.

### 3-3. 업로드 AI 초안과 검토

POST /v2/documents/import/preview에 title, filename, content_base64를 보낸다. 원문과 근거를 대조한 뒤 POST /v2/documents로 저장한다. 미리보기만으로 문서가 생성되지 않는다. 일반 문서 수정에는 PATCH /v2/documents/{id}를 사용한다.

## 4. 보고서 상태 전이와 API

| 현재 상태 | 호출 API | 허용 역할 | 전환 후 | 거부 예 |
|---|---|---|---|---|
| 작성·반려 | POST /v2/documents/{id}/request-review | 같은 부서 직원·팀장 | review | 403 / 409 |
| 검토 | POST /v2/documents/{id}/approve | 같은 부서 팀장 | confirmed | 403 / 409 |
| 검토 | POST /v2/documents/{id}/reject | 같은 부서 팀장 | rejected | 사유 누락 400 |
| 미확정 또는 다른 종류 | POST /v2/documents/{id}/parent-mails | 서비스팀 | 전환 없음 | 422 PARENT_REPORT_REQUIRED |
| 확정된 학부모 보고서 | POST /v2/documents/{id}/parent-mails | 서비스팀 | 문서 유지, queued / scheduled | 409 / 422 / 503 |
| 발송 대기 | POST /v2/parent-mails/{id}/cancel | 요청자·서비스팀 팀장 | cancelled | 409 MAIL_NOT_CANCELLABLE |

검토 요청과 승인에는 현재 version을 보낸다. 반려할 때는 reason도 함께 보낸다. 발송 취소에는 expected_version을 보낸다.

## 5. 오류 코드

| 코드 | 의미 | 발생 상황 | 클라이언트 처리 |
|---|---|---|---|
| 400 | 입력 오류 | 필수값·형식 오류 | 필드와 요청 내용 수정 |
| 401 | 인증 실패 | 세션 만료 | 다시 로그인 |
| 403 | 접근 거절 | 부서·역할·CSRF 오류 | 권한과 요청 출처 확인 |
| 404 | 조회 불가 | 삭제·비공개 대상 | 목록 갱신 |
| 409 | 충돌 | 버전·수신자 변경, 중복 접수 | 현재 상태 재조회 |
| 422 | 업무 조건 위반 | 미확정 보고서 발송 등 | 대상과 검토 결과 확인 |
| 429 | 호출 제한 | 동시 처리 또는 요청량 초과 | 대기 후 재시도 |
| 503 | 서비스 사용 불가 | 모델·집계·인증 서비스 장애 | 상태 확인 후 재시도 |
| 504 | 모델 시간 초과 | AI 미리보기 응답 지연 | 재시도 또는 원문 저장 |

## 6. 변경 이력

| 버전 | 일자 | 변경 내용 | 영향 과정 |
|---|---|---|---|
| Document v2 · #298 | 2026-12-22 | 업로드 자료의 AI 미리보기 | 풀스택·인프라·보안 |
| Document v2 · #301 | 2026-12-22 | 인용 검증, 부분 성공과 근거 누락 | 풀스택·보안 |
| Identity·Document v2 · #303 | 2026-12-22 | 계정 삭제, 퇴사자 이름 동기화 | 풀스택·보안·인프라 |

이전 논의와 계약 변경은 [제공 원본의 변경 기록](#source-changes)에서 확인할 수 있다. 계약 변경 시 OpenAPI와 영향받는 연동 문서를 함께 갱신한다.
