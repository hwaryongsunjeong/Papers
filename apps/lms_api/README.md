# LMS API

[로컬 실행 및 역할별 시연](../../README.md) · [환경 변수](../../.env.example) · [OpenAPI](../../contracts/openapi/lms.v1.json)

인증 없는 `GET /health`에서 API와 해당 서비스 DB 연결을 확인한다. 정상 응답은 HTTP 200과 `status`, `timestamp`다. 아래 OUTDATED 절은 이전 버전 참고용이다.

로그인 없는 미니 LMS의 강좌·학습·수강평·보호자 동의 API다. NestJS/MySQL과 `@papers/schemas`의 공유 Zod 계약을 사용한다. 서비스는 자기 `lms` 스키마에만 접근하며 Papers 직원 인증과 분리된다. 공개 강좌 조회에는 로그인이 필요 없다.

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
- 상세에는 문항 본문·보기·정답·해설을 노출하지 않는다. 퀴즈는 문항 수만 반환한다. 별점 평균과 수강평 개수는 실제 DB 집계이며, 후기가 없으면 평균 null/개수 0이다.
- 학습자·수강 현황 조회, 동의 변경, 학습 이벤트·퀴즈 제출과 Outbox/Document 전달을 제공한다. 수강평 작성·수정·조회도 제공한다. 학습 로그 원본은 향후에도 LMS가 소유하고 Document에는 API/이벤트로 전달한다. 직접 다른 서비스 DB를 읽지 않는다.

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
- 다른 서비스 DB·계정은 변경하지 않는다. 실행마다 임시 LMS 전용 계정을 만들고 DDL/seed 이후 카탈로그 SELECT와 학습 테이블 INSERT/UPDATE만 허용한다. 종료 시 자기 자식 프로세스와 임시 계정만 정리하며 LMS 데이터는 유지한다.
- 웹 `http://localhost:3001/courses`, API `127.0.0.1:4030`. 포트가 사용 중이면 기존 프로세스를 종료하지 않고 실패한다. `.env`를 읽거나 비밀번호를 출력하지 않는다.

외부에서 DB를 구성할 때 필요한 환경변수는 `LMS_DB_HOST`, `LMS_DB_PORT`, `LMS_DB_NAME`, `LMS_DB_USER`, `LMS_DB_PASSWORD`다. 원격 DB에는 TLS 검증을 적용하며 필요하면 `LMS_DB_CA`를 전달한다. `HOST`/`PORT` 기본값은 127.0.0.1/4030이다. 브라우저 직접 접근의 허용 출처는 `LMS_WEB_ORIGIN`(기본 http://localhost:3001)이다.

```bash
pnpm --filter @papers/lms-api migrate
pnpm --filter @papers/lms-api seed
pnpm --filter @papers/lms-api start
```

migration 계정에는 DDL 권한, seed 계정에는 SELECT/INSERT 권한, 런타임에는 전체 SELECT와 learning_lock/enrollment/completion/content_progress/learning_log/quiz_response/lms_outbox의 INSERT/UPDATE 권한이 필요하다. 실제 운영 배포·계정 생성·인프라는 이 변경에 포함하지 않는다.

## 시드와 검증

- `seed/catalog.json`: 기존 화면을 바탕으로 한 가상 강좌 6개, 섹션 12개, 영상 24개, 퀴즈 12개, 문항 60개. 문항 ID는 콘텐츠 ID를 포함해 전역 고유하다. 가상 수강생 수·평점은 이관하지 않는다.
- 시드는 전체 트랜잭션으로 실행하며 기존 강좌를 덮어쓰지 않는다. 스냅샷을 명시적으로 다시 만들 때만 `pnpm --filter @papers/lms-api seed:generate`를 사용한다. API 런타임은 프론트 fixture에 의존하지 않는다.
- `pnpm --filter @papers/lms-api test`는 시드 무결성 검사다.
- `pnpm --filter @papers/lms-api test:integration`은 Docker에 격리 MySQL을 만들고 migration/seed 재실행·데이터 보존·범위를 제한한 런타임 계정·조회·검색·오류·DB 제약을 실제 HTTP로 검증한 뒤 정리한다. 기존 DB는 사용하지 않는다.
- 설치된 Playwright 모듈의 절대 경로를 `LMS_TEST_PLAYWRIGHT_MODULE`로 전달하면 설치된 Chrome으로 모바일/데스크톱과 서버 중단 후 재연결도 검증한다. 포트는 자동 선택한다. 브라우저 검증 전 `pnpm --filter @papers/lms-web build`가 필요하다. 검증에서는 빌드된 앱을 `next start`로 실행해 개발 서버 HMR의 영향을 받지 않는다.

[구현 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-catalog.md) · [SPEC](../../docs/SPEC.md) · [기존 조회 명세](../../contracts/specs/lms.md)

## 학습자와 수강 현황

- migration 002와 seed를 실행하면 학습자 5명과 동의 원본이 생긴다. 학습자 5만 미동의다. 공개 API는 보호자 이메일을 마스킹하며 로그인·비밀번호는 없다. 없는 학습자는 404이고, 수강이 없는 유효 학습자는 빈 items다.
- 새 학습자만 가입일·활동 수준·월별 세션 수·선호 기기를 무작위로 채운다. 빈 DB의 초기 시드에는 세 가지 활동 수준이 모두 포함된다. 이 네 필드는 공개 프로필과 Document 기준 정보에 포함하지 않는다.
- 학습자 1은 기존 시연의 integer-m1(50%), python-first(16%), tense-basic(0%)를 이관한다. 학습자 2~5는 수강 없음이다. 시드 재실행은 기존 학습자·동의·수강 데이터를 덮어쓰지 않는다.
- 진도는 현재 영상·퀴즈 완료 비율을 정수 내림한다. completed_at이 있으면 콘텐츠가 늘어도 완강을 유지한다. 읽기 API는 수강/완료 기록을 생성하지 않는다. 최초 수강·완강 기록은 학습 이벤트 수신 트랜잭션에서 처리한다.
- 통합 검증은 학습자 분리, 마스킹, 빈 수강, 404, 16%/83% 내림, 과거 완강 유지와 브라우저 선택·새로고침·늦은 응답·오류 복구도 포함한다.

[학습자 연결 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-learners.md)

## 학습 기록 저장 (migration 003)

- GET `/v1/contents/:id`: 실제 영상 정보/퀴즈 문항·보기. 정답·해설 제외.
- GET `/v1/learners/:user/contents/:id/progress`: 서버 재생 위치·시청량·완료 여부.
- POST `/v1/learners/:user/events`: course_start, 영상 start/pause/resume/seek/rate_change/heartbeat/complete/replay, progress_update, quiz_start/retry. 공통 log_id(UUID), event_time(UTC ISO), user_id, content_id, device_os를 받는다. 영상은 position_sec/watched_sec/playback_rate 필수, seek는 previous_position_sec도 필수다.
- POST `/v1/learners/:user/quiz-submissions`: 공통 필드와 answers[{question_id,choice_index}]. 중복/누락/다른 퀴즈 문항/없는 보기를 거부한다. score는 요청으로 받지 않고 서버에서 계산하며 제출 성공에만 정답·해설을 반환한다.
- POST는 `LMS_WEB_ORIGIN`과 일치하는 Origin 헤더를 요구한다. 웹 프록시 실행 환경에도 같은 `LMS_WEB_ORIGIN`을 전달한다. 로그인 없는 데모이며 Origin 검사는 사용자 인증이 아니다.
- 같은 요청 ID/내용의 재전송은 같은 결과, 다른 내용은 409. 원본·문항별 답·진도·수강·완료·Outbox는 함께 커밋/롤백한다. 최초 이벤트는 과거 24시간~미래 5분 범위만 허용한다. 시청량과 완료는 감소하지 않고 오래된 기록이 재생 위치/마지막 수업을 덮지 않는다.
- 영상은 명세대로 90% 재생 위치에서 video_complete, 퀴즈는 제출 성공으로 완료한다. 강좌 진도는 완료 콘텐츠 비율, 강좌 진도 90% 도달 시 completed_at을 저장한다. 시연 영상의 재생 시간을 사용하는 데모이며 실제 영상 파일은 아직 연결하지 않았다.
- 학습 화면·사이드바는 API 카탈로그를 사용한다. 기존 localStorage 미리보기 완료는 반영하지 않는다. 일반 이벤트는 이 탭의 sessionStorage 큐에서 같은 ID로 재시도하고 퀴즈 실패는 답을 보존해 재제출한다. 서버에 저장되기 전에는 완료/점수를 보여 주지 않는다.
- 학습 로그와 상세 메시지를 lms_outbox에 기록한다. 외부 발행·Document 소비와 보호자 동의 변경은 아래 안내를 따른다. 수강평 전달은 아래 안내를 따르며 감정 분석은 [별도 워커](REVIEWS.md)로 실행한다.

`test:integration`은 실제 HTTP/MySQL의 동시 중복 요청·서버 채점·학습자 분리·오래된 이벤트·Outbox 실패 롤백을 포함한다. Playwright 옵션을 켜면 제출 실패 후 재시도, 완료 새로고침 유지와 학습자 전환도 확인한다.

[학습 저장 설계](../../tracks/fullstack/docs/adr/ADR-20261216-lms-learning-events.md)

구현 계약은 shared Zod를 기준으로 한다. 기존 초안 대비 학습자 ID를 경로/본문에서 교차 검사하며, 제출은 문항 ID별 선택(null은 미응답)으로 받는다. 저장 완료 응답은 200으로 통일하고 영상/퀴즈 조회는 공통 contents 경로를 사용한다. 공유 contracts 원문 변경은 포함하지 않는다.

## Outbox 발행

학습 원본과 함께 저장된 Outbox를 별도 `start:publisher` 워커가 SNS로 전달한다. migration 004, 전용 DB/IAM 권한과 토픽 설정이 필요하다. 실행·재시도·Document 수신·로컬 통합 검증은 [LMS → Document 전달 안내](../document/LMS_DELIVERY.md)를 따른다. 발행기와 Document 수신기는 별도 프로세스다. 클러스터가 중지된 동안에는 배포 이력만으로 실제 이벤트 전달 여부를 판단할 수 없다.

## 보호자 동의와 기준 정보

내 학습 화면에서 동의를 저장한다. migration 005, 변경 이력·중복/버전 충돌 처리, 기준 정보 스냅샷/Outbox 및 발송용 내부 동의 API는 [실행 안내](CONSENT_REFERENCE.md)를 따른다.

migration 007 이후에는 [강좌 종료·복원과 기준 정보 삭제 동기화](CONSENT_REFERENCE.md#강좌-종료와-원본-삭제-반영)를 지원한다. 종료한 강좌는 목록에서 제외하고 새 수강을 차단한다. 기존 수강생은 상세 조회와 학습을 계속할 수 있다.

학습자 계정 탈퇴와 개인정보 파기는 [설계안](../../tracks/fullstack/docs/design/2026-12-18-lms-learner-erasure.md) 단계다. 보호자 동의 철회나 카탈로그 삭제 동기화로 학습자 데이터를 파기하지 않는다.

## 별점·수강평

강좌 상세에서 수강평을 작성·수정하고 조회한다. API·migration 006·Document 전달·분석 후속 경계는 [수강평 안내](REVIEWS.md)를 따른다.
