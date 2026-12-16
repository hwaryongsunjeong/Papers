# 학습로그 집계·조회 API

현재 작업 브랜치의 구현이며 **공개 AWS API 배포와 프론트 연결은 별도**다. 지표·기간·예외 정의는 [ADR](../../tracks/fullstack/docs/adr/ADR-20261216-learning-dashboard.md)을 따른다.

## API

- `GET /v2/dashboards/learning?period=d7|d30|term&user_id=...`
  - `period` 기본값 d30, user_id 생략 시 전체. 응답은 `learningDashboardResponseSchema`이며 `period`, `refreshed_at`, `totals`, `learners[].progress`, `tracks`, `last_event_at`이다.
  - 서비스팀 활성 STAFF/LEAD만 허용한다. ADMIN/LAB은 403, 익명은 401, Identity 확인 실패는 503이다.
  - 아직 집계하지 않은 상태는 503 `LEARNING_AGGREGATE_NOT_READY`. 집계된 기간에 로그가 없으면 200/0/빈 배열/null이다.
  - term이 설정·집계되지 않았거나 시작 전이면 400 `TERM_NOT_AVAILABLE`. 학기 날짜를 임의로 정하지 않는다.
  - 강좌 목록의 learners/completed/average_progress는 기간 내 최초 수강 시작 집단에 대한 값이다. learners 배열은 기간 활동 학습자이므로 두 수는 같지 않을 수 있다.
- `GET /v2/dashboards/learning/logs?from=<UTC ISO>&to=<UTC ISO>&user_id=...&track_id=...&event_name=...&limit=50&cursor=...`
  - from 포함/to 제외. limit 1~100. 시간 내림차순 + 같은 시각의 log_id 내림차순으로 페이지 이동한다.
  - 조회 조건·직원에 묶인 next_cursor를 사용한다. 다른 필터에 붙인 커서는 400이다. 다른 직원의 커서나 임의 SQL 입력으로 권한을 넓힐 수 없다.
  - 응답은 필수 학습 로그 10개 필드와 content_type/track_id만 제공한다. 답안/정답/보호자 이메일/수신 해시는 제외한다.
  - 최신 수신 사본을 읽으므로 일배치 대시보드와 차이가 날 수 있다. 페이지 사이 늦게 도착한 로그까지 고정하는 스냅샷 API는 아니다.

브라우저 프록시를 사용할 때는 `/api/document/v2/...`이다. 기존 화면의 `/learning/dashboard`, `/learning/learner-details` 프리뷰 경로는 이번에 자동 전환하지 않는다. 실제 연결 시 기간 선택·응답 어댑터·프리뷰 액션 교체가 필요하다.

## 실행과 배포 인계

1. 공유 패키지/Document 빌드 후 Document 전용 DB 환경에서 `pnpm --filter @papers/document migrate:v2`를 실행한다. 010 마이그레이션을 적용하기 전 새 API/워커를 실행하지 않는다.
2. 최초 집계 및 운영자 재집계: `pnpm --filter @papers/document aggregate:learning`.
3. 일배치 프로세스: `pnpm --filter @papers/document start:learning-aggregator` (`node dist/dashboard/main.js --watch`). 매일 09:00 KST 이후 미집계 날짜를 처리하며 장애 시 분 단위 재시도한다. 같은 날짜 자동 중복 실행은 하지 않으며 수동 CLI는 재집계한다.
4. 선택 환경변수 `DOCUMENT_LEARNING_TERM_START`, `DOCUMENT_LEARNING_TERM_END`는 `YYYY-MM-DD` KST 날짜다. 두 값 모두 설정해야 한다. 이미 같은 날짜를 집계한 뒤 설정을 바꿨다면 수동 재집계를 수행한다.
5. API 서버는 기존 Document 실행 진입점을 사용한다. 워커는 별도 배포한다. DB 전용 접속/TLS 설정 외 AWS 메시징 권한은 필요 없다.

Query 실행 계정은 원본 로그/집계 테이블 SELECT, 집계 실행 계정은 사본 로그·기준 정보 SELECT와 집계/완강 테이블 SELECT·INSERT·UPDATE·DELETE 권한이 필요하다. 마이그레이션 DDL 권한은 분리한다. 집계는 LMS·Identity DB에 직접 접근하지 않는다.

소스 로그의 학습자·강좌·콘텐츠 기준 정보 또는 최초 course_start가 덜 도착했으면 새 집계는 실패하고 이전 결과를 유지한다. DLQ/기준 정보 동기화/재전달 복구 후 재집계한다. DB advisory lock과 원자적 교체를 사용하며 조회는 일관된 집계 세대를 읽는다. 워커 중단 중의 API 응답은 마지막 성공 결과와 refreshed_at이다.

완강 보존은 관측 후 커리큘럼 증가에 대응한다. 첫 집계 전에 변경된 과거 커리큘럼의 완강을 정확히 복원할 수는 없다. 이 경우 LMS의 버전별 기준 정보·완강 스냅샷 전달 계약을 보강해야 한다. 가입일·활동 등급·품질 오류 통계, 강좌 분석 상세, 정형 보고서·내보내기는 이번 API에 포함하지 않는다.

## 검증

- 단위: 공유 Zod 입력/응답 제한, KST 경계, 학기 설정, 내림 진도/90% 완강/완강 보존, 권한.
- 통합: `node apps/document/scripts/check-learning-dashboard.mjs`.
  - 사전에 Document DB 접속 환경을 안전하게 주입한다. `.env`를 읽지 않는다.
  - 같은 DB 안의 무작위 `test_<id>_` 접두어 테이블만 생성/삭제한다. 기존 서비스 테이블/집계는 변경하지 않는다.
  - 실제 LearningReceiver/집계기/Query/Controller를 사용한다. 테스트 전용 Identity HTTP 응답 제공자로 세션·권한·장애를 확인한다. 운영 Identity 로그인이나 공개 AWS API 배포 검증을 뜻하지 않는다.
  - Inbox 중복, 재응시, 기간 끝 제외, 기간 이전 수강생 구분, 지연 이벤트, 커서, 기준 정보 미도착 실패, 락, 커리큘럼 증가, 빈 집계를 검사한다.

## 보고서 생성 후속

학습 통합본·학부모용 생성은 [LEARNING_REPORTS.md](LEARNING_REPORTS.md)를 따른다. 현재 집계 워커는 011 마이그레이션도 필요하다. 011 적용 후 강제 집계로 퀴즈 목록 스냅샷을 채우고 새 API/워커를 배포한다.

2026-12-16: 공용 RDS `papers-mysql/document`에 010·011 적용 및 실제 MySQL/HTTP 격리 검증 완료. 운영 데이터의 최초 집계 실행과 새 API/워커 배포는 별도다.
