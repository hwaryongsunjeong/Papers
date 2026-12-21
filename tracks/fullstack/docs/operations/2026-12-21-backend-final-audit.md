# Papers 백엔드 계약 및 시연 점검

2026-12-21 KST · main `b9e0ce9` · [#281](https://github.com/hwaryongsunjeong/Papers/pull/281) 머지 후

## 판정과 한계

Identity·LMS·Document의 v8 계약표 106개에서 구현 경로 누락은 발견되지 않았다. 이벤트 표의 10종은 송신·수신 구현을 대조했다. 이번 검증은 계약 초안의 최종 승인이나 모든 쓰기 조합의 실환경 검사를 의미하지 않는다.

- 각 명세의 첫 표에서 묶어 쓴 HTTP 메서드와 축약 경로를 펼쳤다. 경로 변수 이름을 정규화하고 Nest 컨트롤러 및 Identity 내부 HTTP 리스너와 대조했다. 레거시 v1 Identity·Document와 상태 확인 경로는 제외했다.
- 비로그인으로 Identity·Document 공개 GET 36개를 호출했다. 초기 9개는 잘못된 매개변수로 400을 반환해 유효한 입력으로 다시 검사했다. 최종 36개 모두 401이었다. LMS 공개 GET 10개는 LMS 웹의 catalog 경로에서 모두 200이었고 각 응답이 공유 Zod 스키마를 통과했다.
- 인증 후 사용자별 동작, 쓰기·취소·재전송, 모델 재평가, 브라우저 렌더링은 이번 운영 점검에서 실행하지 않았다. 내부 경로는 코드 대조에 포함했다.
- 단위 테스트 총 275건이 통과했다. 공유 스키마 89건, Identity 39건, LMS 25건, Document 122건이다. LMS는 main의 소스를 임시 추출해 Document에 설치된 공통 의존성을 사용했다.

## 계약 문서 보완 후 재대조

[계약 PR #282](https://github.com/hwaryongsunjeong/Papers/pull/282)에서 Document 계약표에 오목이 내부 리스너의 `POST /document/access/check-many`와 `POST /document/content/by-titles`를 추가했다. 수강평 변경 이벤트의 `aspect_key` 예시를 ABSA v3의 13개 항목으로 갱신했다. 런타임 동작과 공유 Zod는 그대로다.

| 서비스 | 최초 계약표 | #282 계약표 | 구현 경로 일치 |
|---|---:|---:|---:|
| Identity | 14 | 14 | 14 |
| LMS | 17 | 17 | 17 |
| Document | 75 | 77 | 77 |
| 합계 | 106 | 108 | 108 |

추가된 2개는 기존에 구현된 내부 경로다. 재대조는 계약표의 HTTP 메서드와 경로를 대상으로 했으며 아래 운영 관측값은 최초 점검 시점 기준이다.

## 이벤트와 운영 상태

발행기의 조립 규칙으로 운영 Outbox 봉투를 읽기 전용으로 재구성하고 운영 이미지의 Zod로 검사했다. 2,774건 모두 통과했고 미발행·차단이 없었다. 메시지를 재발행하지 않았다.

| 종류 | 검증 근거 |
|---|---|
| lms.learning_log.recorded | 1,234건 |
| lms.learning_detail.recorded | 1,116건 |
| lms.review.changed | 104건 |
| lms.reference.updated | 244건 |
| document.document.changed | 63건 |
| document.export.requested | 9건 |
| document.parent_mail.requested | 2건 |
| document.parent_mail.dispatch | 2건 |
| document.parent_mail.cancelled | 공유 스키마와 취소 테스트 |
| ailab.report.requested | AI LAB 발행 코드와 Document 수신 테스트 |

- 계약상 SNS 구독 7개의 raw 전송 및 LMS 기본·상세 필터를 확인했다. 업무 큐 6개 모두 조회 시점의 대기·처리 중·지연 추정치가 0이었다. 메일 DLQ 7건은 기존 14일 자동 만료 정책을 유지했다. SES는 샌드박스, 일반 메일 접수는 비활성이다.
- Argo CD 앱 5개가 Synced/Healthy였다. papers와 lms의 Pod 22개는 waypoint 2개 포함 모두 Ready이고 재시작 0회였다. ABSA·보고서 수집 대상 2개가 up이고 경보 7개가 inactive/ok였다.
- Identity 005, LMS 008, Document 025까지 적용됐다. 자동 보고서 6건은 confirmed, 강좌 보고서 작업 큐는 비어 있었다. 메일 2건은 delivered였다.

## 시연 데이터

- 시연 두 그룹의 LMS와 Document를 강좌별 건수 및 ID 기반 집계 체크값으로 대조했다. 로그 1,221건, 수강평 48건이 일치했다. Document 상세는 1,109건이다. 전체 LMS 수강평 50건 모두 분석 완료였다.
- demo-data-1221의 d7·d30 집계 모두 학습자 28명, 완강 18명(64.29%), 평균 퀴즈 74.11점, 상세 171/171, 수강평 28건(긍정 13·중립 2·부정 13), 분석 항목 13개다. 12월 20일 활동은 전날까지 집계하는 기준으로 12월 28일부터 d7, 2027년 1월 20일부터 d30에서 제외될 예정이다.
- js-basic은 현재 수강평 15건 중 12월 21일 작성분 1건이 집계 마감 뒤에 있다. d30은 14건, d7은 6건이다. d30 완강자는 0명이다. 완강 지표를 보여줄 때는 demo-data-1221을 권한다.

## #282 기준 API 대조 목록

| 서비스 | 메서드 | 정규화 경로 (밑줄은 경로 변수) | 구현 파일 |
|---|---|---|---|
| identity | GET | `/internal/v2/users` | `apps/identity/src/modules/auth/internal-dev.ts` |
| identity | GET | `/v2/auth/me` | `apps/identity/src/modules/auth/auth.controller.ts` |
| identity | GET | `/v2/departments` | `apps/identity/src/modules/auth/users.controller.ts` |
| identity | GET | `/v2/me/notification-preferences` | `apps/identity/src/modules/auth/preferences.controller.ts` |
| identity | GET | `/v2/me/profile` | `apps/identity/src/modules/auth/profile.controller.ts` |
| identity | GET | `/v2/users` | `apps/identity/src/modules/auth/users.controller.ts` |
| identity | PATCH | `/v2/me/profile` | `apps/identity/src/modules/auth/profile.controller.ts` |
| identity | PATCH | `/v2/users/_` | `apps/identity/src/modules/auth/users.controller.ts` |
| identity | POST | `/v2/auth/login` | `apps/identity/src/modules/auth/auth.controller.ts` |
| identity | POST | `/v2/auth/logout` | `apps/identity/src/modules/auth/auth.controller.ts` |
| identity | POST | `/v2/auth/password` | `apps/identity/src/modules/auth/auth.controller.ts` |
| identity | POST | `/v2/users` | `apps/identity/src/modules/auth/users.controller.ts` |
| identity | POST | `/v2/users/_/password-reset` | `apps/identity/src/modules/auth/users.controller.ts` |
| identity | PUT | `/v2/me/notification-preferences` | `apps/identity/src/modules/auth/preferences.controller.ts` |
| lms | GET | `/internal/v1/learners/_/consent` | `apps/lms_api/src/internal-main.ts` |
| lms | GET | `/internal/v1/learning-logs` | `apps/lms_api/src/internal-main.ts` |
| lms | GET | `/internal/v1/reference` | `apps/lms_api/src/internal-main.ts` |
| lms | GET | `/v1/categories` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/contents/_` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/learners` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/learners/_` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/learners/_/contents/_/progress` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/learners/_/enrollments` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/learners/_/reviews/_` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/tracks` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/tracks/_` | `apps/lms_api/src/main.ts` |
| lms | GET | `/v1/tracks/_/reviews` | `apps/lms_api/src/main.ts` |
| lms | POST | `/v1/learners/_/consent` | `apps/lms_api/src/main.ts` |
| lms | POST | `/v1/learners/_/events` | `apps/lms_api/src/main.ts` |
| lms | POST | `/v1/learners/_/quiz-submissions` | `apps/lms_api/src/main.ts` |
| lms | PUT | `/v1/learners/_/reviews/_` | `apps/lms_api/src/main.ts` |
| document | DELETE | `/v2/calendar-events/_` | `apps/document/src/calendar/controller.ts` |
| document | DELETE | `/v2/calendars/_` | `apps/document/src/calendar/controller.ts` |
| document | DELETE | `/v2/comments/_` | `apps/document/src/v2/module.ts` |
| document | DELETE | `/v2/documents/_` | `apps/document/src/v2/module.ts` |
| document | DELETE | `/v2/documents/_/star` | `apps/document/src/v2/module.ts` |
| document | DELETE | `/v2/learning/courses/_/improvements/_` | `apps/document/src/improvements/controller.ts` |
| document | DELETE | `/v2/library-items/_` | `apps/document/src/v2/module.ts` |
| document | DELETE | `/v2/library-items/_/favorite` | `apps/document/src/v2/module.ts` |
| document | DELETE | `/v2/me/calendar-member-favorites/_` | `apps/document/src/calendar/controller.ts` |
| document | DELETE | `/v2/me/work-notes/_/checklist` | `apps/document/src/v2/work-notes.ts` |
| document | GET | `/internal/v2/documents` | `apps/document/src/internal-main.ts` |
| document | GET | `/internal/v2/documents/_/index-content` | `apps/document/src/internal-main.ts` |
| document | GET | `/v2/activities` | `apps/document/src/calendar/controller.ts` |
| document | GET | `/v2/calendar-events` | `apps/document/src/calendar/controller.ts` |
| document | GET | `/v2/calendars` | `apps/document/src/calendar/controller.ts` |
| document | GET | `/v2/course-report-drafts/_` | `apps/document/src/course-reports/controller.ts` |
| document | GET | `/v2/dashboards/courses` | `apps/document/src/course-analytics/query.ts` |
| document | GET | `/v2/dashboards/courses/_` | `apps/document/src/course-analytics/query.ts` |
| document | GET | `/v2/dashboards/learning` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/dashboards/learning/logs` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/documents` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/documents/_` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/documents/_/comments` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/documents/_/history` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/documents/_/parent-mails` | `apps/document/src/parent-mail/controller.ts` |
| document | GET | `/v2/documents/_/parent-mails/preview` | `apps/document/src/parent-mail/controller.ts` |
| document | GET | `/v2/exports/_` | `apps/document/src/exports/controller.ts` |
| document | GET | `/v2/exports/_/download` | `apps/document/src/exports/controller.ts` |
| document | GET | `/v2/facilities` | `apps/document/src/calendar/controller.ts` |
| document | GET | `/v2/lab-reports/_` | `apps/document/src/lab-reports/controller.ts` |
| document | GET | `/v2/learning/courses` | `apps/document/src/improvements/controller.ts` |
| document | GET | `/v2/learning/courses/_` | `apps/document/src/improvements/controller.ts` |
| document | GET | `/v2/learning/courses/_/improvements` | `apps/document/src/improvements/controller.ts` |
| document | GET | `/v2/library-items` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/library-items/_` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/me/calendar-member-favorites` | `apps/document/src/calendar/controller.ts` |
| document | GET | `/v2/me/library/recent` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/me/work-notes/_/checklist` | `apps/document/src/v2/work-notes.ts` |
| document | GET | `/v2/notifications` | `apps/document/src/v2/module.ts` |
| document | GET | `/v2/parent-mails/_` | `apps/document/src/parent-mail/controller.ts` |
| document | GET | `/v2/parent-mails/_/history` | `apps/document/src/parent-mail/controller.ts` |
| document | GET | `/v2/reports/jobs/_` | `apps/document/src/reports/automatic.ts` |
| document | GET | `/v2/reports/summary` | `apps/document/src/calendar/controller.ts` |
| document | PATCH | `/v2/calendar-events/_` | `apps/document/src/calendar/controller.ts` |
| document | PATCH | `/v2/calendars/_` | `apps/document/src/calendar/controller.ts` |
| document | PATCH | `/v2/comments/_` | `apps/document/src/v2/module.ts` |
| document | PATCH | `/v2/documents/_` | `apps/document/src/v2/module.ts` |
| document | PATCH | `/v2/learning/courses/_/improvements/_` | `apps/document/src/improvements/controller.ts` |
| document | PATCH | `/v2/library-items/_` | `apps/document/src/v2/module.ts` |
| document | POST | `/internal/v2/documents/readable` | `apps/document/src/internal-main.ts` |
| document | POST | `/internal/v2/lab-reports/status` | `apps/document/src/lab-reports/controller.ts` |
| document | POST | `/v2/calendar-events` | `apps/document/src/calendar/controller.ts` |
| document | POST | `/v2/calendars` | `apps/document/src/calendar/controller.ts` |
| document | POST | `/v2/course-report-drafts/_/document` | `apps/document/src/course-reports/controller.ts` |
| document | POST | `/v2/documents` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/documents/_/approve` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/documents/_/comments` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/documents/_/exports` | `apps/document/src/exports/controller.ts` |
| document | POST | `/v2/documents/_/parent-mails` | `apps/document/src/parent-mail/controller.ts` |
| document | POST | `/v2/documents/_/reject` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/documents/_/request-review` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/lab-reports/_/cancel` | `apps/document/src/lab-reports/controller.ts` |
| document | POST | `/v2/learning/courses/_/improvements` | `apps/document/src/improvements/controller.ts` |
| document | POST | `/v2/library-items` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/library-items/_/uses` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/notifications/_/read` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/notifications/read-all` | `apps/document/src/v2/module.ts` |
| document | POST | `/v2/parent-mails/_/cancel` | `apps/document/src/parent-mail/controller.ts` |
| document | POST | `/v2/reports/jobs` | `apps/document/src/reports/automatic.ts` |
| document | POST | `/v2/reports/learning` | `apps/document/src/v2/module.ts` |
| document | PUT | `/v2/course-report-drafts` | `apps/document/src/course-reports/controller.ts` |
| document | PUT | `/v2/documents/_/star` | `apps/document/src/v2/module.ts` |
| document | PUT | `/v2/library-items/_/favorite` | `apps/document/src/v2/module.ts` |
| document | PUT | `/v2/me/calendar-member-favorites/_` | `apps/document/src/calendar/controller.ts` |
| document | PUT | `/v2/me/work-notes/_/checklist/_` | `apps/document/src/v2/work-notes.ts` |
| document | POST | `/document/access/check-many` | `apps/document/src/internal-main.ts` |
| document | POST | `/document/content/by-titles` | `apps/document/src/internal-main.ts` |
