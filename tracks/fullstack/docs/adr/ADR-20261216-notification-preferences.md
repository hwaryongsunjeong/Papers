# 내 알림 설정 v2 연결

- 문서·라이브러리 연결 다음 작업으로 STATUS에 남아 있는 알림 설정 변경을 연결한다. 기존 Identity 계약의 GET/PUT `/v2/me/notification-preferences`를 구현하며 공개 계약과 DB 스키마는 바꾸지 않는다.
- 공유 Zod에서 comments/review/summary 세 boolean을 모두 요구하고 추가 필드를 거부한다. 기본값은 기존 계약대로 true/true/false다. 소유자는 세션에서만 결정하며 공통 guard가 로그인·활성 계정·비밀번호 변경 의무·CSRF를 검사한다.
- 기존 notification_preference 테이블에 원자적 upsert로 저장한다. 전체 PUT이므로 서로 다른 기기에서 저장하면 마지막 요청이 최종 상태가 된다. Identity 내부 사용자 API를 이미 사용하는 Document는 다음 알림 생성부터 설정을 반영한다. 기존 알림은 지우지 않는다.
- 계정 설정 화면에 명시적 저장/변경 취소를 제공한다. 사용자별 query key, 요청 중 입력 잠금, 조회 재시도 및 저장 실패 시 입력 유지를 적용한다. summary 설정은 저장하며 보고서 생성·전송 기능 자체를 추가하는 작업은 아니다.
- 격리 Identity/Document 통합 검증에서 설정 조작을 SQL 대신 실제 사용자 API로 수행하여 댓글 및 검토 알림의 수신 제외·재개를 확인한다.
