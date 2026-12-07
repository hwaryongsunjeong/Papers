# ADR-12: 분리된 Identity·Document 서비스의 MySQL 영속화

- 날짜: 2026-12-02
- 상태: 승인됨 (2026-12-02 팀장: “제안한 DB·API·mysql2 도입 승인”)
- 관련: #12, #27, SPEC 서비스 경계

## 제안
NestJS Identity·Document를 각각 실행하며 MySQL identity/document 스키마를 분리한다. mysql2 드라이버와 parameterized SQL, 명시적 SQL 마이그레이션을 사용한다. ORM은 추가하지 않는다. DB 스키마와 사용자 API 제안은 [구체 설계안](../design/2026-12-02-backend-proposal.md)에 명시한다.

서버 세션 쿠키와 crypto.scrypt는 #27의 기존 승인 결정을 따른다. 브라우저 프리뷰 권한은 실제 서버 권한에 적용하지 않는다. 로컬 개발 DB를 대상으로 하며 기존 팀 DB·배포 환경은 변경하지 않는다. DB 장애 시 메모리 대체를 하지 않고 오류를 반환한다.

## 대안과 영향
메모리 저장은 기존 프로토타입 ADR에 있으나 현재 SPEC의 영속화 목표를 만족하지 않는다. ORM 도입은 추가 스택 결정을 늘리므로 지금 선택하지 않는다. 명시적 SQL은 마이그레이션·트랜잭션·쿼리를 직접 관리해야 한다.

## 승인 범위
mysql2 신규 의존성, 설계안의 DB 초안 및 /v1 사용자 API 초안. 승인 전 SQL 적용·공개 contracts 변경은 하지 않는다. 교차 서비스 내부 계약·S3/Outbox 실제 발행은 별도 협의 대상이다.
