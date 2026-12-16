# 강좌 개선 기록 API

강좌 개선 기록은 Document 소유다. LMS 이벤트로 전달된 `document_lms_reference`의 실제 강좌/콘텐츠 ID를 사용하며 LMS DB를 직접 조회하지 않는다. 서비스팀 활성 STAFF/LEAD만 조회·작성할 수 있다. STAFF는 본인 기록, LEAD는 서비스팀 기록을 수정·삭제한다. ADMIN/LAB/비활성은 403이며 모든 쓰기는 Identity 세션·Origin·CSRF를 검증한다.

| 메서드 | 경로 (`/v2/learning/courses` 기준) | 기능                                                |
| ------ | ---------------------------------- | --------------------------------------------------- |
| GET    | `/`                                | 실제 강좌 목록: `after`, `limit`(기본 50, 최대 100) |
| GET    | `/:track`                          | 강좌 정보와 소속 영상/퀴즈 목록                     |
| GET    | `/:track/improvements`             | 개선 기록: `cursor`, `limit`(기본 20, 최대 100)     |
| POST   | `/:track/improvements`             | 생성, 201                                           |
| PATCH  | `/:track/improvements/:id`         | 수정, 200                                           |
| DELETE | `/:track/improvements/:id`         | 논리 삭제, 204                                      |

공유 계약: `packages/schemas/src/document/v2/improvements.ts`.

생성 필드는 `request_id`(UUID), `action`(1~2000자), `action_date`(YYYY-MM-DD), `content_id`(소속 영상/퀴즈 ID 또는 null), `status`(`planned`/`completed`)다. 수정은 `request_id` 대신 현재 `version`과 전체 필드를 전송한다. 삭제 JSON 본문은 `{ "version": 1 }` 형태다. 작성자·시각·버전·수정 가능 여부는 서버가 결정한다.

같은 작성자/request_id/내용의 재전송은 같은 기록을 반환한다. 내용이 다르거나 이미 삭제된 키면 409 REQUEST_CONFLICT다. 수정/삭제는 행 잠금과 version 검사로 오래된 변경을 409 VERSION_CONFLICT로 거부한다. 없는 강좌/기록은 404, 다른 강좌의 콘텐츠·잘못된 커서는 400이다. 목록은 조치 날짜·ID 내림차순이며 커서는 강좌에 종속된다. 소속 검증과 저장은 같은 트랜잭션에서 처리한다.

실사용 웹은 실제 강좌 목록과 개선 기록 CRUD를 표시한다. 미구현 강좌 분석 수치/개선 전후 효과를 시연 데이터로 대체하지 않는다. 기존 통계 프리뷰는 프리뷰에서만 유지한다. 자동 효과 비교·보고서 생성·RAG/Outbox 발행은 이 API 범위에 포함하지 않는다.

## 적용 및 검증

- 선행 007 LMS 기준 정보 테이블과 동기화 데이터, 신규 `014_course_improvements.sql`이 필요하다. 2026-12-16 공용 RDS `papers-mysql`의 `document` 스키마에 014를 적용했다. 후속 요청으로 같은 날 010~013도 적용·검증을 완료했다.
- `pnpm --filter @papers/document build` 후 `node apps/document/scripts/check-course-improvements.mjs`로 실제 Nest HTTP 경로·Identity HTTP 대역·메모리 SQL 대역을 검증한다.
- 실제 MySQL 검증은 접속 환경 변수를 안전하게 주입한 뒤 `IMPROVEMENTS_TEST_DB=1 node apps/document/scripts/check-course-improvements.mjs`로 실행한다. 무작위 격리 테이블을 만들고 정리한다. 해당 계정에 격리 테이블 생성/삭제 권한이 필요하다.
- 최초 구현 시 Docker I/O 오류로 미완료였던 실제 MySQL 검증을 2026-12-16 RDS 격리 테이블에서 완료했다. 실제 Nest HTTP·MySQL로 동시 생성 중복 방지, 동시 수정 200/409, 권한·CSRF·소속·커서·삭제를 검증했다. Identity HTTP만 대역이며 배포된 API 검증은 아니다. 격리 테이블 정리와 정식 테이블의 014 해시·컬럼·인덱스·CHECK를 확인했다.
- 웹 브라우저 검증 스크립트: `apps/papers_web/scripts/check-course-improvements.mjs`. `IMPROVEMENT_TEST_PLAYWRIGHT_MODULE`에 설치된 Playwright 모듈 경로, 필요 시 `IMPROVEMENT_TEST_WEB_ORIGIN`을 지정한다. API 응답을 주입하므로 실제 배포 서버 E2E와 구분한다.
