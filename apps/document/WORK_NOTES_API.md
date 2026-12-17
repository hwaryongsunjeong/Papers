# 업무 가이드 개인 체크리스트 v2

기획서 v8의 Document 저장 범위인 업무 노트 체크리스트를 제공한다. 네 가이드의 정적 본문은 Papers 웹이 유지하고, 체크 상태만 Document DB에 저장한다. 문서 검토/승인 상태, 알림 및 Outbox에는 영향을 주지 않는다.

## 인증과 API

모든 요청은 Identity 최신 세션으로 본인을 식별한다. 활성 STAFF/LEAD/ADMIN 모두 자신의 체크 상태만 사용할 수 있다. 사용자 ID를 요청에서 받지 않으며, 비활성·비밀번호 변경 필요 계정은 거부한다. PUT/DELETE는 기존 Origin·CSRF 검사를 적용한다.

| 메서드·경로                                      | 요청/응답                            |
| ------------------------------------------------ | ------------------------------------ |
| GET `/v2/me/work-notes/:slug/checklist`          | `{slug, checked_item_ids: string[]}` |
| PUT `/v2/me/work-notes/:slug/checklist/:item_id` | `{checked: true 또는 false}` → 204   |
| DELETE `/v2/me/work-notes/:slug/checklist`       | 본인·해당 가이드 전체 초기화 → 204   |

slug는 `weekly-report`, `review-ready`, `model-comparison`, `reading-reports`이다. 허용 항목은 `packages/schemas/src/document/v2/work-notes.ts`의 `workNoteChecklistIds`를 따른다. 예를 들어 `weekly-report/scope`는 보고 기간·대상 확인 항목이다. 잘못된 slug/항목·문자열 boolean·임의 사용자 필드는 400이다.

- 명시적 checked 값으로 저장하며 같은 값의 재전송은 멱등이다. 항목 단위 쓰기는 다른 항목을 덮어쓰지 않는다. 같은 항목 또는 초기화와의 경합은 DB 적용 순서를 따른다.
- 고정 항목 ID는 문구·표시 순서와 분리한다. 의미가 달라지면 새 ID를 사용한다. 코드에서 없어진 항목은 조회에서 제외하며, 과거 ID를 다른 의미로 재사용하지 않는다.
- API는 기본 체크를 임의로 만들지 않는다. 저장 행이 없으면 빈 체크 상태를 반환하고, DB/Identity 장애는 오류로 반환한다.

## 프론트

`/work-notes/:slug`의 체크박스·다시 점검하기를 연결했다. 새로고침/재방문 시 복원하며 계정·노트별 쿼리와 컴포넌트 상태를 분리한다. 저장 후 재조회하고 중복 클릭을 막는다. 저장/초기화 실패 시 기존 체크 표시를 보존하고, 조회 실패 시 0건으로 확정하지 않는다. 다른 탭의 변경은 포커스 복귀 시 재조회한다. 프리뷰에서는 기존 페이지 내 임시 점검을 유지한다.

## 배포·검증 범위

- 2026-12-16 공용 RDS `papers-mysql/document`에 `013_work_note_checks.sql`을 적용하고 실제 MySQL 격리 테이블 검증을 완료했다. Document/Papers 웹 배포는 별도다. 런타임에는 새 테이블 SELECT/INSERT/UPDATE/DELETE 권한이 필요하다.
- 공유 스키마·Document·웹 단위 테스트와 타입/린트/빌드를 검증한다.
- Document 빌드 후 `node apps/document/scripts/check-work-notes-http.mjs`: 실제 Nest HTTP 라우트와 Identity HTTP 대역을 사용한다. 기본 SQL 실행은 메모리 대역이다. `WORK_NOTES_TEST_DB=1`과 Document DB 환경 변수를 안전하게 주입하면 무작위 격리 테이블에 013 DDL을 적용하고 실제 MySQL에서 동시 멱등 저장·사용자 분리·초기화를 검증한 뒤 테스트 테이블을 제거한다.
- 웹 실행 후 `WORK_NOTE_TEST_PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs WORK_NOTE_TEST_WEB_ORIGIN=http://localhost:4311 node apps/papers_web/scripts/check-work-note-checklist.mjs`: API 응답을 주입해 새로고침 복원·가이드/사용자 분리·관리자 이용·저장/초기화 실패 보존·조회 복구·모바일을 확인한다. Chrome이 필요하다.
