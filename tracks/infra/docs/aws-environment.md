# AWS 환경과 담당 범위

이 문서는 Papers 프로젝트의 실제 운영 AWS 환경, 네트워크 진입 경계, 계정·권한 운영 기준을 최신 코드(`infra/terraform/`, `infra/argocd/`) 기준으로 정리한다. 전체 아키텍처는 [v8 인프라 아키텍처](architecture-v8.md)를 따른다.

## 운영 환경과 담당

| 항목 | 현재 운영 기준 |
| --- | --- |
| AWS 계정 참조명 | Papers (단일 운영·검증 계정) |
| 환경 | 단일 `prod` 환경 (시간제 EKS 종료·재기동 운영) |
| 주 리전 | `us-east-1` (N. Virginia). 2026-12-15 `ap-northeast-1`에서 이전 완료. Terraform state·plan S3 버킷만 `ap-northeast-1` 유지 |
| 계정·과금·인프라 운영 | 인프라 담당 (`papers-user1` EKS 관리자 전환, `papers-user2~4` 조회 및 EKS 관리자 역할 전환 지원) |
| 변경 절차 | GitHub PR → Terraform 저장 plan 검토·apply / GitOps(`main` → Argo CD 자동 동기화) |

## 구축 및 검증 완료된 네트워크 연결 경계

| 경로 | 실제 구현 및 운영 구성 |
| --- | --- |
| 인터넷 사용자 (서비스) | Route 53(`paperbird.cloud`, `lms.paperbird.cloud`) → CloudFront(`E1K8AID3DXERX2`) VPC Origin → 사설 NLB → Istio Ingress Gateway → SSR 웹 및 업무 API. 계획 종료 시 CloudFront가 점검 S3(`papers-maintenance-973042980684/maintenance/index.html`, HTTP 503)로 자동 전환된다. |
| 인터넷 사용자 (정적 사이트) | `deliverables.paperbird.cloud` (`papers-deliverables-prod`, `E1XNFAZ3N5HUO6`), `storybook.paperbird.cloud` (`papers-storybook-prod`, `E2VWE935AD8CES`) 별도 S3 + CloudFront로 분리. |
| 관리 화면 | `argocd.paperbird.cloud`, `grafana.paperbird.cloud`를 동일 CloudFront HTTPS로 공개하고 각 제품의 로그인 인증으로 접근을 제한한다. |
| 서브넷 배치 | 전용 VPC(`foundation`)에 public(NAT Gateway)·private(EKS 노드, 사설 NLB, CodeBuild 러너)·DB(RDS MySQL 8.4 LTS) 서브넷을 분리 배치했다. |
| EKS API 관리 | `endpoint_private_access = true` (노드·Pod·Private VPC CodeBuild 러너)와 운영자 승인 공인 IP(`/32`) 제한 `endpoint_public_access = true`를 병행한다. |
| DB 관리 접근 | 비공개 RDS에 대해 SSM Session Manager 기반 Bastion(`t4g.nano`, 공개 IP 없음) 포트 포워딩 경로만 허용한다. |
| 외부 송신 및 S3 우회 | 사설 서브넷 외부 송신은 `cluster` 수명 NAT Gateway를 사용하며, 동일 리전 S3(`papers-llm-models-prod`, ECR 백엔드 등) 대용량 전송은 VPC S3 Gateway Endpoint로 우회해 NAT 처리비를 차단했다. |
| 서비스 간 내부 통신 | Istio Ambient Mesh(`STRICT` mTLS) + 네임스페이스별 `Waypoint` L7 `AuthorizationPolicy` 4종으로 비인가 내부 호출을 `403` 차단한다. |

## 운영 보안 및 자동화 기준

- **자격증명 분리**: GitHub Actions는 장기 AWS 액세스 키 없이 GitHub OIDC(`sts:AssumeRoleWithWebIdentity`)로 최소 권한 역할을 취득하고, EKS 파드는 EKS Pod Identity로 AWS API에 접근한다.
- **시크릿 관리**: 모든 DB·API·Webhook 비밀값은 AWS Secrets Manager / SSM Parameter Store에 저장하고 External Secrets Operator가 Kubernetes Secret으로 동기화한다.
- **비용 및 상태 모니터링**: EventBridge Scheduler(`papers-eks-start-schedule` 평일 08:30 KST, `papers-finops-daily-schedule` 매일 09:00 KST)와 Discord 4종 알림 채널(EKS Start, Alertmanager, SQS DLQ, 일일 FinOps)로 팀 전체가 운영 상태를 상시 공유한다.
