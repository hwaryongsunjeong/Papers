# v8 전환 현황

제품 요구와 서비스 경계의 기준은 [기획서 v8](Papers_기획서_v8.md)과 [SPEC](../SPEC.md)이다. 이 문서는 목표와 기존 구현을 구분한다. v7 당시 기록은 [v7 전환 현황](v7-transition.md)에 남긴다.

- Identity·Document의 기존 구현은 회사·스페이스 및 개별 문서 접근 모델이다. v8의 부서·역할·문서 권한과 다르며 DB 및 API 전환이 필요하다.
- `lms_api`, `lms_web`, `omoki`, `ailab`은 초기 구성 단계다. 목표 아키텍처의 이벤트·검색·실험 연동이 구현됐다는 뜻이 아니다.
- 서비스별 MySQL 스키마·전용 계정, LMS→Document와 Document→오목이의 Outbox·SNS·SQS·DLQ, `document` 내부 CQRS 2단계(코드 분리 + 대시보드 집계 테이블), `lms_api` 기반 강의별 분석 보고서(`lms_course`) 추가, 그리고 PDF/CSV 내보내기·학부모 SES 발송을 전담하는 SQS 비동기 워커(`doc_export`) 분리는 목표다.
- API·이벤트 스키마, 오류 및 DLQ 재처리, 기존 데이터 전환, 메일 예약 실행·재시도·중복 방지는 담당 팀이 설계한다. 인증·권한의 상세 설계는 인프라 아키텍처 논의에서 다룬다.
- 오목이 가드레일은 보안 담당, AI Lab 실험 세부사항은 AI 담당이 정한다. 인프라 아키텍처는 후속 작업이다.
