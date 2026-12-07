# LMS API

학습자 계정·강좌·영상·퀴즈·학습 로그를 관리하고 [LMS Web](../lms_web/README.md)에 API를 제공한다. 현재는 README만 있으며 API는 아직 구현하지 않았다.

## 데이터와 연동

- 학습자 계정(`learners`)을 소유하고 Papers 직원 계정(`users`)과 분리한다. 학습자 계정으로 Papers에 로그인할 수 없다.
- 학습자·학부모 이메일·동의 정보의 원본을 소유한다. 동의 변경은 이벤트로 Document에 전달하고, Document가 실제 발송 직전에 현재 동의를 확인할 API를 제공한다. 구체적인 계약은 풀스택이 정한다.
- 학습 로그 원본을 자기 MySQL 스키마에 저장하고 같은 트랜잭션에 Outbox 이벤트를 기록한다. SNS·SQS로 Document에 전달하며 Document는 대시보드·문서 생성용 사본을 저장한다. `log_id` 기준 중복 처리와 전달 지연을 고려하며 실패 처리는 DLQ를 사용한다. 재시도·재처리와 과거 로그 동기화는 풀스택이 설계한다.
- 학습자 이름·부모 이메일 시드는 가상 데이터다. `learner01`~`learner05`, “학습자 1”~“학습자 5”, `parent01@example.com`~`parent05@example.com`을 사용하며 `learner05`만 동의 미체크로 둔다. 비밀번호는 환경변수로 주입한다.

## 초기 콘텐츠와 로그

- 강좌 3개, 강좌당 영상 2개·퀴즈 2개, 퀴즈당 객관식 5문항을 기준으로 한다. 점수는 정답 수 ÷ 문항 수 × 100의 정수다.
- 이벤트는 `course_start`, `video_start`, `progress_update`(10% 단위), `quiz_submit`이며 `score`는 퀴즈 제출에만 포함한다.
- 필드는 `log_id`(UUID), `event_time`(ISO 8601 UTC), `user_id`, `content_id`, `event_name`, `progress_status`, `score`, `schema_version`(`1.0`), `batch_id`(`batch_YYYYMMDD_HHmmss`), `device_os`다.
- 샘플 학습 로그 약 200건을 시드에 포함한다.

백엔드는 MySQL을 사용하며 공용 인스턴스 안의 전용 스키마·계정으로 데이터에 접근한다. 상세 스키마·프레임워크와 검사 진입점은 풀스택이 정한다. 서비스 경계와 후속 결정은 [SPEC](../../docs/SPEC.md)을 따르며 초기 세부 기획은 [기획서 v8](../../docs/product/Papers_기획서_v8.md)을 참고한다.
