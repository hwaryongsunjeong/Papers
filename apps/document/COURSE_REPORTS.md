# 강좌 분석 보고서 초안·확정 API

현재 웹은 [서비스팀 자동 생성 경로](LEARNING_REPORTS.md)를 사용한다. 생성 버튼으로 `POST /v2/reports/jobs`에 접수하면 Document가 검토 문서를 만든다. 수동 초안 작업의 `confirmed`는 초안 소비 완료를 뜻하며 실제 승인 상태는 문서에서 확인한다. 아래 수동 초안 API는 별도 경로다. 두 경로는 같은 모델 잠금을 사용한다.

## 수동 초안 흐름과 계약

기획서 v8와 `contracts/specs/document.md`의 PUT 초안·POST 확정 경로를 구현한다. 공유 Zod는 `packages/schemas/src/document/v2/course-reports.ts`다. 현재 일반 문서 API의 `{kind,version,data}` report_data 봉투를 유지하며 상세 payload에는 서버 강좌 분석 스냅샷·근거·제안·개선 기록을 저장한다. 기존 프리뷰 전용 camelCase 스키마를 운영 계약으로 사용하지 않는다.

- `PUT /v2/course-report-drafts`: `{track_id,period}`. 새 작업 또는 처리 중인 동일 요청은 202와 `{job_id,status}`를 반환한다. 기존 완성 초안은 200과 종전 초안 응답을 반환한다.
- `GET /v2/course-report-drafts/:id`는 본인의 작업만 조회한다. `queued` 또는 `running`이면 웹이 2초 후 다시 조회한다. `ready`에는 `draft`, `failed`에는 `error_code`, `confirmed`에는 `document_id`가 있다. 작업 ID가 곧 초안 ID다. 아직 준비되지 않은 작업을 확정하면 409 DRAFT_NOT_READY다.
- `POST /v2/course-report-drafts/:draft_id/document`: 본문 필요 없음. 신규 201, 재시도 200이며 기존 공유 Document 응답. `lms_course`, service, review, editable=false로 저장한다.
- 모든 요청은 활성 서비스팀 STAFF/LEAD의 Identity 세션이 필요하고 쓰기는 Origin과 CSRF를 확인한다. 타인 초안 확정은 역할이 팀장이어도 404다. ADMIN은 생성할 수 없고 만들어진 확정 문서는 기존 조회 권한으로 본다.
- 클라이언트가 수치·본문·승인 상태를 전달할 수 없다. 확인 창에서 본 report_data와 본문을 그대로 복사한다. 확정 시 현재 집계로 다시 계산하거나 모델을 다시 호출하지 않는다.

같은 사용자·강좌·기간·집계 generation/갱신 시각은 초안을 재사용한다. 기간 내 개선 기록도 최초 미리보기 시 고정한다. 개선 기록만 바뀌어도 기존 미리보기는 바꾸지 않으며 새 집계/만료 후 새 초안에 반영된다. 기간 끝 날짜 제외 기준은 강좌 집계의 KST 반개구간과 같다. 최초 확정 후 다시 열면 새 초안을 만들 수 있으나 같은 draft_id에서는 문서를 한 번만 만든다.

## 문장 생성과 대체

`DOCUMENT_REPORT_GENERATOR_URL`은 게이트웨이의 OpenAI 호환 chat completions 전체 URL, `DOCUMENT_REPORT_GENERATOR_TOKEN`은 런타임 Bearer 토큰이다. 가상 모델은 기본 `document-report`이며 `DOCUMENT_REPORT_GENERATOR_MODEL`로 설정한다. 운영 Gateway의 기존 Qwen3-14B-FP8 라우팅을 재사용한다. 최대 30초, JSON schema 출력, thinking 비활성, 일시 장애 시 큐에서 한 번 재시도한다. URL 예시는 `http://llm-gateway.ailab.svc.cluster.local:4000/v1/chat/completions`이며 토큰은 런타임 Secret으로만 전달한다.

숫자와 근거 문장은 서버가 만든다. 생성기에 전달하는 것은 완강·퀴즈·후기·커버리지의 근거 ID와 숫자 문장뿐이다. 학습자 ID·보호자 주소·개별 답안·후기 원문·개선 기록은 전송하지 않는다. 모델은 알려진 근거 ID에 연결된 원인 가설/검토 제안만 응답한다. 중복/없는 근거, 추가 수치 필드, 숫자/HTML/URL이 들어간 문장, 과대/잘못된 응답은 대체한다. 응답 스트림은 64KiB로 제한한다.

설정 없음·시간 초과·연결/HTTP 오류·스키마 오류 모두 확정된 대체 정책에 따라 `report_data.data.text_source='template'`, `generator_model=null`로 기록한다. 정상 모델 응답은 text_source=model이다. 모델의 문장은 항상 **원인 가설(미확정)**과 **검토 제안**으로 표시하며 인과관계나 효과를 검증했다고 주장하지 않는다. 문자열/ID 검사는 의미적 정확성 보장이 아니다. 운영 모델 품질 평가는 별도다.

## 동시성·만료·저장

020은 초안 본문 테이블과 영속 receipt를 분리하고 document.source_course_draft_id에 고유 키를 추가한다. 001/002/014/019와 기존 일반 문서 구성이 선행 조건이다.

024는 `document_course_report_job`을 추가한다. Document v2 API 프로세스에서 HTTP 요청과 별도로 워커가 실행된다. 12건의 활성 작업 한도를 넘는 새 요청은 429 REPORT_QUEUE_FULL, 접수 잠금 2초 초과는 503 DRAFT_BUSY다. 대기 중인 동일 요청은 한도에 도달해도 재사용한다. 전역 모델 호출은 한 번에 하나다. [작업 복구·재시도·배포 순서](../../tracks/fullstack/docs/adr/ADR-20261218-course-report-queue.md)를 따른다.

확정은 receipt를 잠근 뒤 문서·확정 이력·document.document.changed Outbox·receipt 연결·초안 본문 삭제를 원자적으로 처리한다. 동시에 확정해도 1문서/1이력/1Outbox다. 완료 receipt는 24시간 뒤에도 같은 문서를 반환한다. 문서가 삭제됐으면 409 REPORT_DELETED이며 재생성하지 않는다.

초안은 DB 시각으로 24시간 만료된다. 만료 후 확정은 410 DRAFT_EXPIRED, 타인/알 수 없는 ID는 404 DRAFT_NOT_FOUND. 본문은 아래 정리 프로세스가 최대 100건씩 삭제한다. 소유권·만료 응답·중복 방지에 필요한 최소 receipt는 남긴다(본문·집계·모델 문장 없음). 이 receipt의 장기 보존/정리 정책은 후속 운영 결정이다.

```sh
pnpm --filter @papers/document cleanup:course-drafts
pnpm --filter @papers/document start:course-draft-cleanup
```

watch 기본 1분 간격, 만료 판정은 요청 시 정확히 24시간이며 물리 본문 삭제는 다음 정리 주기에 수행된다. 정리와 확정은 receipt→본문 잠금 순서로 경합한다. 미리보기 데이터는 600KB, 개선 기록은 1,000건 제한이며 접수 시 초과하면 422 REPORT_TOO_LARGE로 거절한다. 생성 결과가 한도를 넘으면 작업이 REPORT_TOO_LARGE로 실패한다.

[PDF와 CSV](EXPORTS_API.md)는 확정한 본문과 구조화된 집계를 사용한다. 새 초안 본문에는 같은 분류·난이도 전체의 완강률(자기 강좌 포함), 오답으로 선택한 보기와 횟수, 별점 분포가 포함된다.

## 검증

schemas/server/Document 빌드 후 `COURSE_ANALYTICS_TEST_DB=1 node apps/document/scripts/check-course-analytics.mjs`를 실행하면 강좌 분석 검증에 이어 `check-course-reports.mjs`를 수행한다. 무작위 격리 테이블만 생성·삭제하며 운영 데이터·migration 이력은 변경하지 않는다. Nest HTTP/실제 MySQL을 사용하고 Identity는 로컬 HTTP 대역이다. 문장 생성기는 단위 테스트에서 로컬 게이트웨이 대역으로 정상·형식 오류·허위 숫자·알 수 없는 근거·장애를 검사한다. 실제 GPU 모델을 호출하지 않는다.

### 2026-12-17 검증 결과

공유 스키마 84개·Document 72개 테스트, 타입·린트·빌드·변경 파일 포맷을 통과했다. 실제 RDS 격리 테이블에서 020 적용, Nest HTTP의 권한/Origin/CSRF, 초안 재사용과 소유권, Outbox 실패 롤백, 동시 확정(201/200) 시 단일 문서·이력·이벤트, 집계 변경 후 스냅샷 불변, 만료/정리/만료 후 완료 receipt 재조회, 새 집계 초안 교체, 삭제된 문서의 재시도 차단을 확인했다. 테스트 테이블은 삭제했다. 격리 SQL 치환은 실제 CREATE TABLE 목록만 사용하며 열 이름(document_id 등)을 바꾸지 않는다. Identity와 생성기는 대역이며 실제 게이트웨이/운영 020 적용/배포는 수행하지 않았다.

## Qwen 연결과 화면

`qwen-course-v3`는 표본 없는 지표를 모델에 보내지 않는다. 응답은 전달된 근거마다 정확히 한 쌍의 가설과 제안을 포함해야 한다. 요청과 응답 모두 각 문장에 220자 제한을 적용한다. 누락·중복 또는 검증 실패 시 전체를 템플릿으로 대체한다. 기존 확정 문서를 다시 생성하지 않는다.

근거 문장에 표본 단위와 건수를 표시한다. 표본이 없으면 판단 불가, 1~9건은 표본 부족으로 표시한다. 10건 이상이어도 인과관계에 대한 확률이나 높은 확신도를 임의로 부여하지 않는다. 퀴즈 표본은 재응시를 포함한 응시 횟수다.
