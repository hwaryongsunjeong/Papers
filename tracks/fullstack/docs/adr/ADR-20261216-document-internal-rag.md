# Document 내부 색인·권한 API

- 날짜: 2026-12-16
- 범위: 사용자가 요청한 Document 오목이 내부 API·권한 검증 및 실제 색인 테스트
- 상태: 이 브랜치 구현. 운영 인증·배포 정책은 담당 트랙 협의 필요.

기존 내부 계약의 색인 목록/본문/readable을 구현한다. 공개 사용자 API에 색인 기능을 등록하지 않고 별도 loopback 기본 리스너를 사용한다. 로컬 연결 검증에는 indexer/rag별 별도 Bearer 키를 요구한다. 운영 mTLS·키 배포 정책을 대신 확정하지 않는다.

현재 오목이 source는 includeDeleted와 approved/deleted_at을, 검색 클라이언트는 check-many 응답의 version/content_hash를 사용한다. 공유 contracts나 타 트랙 코드를 바꾸지 않고 Document에 호환 필드와 내부 전용 어댑터를 추가한다. 공유 Zod는 새 입출력을 검증한다.

Document만 문서 권한을 결정한다. 역할·부서 전달값을 신뢰하지 않고 Identity API에서 현재 사용자 상태를 확인하며 기존 canRead 정책을 공유한다. 내부 프로세스는 SELECT 전용 Document DB 계정으로 실행 가능하다. 권한 조회 실패 시 결과를 제공하지 않는다. 본문과 권한 결과의 해시는 동일한 정규화 함수로 계산한다.

실제 DB/HTTP → 기존 오목이 구현 → Qdrant의 초기 색인·수정·삭제를 격리 테스트한다. 외부 모델 호출 없이 테스트 벡터를 사용한다. Outbox 발행이나 전체 RAG 답변 경로 완료를 뜻하지 않는다. 실행법·연결 예제·남은 작업은 [인계 안내](../../../../apps/document/INTERNAL_API.md)를 따른다.
