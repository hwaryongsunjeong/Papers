# ADR-44 인프라 환경·변경·자원 소유권

- 상태: `[확정]` 팀장 승인 완료. 인프라 담당인 사용자가 2026-12-01 대화에서 승인 완료를 확인했다. 이슈 [#44](https://github.com/hwaryongsunjeong/Papers/issues/44)
- 정정: 2026-12-01 인프라 담당 사용자가 원격 state용 S3 버킷은 최초 수동 생성하고 별도 Terraform bootstrap root를 두지 않는다고 확인했다.
- 변경: 2026-12-01 인프라 담당자가 CodeBuild Terraform 실행 기반과 그 실행 역할의 수동 관리 전환을 승인했다. 이 기반을 foundation Terraform의 소유에서 제외한다.
- 변경: 인프라 담당자가 CodeBuild를 Terraform plan·apply 실행 방식으로 확정했다. 담당자가 콘솔에서 같은 `develop` 커밋의 plan을 확인하고 apply를 수동 시작한다. 확인용 plan은 apply에 전달하지 않으며 apply는 새 plan을 계산한다. plan과 진단 파일은 루트만 읽는다. 이 변경의 실제 실행 경로와 역할 권한은 #49에서 구현·검증한다.
- 변경: 인프라 담당자가 검토한 저장 plan을 S3에서 apply 빌드로 전달하고, state와 plan에 각각 별도 버킷을 수동 생성하기로 결정했다. plan 파일은 루트와 CodeBuild apply 역할이 읽고, 진단 파일은 루트만 읽는다. 기존 운영 설정은 아직 이전 방식이며 #49에서 구현·검증한 뒤 전환한다.
- 변경: 인프라 담당자는 plan·apply 결과를 CodeBuild 빌드 로그에서 확인하고, 현재 IAM 사용자 네 명에게 그 로그의 읽기를 허용하기로 했다. 향후 IAM 사용자는 생성 시 로그 접근을 별도로 제한한다. S3의 plan·진단 객체 접근 정책은 별개다.
- 변경: 인프라 담당자는 root별 state key를 `foundation/terraform.tfstate`, `cluster/terraform.tfstate`로 단순화하고, 관리 리소스가 없는 기존 임시 state 및 잠금의 모든 버전을 별도 백업 없이 영구 삭제하기로 했다. 기존 state·잠금 버전 72개를 삭제했으며 새 backend 배포까지 CodeBuild를 중지한다. 이 결정은 이후 실제 리소스를 관리하는 state를 삭제해도 된다는 일반 원칙이 아니다.
- 근거: [상세 아키텍처](../references/Papers-Architecture-v0.1.md) §4·11·14·15, [환경과 담당](../aws-environment.md), [비용·쿼터](../aws-cost-quotas.md), [버전·용량](../platform-versions.md), [변경 리뷰](../change-review.md)
- 선행 상태: #38·#39·#42의 문서가 PR 리뷰 중이고 #41의 상세 비용·쿼터 산정은 열린 상태로 추적한다. 4주 AWS 기본 예산은 $500이며 추가 $50+α는 협의 가능하다. OpenAI 임베딩 약 $30은 별도다.

## 배경

Papers는 현재 `prod` 환경 하나를 사용하며 AWS 계정 참조명은 Papers다. 우선 리전은 `ap-northeast-1`이다. 실제 계정은 비어 있다고 확인했으며 기존 자원 인수 여부는 실제 작업 전에 확인한다. 사용자 본인이 인프라 담당으로서 계정·과금·변경 승인·운영을 맡고 대체 담당자는 없다.

아키텍처의 상시 서비스와 EKS 종료·복구 대안을 재현하려면 영구 자원과 클러스터 자원의 수명, 선언·적용 주체와 승인 경계를 구분해야 한다.

## 자원 소유권

| 대상 | 선언·변경 담당 | 적용 주체 | 수명과 검토 사항 |
| --- | --- | --- | --- |
| state backend | 인프라 담당자가 S3 버킷 최초 수동 생성 | 인프라 담당자가 초기 구성, 이후 state 접근은 승인된 실행 경로 | 별도 bootstrap root와 그 state는 없다. state와 잠금을 보존하며 일반 cluster 삭제 대상에서 제외한다. 버킷 보호와 원격 초기화·복구 절차는 T1~T3에서 검증한다. |
| CodeBuild Terraform 실행 기반과 그 실행 IAM 역할 | 인프라 담당, 수동 관리 | 인프라 담당자가 생성·변경 | 최초 실행과 복구가 Terraform 자체에 의존하지 않는다. 프로젝트 설정·역할의 신뢰 및 권한·변경 이력·재생성 절차를 기록하고 주기적으로 실제 설정과 대조한다. |
| VPC·subnet·ECR·그 밖의 영구 IAM·Step Functions | 인프라 담당, foundation Terraform | 담당자가 수동 시작한 CodeBuild apply 역할 | 클러스터 종료 후에도 유지할 자원을 명시한다. NAT·endpoint 등 유지 자원의 비용을 #41에서 계산한다. |
| RDS·데이터 S3·백업 | 인프라 담당, 후속 data Terraform | 담당자가 수동 시작한 CodeBuild apply 역할 | 업무 데이터와 복구 지점은 클러스터와 별도 수명이다. 삭제·복구 정책과 서비스 소유 데이터는 해당 후속 이슈에서 정한다. |
| EKS·관리형 노드·EKS 관리형 애드온·접근 연결 | 인프라 담당, cluster Terraform | 담당자가 수동 시작한 CodeBuild apply 역할 | 클러스터 재생성 대상이다. 영구 IAM 역할과 새 클러스터의 Access Entry·Pod Identity association을 구분한다. |
| NLB·TargetGroup | 인프라 담당이 Kubernetes 선언·LBC 설정 관리 | AWS Load Balancer Controller | 컨트롤러가 생성·삭제하는 AWS 자원이다. Terraform과 중복 소유하지 않는다. 정리·재생성 및 CloudFront 연결을 검증한다. |
| Kubernetes 플랫폼·업무 선언 | 인프라 담당이 GitOps 플랫폼 경로 관리, 서비스 설정은 해당 트랙과 협의 | Argo CD | 설치 선후 관계와 관리자 권한 경계를 확인한다. Kubernetes 선언의 적용 주체와 영구 데이터의 소유권을 구분한다. |
| 서비스 이미지 | 서비스별 코드 담당, CI·ECR 경로는 인프라와 협의 | GitHub Actions가 빌드·검사·ECR 게시 | PR 검사 후 검증된 소스 SHA·이미지 digest를 기록한다. Actions에는 Terraform apply·EKS 관리자 권한을 주지 않는다. |
| 업무 데이터·모델 | 서비스·ML 담당 | 각 서비스·ML 파이프라인 | 앱의 업무 데이터와 승인 모델은 서비스 경계에 따른다. 모델 승인은 ML이 담당하고 GitOps 반영은 ML·인프라가 협력한다. |

## 변경 경로

1. 인프라 담당자가 state용 버킷과 CodeBuild Terraform 실행 기반·실행 역할을 수동 관리한다. Terraform 변경은 PR로 검토하고 `develop`의 커밋으로 CodeBuild에서 plan을 생성한다. 목표는 루트가 결과를 확인한 뒤 해당 저장 plan을 CodeBuild apply에서 수동 적용하는 것이다. 저장 plan 전달과 권한은 #49에서 구현·검증하며, 전환 전 운영 설정은 새 plan을 계산한다.
2. GitHub Actions는 각 서비스의 검사와 이미지 게시를 담당한다. GitOps의 검토된 digest 변경을 Argo CD가 동기화하고 응답과 이전 digest 복귀를 검증한다.
3. 서비스 CI의 `.github/**` 변경은 별도 harness 이슈와 팀장 리뷰 절차를 따른다. `infra/**` 및 GitOps 관리자 경로의 실제 보호는 [리뷰 조사](../change-review.md)와 후속 검증을 따른다.
4. 현재 유일한 환경은 `prod`다. 작업 계획의 `develop` 기준 개발 승격 문구는 현재 환경과 대조가 필요하며, 브랜치와 실제 운영 배포의 승격 관계는 후속 작업에서 구체화한다.

## 네트워크·종료와 복구

VPC의 EKS 노드는 private subnet, NLB·NAT는 public subnet을 사용하는 아키텍처를 기준으로 한다. EKS 관리 API의 private endpoint는 VPC 내부에서, public endpoint는 허용된 관리자 IP에서 접근하는 설계다. 인터넷 요청은 CloudFront → NLB → Istio Ingress를 거친다. 신규·기존 VPC 여부, 관리자 접근 원본, TLS·DNS와 구체 설정은 후속 설계에서 확인한다.

시간제 대안에서는 데이터를 보존·백업하고 cluster 자원을 종료한 뒤 외부 CodeBuild 실행 기반에서 재생성한다. 보존 EBS 재연결과 백업 복원을 구분하고 GitOps와 복원 순서, NLB·DNS, 데이터 정합성을 검증한다. RDS·S3·state와 유지 NAT 등은 클러스터가 없어도 비용이 발생할 수 있다. 세부 비교는 [비용·쿼터](../aws-cost-quotas.md)를 따른다.

## 후속 확인

- #41에서 계정별 사용량·나머지 쿼터, 실제 구성의 비용과 상시/시간제의 순비용을 추적한다. 4주 기본 예산은 $500이고 추가 $50+α는 협의 가능하다. GPU Spot 8 vCPU는 후속 설계 가정이다.
- #42의 EKS 1.36 기준 조합은 PR 리뷰 중이며 LBC·KFP·KServe와 실제 노드 용량은 후속 구축 과정에서 검증한다.
- state·VPC·EKS 변경의 상세 범위, `develop`과 `prod` 배포 관계, 보안·비용 예외는 후속 작업에서 구체화한다. 구체적인 배포 설정 변경은 해당 작업과 공통·인프라 하네스의 절차에 따른다.
- ADR 팀장 승인 완료는 사용자의 확인에 따른다. #41은 사용자의 요청대로 열린 상태로 유지하며 실제 비용 측정·검토를 이어간다.
