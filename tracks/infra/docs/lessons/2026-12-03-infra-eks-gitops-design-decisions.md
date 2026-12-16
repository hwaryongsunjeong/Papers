# EKS와 GitOps는 자원 수명·초기 설치·복구를 함께 설계한다

> **OUTDATED — 당시 논의 기록.** 현재의 제품 모델·배포 및 복구 기준은 [v8 인프라 아키텍처](../architecture-v8.md)와 [SPEC](../../../../docs/SPEC.md)을 따른다.

> 백업·복구와 자식 동기화의 최신 결정은 [후속 기록](2026-12-03-infra-eks-backup-recovery-decisions.md)을 따른다. 아래 관련 내용은 논의 당시의 결정 이력이다.

> EKS CloudWatch 로그의 보관 기간은 CloudWatch가 28일을 지원하지 않아 담당자가 30일로 변경했다.

> 담당자는 Terraform으로 최초 생성하고 이후 Argo CD가 root 선언을 동기화하는 기존 `ignore_changes` 방식을 다시 확인했다. Terraform 관리라는 말만으로 이후 변경까지 Terraform 단독 소유로 해석하지 않는다.

> 담당자는 Argo CD, Velero, AWS Load Balancer Controller의 Helm release를 최초 설치 이후에도 Terraform이 계속 관리한다고 재확인했다. 현재 코드에 지정된 chart 버전은 구현값이며, 이 재확인을 별도의 버전 확정 결정으로 해석하지 않는다. 실제 설치 및 호환성 검증은 남아 있다.

- 날짜 / 관련 작업: 2026-12-03 / #52·#58·#63 및 EKS 구축 계획
- 상황: EKS 구축을 논의하면서 Terraform과 Argo CD의 관리 경계, 관리자 접근, 비용 절감용 EKS 종료 후 복구를 함께 결정했다. 기존 아키텍처와 요약본을 먼저 확인하지 않고 최초 설치 계획이 없다고 말한 것은 잘못이었다.
- 교훈: 작업 목록만 보고 자원별 설치 도구를 추측하지 않는다. 아키텍처의 root별 수명, 요약본의 namespace, 실제 운영 결정과 초기 설치·복구 순서를 함께 확인한다. 이미 결정된 내용과 아직 의견을 받지 못한 내용을 구분해 기록한다.

## 현재까지 담당자가 결정한 방향

### EKS·비용·접근

- EKS Kubernetes 1.36, N. Virginia(`us-east-1`) 리전(초기 설계는 도쿄), private 노드와 private+public 관리 API를 기준으로 한다. public API는 관리자·개발자 공인 IP를 하나의 허용 목록으로 관리하며 실제 적용 시 주소를 확인한다.
- 기본 CPU 관리형 노드는 `us-east-1c`의 ARM64 `t4g.xlarge` 온디맨드 1대다. CPU 크레딧은 Standard로 사용해 소진 시 성능 제한을 감수한다. 시스템 디스크는 gp3 40 GiB이며 업무 영속 볼륨과 분리한다. GPU는 별도 x86_64 노드다. 이후 확장과 실제 용량은 별도 확인한다.
- EKS 워크로드의 AWS 인증은 Pod Identity를 우선하고 EKS용 IAM OIDC 공급자(IRSA)는 실제 필요가 확인되기 전까지 만들지 않는다. GitHub Actions의 ECR 게시용 OIDC는 별개다.
- 인프라 관리자는 별도 `eks-admin-role`을 사용한다. 개발자는 `eks-developer-role`을 AssumeRole하며 Access Entry에는 역할 ARN을 등록한다. 현재 IAM 사용자 네 명이 해당 역할을 전환할 수 있도록 할 계획이다. 개발자에게 모든 namespace의 조회·로그 권한을 주되 Secret 열람과 직접 생성·수정·삭제는 제외한다. 업무 리소스 변경은 GitOps로 한다.
- 같은 계정의 개발자 네 명은 역할 신뢰 정책에 사용자 ARN을 직접 지정해 역할 전환을 허용한다. 사용자별 중복 IAM 정책을 만들지 않아 CodeBuild apply 역할에 기존 사용자 정책 수정 권한을 부여하지 않는다. 명시적 거부 등 별도 제한이 있으면 실제 전환이 차단될 수 있으므로 적용 후 확인한다.
- AWS 루트 사용자는 IAM 역할을 AssumeRole할 수 없다. 인프라 담당자는 별도의 `papers-eks-admin` IAM 사용자를 foundation에서 만들고 그 사용자에만 `eks-admin-role` 전환 권한을 부여하기로 했다. 사용자 자격 증명은 Terraform 코드에 넣지 않는다.
- EKS 컨트롤 플레인 로그 다섯 종류를 CloudWatch에 보내고 28일 보관한다. 실제 수집·저장 비용은 별도다.

### Terraform·Argo CD 경계

- 영구 IAM 등 foundation 자원과 EKS 클러스터에 속한 접근 연결·Pod Identity association의 수명을 분리한다. EKS 관리형 VPC CNI, CoreDNS, kube-proxy, Pod Identity Agent, EBS CSI, Metrics Server는 초기 Terraform 묶음에 포함한다. CSI Snapshot Controller는 Kubernetes `VolumeSnapshot`이 필요할 때 추가한다.
- Terraform으로 AWS Load Balancer Controller와 Argo CD도 Helm 설치한다. 이후 Istio Ambient·ingress, External Secrets Operator(ESO), Karpenter NodePool과 업무 선언은 Argo CD에서 GitOps로 관리한다. 구체적인 Kubernetes 객체마다 하나의 소유자를 정하고 중복 관리하지 않는다. NLB·TargetGroup은 Load Balancer Controller가 관리한다.
- 기존 Terraform plan·apply CodeBuild를 VPC private subnet에 연결해 EKS private API에 접근하는 방향이다. CodeBuild apply에는 Argo CD 설치에 필요한 Kubernetes 권한을 부여하고 개발자 조회 역할과 분리한다. CodeBuild plan은 필요 시 `argocd` namespace의 Helm release Secret만 읽는 범위를 검토한다. 실제 권한은 구현 전 구체화한다.
- Terraform이 `kubectl_manifest`로 root Application을 만든다. root는 Terraform state에서 생성·삭제를 추적하되 `lifecycle { ignore_changes = all }`로 속성 업데이트를 무시하고 Argo CD가 Git의 자기 선언을 동기화한다. 이것은 Terraform state에서 완전히 제거하는 소유권 이전이 아니다. destroy 시 finalizer·자식 리소스 영향과 EKS 재생성 시 provider·CRD 준비 순서를 검증한다. EKS와 Argo CD를 한 번에 적용하는 방안을 우선하고 불가피할 때만 별도 수동 apply를 허용한다.
- root Application은 공개 Papers 저장소의 `develop`과 `infra/argocd/` 경로를 사용한다. root는 자동 동기화·self-heal을 켜고 prune은 끈다. 자식 Application의 최신 결정은 자동 동기화·self-heal·prune을 모두 끄는 것이다. 따라서 root가 자식을 만들어도 자식의 실제 동기화는 수동으로 시작해야 한다.

### Namespace·공개 경로

- 아키텍처 요약의 namespace 기준은 `papers`(웹·Identity·Document), `absa`(ABSA 서비스·배치·모델), `chat`(LLM 및 RAG 배치 검토), `kubeflow`(KFP·KServe 컨트롤러), `observability`, `istio-system`, `kube-system`이다. RAG API·워커와 Qdrant 등의 최종 위치는 아직 확정하지 않았다.
- 추가로 Argo CD는 `argocd`, ESO는 `external-secrets`, AWS Load Balancer Controller는 `kube-system`을 사용한다. KServe 컨트롤러와 모델 서버의 위치, KFP의 다른 namespace 학습 Job 지원은 실제 버전에서 확인한다.
- 도메인은 `papers.cloud`, DNS는 Route 53이다. `argocd.papers.cloud`, `grafana.papers.cloud`처럼 하위 도메인을 확장한다. Argo CD는 인터넷에서 로컬 관리자 계정으로 로그인하고, 기존 CloudFront → 공유 NLB → Istio ingress 경로를 사용한다. TLS·인증·도메인 연결 세부사항은 미확정이다.
- 비밀값 원본은 EKS 삭제 대상 밖의 SSM Parameter Store SecureString에 둔다. ESO는 Argo CD로 설치하고 Pod Identity로 허용된 파라미터만 읽는다. 비밀값을 Git·Terraform state·로그에 넣지 않는 기존 원칙을 따른다.

### 백업·복구

- 평상시 자동 백업은 설정하지 않고, 담당자가 비용 절감 등을 위해 EKS를 내리기 전에 수동으로 백업을 실행·확인한다. EKS·지원 EBS 복구 지점은 7일 보관한다. 마지막 수동 백업 이후의 데이터 복구 가능 범위는 별도 확인이 필요하다.
- 일반 재가동은 기존 EBS를 보존해 같은 AZ에서 재연결하고, 유실·손상 시 AWS Backup에서 복구한다. RDS·업무 S3 등 외부 영속 자원은 EKS 백업과 별도로 보호한다.
- **아직 미결정:** EKS 재생성 시 데이터 앱의 동기화 순서와 EBS 복구 완료 확인 방법. sync wave만으로 AWS Backup 완료나 올바른 기존 볼륨 연결이 보장된다고 가정하지 않는다. 현재 자식 Application 자동 동기화는 꺼진 상태로 결정됐다.

## 구현 전 남은 확인

`kubectl_manifest` provider의 공급자·버전 및 도입 승인, Helm chart·애드온 버전과 ARM 호환성, CodeBuild IAM·Kubernetes 최소 권한, 관리자 IP와 DNS·TLS 세부사항, 백업 복구 확인 및 Argo CD root finalizer·종료 순서는 확정되지 않았다. 이 문서는 논의 기록이며 전체 EKS 계획 승인이나 Terraform 적용을 뜻하지 않는다.
