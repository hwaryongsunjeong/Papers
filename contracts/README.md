# 서비스 계약

사용자용 API와 서비스 간 내부 API의 OpenAPI, 비동기 이벤트 스키마와 공통 입출력 예시를 이곳에서 관리한다. 첫 연동 대상은 Document 스냅샷·권한 확인, RAG 검색이다. [기획서 v7](../docs/product/Papers_기획서_v7.md) 기준의 후보는 미니 LMS → Papers 수집 API(`POST /api/ingest/learning-logs`, `POST /api/ingest/learners`, 서비스 토큰 인증, `log_id` 멱등)와 AI LAB 실행 API(`/api/lab/runs`)이며 모두 합의 전이다 `[설계 필요]`. ABSA 대시보드·주간 보고서는 v7에 없어 보류한다. 실제 URL과 스키마는 생산자·소비자 합의 후 등록한다.

공개·내부 계약 변경은 `contracts` 트랙 브랜치·PR과 팀장 승인 절차를 따른다. [BOUNDARIES](../docs/BOUNDARIES.md) · [서비스 경계](../docs/SPEC.md)
