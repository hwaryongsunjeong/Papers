# Document API

[로컬 실행 및 역할별 시연](../../README.md) · [환경 변수](../../.env.example) · [OpenAPI](../../contracts/openapi/document.v2.json)

인증 없는 `GET /health`에서 API와 해당 서비스 DB 연결을 확인한다. 정상 응답은 HTTP 200과 `status`, `timestamp`다. 아래 OUTDATED 절은 이전 버전 참고용이다.

`POST /v2/documents/import`는 UTF-8 파일을 일반 문서로 변환한다. 원문은 요청 본문으로만 전달한다. [보고서 검토 결정](../../tracks/fullstack/docs/adr/2026-12-22-report-review.md)에 따라 자동 보고서는 검토 상태에서 시작한다. 신규 보고서는 확정 전 메일과 내보내기를 차단한다.

> v8 DB는 `migrations-v2/`와 `pnpm --filter @papers/document migrate:v2`를 사용한다. `migrate`는 로컬에서만 `migrations-legacy/`를 읽는다. 운영 이미지는 v2 SQL만 포함한다. 두 이력을 섞지 않는다.

## 업로드 자료로 AI 보고서 작성

1. Document 서버에 사내 게이트웨이의 `DOCUMENT_REPORT_GENERATOR_URL`과 `DOCUMENT_REPORT_GENERATOR_TOKEN`을 설정한다. 기본 모델 별칭은 `document-report`다. 브라우저에 키를 설정하지 않는다.
2. 직원 또는 팀장으로 부서 문서에서 **업로드**를 열고 [가상 주간 보고](examples/weekly.md)를 선택한다. **문서로 저장**은 원문 블록을 저장한다. **AI 보고서 생성**은 UTF-8 텍스트를 사내 Qwen에 전송한다. 전송 전에 개인정보와 비밀값을 제거한다.
3. `POST /v2/documents/import/preview`는 로그인·역할·Origin·CSRF를 확인하고 원문에 존재하는 인용과 요약을 반환한다. 미리보기만으로 문서가 생기지 않는다. 공백과 줄바꿈을 정리해 인용을 대조한다. 한 구절이 서로 다른 사실을 뒷받침할 수 있다. 근거가 없는 항목은 빼고 나머지 설명으로 요약을 다시 구성한다. 유효한 인용이 하나도 없으면 422 REPORT_NO_EVIDENCE를 반환한다. 요약과 숫자가 정확한지는 직접 대조한다.
4. 제목, 핵심 요약과 주요 내용을 고쳐 **초안 저장**을 누르면 기존 `POST /v2/documents`가 출처 파일명과 인용을 포함한 일반 문서를 만든다. 원문 전체는 별도 보관하지 않는다. 기존 편집기에서 수정하고 팀장 검토를 요청한다. 반려 후에는 수정·재요청할 수 있다.

원문 저장은 256KiB·2,000줄까지, AI 분석은 추가로 6,000 UTF-16 코드 단위까지 허용한다. 초과 시 파일을 분할한다. 프로세스별 동시 분석은 한 건이다. 대기 중인 호출이 있거나 30초 내 응답이 없거나 근거 검사가 실패하면 원문 저장 또는 재시도를 선택할 수 있다. 이 기능은 학부모 발송용 정형 보고서를 만들지 않는다.

## LMS 학습 로그 수신

`start:lms-consumer`가 LMS 메시지를 받아 [학습 로그 사본](LMS_DELIVERY.md)을 저장한다. [학습 대시보드](LEARNING_DASHBOARD.md)와 [강좌 분석](COURSE_ANALYTICS.md)은 사전 집계한 데이터를 조회한다.

## 오목이 내부 API

[내부 조회와 실시간 권한 검사](INTERNAL_API.md)는 별도 프로세스에서 실행한다. 문서 변경의 [Outbox 발행과 재처리](OUTBOX_DELIVERY.md)는 조회와 분리된다.

## 자동 보고서 운영

서비스팀 보고서 3종은 [비동기 생성과 팀장 검토](LEARNING_REPORTS.md)을 사용한다. Document 025가 필요하다. 대기·실패와 재시도는 [큐 점검 절차](../../tracks/fullstack/docs/operations/checks/README.md)를 따른다.

## 현재 결정 사항

[강좌 보고서](COURSE_REPORTS.md)는 비동기 큐에서 Gateway의 `document-report`를 호출한다. [통합본·학부모 보고서](LEARNING_REPORTS.md)는 집계로 고정 본문을 만들며 [AI Lab 보고서](LAB_REPORTS.md)는 평가 결과를 수신한다.

Document는 일반 문서·정형 문서·AI Lab 결과 보고서, 대시보드용 학습 로그 사본과 학부모 메일 발송을 소유한다. 같은 부서의 팀장·팀원은 승인 여부와 관계없이 문서를 조회하며, 대표는 승인된 전체 문서만 조회한다. 팀장은 자기 문서를 승인할 수 있고 정형 문서는 본문을 잠근 채 검토를 기다린다.

LMS 원본 로그는 Outbox → SNS → SQS로 받아 자체 MySQL 스키마에 사본을 저장한다. 문서 생성·변경도 Outbox → SNS → SQS로 오목이에 전달한다. 이벤트 실패는 DLQ를 사용하고 상세 계약과 재처리 정책은 풀스택이 설계한다. Identity 확인 실패 시 문서 조회·변경을 거부한다. 학부모 메일은 발송 직전 LMS에서 현재 동의를 확인하고, 미동의는 발송 차단·안내, 일시적 확인·발송 오류는 제한된 재시도 후 실패 안내로 처리한다.

[PDF·CSV 내보내기](EXPORTS_API.md)는 요청 시점 사본을 사용하며 권한 재확인 후 비공개 S3의 서명 URL을 제공한다. [학부모 메일](PARENT_MAIL_WORKER.md)은 별도 워커에서 처리한다. SES 샌드박스 유지와 앱의 발송 접수 여부는 별도 설정이다.

## OUTDATED — 기존 구현 및 실행 안내

> 이 섹션부터 문서 끝까지는 기존 코드의 동작을 설명한다. v8 설계·권한·계약의 기준이 아니며 전환 중 참고 자료로만 사용한다.

NestJS / MySQL `document`. 템플릿·블록·문서·참조자·댓글·검토 및 감사 이력을 소유한다. Identity 테이블을 직접 읽거나 교차 스키마 FK/JOIN을 사용하지 않는다. Identity의 사용자용 조회 API에 요청 세션을 전달해 현재 사용자와 구성원 사실을 확인하고, Document에서 문서 권한을 결정한다. Identity 장애 시 권한을 추정하지 않고 503을 반환한다.

실행은 [Identity 로컬 런처](../identity/README.md)를 따른다. 개별 실행은 `DOCUMENT_DB_HOST/PORT/NAME/USER/PASSWORD`, `IDENTITY_URL`, `WEB_ORIGIN`, 선택적인 `DOCUMENT_DB_CA`를 실행 환경에 제공하고 `pnpm --filter @papers/document migrate`, `seed`, `start` 순서로 진행한다.

## OUTDATED — 공통

아래 접두사는 `/v1/spaces/:spaceId`. GET은 현재 스페이스 접근 권한을 요구한다. POST/PATCH/DELETE는 추가로 Origin과 세션에 연결된 CSRF 토큰을 확인한다. 목록은 `{items,nextCursor}`이고 `cursor`, `limit`(1–100, 기본 30), `q`, 카탈로그의 `category`를 받는다.

내용은 `{schemaVersion:1,blocks:[...]}` 형식의 BlockNote JSON이다. 본문 문자열은 서버가 해당 JSON에서 파생하며 별도 클라이언트 body를 받지 않는다. 최대 800KB, 2,000개 최상위 블록, 블록 깊이 10 및 전체 값 깊이/개수 제한을 적용한다. 지원 블록 유형을 제한하고 링크·미디어 URL은 HTTP/HTTPS만 허용한다. 서버가 URL을 가져오거나 임의 HTML을 실행하지 않는다.

## OUTDATED — 카탈로그

`/templates`, `/blocks`: GET 목록 / POST 작성.
`/templates/:id`, `/blocks/:id`: GET 상세 / PATCH 수정 / DELETE 삭제.

작성: `{name,description?,category,content,reportType?,requiredFields?}`. requiredFields는 `title/body/reviewerId`. 수정은 변경 필드와 `version`을, 삭제는 `{version}`을 보낸다. 회사 양식만 수정할 수 있고 작성자 또는 관리자에게 허용한다. 시스템 양식은 읽기 전용이다. 작업과 감사 이력은 같은 트랜잭션에 저장한다.

`catalog.json`은 Papers가 작성한 프론트 양식을 구조화한 시드다. `pnpm --filter @papers/document catalog:generate`로 갱신할 수 있다. 선택 가능한 템플릿 54개·블록 43개를 포함한다. 자동 생성 전용 유저 반응 보고서는 제외한다. 시드는 안정된 ID를 사용하고 기존 항목을 덮어쓰지 않는다. 시드 수정은 별도 데이터 마이그레이션으로 적용해야 한다.

## OUTDATED — 문서

| 경로                            | 메서드     | 입력                                                                |
| ------------------------------- | ---------- | ------------------------------------------------------------------- |
| `/documents`                    | GET        | 현재 사용자가 작성자·리뷰어·참조자인 문서 목록                      |
| 동일                            | POST       | `{title?,content?,templateId?,reviewerId?,referenceIds?,parentId?}` |
| `/documents/:id`                | GET        | 본문·상태·버전·작성자·리뷰어·참조자                                 |
| 동일                            | PATCH      | `{version,title?,content?,reviewerId?,referenceIds?,parentId?}`     |
| 동일                            | DELETE     | `{version}`                                                         |
| `/documents/:id/review-request` | POST       | `{version}`                                                         |
| `/documents/:id/approve`        | POST       | `{version}`                                                         |
| `/documents/:id/reject`         | POST       | `{version,reason}`                                                  |
| `/documents/:id/comments`       | GET / POST | 목록 / `{body,parentId?}`                                           |
| `/documents/:id/history`        | GET        | 검토 상태 전이·사유 이력                                            |

- 관리자 전용 계정은 문서를 작성하거나 본문을 열람하지 않는다. 임원 프리뷰의 관리 권한을 실제 서버에 적용하지 않는다.
- 읽기는 작성자·지정 리뷰어·참조자에게 허용한다. 확정 문서도 회사 전체에 자동 공개하지 않는다. 별도 공개 범위 정책 승인 전 보수적으로 동일 ACL을 유지한다.
- 작성자만 초안/반려 상태에서 편집한다. 생성자만 초안을 삭제한다. 부모 문서는 같은 스페이스의 접근 가능한 문서여야 하며 순환 연결을 거부한다.
- 리뷰어는 현재 같은 스페이스의 활성 팀장 1명이며 작성자 자신을 지정할 수 없다. 요청 시 다시 현재 역할을 확인한다. 확정·반려는 지정된 현재 팀장만 가능하다.
- 상태: `draft → review → approved/rejected`, `rejected → review`. 재요청 시 현재 반려 사유만 비우고 검토 이력은 보존한다.
- 조회 후 변경 시 받은 `version`을 필수로 보내며 행 잠금과 버전 비교로 충돌을 409 처리한다. 무조건 덮어쓰기 옵션은 없다.
- 댓글은 문서 접근 권한을 요구하고 작성자는 기존 댓글에 답글만 남길 수 있다. 답글 대상도 같은 문서에 속해야 한다.
- 확정 SQL 상태와 검토 이력까지 구현했다. **S3 스냅샷, Outbox/SNS·SQS 발행과 오목이 연동은 아직 구현하지 않았다. ABSA는 서비스 범위에서 삭제했다.** API의 approved가 검색 인덱싱·외부 전달 완료를 의미하지 않는다.

오류 형식과 CSRF 부트스트랩은 Identity README를 따른다. 별도 내부 권한 API를 새로 공개하지 않았다. 현 단계 Identity 통신은 승인된 사용자용 API를 재사용한다.

## OUTDATED — 웹 연결

`http://localhost:3960/login`에서 정상 계정으로 로그인하면 홈과 UUID 스페이스의 보드·문서·양식·구성원·설정이 서버 데이터로 동작한다. `/workspace`도 기존 API 작업 화면으로 유지한다. `/spaces/demo/**`는 명시적 시안 프리뷰이며 브라우저 문서를 자동 업로드하지 않는다. 메일·오목이 등 외부 서비스는 준비 안내 상태이며 ABSA는 서비스 범위에서 삭제했다. 자세한 연결 범위는 `tracks/fullstack/docs/research/2026-12-03-product-api-integration.md`에 기록한다.

초기 구현 당시에는 테스트·리뷰를 생략했으나, 2026-12-02 후속 요청으로 단위·통합·브라우저 검사를 수행했다. [검사 결과](../../tracks/fullstack/docs/research/2026-12-02-architecture-test-review.md)에서 실행 범위와 독립 리뷰 상태를 확인한다.

공개 계약: [OpenAPI v1](../../contracts/openapi/document.v1.json).

## OUTDATED — 기본 양식 갱신

`pnpm --filter @papers/document catalog:generate`로 웹과 같은 원본에서 기본 카탈로그를 생성합니다. 기본 `seed`는 기존 항목을 유지합니다. `pnpm --filter @papers/document seed --refresh-system`은 시스템 소유의 기본 항목 중 본문이 달라진 항목만 갱신하고 버전을 올립니다. 사용자 양식·복제본·작성한 문서는 변경하지 않습니다.

로컬 런처를 다시 시작할 때 `node apps/identity/scripts/local-services.mjs --refresh-system-catalog`로 동일한 갱신을 적용할 수 있습니다. 기존 서비스가 실행 중이면 먼저 해당 런처를 종료해야 합니다. 이미지 양식의 `/images/forms/*.svg`는 웹이 제공하는 교체용 예시 도식입니다.

## OUTDATED — 로컬 통합 검사

최신 빌드의 로컬 Identity(4010)·Document(4020)·MySQL이 실행 중일 때 `pnpm --filter @papers/document test:integration`으로 검사한다. Origin은 웹 3960이다. 스크립트는 고유 테스트 계정·회사·공간을 생성하므로 팀 운영 DB에는 실행하지 않는다. 테스트 공간은 논리 삭제하고 계정/회사는 남긴다. 인증·권한·버전 충돌·댓글 경쟁·반려 이력·삭제 후 격리를 확인한다.

### 일정·문서 알림 API (2026-12-03 승인 2~3번)

`003_product_activity.sql`을 적용한다.

- `GET/POST /v1/spaces/:spaceId/events`: 공간별 일정 목록/생성. 목록은 limit/cursor를 지원한다.
- `PATCH/DELETE /v1/spaces/:spaceId/events/:id`: 작성자 또는 관리자만 변경/삭제. version 충돌은 409다.
- 일정 작성 필드: title(1~300), startsAt/endsAt(UTC ISO8601, 종료≥시작), kind(report/review/team), documentId(UUID 또는 null). PATCH는 전체 필드와 version, DELETE는 version을 받는다.
- 연결 문서가 있으면 조회·변경·삭제 모두 현재 문서 ACL도 확인한다. 관리자 역할이나 일정 작성자라는 사실만으로 연결 문서 ACL을 우회하지 않는다. 문서를 읽을 수 없는 관리자는 일반 일정만 관리할 수 있다. 서비스 외부 캘린더 동기화는 하지 않는다.
- `GET /v1/notifications`: 현재 수신자의 검토 요청/확정/반려/댓글 알림. 문서 이벤트와 같은 트랜잭션에서 생성하고, 조회할 때 현재 공간·문서 ACL을 다시 적용한다.
- 알림은 created_at 내림차순, 같은 시각이면 id 내림차순으로 정렬한다. 기존 불투명 UUID 커서를 유지하며 마지막 항목의 시각/id 아래부터 조회한다. 프로필 알림 옵션의 Document 전달은 아직 없으며 설정 UI는 선호 저장만 가능하다고 안내한다. 기간별 보관/정리 정책은 미정이다.
- 알림 커서가 존재하지 않거나 다른 수신자의 항목이면 동일한 `400 INVALID_CURSOR`를 반환한다. 웹은 활성 탭에서 30초 간격과 포커스 복귀 시 알림을 다시 조회한다. 푸시/실시간 전달은 아니다.
- `PATCH /v1/notifications/:id/read`: 수신자·현재 문서 접근 권한 확인 후 readAt을 기록한다. 여러 번 요청해도 처음 읽은 시각을 유지한다.

모든 변경 요청에 기존 세션·Origin·CSRF 검사를 적용한다. `node scripts/check-api-flow.mjs`는 기존 흐름과 개인 설정/일정/알림까지 14개 시나리오를 확인한다. 테스트는 고유 로컬 계정을 생성하므로 격리된 로컬 서비스에서 실행한다.
