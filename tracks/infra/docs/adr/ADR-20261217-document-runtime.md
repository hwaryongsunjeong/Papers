# Document 후속 백엔드 운영 연결

사용자가 PR #186/#190 순차 머지와 운영 반영을 요청했다. 두 PR은 머지됐고 운영 Document에 015~021을 적용했다. 이번 인프라 후속은 기존 내보내기 SQS/S3/Pod Identity를 재사용하고 코드에 필요한 권한과 전용 이벤트 경로를 연결한다.

- Document 변경 이벤트와 내보내기/메일 이벤트는 별도 SNS topic으로 구분한다. 기존 오목이 소비자에 작업 메시지를 전달하지 않는다.
- 기존 export SQS에 전용 topic raw 구독을 추가하고, 메일은 독립 queue/DLQ로 만든다.
- Document 역할에 버전 지정 S3 읽기와 AI Lab DLQ 전송, doc-export 역할에 버전 관리 확인/개별 버전 삭제 및 메일 큐 소비/DLQ 전송을 추가한다. 다른 역할·정책은 변경하지 않는다.
- Terraform 저장 plan의 생성/변경/삭제 항목을 확인하고 적용한다. Kubernetes 신규 워커/요청 활성화는 리소스 준비 후 별도 커밋으로 반영한다.
- SES paperbird.cloud는 검증됐으나 계정이 sandbox다. 일반 학부모 메일 실발송은 별도 프로덕션 액세스가 필요하며 이 작업에서 실제 학부모에게 메일을 보내지 않는다.
- 운영 shared Qwen3-14B 및 GPU replicas는 변경하지 않는다. 보고서 생성 모델 연결은 사용자 요청대로 별도 구현 계획으로 정리한다.

## 워커 배포

- 기존 Document 이미지/CI 태그 갱신 파일에 강좌 집계·초안 정리·AI Lab 수신·내보내기/메일 publisher와 consumer를 추가한다. LMS 현재 동의 조회 전용 내부 리스너(4031)를 기존 LMS 이미지로 배포하며 외부 HTTPRoute는 만들지 않는다.
- 신규 예약 CPU는 합계 110m(10m×6 + 25m×2), 메모리는 1280Mi다. 당시 CPU 노드 예약 3660m/3920m 범위 안에서 배치하며 노드·GPU 수는 바꾸지 않는다.
- 서비스 토큰은 Secrets Manager `papers/document/runtime`에서 ESO로 주입한다. 원문 값은 저장소·로그에 남기지 않는다. AI Lab의 보고서 기능 토글은 담당자 인증 헤더 연결 전까지 유지한다.
- 내보내기/메일 요청 플래그는 초기 false. IAM·큐·워커·내보내기 검증을 마친 뒤 별도 활성화한다. SES sandbox에서 일반 학부모 발송은 활성화하지 않는다.
- Chromium 기본 RuntimeDefault에서는 사용자 네임스페이스 샌드박스 기동이 실패했다. 별도 비루트 임시 Pod에서 seccomp Unconfined + Chromium 자체 sandbox 기동은 성공했다. 실제 PDF/메일 워커에 그 예외를 적용하는 것은 사용자 확인 대기이며 현재 배포 파일에는 반영하지 않았다.

## Chromium 예외 승인

사용자가 2026-12-17 PDF까지 운영 검증하도록 명시 승인했다. PDF를 실행하는 export/mail 워커 컨테이너 두 개에만 `seccompProfile: Unconfined`를 적용한다. Pod 기본 RuntimeDefault와 다른 워크로드는 유지한다. 비루트 UID 1000, capabilities drop ALL, 권한 상승 금지, 읽기 전용 루트 및 Chromium 자체 샌드박스는 유지하며 `--no-sandbox`는 사용하지 않는다. 이 예외는 컨테이너 시스템 호출 필터를 완화한다. 향후 노드에 검증된 제한 seccomp 프로파일을 배포하면 대체한다. 내보내기 요청은 실제 PDF 전달 확인 후 활성화하고 메일 요청은 SES sandbox 때문에 비활성으로 유지한다.

## 내보내기 활성화

#193 후 실제 큐 전달 및 S3 버전 파일 다운로드(CSV 501 bytes, PDF 106,085 bytes)를 확인했다. `DOCUMENT_EXPORT_REQUESTS_ENABLED=true`를 반영하고 API를 재시작한다. 검증 계정/세션은 제거하고 검증 문서는 소프트 삭제와 변경 Outbox로 정리했다. 메일 일반 요청은 계속 false다.
