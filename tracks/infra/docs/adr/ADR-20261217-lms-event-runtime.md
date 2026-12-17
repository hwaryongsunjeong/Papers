# ADR-20261217: LMS API 및 서비스 이벤트 워커 운영 배포

- 상태: 배포 요청 승인, main 반영 및 Terraform 적용 대기
- 범위: infra (GitOps, foundation/data/cluster Terraform)
- 승인 근거: 사용자의 LMS API·이벤트 워커 배포, 환경 연결, 실제 이벤트 전달 검증 요청

## 문제

LMS API CI가 이미지를 발행했지만 Argo CD 애플리케이션과 Deployment가 없었다.
LMS 웹에는 LMS_API_URL/LMS_WEB_ORIGIN이 없었다. LMS publisher용 Pod Identity 역할과
Document receiver가 요구하는 별도 detail 큐도 없었다. 기존 LMS 큐 구독은 필터가 없었다.

## 결정

- LMS API는 lms namespace의 ClusterIP:4030으로만 제공하고 웹의 서버 프록시로 접근한다.
- 비밀번호는 papers/lms/db → External Secrets, DB 연결은 기존 공식 RDS CA로 TLS 검증한다.
- API Pod에는 AWS 권한을 주지 않는다. LMS publisher만 전용 ServiceAccount/Pod Identity로 LMS SNS에 발행한다.
- 기존 papers-document-lms-events는 log/reference/review용으로 유지한다. papers-document-lms-details와 전용 DLQ를 추가해 learning_detail을 분리한다.
- Document worker는 기존 papers/document Pod Identity를 사용하며 상세 큐 소비 권한만 추가한다.
- worker image는 각 API의 deployment.yaml에 함께 두어 기존 CI의 이미지 갱신 대상에 포함한다.
- 의존 리소스가 없는 상태에서 재시도/오류를 반복하지 않도록 LMS publisher와 receiver는 replicas=0으로 준비한다.
  Terraform 및 구독 필터 반영 확인 후 두 워커를 1로 변경하는 후속 GitOps 변경으로 활성화한다.
- 기존 Document publisher는 현재 IAM 역할로 동작하므로 1개로 배포한다.
- main은 사람이 머지한다. 이 PR만으로 전체 LMS 전달 경로가 완료된 것으로 표시하지 않는다.

## 적용 순서

1. main에 배포 설정을 반영한다. 기존 수동 배포한 새 리소스를 Argo CD가 인계받는다.
2. Terraform foundation plan/apply: LMS role/정책/SSM, Document 상세 큐 소비 권한.
3. Terraform data plan/apply: detail 큐/DLQ/구독/SSM, 기존 LMS 구독 필터.
4. Terraform cluster plan/apply: LMS publisher Pod Identity association.
5. SNS 구독 필터의 최대 15분 전파 시간을 고려해 실제 설정과 전달을 확인한다.
6. receiver를 먼저, publisher를 다음으로 1개 기동한다. log_id/event_id로 API→Outbox→SNS/SQS→Document를 확인한다.
7. 웹 /api/catalog 경유 요청과 재전송 멱등성, DLQ·오류·재시작을 확인한다.

각 plan에서 이 범위 외 삭제·교체가 발견되면 적용하지 않고 분리한다. 로컬 운영자 권한 대신 기존
GitHub OIDC Terraform workflow를 사용한다. 현재 workflow는 main에서만 실행된다.

## 근거

- [EKS Pod Identity trust](https://docs.aws.amazon.com/eks/latest/userguide/pod-id-role.html)
- [SNS filter policy propagation](https://docs.aws.amazon.com/sns/latest/dg/sns-subscription-filter-policies.html)
- LMS receiver 구현: apps/document/src/learning/main.ts (서로 다른 두 큐 필수)
