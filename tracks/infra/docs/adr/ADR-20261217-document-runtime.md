# Document 후속 백엔드 운영 연결

사용자가 PR #186/#190 순차 머지와 운영 반영을 요청했다. 두 PR은 머지됐고 운영 Document에 015~021을 적용했다. 이번 인프라 후속은 기존 내보내기 SQS/S3/Pod Identity를 재사용하고 코드에 필요한 권한과 전용 이벤트 경로를 연결한다.

- Document 변경 이벤트와 내보내기/메일 이벤트는 별도 SNS topic으로 구분한다. 기존 오목이 소비자에 작업 메시지를 전달하지 않는다.
- 기존 export SQS에 전용 topic raw 구독을 추가하고, 메일은 독립 queue/DLQ로 만든다.
- Document 역할에 버전 지정 S3 읽기와 AI Lab DLQ 전송, doc-export 역할에 버전 관리 확인/개별 버전 삭제 및 메일 큐 소비/DLQ 전송을 추가한다. 다른 역할·정책은 변경하지 않는다.
- Terraform 저장 plan의 생성/변경/삭제 항목을 확인하고 적용한다. Kubernetes 신규 워커/요청 활성화는 리소스 준비 후 별도 커밋으로 반영한다.
- SES paperbird.cloud는 검증됐으나 계정이 sandbox다. 일반 학부모 메일 실발송은 별도 프로덕션 액세스가 필요하며 이 작업에서 실제 학부모에게 메일을 보내지 않는다.
- 운영 shared Qwen3-14B 및 GPU replicas는 변경하지 않는다. 보고서 생성 모델 연결은 사용자 요청대로 별도 구현 계획으로 정리한다.
