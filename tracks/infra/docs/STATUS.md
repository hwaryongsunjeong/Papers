> **현재 기준:** [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md). 아래 날짜별 기록은 당시 상태다.

# infra STATUS

## 현재 상태

- 이전 paperbird 환경과 기존 state 저장소는 삭제됐다. 아래 날짜별 실행 기록은 새 환경의 검증 결과가 아니다. 새 state·plan 버킷, 읽기 전용 사용자 네 명과 CodeBuild 기반은 Terraform으로 생성했다. GitHub 연결은 승인되어 AVAILABLE이다. foundation에서 웹 ECR·OIDC·게시 역할을 제한 적용했고 CodeBuild 정책 분리와 실행 확인용 state 권한을 적용했다. CodeBuild에서 별도 execution-check의 저장 plan·apply 및 변경 없음 재계획을 확인했다. CodeBuild의 AWS 리소스별 권한, 웹 이미지 게시와 나머지 foundation 배포는 남아 있다.

- [v8 인프라 아키텍처](architecture-v8.md)가 설계 기준이다. 목표 배포 소스는 `main`이다. CodeBuild·Argo CD·AWS OIDC·GHA는 main 기준으로 정리했다. 실제 웹 이미지 게시는 검사 통과 후 확인한다.
- 저장소에는 foundation·cluster·platform Terraform, CodeBuild와 Step Functions 흐름, Velero 백업·복원 선언이 있다. v8의 서비스 배치·Qdrant·Prometheus 대상 PVC 정책·전체 AWS 복구는 검증 전이다.
- 사설 NLB와 CloudFront VPC origin, Argo CD·Grafana의 공개 HTTPS와 비밀번호 로그인, Tempo를 목표 구성으로 확정했다. 빈 PVC는 최초 설치에서만 허용한다.
- 기존 인프라 ADR은 삭제했다. 합의된 수명·소유권과 변경 경로는 [아키텍처](architecture-v8.md#적용-기반과-소유권)에 기록했다.

- [EKS 복구 전환 설계](eks-recovery-v8-gap.md)에 기존 코드와 v8 요구의 차이, 격리된 종료·재기동 시험, 메트릭 복구 기준을 정리했다. RTO는 첫 복구 실측 후 정한다.

## OUTDATED — 이전 작업 기록

- 2026-12-07 [기획서 v7](../../../docs/product/Papers_기획서_v7.md) 채택: 배포 단위에 미니 LMS(`apps/lms`)가 추가되고 ABSA는 보류된다. 아키텍처 v0.1의 Steam·ABSA 내용은 서비스 목록 재확정 때 갱신한다. 문서만 수정했고 Terraform·AWS 변경은 없다. [v7 전환 현황](../../../docs/product/v7-transition.md)

- EKS 작업 브랜치에 foundation의 IAM·Velero 버킷·종료/재기동 Step Functions, cluster의 EKS·CPU 노드·관리형 애드온, platform의 Helm release·root Application과 복원 Job을 준비했다. 세 Terraform root의 구문 검증과 백업·복원·상태 기계 모의 검사를 통과했다. AWS 권한·CodeBuild 설정, 실제 plan·apply와 백업·복구 전체 경로는 미검증이므로 관련 이슈는 열린 상태다. 기존 IAM 사용자 네 명은 `eks_developer_user_names` 입력으로 지정한다.

- [인프라 저장소 목표 구조](../../../infra/README.md)와 영역별 역할 문서화 (#32)
- [RAG 인덱서](../../../apps/omoki/README.md)의 담당 경로를 MSA 규칙에 명시했다.
- [AWS·EKS, Terraform, GitOps, CI/CD 작업 계획](./platform-plan.md)을 정리했다. Terraform 실행은 CodeBuild, 이미지 빌드·게시는 배포 단위별 GitHub Actions, EKS 배포는 Argo CD를 기준으로 계획한다.
- [AWS 환경과 담당 범위](./aws-environment.md)에 #38의 수용 기준에 따른 환경·담당·작업 범위와 후속 확인 조건을 정리했다. 현재 존재하는 환경은 `prod` 하나이며 기존 VPC·외부망 연동은 후속 확인 사항이다. 문서는 PR 리뷰 중이다.
- [인프라 변경 경로와 리뷰](./change-review.md)에 #39의 `develop` 보호 설정과 Code Owner 적용 범위, 후속 검증 지점을 기록했다. 문서는 PR 리뷰 중이다.
- [서비스별 CI 입력과 권한](../../../infra/docs/service-ci.md)에 #40의 배포 단위와 미준비 입력을 조사했다. `develop`에 웹 코드와 검사 스크립트가 추가됐으나 Dockerfile·ECR 대상은 아직 없고, GitHub Actions OIDC 공급자와 도쿄 ECR 저장소는 확인 시 0개였다. 서비스별 권한과 이미지 게시 검증은 남아 있다.
- [AWS 비용과 서비스 쿼터](./aws-cost-quotas.md)에 #41의 산정 가정, 상시·종료/복구 운영 비교와 도쿄·서울 GPU Spot 가격 이력 예시를 정리했다. 도쿄 일반 On-Demand 적용 쿼터는 5 vCPU이며, GPU 후속 계획은 G/VT Spot 8 vCPU 확보를 가정한다. 나머지 쿼터·사용량 확인과 총액 산정은 미완료다.
- [플랫폼 버전과 용량 검토](./platform-versions.md)에 #42의 EKS 1.36 기준 조합, CPU 후보와 Pod/IP 용량 산식·재측정 기준을 정리했다. PR 리뷰 중이며 실제 배포 및 용량 실측은 후속 구축 작업에서 검증한다.
- #44에서 환경·변경·자원 소유권을 검토했다. 현재 합의는 [v8 아키텍처](architecture-v8.md#적용-기반과-소유권)에 정리했다. 인프라 담당 사용자가 팀장 승인 완료를 확인했으며 PR 리뷰 중이다. #41의 상세 비용·쿼터는 열린 상태로 추적한다.
- 인프라 담당자의 승인에 따라 CodeBuild Terraform 실행 기반과 실행 역할은 수동 관리하며 foundation Terraform 소유에서 제외한다. 생성·변경 기록과 복구 절차는 #48에서 마련한다.
- [Terraform root와 대상 입력](../../../infra/docs/terraform-layout.md)에 #45의 `foundation`·`cluster` root, 버전 및 계정·리전·환경 검증을 정리했다. `data` root는 후속 범위다. state용 S3 버킷은 인프라 담당자가 수동 생성했다.
- [Terraform 원격 state](../../../infra/docs/terraform-state.md)에 #46의 S3 backend와 버킷·접근·잠금 검증 결과를 정리했다. 두 root의 원격 초기화와 plan, 격리된 state의 동시 잠금 및 역할 접근·버킷 삭제 거부 검증을 마쳤다.
- #46은 원격 state 수용 기준을 충족해 완료 처리했다. CodeBuild plan·apply 역할의 state·버킷 삭제 명시적 거부를 IAM 시뮬레이션으로 확인했고, 사용자 승인에 따라 state 버킷은 루트와 두 CodeBuild 역할만 허용한다. 두 역할의 정상 접근과 S3 읽기 권한이 있는 미승인 역할의 접근 거부를 실제로 검증했다. apply 역할의 인프라 변경 권한과 적용 절차는 #49의 범위다.
- #48은 [CodeBuild Terraform 실행 기반](../../../infra/docs/codebuild-console.md)의 수용 기준 검증 후 완료했다. PR #93 병합 후 `develop` SHA로 실제 `foundation`·`cluster` plan을 실행해 암호화·해시와 생성·수정·삭제 대상 0개를 확인했다. 시험용 EC2에 한해 일시적으로 권한을 부여하고 담당자가 시작한 CodeBuild apply의 생성·종료를 검증했으며 시험 권한은 제거했다. #49의 저장 plan 운영 전환 후 검증을 진행 중이다. VPC·private EKS 경로는 K1/K2/K4에서 검증한다.
- 인프라 담당자는 `develop`의 동일 커밋으로 저장 plan을 확인하고 CodeBuild apply를 수동 실행하기로 했다. plan은 별도 버킷에서 루트와 apply 역할만 읽고 진단은 루트만 읽는다. 저장 plan의 일회성 무변경 apply를 검증했고 #49에서 CodeBuild 기본 설정을 새 경로로 전환했다. 기존 IAM 사용자 권한은 변경하지 않았다.
- [인프라 교훈](./lessons/)에 회사·워크스페이스 경계, 아키텍처 대조, 승인·가정 기록과 이슈 완료 판정의 교훈을 정리했다.
- Terraform root와 원격 state backend가 준비됐다. foundation에서 시험용 EC2의 생성·종료 apply를 확인하고 자원 및 임시 권한을 정리했다. 시험 코드는 별도 정리 PR에서 제거한다. 애플리케이션용 AWS 자원 선언, Argo CD 설정과 서비스별 CI 워크플로우 및 성능 실측은 진행 전이다.

## 다음 작업

1. #38 문서를 PR에서 리뷰하고 후속 확인 사항을 추적한다. 현재 환경이 하나라는 사실을 영구 단일 환경 정책으로 취급하지 않는다.
2. 비용·쿼터 확인(#41)을 이어간다. #42의 버전 선택과 재측정 기준을 PR에서 리뷰하고, 서비스 CI와 GitOps 자동 동기화 전에 #39에서 기록한 보호 경로를 다시 검증한다. 실제 작업은 해당 이슈 범위와 하네스의 승인 절차를 따른다.
3. 계정·비용·호환 버전·권한과 위험 변경의 승인 등 선행 조건을 충족한 뒤 원격 state·CodeBuild, VPC·EKS·Argo CD 및 첫 배포·롤백 검증을 순서대로 진행한다.

Document 스냅샷 이벤트와 Qdrant 적재 필드의 교차 트랙 협의는 후속 RAG 인덱서 작업에서 진행한다.

## 아키텍처 참고 문서

- [v8 인프라 아키텍처](architecture-v8.md) · [SPEC](../../../docs/SPEC.md) · [작업 계획](platform-plan.md)

- Terraform 구조와 변경관리 정리 후 GitHub Actions 검사 및 이미지 게시 경로를 진행한다. `.github/**`는 별도 harness 이슈와 팀장 리뷰를 따른다.
- CodeBuild buildspec을 `infra/operations/codebuild/buildspec.yml`로 이동하고 PR #106 병합 후 두 프로젝트의 buildspec 경로·plan 버킷을 전환했다. 기본 설정으로 두 root plan이 성공했으며 cluster는 output 추가가 남았다.
- #47에서 격리된 합성 state의 이전 S3 버전을 복원하고 시험 버전을 정리했다. 별도 격리 key에서 복원 state의 CodeBuild Terraform 초기화·읽기도 검증했다. 비민감 값 전달에는 인프라 담당자가 Parameter Store 방식을 선택했다. 파라미터·권한 구현과 운영 state·실자원 복구는 미검증이다.
- 담당자 결정에 따라 현재 IAM 사용자 네 명의 CodeBuild plan·apply 로그 읽기를 허용했다. 향후 추가 사용자는 별도 제한한다. 운영 buildspec의 plan 결과 본문 출력을 확인했다. 기존 두 버킷의 plans/ 객체 버전은 모두 삭제했다.
- CodeBuild apply 시험용 EC2의 생성·종료를 확인했으며 자원·state·임시 IAM 권한을 정리했다. 시험 전용 Terraform 선언을 제거한다. 실행 상세는 #49와 인프라 콘솔 문서 PR을 따른다.
- plan 버킷에 plan 역할의 조건부 쓰기를 강제해 같은 tfplan key 덮어쓰기를 막았다. CodeBuild 두 역할은 새 state 경로의 읽기·쓰기/잠금을 허용하고 state 삭제를 거부하며 이전 `prod/` state 쓰기는 허용하지 않음을 IAM 시뮬레이션으로 확인했다.

- PR #109 병합 후 두 CodeBuild 프로젝트를 저장소 buildspec으로 전환했다. 병합 SHA `d40ee46`으로 두 root plan이 성공했고 담당자가 foundation 저장 plan을 수동 apply해 새 `foundation/terraform.tfstate` 생성을 확인했다. 실제 AWS 리소스 변경은 없었다. 두 프로젝트의 `TF_ROOT` 기본값은 담당자 요청으로 `example`이다. 담당자가 같은 plan을 다시 실행하자 `Saved plan is stale`로 거부됐고 state 버전이 변하지 않았다. 문서 리뷰는 #49에서 남았다.
- #47: root 간 비민감 output은 Parameter Store로 전달하기로 했으며 실제 파라미터와 권한은 자원 구현 시 검증한다. state·plan 버킷은 각각 수동 생성했다. 기존 임시 state·잠금의 72개 버전과 삭제 마커는 담당자 요청으로 영구 삭제했다.
- #40: 풀스택이 사용하는 Node.js `26.13.1`과 pnpm `10.33.2`로 격리 checkout의 웹 format·lint·typecheck·test·build를 모두 확인했다. GitHub Actions 적용은 별도 하네스 이슈 #43의 선행 조건과 팀장 리뷰를 따른다. 웹 Dockerfile·ECR 대상과 나머지 서비스 입력은 후속 준비 사항이다.
- #53: 담당자는 웹 ECR 이름 `papers/web`, 이미지 자동 삭제 없음, CI/CD 완료 후 보안 스캔 검토를 결정했다. foundation Terraform 선언을 준비했으며 AWS 적용과 게시 권한 검증은 아직 남았다. 웹 이미지는 ARM을 목표로 한다.
- #57: 담당자 승인으로 #52의 클러스터 IAM보다 웹 GitHub OIDC 역할을 먼저 진행한다. `develop` subject, 웹 ECR 게시 권한 및 ECR URL·역할 ARN output을 준비했다. 적용과 GitHub 토큰·게시 거부 검증은 아직 남았다.
- 웹 CI/CD: 담당자 요청에 따라 workflow와 인프라 Dockerfile을 함께 준비했다. Node 26.13.1 멀티스테이지 빌드와 develop에 웹 변경이 반영될 때의 검사·ARM ECR 게시를 구성한다. PR에서는 실행하지 않는다. GitHub Actions 실제 실행과 ECR 게시·OIDC 접근 거부 검증은 PR에서 확인해야 한다.
- 웹 이미지 게시 run `46881331769`는 OIDC subject가 GitHub의 immutable 형식과 달라 역할 획득 단계에서 실패했다. 대상 저장소·develop 범위는 유지하면서 subject에 owner·repository ID를 반영하는 수정과 재검증이 필요하다.
- #51: 담당자가 VPC `10.0.0.0/16`, 1a·1c·1d, AZ별 private `/20`·public/DB `/24`, 1c NAT 1개를 결정했다. 네트워크와 Parameter Store 전달 코드를 준비하고 있으며 실제 plan·apply와 클러스터 root 읽기는 미검증이다.
- #51/#47: 첫 네트워크 apply는 EIP·SSM 조회 권한 누락으로 부분 실패했다. 실제 자원과 state를 대조하고 담당자 승인으로 tainted 표시를 복구한 뒤 NAT·라우팅을 수동 apply했다. 1c NAT와 route table, 네트워크 파라미터 및 cluster plan 성공을 확인했다. 실제 노드 통신은 후속 검증이다.
- CodeBuild plan·apply 프로젝트에서 사용하지 않는 `TF_VAR_example`을 제거했다. 네트워크 보안 그룹은 EKS 구성에 맞춰 결정할 필요가 있다.
- EKS·GitOps의 논의 중 결정과 미결정 항목을 [인프라 교훈](./lessons/2026-12-03-infra-eks-gitops-design-decisions.md)에 기록했다. 전체 계획 확정 및 EKS Terraform 구현은 아직 진행 전이다.
