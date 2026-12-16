# LMS 별점·수강평과 Document 전달

- 상태: 사용자 요청으로 구현·검증. DB/API 변경은 PR에서 팀장 리뷰 대상.
- 브랜치: `feat/fullstack/lms-reviews`, 동의·기준 정보 브랜치의 후속이다.
- 기준: 기획서 v8 수강평 감정 분석 규칙, `contracts/specs/lms.md` 수강평 절, `contracts/specs/events.md`의 `lms.review.changed`.

## 저장과 공개 계약

학습자·강좌마다 수강평 하나를 보장한다. 별점은 정수 1~5, 본문은 공백 정리 후 1~2000자다. 수강 기록이 없으면 서버에서 409 NOT_ENROLLED로 거절한다. 처음 쓸 때의 완강 여부를 저장하고 이후 완강/수정에도 변경하지 않는다. 삭제 API는 제공하지 않는다. 로그인 없는 데모 학습자 선택 정책을 유지한다. Origin 검사는 인증이 아니다.

PUT `/v1/learners/:user/reviews/:track`는 처음 저장하면 201, 수정/재시도면 200을 반환한다. 기존 계약 초안의 rating/text에 request_id(UUID)와 expected_version(최초 0)을 추가한다. 공개 응답에는 version을 추가하고 GET 같은 경로는 선택 학습자의 기존 후기와 can_review를 반환한다. 프론트·API는 shared Zod를 기준으로 함께 연결한다. 공통 contracts 파일 변경은 이번 fullstack 커밋에 섞지 않는다.

학습 이벤트와 같은 learning_lock을 사용해 완료 기록과 최초 후기의 완강 여부를 직렬화한다. 요청 ID는 학습자·강좌·내용·기대 버전의 해시와 함께 저장한다. 같은 ID/내용의 재시도는 현재 후기를 반환하고 다시 수정/발행하지 않는다. 다른 내용은 409 IDEMPOTENCY_CONFLICT, 오래된 버전은 409 VERSION_CONFLICT다. 새 요청이라도 본문·별점이 같으면 요청만 기록하고 버전·Outbox는 늘리지 않는다. 원본·요청 기록·Outbox는 같은 트랜잭션이다.

목록 GET `/v1/tracks/:track/reviews`는 작성 최신순·별점 높은순/낮은순을 지원한다. 동률은 created_at DESC, review_id DESC로 정렬한다. 커서는 공개 목록용 base64url이며 서명을 인증 수단처럼 사용하지 않는다. 강좌·정렬 조건을 검증하고 limit 기본 20/최대 100을 적용한다. 정렬 키가 바뀌는 수정 중에는 페이지 사이 위치가 달라질 수 있다. 내 후기 조회는 목록 페이지와 독립적이다.

강좌 목록/상세의 평균 별점은 DB AVG를 소수 첫째 자리로 반올림하고 실제 후기 수를 반환한다. 공개 후기에는 이름·별점·본문·작성 당시 완강 여부·시각·버전만 반환하며 이메일이나 감정 분석은 노출하지 않는다.

## 감정 분석 경계

새 후기와 본문 변경은 analysis=pending, mentions=[]로 저장한다. 별점만 바뀌면 기존 분석/멘션을 보존한다. text_version은 본문 변경 때만 증가해 후속 분석 워커가 오래된 본문의 결과를 반영하지 않도록 사용할 수 있다. source_version은 후기/분석 전체 상태의 순서다.

이번에는 외부 LLM 호출·분석 작업 실행·분석 재시도 워커를 구현하지 않는다. pending은 미분석 상태이며 완료된 것처럼 표시하지 않는다. 점수 범위는 확정되지 않아 finite number만 검증한다. 분석 완료 시 source_version 증가와 전체 상태 Outbox 발행을 같은 트랜잭션에 포함해야 한다. 감정 항목 기준 정보와 분석 정책은 후속이다.

## Document 전달

`lms.review.changed` 전체 스냅샷을 기존 lms_outbox에 저장하고 SNS message_type=review로 기본 큐에 발행한다. source_created_at/완강 여부는 불변, source_version은 증가하며 이름·이메일은 싣지 않는다.

Document는 별도 document_lms_review 사본과 Inbox를 같은 트랜잭션으로 저장한 뒤 ack한다. 같은 event_id는 중복 제거하고, 같은 source_version의 다른 내용이나 리뷰 ID/학습자/강좌/최초 작성 정보 변경은 롤백한다. 최신 버전이 먼저 오더라도 과거 메시지가 덮지 않는다. 분석/멘션도 전체 교체한다. 기준 정보가 아직 도착하지 않아도 수신하며 다른 서비스 DB를 직접 읽지 않는다.

## 프론트와 검증

강좌 상세에 별점 선택·수강평 작성/수정·정렬 목록을 추가한다. 저장 중 중복 클릭 방지, 실패 시 같은 요청 ID·입력 유지, 버전 충돌 재조회, 학습자 전환 및 늦은 응답 격리를 제공한다. 공개 본문은 React 텍스트로 렌더링한다.

공유 계약과 실제 HTTP/MySQL에서 입력·Origin·수강 제한·중복/동시 요청·완강 불변·분석 보존/초기화·Outbox 실패 롤백·정렬/커서·실제 평균을 검증한다. LocalStack의 실제 SNS/SQS 워커로 리뷰 전달·최신 버전 선도착·중복/충돌·사본 실패 롤백을 확인한다. 브라우저에서 생성·수정·503 재시도·새로고침·409·학습자 전환·모바일을 확인한다. 실행 결과는 STATUS에 기록한다.
