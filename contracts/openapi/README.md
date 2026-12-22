# Papers OpenAPI 3.1

공개 API와 내부 전용 API는 서로 다른 포트와 인증 정책을 사용한다. v1 Identity·Document 파일은 이전 클라이언트 참고용으로만 유지한다.

| 서비스 | 공개 API | 내부 전용 |
| --- | --- | --- |
| Identity | [4010 · 인증 및 계정](identity.v2.json) | [4011 · 사용자 조회](identity.internal.v2.json) |
| Document | [4020 · 문서, 보고서, 메일](document.v2.json) | [4021 · 색인, RAG, AI LAB](document.internal.v2.json) |
| LMS | [4030 · 강좌 및 학습](lms.v1.json) | [4031 · 동의 및 복구](lms.internal.v1.json) |

## 로컬 Swagger UI

저장소 루트에서 아래 명령을 실행하고 [Swagger UI](http://127.0.0.1:8080)를 연다. 상단 선택기에서 명세를 바꾼다. 로컬 파일만 읽고 온라인 검증과 요청 실행은 끈다. 실제 세션 쿠키와 내부 토큰을 입력하지 않는다.

~~~sh
docker run --rm -p 127.0.0.1:8080:8080 \
  -v "$PWD/contracts/openapi:/usr/share/nginx/html/specs:ro" \
  -e VALIDATOR_URL=none -e SUPPORTED_SUBMIT_METHODS='[]' \
  -e URLS='[{"url":"/specs/document.v2.json","name":"Document"},{"url":"/specs/identity.v2.json","name":"Identity"},{"url":"/specs/lms.v1.json","name":"LMS"},{"url":"/specs/document.internal.v2.json","name":"Document internal"},{"url":"/specs/identity.internal.v2.json","name":"Identity internal"},{"url":"/specs/lms.internal.v1.json","name":"LMS internal"}]' \
  swaggerapi/swagger-ui
~~~

## 권한과 상태

- 공개 API의 GET /health는 인증 없이 호출한다. Document 내부 리스너의 같은 경로는 Indexer 토큰이 필요하다.
- Identity 로그인 후 pb_session 쿠키를 사용한다. 변경 요청에는 허용된 Origin과 세션의 X-CSRF-Token을 함께 보낸다. 직원 생성과 임시 비밀번호 발급에는 UUID Idempotency-Key도 필요하다.
- 자동 보고서는 작업 완료 후 문서 상태가 review다. 같은 부서 팀장이 현재 version으로 approve 또는 reject를 요청한다. 반려 시 reason이 필수다. 승인 전 보고서 내보내기와 발송을 거절한다. 일반 문서는 draft 또는 rejected에서 수정 후 검토를 요청할 수 있다.
- 스키마는 [공유 Zod](../../packages/schemas/src)와 컨트롤러를 바탕으로 작성한 스냅샷이다. 변환·필드 간 제약과 상태별 오류는 [문서](../specs/document.md), [계정](../specs/identity.md), [학습](../specs/lms.md) 계약을 함께 본다. 경로나 필드가 바뀌면 명세도 갱신한다.
