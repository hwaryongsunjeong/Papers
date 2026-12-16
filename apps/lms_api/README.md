# LMS API

학습자용 LMS의 강좌 카탈로그 API다. NestJS/MySQL과 `@papers/schemas`의 공유 Zod 계약을 사용한다. 서비스는 자기 `lms` 스키마만 읽으며 Papers 직원 인증과 분리된다. 공개 강좌 조회에는 로그인이 필요 없다.

## 구현 범위

| API                                          | 기능                                       |
| -------------------------------------------- | ------------------------------------------ |
| GET `/v1/learners`                           | 체험 학습자 5명 목록(보호자 이메일 마스킹) |
| GET `/v1/learners/:user_id`                  | 학습자 정보·동의 조회                      |
| GET `/v1/learners/:user_id/enrollments`      | 수강·완료 콘텐츠·진도·완강 현황            |
| GET `/health`                                | DB 연결 확인                               |
| GET `/v1/categories`                         | 과목 목록                                  |
| GET `/v1/tracks?category_id=&difficulty=&q=` | 강좌 목록 및 필터                          |
| GET `/v1/tracks/:track_id`                   | 소개·목표·대상·섹션·영상/퀴즈 메타데이터   |

- 난이도는 `basic`/`intermediate`/`advanced`(초급/중급/고급)다. q는 최대 200자이며 제목·강사·태그를 대소문자 구분 없이 검색한다. `%`와 `_`는 와일드카드가 아니다.
- 목록은 track_id 순이고 페이지 분할은 없다. 수업·문항 수와 영상 시간은 DB에서 계산한다. 없는 강좌는 `404 TRACK_NOT_FOUND`, 잘못된 입력은 400, DB 장애는 503이다. 오류 응답에 `trace_id`를 포함한다.
- 상세에는 문항 본문·보기·정답·해설을 노출하지 않는다. 퀴즈는 문항 수만 반환한다. 리뷰 기능은 아직 없으므로 평균은 null, 개수는 0이다.
- 학습자·동의·수강 현황은 조회만 제공한다. 동의 변경·영상 이벤트·퀴즈 제출·수강평·Outbox/Document 연동은 후속 작업이다. 학습 로그 원본은 향후에도 LMS가 소유하고 Document에는 API/이벤트로 전달한다. 직접 다른 서비스 DB를 읽지 않는다.

## 실행

먼저 저장소 루트에서 의존성과 공유 패키지 및 API를 빌드한다.

```bash
pnpm install --frozen-lockfile
pnpm --filter @papers/schemas build
pnpm --filter @papers/server build
pnpm --filter @papers/lms-api build
```

기존 Papers 소유 로컬 MySQL(`paperbird-local-mysql`, 127.0.0.1:33071)을 사용하는 개발 실행:

```bash
node apps/lms_api/scripts/local-catalog.mjs
```

- 소유 라벨과 포트를 확인한다. 기존 `lms`가 있으면 임시 폴더에 권한 0600으로 백업한 뒤 migration/seed를 적용한다.
- 다른 서비스 DB·계정은 변경하지 않는다. 실행마다 임시 LMS 전용 계정을 만들고 DDL/seed 이후 SELECT만 허용한다. 종료 시 자기 자식 프로세스와 임시 계정만 정리하며 LMS 데이터는 유지한다.
- 웹 `http://localhost:3001/courses`, API `127.0.0.1:4030`. 포트가 사용 중이면 기존 프로세스를 종료하지 않고 실패한다. `.env`를 읽거나 비밀번호를 출력하지 않는다.

외부에서 DB를 구성할 때 필요한 환경변수는 `LMS_DB_HOST`, `LMS_DB_PORT`, `LMS_DB_NAME`, `LMS_DB_USER`, `LMS_DB_PASSWORD`다. 원격 DB에는 TLS 검증을 적용하며 필요하면 `LMS_DB_CA`를 전달한다. `HOST`/`PORT` 기본값은 127.0.0.1/4030이다. 브라우저 직접 접근의 허용 출처는 `LMS_WEB_ORIGIN`(기본 http://localhost:3001)이다.

```bash
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/lms-api seed
pnpm --filter @papers/lms-api start
```

migration 계정에는 DDL 권한, seed 계정에는 SELECT/INSERT 권한, 런타임에는 SELECT 권한만 필요하다. 실제 운영 배포·계정 생성·인프라는 이 변경에 포함하지 않는다.

## 시드와 검증

- `seed/catalog.json`: 기존 화면을 바탕으로 한 가상 강좌 6개, 섹션 12개, 영상 24개, 퀴즈 12개, 문항 60개. 문항 ID는 콘텐츠 ID를 포함해 전역 고유하다. 가상 수강생 수·평점은 이관하지 않는다.
- 시드는 전체 트랜잭션으로 실행하며 기존 강좌를 덮어쓰지 않는다. 스냅샷을 명시적으로 다시 만들 때만 `pnpm --filter @papers/lms-api seed:generate`를 사용한다. API 런타임은 프론트 fixture에 의존하지 않는다.
- `pnpm --filter @papers/lms-api test`는 시드 무결성 검사다.
- `pnpm --filter @papers/lms-api test:integration`은 Docker에 격리 MySQL을 만들고 migration/seed 재실행·데이터 보존·SELECT 전용 계정·조회·검색·오류·DB 제약을 실제 HTTP로 검증한 뒤 정리한다. 기존 DB는 사용하지 않는다.
- 설치된 Playwright 모듈의 절대 경로를 `LMS_TEST_PLAYWRIGHT_MODULE`로 전달하면 설치된 Chrome으로 모바일/데스크톱과 서버 중단 후 재연결도 검증한다. 포트는 자동 선택한다. 브라우저 검증 전 `pnpm --filter @papers/lms-web build`가 필요하다. 검증에서는 빌드된 앱을 `next start`로 실행해 개발 서버 HMR의 영향을 받지 않는다.

[구현 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-catalog.md) · [SPEC](../../docs/SPEC.md) · [기존 조회 명세](../../contracts/specs/lms.md)

## 학습자와 수강 현황

- migration 002와 seed를 실행하면 학습자 5명과 동의 원본이 생긴다. 학습자 5만 미동의다. 공개 API는 보호자 이메일을 마스킹하며 로그인·비밀번호는 없다. 없는 학습자는 404이고, 수강이 없는 유효 학습자는 빈 items다.
- 학습자 1은 기존 시연의 integer-m1(50%), python-first(16%), tense-basic(0%)를 이관한다. 학습자 2~5는 수강 없음이다. 시드 재실행은 기존 학습자·동의·수강 데이터를 덮어쓰지 않는다.
- 진도는 현재 영상·퀴즈 완료 비율을 정수 내림한다. completed_at이 있으면 콘텐츠가 늘어도 완강을 유지한다. 읽기 API는 수강/완료 기록을 생성하지 않는다. 최초 수강·완강 기록은 후속 이벤트 수신 트랜잭션에서 처리한다.
- 통합 검증은 학습자 분리, 마스킹, 빈 수강, 404, 16%/83% 내림, 과거 완강 유지와 브라우저 선택·새로고침·늦은 응답·오류 복구도 포함한다.

[학습자 연결 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-learners.md)
