> **기준 갱신:** 현재 서비스 범위는 [SPEC](../../../docs/SPEC.md)과 [기획서 v8](../../../docs/product/Papers_기획서_v8.md)이다. [v8 인프라 아키텍처](architecture-v8.md)의 결정이 이전 작업 계획보다 우선한다.

# Papers 인프라 전체 작업 목록

AWS·EKS, Terraform, GitOps, CI/CD의 설계 검토안이다. 각 행의 선행 조건과 완료 증거를 기준으로 하나씩 진행한다. 선행 조건의 코드는 이 문서의 작업을 가리킨다. 조건부 작업은 필요성과 승인 여부를 확인한 뒤 착수한다. 티켓은 PR 하나로 검증할 수 있는 단위로 작성한다. 이 문서의 완료 증거는 구현할 때 수집할 검증 기준이다.

## 목표와 완료 기준

1. **운영 환경을 재현한다.** 인프라 담당자가 깨끗한 checkout에서 Terraform 초기화, CodeBuild plan과 담당자가 수동 시작하는 CodeBuild apply, EKS 접근, Argo CD bootstrap을 재현할 수 있다.
2. **코드에서 배포까지 추적한다.** PR 검사 → 승인 병합 → 이미지 게시 → digest 승격 PR → Argo CD 동기화 → 요청 검증을 연결한다. 같은 소스 SHA에서 재시도해도 어떤 digest가 게시·배포됐는지 혼동이 없다.
3. **실패에서 돌아온다.** 잘못된 manifest, AWS 권한 거부, 이미지 pull 실패, readiness 실패를 구분해 대응한다. 승인된 이전 Git 선언으로 복귀하여 이전 이미지가 실제 응답하는지 확인한다.
4. **서비스를 받을 수 있다.** 준비된 업무 서비스가 공통 배포 방식으로 들어오고, 승격 권한·네트워크 노출 및 의존성 점검을 각 서비스별로 확인한다.
5. **운영자가 유지할 수 있다.** 비용·용량·접근과 버전을 검토할 책임자, AWS/Terraform/GitOps/CI 장애 대응과 버전 변경 절차, 운영 인수 증거가 있다.

**이번 범위**는 AWS 개발 플랫폼, 팀이 승인한 외부 진입 경로, 개발 배포 및 서비스를 붙이는 방법, 배포와 플랫폼 설정의 복구·갱신이다. RDS·업무 S3·Qdrant와 백업, SNS/SQS, GPU·모델 서빙, 서비스별 인증·인가, 중앙 로그·메트릭·트레이스, 클러스터 전체 삭제·복구 자동화는 후속이다. 이번 작업은 해당 영역에 필요한 사전 조건을 문서화하고, 실제 의존성이 없을 때는 검증용 워크로드로 실행한다.

[저장소 SPEC](../../../docs/SPEC.md) · [트랙 경계](../../../docs/BOUNDARIES.md)

## 1. 설계·운영 결정과 소유권

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| A1. AWS 환경·담당 확정 | 시작점 | 개발/검증 기준 계정, 리전, 환경 이름, 네트워크 연결 대상, 과금 담당, 변경 승인자·운영자·대체 담당자를 정한다. 외부 공개와 운영 환경 분리가 필요한 조건도 기록한다. | 계정·리전·담당·허용 변경 범위가 들어간 승인 기록. 추가 환경은 요구사항별 승인 여부 표시 |
| A2. 비용과 서비스 쿼터 산정 | A1 | EKS, CPU 노드·EBS, NAT/엔드포인트·전송·공인 IPv4, ECR, LB·CloudFront, 로그·state의 기본/상한 사용량을 모델링한다. 예상 노드, vCPU·IP·ENI, LB·주소와 AZ 가용성을 확인한다. 후속 영역이 쓸 예산 여유를 남긴다. | 리전·단가 출처·산정일·쿼터 결과·비용 초과 대응 표. 승인된 계정 한도 확인 |
| A3. 호환 버전·용량 결정 | A1 | EKS 표준 지원 기간과 클러스터·AMI·Kubernetes 도구·애드온, Argo CD·Karpenter·Istio·LBC 호환 조합을 고른다. 최소 노드의 allocatable과 플랫폼 requests 및 Pod/IP 여유, 노드 중단 시 허용 영향을 추정한다. | 지원 종료일을 포함한 버전표, CPU/메모리/Pod/IP 산식, 선택 근거. 검증 환경에서 재측정할 기준 |
| A4. 변경 경로와 리뷰 권한 확정 | 시작점 | 서비스별 CI 워크플로우의 변경은 현재 하네스 경로와 팀장 리뷰 절차를 적용한다. 인프라 선언과 GitOps 관리자 경로의 보호는 해당 선언의 위험과 소유자에 맞춰 확인한다. | 적용되는 Code Owner·보호 브랜치 정책과 보완할 경로를 기록. 실제 서비스 CI PR과 GitOps 자동 동기화 전에 해당 보호를 따로 검증 |
| A5. 환경·변경·자원 소유권 ADR | A1, A2, A3, A4 | VPC와 EKS 접근안, state 수명, CodeBuild Terraform 실행, Argo bootstrap, 모노레포 경계, `main` 기준 개발 승격, 비용·보안 예외를 정리한다. 팀장 확인 대상인 배포 설정은 이슈 번호로 ADR을 만든다. | AWS 리소스·Kubernetes 선언을 각각 누가 변경하고 적용하는지 명시. 예를 들어 EKS 관리형 애드온은 Terraform, NLB는 LBC, 업무 리소스는 Argo CD |

A1에서 검토할 환경을 정하면 비용·버전 검토를 병행할 수 있다. A4는 계정 준비와 독립적으로 진행한다. AWS 적용을 시작하기 전에 계정·비용·권한과 위험 변경의 승인을 확인한다. [AWS EKS 가격](https://aws.amazon.com/eks/pricing/) · [EKS 버전 수명](https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html) · [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)

## 2. Terraform 구조와 변경 관리

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| T1. root·환경 입력 표준 | A5 | `foundation`, `cluster`, `platform`의 경로·계정·리전·환경 입력을 정한다. Terraform/provider 버전과 root별 lockfile, 이름·태그·비민감 출력 규칙을 잠근다. 이후 `data` root의 state/소유 경계를 예약한다. state용 S3 버킷은 인프라 담당자가 최초 수동 생성하며 별도 bootstrap root는 두지 않는다. | 새 checkout에서 같은 버전으로 root를 초기화함. 계정·리전·환경이 예상 대상과 다르면 실행이 중단됨 |
| T2. S3 원격 state 준비 | T1 | 인프라 담당자가 최초 수동 생성한 버킷의 암호화·버전 관리·공개 차단, `use_lockfile`, 환경/root별 key와 lock 파일 권한을 구성·검증한다. backend 자체 보호를 정한다. | 원격 초기화 성공, 동시 실행 직렬화, 미승인 역할 거부. bucket 삭제는 일반 적용 권한으로 실행할 수 없음 |
| T3. state 백업·복구·접근 절차 | T2 | 버전 조회와 복원, 잠금 소유 확인, 새 작업환경 초기화를 정리한다. state·plan·출력의 민감도를 분류하고 읽을 수 있는 역할과 보존 위치를 제한한다. | 격리된 key에서 이전 버전 복원 및 초기화 검증. 전체 state를 공유하지 않고 VPC 등 비민감 입력 전달 |
| T4. plan·apply와 동시성 | T7 | `main`의 같은 커밋에서 생성한 저장 plan을 별도 plan S3 버킷에 보관하고 담당자가 검토한 뒤 CodeBuild apply를 수동 시작한다. plan 파일은 루트와 apply 역할이 읽는다. `foundation → cluster` 순서, 같은 root의 직렬 적용 및 실패 후 재검토를 정의한다. | 계정·리전·환경·커밋·Terraform 버전·state key와 실행 주체, plan 객체 버전·해시 및 실행 환경을 검증한다. 변경된 state에서는 저장 plan을 재생성하고 실패 후 state와 AWS 실자원을 대조한다. |
| T5. drift·예외 변경 관리 | T4, K1 | 적용 후 AWS 상태와 선언을 대조한다. 승인된 비상 콘솔 변경의 기록, 다시 IaC에 반영하거나 되돌리는 방법과 변경 소유권을 정한다. | 검증 환경에서 임시 변경을 탐지하고 후속 PR 또는 승인된 복귀로 수렴. 보호 대상에는 무인 apply가 없음 |
| T6. IaC 확장·정리 조건 | T4 및 자원 인수·구조 변경 필요 | 기존 AWS 자원을 인수하거나 모듈을 재구성할 때 import·주소 이동의 state 변경을 따로 검토한다. provider 업그레이드에서는 lockfile 변경, 호환성, replacement 유무를 확인한다. 환경 확대 시 key·역할이 섞이지 않도록 하고, 테스트 자원 정리 목록에서 state 버킷·기반 자원·데이터를 제외한다. | 해당되는 격리 환경에서 import/이동 계획 및 정리의 삭제 대상 검토. 공유 자원·state 잔존 확인 |
| T7. CodeBuild Terraform 실행기 | T1, T2의 버킷·초기화·잠금 준비 | EKS·VPC에 의존하지 않는 최소 runner와 실행 IAM 역할을 인프라 담당자가 수동 관리한다. 역할 준비 후 T2의 운영 권한 검증을 마친다. 설정·신뢰·권한의 변경 기록과 재생성 절차, 소스 SHA·buildspec·Terraform 버전, plan 보관·실행 로그와 CodeBuild 수동 apply 실행 경로을 정의한다. | AWS API와 격리된 state에 접근하는 첫 실행 성공. 허용되지 않은 실행 권한 거부. 실제 VPC·private EKS 경로는 K1/K2/K4에서 검증 |

T2와 T7은 완료를 서로 기다리지 않는다. T2에서 버킷·원격 초기화·동시 잠금을 먼저 확인하고 T7에서 실행 역할을 준비한다. 그 역할로 T2의 운영 권한을 검증해 T2를 완료한 뒤, T7의 나머지 실행기 검증을 완료한다.

승인된 소스로 Terraform 명령을 실행하며 외부 PR 소스는 운영 plan에 사용하지 않는다. CodeBuild가 생성 대상 EKS에 의존하지 않게 VPC 미준비 초기 실행과 private 관리 실행의 선행 관계를 구분한다. [CodeBuild VPC 연결](https://docs.aws.amazon.com/codebuild/latest/userguide/vpc-support.html) · [Terraform S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3) · [Terraform init과 상태 이관](https://developer.hashicorp.com/terraform/cli/commands/init)

## 3. AWS 기반과 EKS

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| K1. VPC·subnet·라우팅 구축 | T4 | 두 개 이상의 승인 AZ, private 노드/클러스터 subnet, 필요한 public/edge subnet, CIDR·DNS·라우팅·SG·LB 발견 규칙을 설정한다. Pod와 ENI 증가를 용량에 반영한다. | AZ별 route table·SG·subnet 공개 IP 할당 설정 및 잔여 IP 대조. 실제 노드 IP는 K5에서 확인 |
| K2. egress와 관리 연결 | K1, T7 | NAT 또는 조건에 맞는 AWS VPC endpoint 및 인터넷 송신 경로를 설계한다. ECR API/DKR, S3, EKS Auth/사용 AWS API, Git·chart 접근과 private API의 DNS·접근 원본을 확인한다. | 관리 실행기에서 VPC DNS와 필요한 AWS API 도달 확인. private EKS API는 K4, 실제 노드 egress는 K6과 G1에서 검증 |
| K3. 클러스터·서비스 IAM 역할 준비 | A5, T4 | T7의 Terraform 실행 역할을 기준으로 노드·컨트롤러·운영·조회·비상 역할을 사전에 준비한다. ECR 게시 역할은 C4에서 대상과 trust를 연결한다. Access Entry/RBAC 대상과 임시 권한 회수 절차를 정한다. | 클러스터 없이 역할·trust·허용 사용 주체와 회수 절차를 대조. 클러스터 권한의 실제 적용·검증은 K4에서 수행 |
| K4. EKS 관리형 클러스터 | K1, K2, K3 | 선택한 표준 지원 버전과 endpoint, subnet, 보안 설정을 Terraform으로 생성한다. K3에서 정한 Access Entry와 Kubernetes RBAC을 적용하고 제어 플레인 진단 로그·보존 기간을 정한다. 노드 등록 전에 VPC CNI 초기 설치를 확인한다. | 승인 endpoint에서 API Ready. 운영자의 접근, 조회자의 쓰기 거부, 미승인 원본·주체의 거부와 비상 접근을 검증. 버전과 진단 로그 확인 |
| K5. 기본 CPU 노드 그룹 | K4 | On-Demand CPU MNG를 private subnet에 올리고 AMI·디스크·인스턴스 아키텍처·용량을 고정한다. 필수 컨트롤러가 뜰 최소 자원을 확보하고 노드 재배치를 준비한다. | 기본 노드 Ready, private 배치, allocatable 대비 시스템 requests와 가용 용량 확인. 워크로드 재배치는 K10에서 검증 |
| K6. 관리형 애드온과 workload AWS 권한 | K2, K5 | K4의 VPC CNI와 CoreDNS·kube-proxy, 승인된 Pod Identity Agent·EBS CSI를 용도에 맞춰 고정한다. 영구 AWS IAM과 클러스터 association을 분리하고 동작이 필요한 역할부터 적용한다. | DNS와 노드 네트워크, 사용 애드온 Health, 필요한 경우 Pod Identity 허용/거부 및 테스트 볼륨 연결 검증 |
| K7. ECR 저장소와 보존 | T4 | 개발 smoke 및 준비된 서비스별 ECR repository, SHA tag 불변성, digest pull 권한, 정리 규칙과 검사 결과 처리 방법을 정한다. 실제 배포와 승인된 롤백에 필요한 digest를 정리 규칙에서 보존한다. | 저장소 설정·암호화·보존 규칙과 lifecycle preview 검토. 다른 저장소 쓰기 거부는 C4, SHA 불변성은 C5, 이전 digest pull은 C7에서 검증 |
| K8. 예산·용량 운영 | A2, T4 | 비용 귀속 태그, 예산/비용 이상 알림, 노드·Pod·subnet IP·쿼터의 확인 기준을 설정한다. 알림 발생 시 조치 담당과 증설 중지·튜닝 절차를 둔다. | 알림 수신과 대응 경로를 시험하고 비용 귀속 태그를 검증. 실제 비용과 견적 차이는 O6에서 점검 |
| K9. CPU Karpenter 증설 | K5, K6, G3 | 기본 MNG에 controller를 배치하고 CPU NodePool/NodeClass의 인스턴스 선택, 한도·확장, consolidation·중단 동작, 노드 제거와 필요 AWS 권한을 적용한다. | Pending Pod가 승인된 CPU NodeClaim에서 Ready. 작업 해제 후 회수. controller와 기본 노드 유지 |
| K10. 노드 교체·용량 실패 검증 | K5, K6 | 노드 drain·AMI 교체 또는 장애, IP 부족과 Pending Pod, DNS/이미지 pull 문제를 격리 환경에서 점검한다. 단일 노드 중단 허용 범위를 확인한다. | 재배치·서비스 영향 및 원인 식별 방법 기록. 운영 수준의 가용성이 필요하면 추가 노드와 배치 계획을 별도 승인 |

관리 실행기의 통신은 K2에서 확인하고, 실제 EKS API와 노드 경로는 K4/K6에서 검증한다. EKS 관리 접속과 외부 사용자의 서비스 경로는 따로 검증한다. [EKS endpoint](https://docs.aws.amazon.com/eks/latest/userguide/cluster-endpoint.html) · [Private cluster 네트워크](https://docs.aws.amazon.com/eks/latest/userguide/private-clusters.html) · [Karpenter 운영](https://docs.aws.amazon.com/eks/latest/best-practices/karpenter.html) · [ECR 태그 불변성](https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-tag-mutability.html)

## 4. GitOps와 서비스 배포

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| G1. Argo CD bootstrap | A4, K4, K6 | 버전 고정 설치, 관리자 진입, 승인된 저장소 연결과 root App 등록으로 부트스트랩한다. 초기 root App은 운영자가 제어하고, private 소스에는 읽기 전용 자격 증명을 사용한다. 재실행 위치와 인증의 외부 관리 접점을 문서화한다. | 격리 환경에서 두 번 실행해도 중복 자원이 없고 Argo가 승인된 Git 선언에 도달 |
| G2. AppProject와 RBAC 경계 | A4, G1 | 운영자·조회 역할, 허용 repo/대상 namespace/resource kind, 관리자 권한 Application 전용 경로를 정한다. 관리자 선언이 참조하는 chart·values·resource 변경도 같은 리뷰를 받도록 경로와 소스의 전이 의존성을 확인한다. 일반 업무 Application이 관리자 프로젝트를 참조하지 못하게 검증한다. | 승인 repo·namespace sync 성공, 허용 밖 목적지·프로젝트·권한 거부. GitOps 경로 리뷰 강제 확인 |
| G3. 구성 구조와 설치 순서 | G2 | `infra/argocd/`에 환경별 입력, chart 버전, values/manifest, namespace 및 앱 경계를 정한다. CRD → 컨트롤러·webhook readiness → CR → 업무 리소스를 실제 health로 확인한다. | 고정 버전으로 재렌더한 선언과 실제 sync 결과가 일치. 필수 선행 리소스 실패 시 후속 설치 보호 |
| G4. 배포 정책 | A4, C2, G6 | 초기 수동 sync는 G6에서 확인한다. PR 검사와 리뷰 보호가 검증되면 smoke 자동 sync를 켜고 self-heal·prune·allowEmpty·retry는 별도 정책으로 관리한다. Application 삭제·finalizer와 namespace 제거는 정리 전에 삭제 영향과 소유자를 확인한다. | 리뷰된 Git 변경, sync revision·Health와 실제 Pod가 일치. 비어 있거나 삭제 위험이 있는 변경은 승인된 기준에 따라 차단 |
| G5. 공통 워크로드 규격 | G3 | Deployment/Service 또는 실제 워크로드 유형에 맞춰 readiness/startup/liveness 의미, requests/limits, 필요 시 namespace quota, rolling update, 종료 동작과 요청·스트리밍 drain, runtime 권한, 공개 여부, 설정과 비밀값 참조 방식을 정한다. | 검증용 선언에 probe·리소스·종료 설정을 반영하고 렌더를 확인. 실제 readiness와 HTTP는 G6/C7에서 확인. 배치/워커의 성공·재처리 조건 기록 |
| G6. smoke fixture 배포 | G5 | 공개 고정 digest로 초기 Argo 경로를 부트스트랩한다. 필요하면 작은 HTTP 소스·응답 버전과 실패 fixture를 둔다. ECR 검증은 준비된 첫 서비스나 승인된 이미지 게시 경로로 진행한다. | 고정 digest 검증용 Pod가 승인된 수동 sync 뒤 Ready이고 내부 HTTP가 성공. 버전 교체와 실패·롤백은 C7에서 검증 |
| G7. Istio Ambient 기본 설치 | G3, K6 | 버전 조합을 고정하고 Istiod·CNI·ztunnel과 대상 namespace를 단계별로 구성한다. 승인된 기본 mTLS 경로를 검증한다. | 필수 구성 readiness와 mTLS 증거. 평문/편입 범위는 합의한 테스트에서 기대 결과 확인 |
| G8. NLB·Istio Ingress | G6, G7, K1 | AWS Load Balancer Controller 권한, 사설 NLB 대상 방식·private subnet·보안 그룹, 포트·health check, 테스트 라우팅을 정한다. | 승인된 대상만 healthy. 인프라 담당자가 사설 NLB의 식별자와 대상 상태를 CloudFront VPC origin 구성에 전달 |
| G9. CloudFront·DNS·TLS | G8 및 DNS·TLS·외부 공개 승인 | CloudFront VPC origin, viewer/origin 인증서와 프로토콜, DNS·호스트 라우팅, origin 접근 제한, 인증 응답의 공유 캐시 제외를 승인받고 구성한다. 준비 전에는 내부 검증을 진행한다. | viewer TLS, origin 통신·직접 접근 제한, Host/인증 헤더 전달, 캐시·timeout·스트리밍 정책, 내부 경로 비노출을 확인. NLB 교체 후 origin 갱신 절차 기록. Argo CD·Grafana는 공개 HTTPS와 로그인 전 접근 차단을 확인 |
| G10. 서비스별 배포 연결 | C7, G5 및 서비스별 빌드·의존성 준비. 공개 서비스는 G9 | Papers 웹·Identity·Document·LMS 웹·LMS API·오목이 API·인덱서·AI Lab 중 실행 가능한 서비스를 각각 연결한다. 앱/워커별 build context, 포트·health·아키텍처, 환경 설정, DB·큐·외부 의존성, 배포와 롤백 담당을 받아서 rollout한다. DB 변경이 있는 릴리스는 앱 담당의 migration 실행·호환성 확인을 승격 조건으로 연결한다. | 각 서비스에서 소스 SHA→digest→배포 revision과 readiness/동작 검증. 준비되지 않은 서비스는 의존성으로 남김 |
| G11. 추가 환경·승격 정책 | G10 및 추가 환경 필요 승인 | 테스트/운영 환경이 필요할 때 계정·클러스터·namespace의 격리, 브랜치와 배포 경로, 역할·외부 공개, 가용성·승인자를 결정한다. HA 요구가 있으면 다중 노드/AZ, replica, PDB, 분산 배치를 함께 검증한다. HPA는 필요한 서비스와 신뢰할 지표가 정해진 뒤 검토한다. 환경 사이에서는 승인된 동일 이미지를 승격한다. | 환경별 권한 인계와 동일 digest 승격 시험. 승인 없는 환경 변경 거부 및 환경별 롤백 검증 |

G7 → G8 → G9는 공개 진입 경로다. G6과 C5–C7은 DNS 승인 전에도 내부에서 검증할 수 있다. 서비스 코드·Dockerfile은 해당 트랙, 플랫폼 선언은 infra의 승인 경로에서 수정한다. [Argo CD Projects](https://argo-cd.readthedocs.io/en/stable/user-guide/projects/) · [동기화 순서](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/) · [Argo CD 자동 동기화와 롤백](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/) · [EKS NLB](https://docs.aws.amazon.com/eks/latest/userguide/network-load-balancing.html) · [CloudFront VPC origin 조건](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html)

## 5. CI/CD와 이미지 승격

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| C1. 서비스별 이벤트·runner·권한 설계 | 배포 단위와 담당 확인 | 각 배포 단위마다 CI를 실행할 경로·공유 의존성·이벤트, 테스트·빌드 명령, Dockerfile, ECR과 실행 권한을 확정한다. 실행 가능한 입력이 준비된 서비스부터 작성한다. 외부 PR 코드·캐시·artifact를 배포 권한이 있는 job과 분리한다. | 배포 단위별 실제 테스트·빌드 입력과 권한표. 코드가 준비되지 않은 서비스는 누락된 입력과 담당을 확인 |
| C2. GitOps PR 검사 | A4, G3 | 변경 선언의 chart 렌더·Kubernetes 버전에 맞는 스키마·AppProject 경계와 누락된 값을 검증한다. Terraform fmt·validate·plan은 T4/T7의 CodeBuild 실행에 연결한다. | 올바른 선언 통과와 잘못된 fixture 실패. 필수 검사로 채택하면 관련 경로 변경이 없는 PR도 최종 결과 확인 |
| C3. 업무 서비스 CI 연결 | A4, C1 및 실행 가능한 서비스 입력 | 실행 가능한 서비스별 lint·format·typecheck·test·build와 이미지 사전 검증을 연결한다. workspace 공유 패키지와 lockfile 변경은 영향받는 서비스에 반영한다. | 깨끗한 checkout에서 정의된 검사·빌드 성공. 공유 입력을 바꾼 경우 관련 서비스 검사 실행. 외부 PR의 AWS 권한 없음과 기존 Code Owner 리뷰 확인 |
| C4. GitHub AWS OIDC와 역할 | A4, C1, K3, K7 | 실제 token subject 형식, 신뢰 브랜치/환경, audience, ECR repo로 제한한다. 게시 job의 토큰 권한과 Terraform 역할을 분리하고 서드파티 액션을 승인한 commit에 고정한다. | 보호된 이벤트의 역할 획득과 지정 repo 게시 권한 확인. 다른 브랜치·환경·repo 또는 역할 범위 밖은 거부 |
| C5. 빌드·검사·게시 | C3, C4 | 승인된 동일 소스 SHA를 테스트하고, 고정한 base 이미지·의존성으로 한 번 빌드한다. 이미지 검사 결과에 따른 게시/승격 기준, 승인된 예외, base 이미지와 빌드 도구의 갱신 책임을 정한다. 같은 SHA 재실행과 동시 게시의 처리 정책을 둔다. | source SHA·Actions run·ECR digest·검사 결과를 추적. 같은 SHA를 다른 digest로 바꾸려는 게시 거부. 테스트 실패 이미지의 승격 거부 |
| C6. GitOps 승격 | C5, G4 | 초기에는 담당자가 digest와 검사 결과를 담은 PR을 제출한다. 대상 환경 현재 digest와 변경 이유를 검토하고, 동시 승격 경쟁과 변경 재귀 트리거를 끊는다. | 승격 PR로만 지정 환경에 반영. runner의 kubectl/클러스터 admin 권한 없이 Argo가 적용하며 병렬 승격의 적용 순서를 식별 |
| C7. 실패·재시도·롤백 | C6 | sync·Health·HTTP를 확인할 담당과 대체 담당, 제한 시간, 알림 경로를 정한다. 일시 오류와 선언 오류를 분리하고 승인된 Git revert로 rollback한다. | v1·v2 digest와 응답을 각각 확인. readiness 실패를 목표 시간에 감지·전달하고 Git revert 뒤 v1 선언·Pod 이미지·실제 응답 복원 확인 |
| C8. 검증·배포 증거 보관 | C7 | source·manifest revision·digest와 실행 증거를 이슈·PR에 연결한다. 동시 Git 변경이 있으면 적용 revision에 승인 변경이 포함됐고 실제 digest가 일치하는지 확인한다. | 다른 운영자가 GitHub PR/Actions, ECR, Argo 및 실행 상태로 같은 결과를 재구성 |
| C9. 배포 자동화 확장 조건 | C8 및 자동화 필요성 확인 | 반복 비용이 커질 때만 자동 승격 PR, 자동 drift 감시/승인 apply, SBOM·이미지 출처 증명·서명 등 필요한 추가 자동화를 검토한다. 경로·자격 증명과 보호 브랜치 승인 조건을 ADR로 확인한다. | 자동화 도입 전 수동 경로에서 실패/복구 검증 완료. 배포 대상과 생성 권한, 재실행·감사·수동 대체 경로 확인 |

서비스별 CI 입력 확인은 AWS 구축과 병행할 수 있다. 최초 ECR 배포는 준비된 서비스나 승인된 검증용 빌드 대상으로 확인한다. GitOps 변경을 통한 이전 digest 복귀까지 검증한 뒤 서비스별 배포를 확대한다. [GitHub Actions AWS OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) · [Actions 의존성 고정](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles) · [ECR digest pull](https://docs.aws.amazon.com/AmazonECR/latest/userguide/docker-pull-ecr-image.html)

### 배포 단위별로 확정할 CI 입력

| 배포 단위 | 시작 경로 | 워크플로우 전에 확인할 것 |
| --- | --- | --- |
| Web | `apps/papers_web/` | Next.js SSR 검사·빌드, workspace 입력, SSR 이미지와 health |
| Identity API | `apps/identity/` | NestJS 검증·빌드, 공유 스키마 사용 여부, API 기동 검사 |
| Document API | `apps/document/` | API 검사·빌드, 공유 스키마와 연동 계약, 배포와 DB 변경의 순서 |
| RAG API | `apps/omoki/api/` | 런타임과 검사·빌드 명령, `apps/omoki/search/` 연동과 포함 경로 |
| RAG 인덱서 | `apps/omoki/indexer/` | 별도 워커 이미지와 처리·재시도 테스트, 큐 연동의 검증 방법 |
| 미니 LMS | `apps/lms_web/` 및 `apps/lms_api/` | 기획서 v8의 별도 웹·API. 스택·담당 미정 `[설계 필요]`이므로 정해진 뒤 검사·빌드·이미지 입력 확인 |
| AI Lab | `apps/ailab/` | 실험 실행 도구·배포 및 CI 입력은 AI·인프라 담당이 설계 |

각 행에서 실제 실행 스크립트와 Dockerfile 경로, 게시할 ECR 저장소와 GitOps 배포 대상을 확인한다. 서비스 간 CI 코드 재사용 여부는 이 조건이 두 개 이상에서 같을 때 결정한다.

## 6. 구축 이후 운영과 인수

| 작업 | 선행 조건 | 할 일 | 완료 증거 |
| --- | --- | --- | --- |
| O1. 변경·장애 runbook | T3, C7 | state lock·drift, 접근 거부와 비상 접근, EKS·노드·DNS 장애, ECR push/pull, Git 인증, Argo sync, LB/TLS 장애를 첫 확인 지점과 담당으로 연결한다. 임시 수동 변경은 사유·만료·복귀 PR을 남긴다. | 새 운영자가 정상 배포와 되돌리기, 샘플 장애를 문서만으로 재현·분류 |
| O2. 최소 상태 확인·알림 | K6, C7 | CI 실패, 이미지 게시 실패, Argo unhealthy/out-of-sync, 요청 실패와 클러스터 상태를 누가 확인할지 정한다. 초기에는 승인 시 수동 확인도 가능하다. 반복 운영의 알림 수신과 대응 책임을 검증한다. | 실패를 놓치지 않는 시간·책임·전달 경로가 검증됨 |
| O3. 보안 유지관리 | K3, G1, C4 | IAM/Access Entry와 CODEOWNERS 정기 대조, 의존성·AMI·이미지 취약점 대응, Argo repo 읽기 인증의 발급·회전, OIDC trust·컨트롤러 IAM 갱신과 비상 접근, DNS 인증서 만료·갱신 확인을 계획한다. | 만료·취약점·불필요 권한 발견부터 PR과 접근 회수까지 담당자 인수 |
| O4. 버전 업그레이드 | A3, K10, G3, C7 | EKS Upgrade Insights와 제거 API, subnet IP, PDB/노드 배치와 일시 용량을 확인한다. 승인된 순서로 EKS·MNG/AMI·애드온·Karpenter·Istio·Argo·CLI 호환성을 점검한다. Kubernetes API를 곧바로 이전 버전으로 돌릴 수 있다고 가정하지 않고 선택 버전의 복귀 조건을 확인한다. | 격리 환경에서 업그레이드 및 배포/접근/라우팅 재시험. 중단 기준, 원복 가능 여부와 대체 경로 기록 |
| O5. 배포 시스템 복구 | T3, G1, C7, O1 | Terraform state 복구, Git 기준 Argo bootstrap, 읽기 전용 저장소 인증 재연결, ECR 이전 이미지 pull과 내부 배포 재현을 연습한다. 비밀값이 들어갈 수 있는 export나 로그는 접근을 제한한다. | 기존 업무 데이터나 리소스를 삭제하지 않고, 격리 환경에서 알려진 revision·digest를 다시 실행 |
| O6. 운영 비용과 자원 회수 | K7, K8, C7 | 태그·프로젝트/환경별 비용, IP/노드 수와 로그·ECR 사용량, 예산 경보를 검토한다. 미사용 검증 App·repo 이미지·LB·ENI·테스트 스토리지 정리 시 소유자·보존 정책을 확인한다. | 예상치와 청구 차이를 설명. 현재 배포·이전 승인 digest, 공유 자원과 state 보존 확인 |
| O7. 인수·공통 문제 기록 | C8, O1, O2, O3, O4, O5, O6 | 권한·비용·호환 버전·검증 환경·정상 release·실패/복구 이력을 인프라 운영 문서와 해당 이슈/PR에 남긴다. 트랙 STATUS를 실제 PR 및 검증 증거와 함께 갱신한다. | 다른 운영자의 검증, 처리된 또는 보류된 이슈의 근거 및 책임자 연결 |

운영 문서는 설계와 병행해 초안을 작성하고 실제 검증 출력으로 보완한다. 중앙 관측이나 업무 데이터 RPO/RTO는 이 테스트로 입증할 수 없다. [EKS 업그레이드 가이드](https://docs.aws.amazon.com/eks/latest/userguide/update-cluster.html) · [Argo CD 복구](https://argo-cd.readthedocs.io/en/stable/operator-manual/disaster_recovery/)

## v8 전환 검증

| 대상 | 작업과 완료 증거 |
|---|---|
| 배포 소스 | GHA 브랜치 조건, GitHub OIDC 신뢰 조건, CodeBuild 소스와 SHA 검사, Argo CD root·자식 Application을 `main`으로 전환한다. 승인된 실행의 역할 획득과 동일 SHA의 배포·복구를 검증한다. |
| 비용 절감·복구 | Qdrant 등 지정 PVC만 백업한다. 종료 전 쓰기·소비를 정리하고 백업 결과와 외부 자원 정리를 확인한다. 최초 설치만 빈 PVC를 허용하며 복구 재기동의 백업 없음·만료는 중단한다. |
| 인덱스·메시징 | 오목이는 문서 이벤트를 재처리해 백업 이후의 인덱스 변경을 되살린다. Document 원본과 버전을 대조하고 SNS·SQS·DLQ 실패 처리, 검색·권한의 정상 동작을 확인한다. |
| 관측 | Prometheus 메트릭, Loki 로그, Alloy를 거쳐 Tempo에 저장한 OpenTelemetry 트레이스를 Grafana에서 함께 확인한다. 28일 보관 목표를 실제 유입량과 비용으로 검증한다. |
| 모델·내보내기 | AI Lab의 순차 교체와 Spot 중단 처리를 시험한다. Document의 S3 내보내기 재사용과 반복 렌더링의 지연·실패·비용을 비교한다. |

## 의존관계 중심 구축 순서

1. **착수 가능** · A1–A5에서 계정, 비용, 호환 버전, 소유권과 위험 변경 승인 확정. AWS 리소스 없이 가능한 T1/C1과 리뷰 정책 작업을 병행.
2. **기반 재현** · state 버킷 최초 수동 생성과 CodeBuild → VPC/관리 경로/IAM → EKS·기본 노드·관리형 애드온. ECR 저장소와 PR 검사는 독립적으로 준비.
3. **내부 배포 증명** · Argo 보호 경로와 bootstrap → 준비된 서비스의 CI와 ECR OIDC → 검토된 digest 변경 → Argo sync → 실패·롤백. 이 시점에 첫 플랫폼 배포 경로를 인수.
4. **실제 서비스 운용** · 준비된 서비스별 배포, CPU 증설·노드 교체, Ambient 기본 검증. CloudFront VPC origin·사설 NLB·Istio 외부 진입 경로를 검증한다.
5. **지속 운영** · 장애 인수와 증거 보관, 비용/권한/버전 관리 및 재배포 복구를 검증. 별도 운영 환경과 추가 자동화는 팀 요구에 따라 적용.

`main` 대상 PR, 트랙별 변경 범위, 팀장 확인과 ADR, 트랙 STATUS 갱신을 해당 작업에서 적용한다. `.github/**`의 서비스별 CI 설정 변경에는 현재 하네스 경계를 적용한다. 이 파일은 순서 중심의 설계 백로그로 사용한다. [브랜치 규칙](../../../docs/conventions/BRANCH_STRATEGY.md)
