# 서비스 간 이벤트 계약을 AsyncAPI 3.0으로 쓴다

- 날짜: 2026-12-14
- 상태: 제안 (2026-12-14 사용자 결정 "AsyncAPI 도입, ADR 작성". SPEC에 없는 도구라 팀장 승인 후 승인으로 바꾼다. SPEC 기술 스택 표 갱신은 별도 harness PR)
- 범위: `contracts/asyncapi/`(새 폴더), 이벤트 생산·소비 서비스(lms_api, document, doc_export, ailab, omoki)
- 관련: [계약 공통 규칙](../../../../contracts/common-rules.md) 1·10·13장, [이벤트 명세](../../../../contracts/specs/events.md)

## 배경

- v8은 서비스 사이를 Outbox → SNS → SQS 이벤트 8종으로 잇는다. 생산자와 소비자가 다른 서비스라 payload가 어긋나기 쉽다.
- 지금 이벤트 계약은 사람이 읽는 명세(`contracts/specs/events.md`)뿐이다. 합의가 끝나면 기계가 읽는 형식으로 옮겨야 한다(공통 규칙 1장).
- 사용자 API는 OpenAPI 3.1로 옮기기로 했다. 이벤트도 같은 수준의 기계용 명세가 있어야 문서 화면, 예시 메시지, 자동 검사를 만들 수 있다.
- 이전 초안은 "새 도구라 쓰지 않는다"고 적고 JSON Schema 파일만 두려 했다. 2026-12-14 결정표에서 이를 고쳐 AsyncAPI를 쓰기로 했다.

## 선택지

| 안 | 내용 | 장점 | 단점 |
|---|---|---|---|
| A. JSON Schema 파일만 | 이벤트마다 payload 스키마 파일 | 도구가 적다 | 토픽·큐·메시지 속성·생산자·소비자를 표현할 곳이 없어 명세 문서와 따로 놀게 된다 |
| **B. AsyncAPI 3.0** | 채널(SNS 토픽·SQS 큐), 메시지, 봉투를 한 파일에 쓰고 payload는 JSON Schema로 둔다 | 이벤트 계약의 표준 형식. OpenAPI와 구조가 비슷하다. 문서 화면·검사 도구가 있다 | 새 형식과 CLI를 익혀야 한다 |
| C. 코드(zod)에서 생성 | `@papers/schemas`에서 만든다 | 코드와 항상 같다 | 생성 도구를 따로 골라야 하고, 사람이 합의하는 문서가 코드 뒤로 밀린다 |

## 결정 (제안)

**B안.** `contracts/asyncapi/papers.events.v1.yaml` 하나에 이벤트 8종을 쓴다.

- 채널: SNS 토픽 4개와 SQS 큐(LMS 상세 큐 포함), doc_export 직통 큐
- 메시지: 이벤트 이름(`lms.learning_log.recorded` 등)마다 하나. payload 필드 이름은 공통 규칙대로 `snake_case`
- 봉투: `event_id`·`type`·`version`·`occurred_at`·`producer`·`traceparent`·`payload`를 공용 스키마로
- 메시지 속성: `type`·`version`, LMS는 `message_type`
- 검사: `@asyncapi/cli`의 `validate`를 계약 PR에서 실행한다. 버전은 정확히 고정해 `devDependencies`로 둔다. 런타임 의존성은 추가하지 않는다.
- 코드: 서버·소비자가 실제로 검사하는 것은 지금처럼 `@papers/schemas`의 zod 스키마다. AsyncAPI 파일과 zod가 다르면 계약 PR에서 명세를 먼저 고친다(공통 규칙 13장).

## 영향

- `contracts/asyncapi/` 폴더가 생긴다. 이벤트 명세(`specs/events.md`) 합의가 끝난 뒤 옮긴다.
- 루트에 `@asyncapi/cli` 개발 의존성이 하나 늘어난다. 버전은 도입 PR에서 고른다.
- SPEC 기술 스택 표에 "이벤트 계약: AsyncAPI 3.0"을 더하는 harness PR이 필요하다.

## 되돌리기

- AsyncAPI 파일은 계약 문서일 뿐 실행 코드가 의존하지 않는다. 그만 쓰기로 하면 폴더와 CLI 의존성을 지우고 JSON Schema 파일만 남기면 된다.
