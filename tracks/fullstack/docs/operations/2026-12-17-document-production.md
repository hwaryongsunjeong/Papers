# Document 후속 백엔드 운영 반영

사용자 승인 범위: 남은 PR 순차 머지, 운영 백엔드 배포 및 실제 경로 확인. Qwen 자동 보고서는 구현이 아닌 후속 계획이다.

## 머지·배포

- #176은 사용자 측에서 이미 머지. #186(내보내기·메일) → #190(강좌 집계·초안·AI Lab 수신) 순서로 머지했다. #190에 최신 main을 병합해 #176/#189를 보존했다.
- #191 Terraform 큐·SNS·IAM/SSM 연결 → #192 워커·LMS 내부 API → #193 승인된 Chromium 예외 → #194 검증 후 내보내기 활성화 순서로 머지했다.
- Document 이미지 `f1806f26556d5cc54b97a2e34f1db202a0fdf695`를 API·내부 API·워커에 배포했다. LMS 내부 API는 기존 LMS 이미지의 `internal-main.js`를 사용한다.
- 운영 RDS의 기존 001~014 체크섬을 확인하고 015~021을 적용했다. 임시 migration Job/ConfigMap은 정리했다.
- Terraform foundation apply: 0 add / 2 change / 0 destroy. data apply: 12 add / 0 change / 0 destroy. IAM 두 정책의 AccessAnalyzer 검증에 findings가 없었다.
- Secrets Manager/ExternalSecret으로 내부 서비스 토큰을 전달한다. 값은 저장소·채팅·로그에 남기지 않는다.
- 신규 워커 7개와 LMS 내부 리스너를 배포했다. 기존 노드에서 실행하며 노드·GPU를 증설하지 않았다.

## 실제 운영 검증

- 실제 Identity 로그인 후 강좌 대시보드 6개 조회, 학습 로그 통합본 생성, 강좌 초안 및 확정 문서 생성. 비로그인 조회 401.
- 강좌 최초 집계 실행 및 refreshed_at 확인. 현재 보고서 문장 출처는 `template`이며 Qwen은 아직 연결하지 않았다.
- 실제 내보내기 서비스 → Outbox → 전용 SNS → SQS → 상시 워커 → 버전 관리 S3 → 서명 다운로드: CSV 501 bytes, PDF 106,085 bytes. PDF 헤더와 다운로드 크기를 확인했다. 이 단계는 전역 플래그를 열기 전 단일 검증 프로세스만 활성화했다.
- 이후 #194로 전역 내보내기 요청을 활성화하고 Document API를 재시작했다. 실제 로그인으로 공개 HTTP 요청·상태 조회·다운로드 API를 호출해 ready 및 PDF 106,085 bytes를 다시 확인했다.
- LMS 동의 내부 API: 토큰 없음 401, 올바른 토큰과 존재하지 않는 유효 ID 404. AI Lab 내부 상태 API: 토큰 없음 401, 올바른 토큰 200.
- 검증용 사용자·세션 삭제. 확정 문서는 일반 DELETE가 잠금 정책으로 409이므로, 생성한 문서 ID/작성자를 한정해 소프트 삭제하고 변경 Outbox를 기록했다. 내보내기는 만료 처리 후 S3 버전 삭제/스냅샷 정리를 실행했다. 감사·멱등 레코드는 유지한다.
- 실제 메일은 보내지 않았다. AI Lab 생산자가 발행한 실제 보고서 이벤트 전달은 이번 검증에 포함하지 않았다.

## 아직 일반 사용을 열지 않은 항목

- 학부모 메일: 워커·큐·SES 도메인 및 동의 API 연결은 준비됐다. SES 계정이 sandbox이므로 `DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED=false`. 프로덕션 액세스 승인 후 수신 동의가 있는 통제된 주소로 실발송을 검증하고 활성화해야 한다.
- AI Lab: Document 수신 워커와 상태 API는 기동했다. AI Lab의 Bearer 전달 및 기능 토글은 담당자가 연결해야 한다. 다른 트랙 코드를 대신 수정하거나 토글을 켜지 않았다.
- 웹: #176 양식을 유지하며 API 연결은 별도 작업이다. 이번 백엔드 배포를 웹 전체 연결 완료로 해석하지 않는다.
- PDF·메일 워커에만 사용자가 승인한 컨테이너 seccomp Unconfined 예외가 있다. Chromium 자체 sandbox, 비루트, 권한 상승 금지, read-only root, drop ALL은 유지한다. 제한된 노드 seccomp 프로파일을 준비하면 예외를 대체할 수 있다.

## 추적

- Document CI: 50006564453
- Terraform plan: foundation 50007254039 / data 50007258576
- Terraform apply: foundation 50007705878 / data 50007711410
- 인프라 결정: [운영 연결 ADR](../../../../infra/docs/adr/ADR-20261217-document-runtime.md)
- 후속: [Qwen 자동 보고서 계획](../design/2026-12-17-qwen-dashboard-reports.md)
