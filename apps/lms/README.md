# 미니 LMS

[기획서 v7](../../docs/product/Papers_기획서_v7.md) 10장의 미니 LMS 자리다. Papers와 분리된 로그인 전용 학습 사이트이며, 학습자 5명이 강좌를 고르고 영상 시청·퀴즈 응시를 할 때마다 학습 로그를 Papers 수집 API로 보낸다. 고객사 LMS를 흉내 내는 데모용이라 화면은 단순하게 만든다.

현재는 README만 있다. 담당 트랙·프레임워크·저장소는 정해지지 않았다 `[설계 필요]` ([BOUNDARIES](../../docs/BOUNDARIES.md), [SPEC](../../docs/SPEC.md)).

## 기획서가 정한 것 `[확정]`

- 학습자 계정(`learners`)은 이 앱이 소유하고 Papers 직원 계정(`users`)과 테이블을 분리한다. 학습자 계정으로 Papers에 로그인할 수 없다.
- 학습자 가입 화면(`/signup`)에서 "내 학습 데이터를 부모(보호자)에게 전달하는 것에 동의합니다"를 체크하면 그것을 부모 동의로 처리한다. 가입·시드 때마다 학습자 사본(이름·부모 이메일·동의 여부)을 `POST /api/ingest/learners`로 Papers에 보낸다.
- 학습자 이름과 부모 이메일은 시드 더미다: `learner01`~`learner05`, "학습자 1"~"학습자 5", `parent01@example.com`~`parent05@example.com`. `learner05`만 동의 미체크로 시드한다. 비밀번호는 환경변수에서 읽고 코드에 쓰지 않는다.

## 기획서의 기본값 (구현 시 `// DEFAULT:` 주석)

| 화면 | 라우트 |
| --- | --- |
| 로그인 | `/login` |
| 가입 | `/signup` |
| 강좌 목록 | `/courses` |
| 강좌 상세(수업 영상·퀴즈 탭) | `/courses/:id` |
| 영상 | `/courses/:id/videos/:vid` |
| 퀴즈 | `/courses/:id/quizzes/:qid` |

- 콘텐츠: 강좌 3개, 강좌당 영상 2개·퀴즈 2개(퀴즈당 객관식 5문항). 점수는 정답 수 ÷ 문항 수 × 100(정수).
- 학습 로그 이벤트: `course_start`, `video_start`, `progress_update`(10% 단위), `quiz_submit`(score는 이 이벤트에서만). 필드는 `log_id`(UUID), `event_time`(ISO 8601 UTC), `user_id`, `content_id`, `event_name`, `progress_status`, `score`, `schema_version`(`1.0`), `batch_id`(`batch_YYYYMMDD_HHmmss`), `device_os`.
- 이벤트는 발생 즉시 `POST /api/ingest/learning-logs`(서비스 토큰)로 보낸다. 실패 시 메모리 큐에 쌓아 3회 재시도하고, 그래도 실패하면 로그만 남기고 학습 화면은 막지 않는다. Papers는 `log_id`가 이미 있으면 무시한다.
- 샘플 학습 로그 약 200건을 시드에 포함한다.

검사 진입점(`format`/`lint`/`typecheck`/`test`/`build`)은 구현 때 정의하고 이 README에 적는다.
