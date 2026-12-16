# 플랫폼 버전과 용량 검토

v8 구현 기준은 EKS 1.36과 `us-east-1c`의 ARM64 `t4g.xlarge` Standard 관리형 CPU 노드 1대다. GPU는 버지니아(`us-east-1`) Spot 8 vCPU 쿼터에서 x86_64 노드와 모델 적합성을 검증한다. 아래 버전·가격·AMI 조회와 x86 CPU 비교는 조회 당시 기록이다. 실제 배포 시 지원 상태와 런타임 호환성을 재확인한다. [v8 인프라 아키텍처](architecture-v8.md)

[이슈 #42](https://github.com/hwaryongsunjeong/Papers/issues/42)의 버전·용량 계획이다. 2026-12-01에 공식 문서와 도쿄 리전 EKS 애드온 API를 확인했고, 2026-12-15 리전 이전 후 `us-east-1`에서 애드온 기본 버전과 AMI를 다시 조회했다. 아래 조합은 구현과 재측정을 위한 기준이며 실제 배포·동작은 후속 이슈에서 검증한다.

## EKS 버전 후보

| Kubernetes | EKS 표준 지원 종료 | EKS 확장 지원 종료 | 검토 |
| --- | --- | --- | --- |
| 1.34 | 2026-12-02 | 2027-12-02 | 표준 지원 종료가 임박해 신규 기준으로 부적합하다. |
| 1.35 | 2027-03-27 | 2028-03-27 | 지원 기간과 다른 구성요소의 호환성 검토가 필요하다. |
| 1.36 | 2027-08-02 | 2028-08-02 | 상대적으로 긴 표준 지원 기간이 있는 검토 후보다. |
| 1.37 | 2027-12-01 | 2028-12-01 | 다른 구성요소의 지원과 안정성을 검토할 후보다. |

종료일은 AWS가 표시한 UTC 기준이며 변경 여부를 적용 전에 다시 확인한다. [EKS 버전 수명](https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html)

사용자가 선호한 1.35·1.36 가운데 **1.36을 계획 기준으로 선택한다**. EKS 표준 지원 기간이 1.35보다 길며, Istio 1.32와 Karpenter 호환성 표 및 Argo CD 3.6 시험 범위가 1.36을 포함한다. Karpenter는 1.36에 1.13 이상을 명시한다. 후속 배포에서 선택한 패치·chart·실제 동작을 재검증한다. [Istio 지원](https://istio.io/latest/docs/releases/supported-releases/), [Karpenter 호환성](https://karpenter.sh/v1.14/upgrading/compatibility/), [Argo CD 시험 범위](https://argo-cd.readthedocs.io/en/stable/operator-manual/installation/)

### `us-east-1` 기본 EKS 애드온 조회

2026-12-15 `us-east-1`의 `describe-addon-versions`에서 Kubernetes 버전별 `defaultVersion`을 조회했다. 값은 변경될 수 있고 고정하거나 설치한 상태가 아니다.

| 애드온 | Kubernetes 1.35 | Kubernetes 1.36 |
| --- | --- | --- |
| VPC CNI | `v1.23.3-eksbuild.2` | `v1.23.3-eksbuild.2` |
| CoreDNS | `v1.13.2-eksbuild.82` | `v1.14.7-eksbuild.42` |
| kube-proxy | `v1.35.3-eksbuild.75` | `v1.36.0-eksbuild.71` |
| Pod Identity Agent | `v1.4.1-eksbuild.3` | `v1.4.1-eksbuild.3` |
| EBS CSI | `v1.69.0-eksbuild.1` | `v1.69.0-eksbuild.1` |

## 구성요소별 후속 검증

| 구성요소 | 확인 항목 |
| --- | --- |
| EKS 최적화 AMI·kubelet·kubectl | 대상 Kubernetes 버전, CPU·GPU 아키텍처와 GPU 드라이버 및 도구 버전 호환성. EKS 1.34부터 EKS 최적화 AL2 AMI는 제공되지 않는다. [EKS 릴리스](https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions-standard.html) |
| VPC CNI·CoreDNS·kube-proxy·Pod Identity Agent·EBS CSI | 선택한 Kubernetes 버전과 리전별 제공 버전, 컴퓨팅 유형·아키텍처와 구성 호환성을 확인한다. [애드온 호환성](https://docs.aws.amazon.com/eks/latest/userguide/addon-compat.html) |
| Istio Ambient | Istio 릴리스의 Kubernetes 지원 범위와 CNI·ztunnel 동작을 확인한다. 조회한 설치 안내는 Istio 1.32의 Kubernetes 1.33~1.37 시험 범위를 명시한다. [Istio 설치](https://istio.io/latest/docs/setup/install/) |
| Argo CD·Karpenter·AWS Load Balancer Controller | 각 프로젝트의 릴리스별 지원 범위와 CRD·chart·IAM 호환성을 확인한다. LBC 설치 안내의 최소 버전 조건만으로 특정 최신 Kubernetes 버전의 전체 동작을 판정하지 않는다. [LBC 설치](https://kubernetes-sigs.github.io/aws-load-balancer-controller/latest/deploy/installation/) |
| vLLM·GPU | 선택 버전의 Kubernetes 호환성, GPU 드라이버·플러그인, 모델과 런타임·메모리 적합성을 확인한다. [GPU 계획](./aws-cost-quotas.md) |

### Kubernetes 1.36 기준 조합

다음은 2026-12-01 기준 버전 선택이다. 릴리스별 문서상 호환 여부와 실제 Papers 구성의 동작 검증은 별도로 기록한다. 구현 시점에 지원·보안 패치를 재확인하고 이미지 digest를 고정한다.

| 구성 | 후보와 근거 | 남은 검증 |
| --- | --- | --- |
| EKS·도구 | Kubernetes 1.36, kubectl·kubelet 1.36. 표준 지원 2027-08-02까지, 확장 지원 2028-08-02까지 | 도구별 패치·업그레이드 순서 확인. kubectl은 API 서버와 한 마이너 이내를 지원한다. [버전 차이 정책](https://kubernetes.io/releases/version-skew-policy/) |
| AMI | EKS 최적화 Amazon Linux 2023 x86_64 표준·NVIDIA | `us-east-1` SSM 추천 이미지가 2026-12-15에 각각 `ami-0775095ab07b4c85a`, `ami-046e5990a72dba363`로 조회됐다. 적용 직전 재조회하고 AMI·드라이버를 고정해 검증한다. |
| EKS 애드온 | 위 1.36 기본 버전 표의 CNI·CoreDNS·kube-proxy·Pod Identity·EBS CSI | 정확한 아키텍처·설정과 플랫폼 버전의 호환 및 실행 상태 검증. 기본값은 자동 최신 추적이 아니다. |
| Istio Ambient | `1.32.0`. Kubernetes 1.36 지원, 예상 지원 종료 2027-06 | CNI·ztunnel과 mTLS·ingress 경로 시험. [지원 표](https://istio.io/latest/docs/releases/supported-releases/) |
| Karpenter | `1.14.4` LTS. Kubernetes 1.36은 1.13 이상, LTS 지원 종료 2027-07 | NodePool·NodeClass·IAM과 Spot 중단 처리 검증. [호환성·지원](https://karpenter.sh/v1.14/upgrading/compatibility/) |
| Argo CD | `3.6.3`. 3.6 계열은 Kubernetes 1.36을 시험한 버전으로 명시 | 지원 종료와 관리자 권한 경계 및 동기화 시험. [설치·시험 버전](https://argo-cd.readthedocs.io/en/stable/operator-manual/installation/) |
| AWS Load Balancer Controller | controller `3.7.0` 및 공식 Helm chart `3.7.0`. 설치 안내의 Kubernetes 최소 조건을 충족한다. | 최소 조건만으로 실제 1.36 동작을 보증하지 않는다. CRD·IAM·NLB를 후속 검증한다. 3.7.0은 CRD 및 추가 IAM 권한을 요구한다. [chart](https://github.com/aws/eks-charts/blob/master/stable/aws-load-balancer-controller/Chart.yaml), [릴리스](https://github.com/kubernetes-sigs/aws-load-balancer-controller/releases/tag/v3.7.0) |

Argo CD·LBC·EKS 애드온별 고정된 지원 종료일은 위 자료에서 확인하지 못했다. 구현 담당은 배포 시 지원 상태를 재확인하고, 버전 변경은 [작업 계획 O4](./platform-plan.md)의 업그레이드 절차로 추적한다. 모델 서빙의 검증 범위는 [v8 인프라 아키텍처](architecture-v8.md)를 따른다.

## 용량 산정

초기 CPU 노드 1대를 기준으로 한다. CPU 여유는 노드 allocatable CPU에서 각 노드에 배치되는 시스템 DaemonSet과 플랫폼·업무 Pod의 CPU requests 합계를 빼서 구한다. 메모리도 같은 방식으로 산정하며 kubelet·OS 예약과 eviction 설정은 allocatable 및 노드 설정을 함께 확인해 중복 차감하지 않는다. 여유가 음수이거나 필요한 추가 Pod를 배치할 수 없으면 해당 노드는 기준을 충족하지 않는다. [kubelet 예약](https://docs.aws.amazon.com/eks/latest/eksctl/customizing-the-kubelet.html)

Pod 여유는 kubelet의 실제 `maxPods`에서 실행 중인 시스템·업무 Pod 수를 뺀 값과 사용 가능한 Pod IP 수를 함께 확인한다. ENI·IP 기반 기본 산식은 `ENI 수 × (ENI당 IPv4 수 − 1) + 2`이지만 prefix delegation, 사용자 지정 설정, 인스턴스와 관리형 노드의 제한에 따라 실제 값이 달라진다. subnet 잔여 IP는 AZ별 노드·Pod·로드밸런서·기타 ENI와 확장 여유를 반영해 별도로 계산한다. [EKS 인스턴스 선택](https://docs.aws.amazon.com/eks/latest/userguide/choosing-instance-type.html)

Pod별 requests와 Pod 수는 워크로드가 추가될 때 정한다. 현재 기준 노드 후보와 용량 산정식을 선택하고, 이후 실제 노드에서 allocatable·예약·requests·Pod/IP와 Pending 원인을 기록한다. 노드 중단 시 업무 및 관측 중단 영향을 검증한다. 버지니아의 GPU Spot 8 vCPU 쿼터를 기준으로 실제 공급과 GPU 메모리를 검증한다.

### OUTDATED — 이전 x86 CPU 인스턴스 비교

2026-12-01 도쿄 리전 기준 `describe-instance-types`와 `describe-instance-type-offerings`를 조회했다. 두 유형 모두 리전 제공 목록에 있으나 특정 AZ의 실제 용량 확보를 의미하지 않는다. 아래 Pod 수는 일반 IPv4 비-prefix 산식의 이론값으로 실제 `maxPods`와 다를 수 있다.

| 후보 | vCPU | 메모리 | ENI × ENI당 IPv4 | Pod 이론값 | 도쿄 시간당 가격 |
| --- | --- | --- | --- | --- | --- |
| `m7i.xlarge` | 4 | 16 GiB | 4 × 15 | 4 × (15 − 1) + 2 = 58 | $0.2604 |
| `t3.xlarge` | 4 | 16 GiB | 4 × 15 | 4 × (15 − 1) + 2 = 58 | $0.2176 |

두 유형을 기본 CPU 노드 후보로 둔다. 가격은 2026-12-01 AWS Pricing API에서 조회한 Linux·공유 테넌시 온디맨드 단가다. 672시간이면 각각 $174.99와 $146.23이며 EBS·전송·T3 추가 CPU 크레딧 등은 별도다. 두 유형은 동일한 vCPU·메모리·IPv4 한도를 보이지만, 실제 Pod 제한과 성능은 노드 설정과 부하에 따라 검증한다. [EC2 인스턴스 유형](https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-instance-types.html), [EC2 가격](https://aws.amazon.com/ec2/pricing/on-demand/)

초기 산정은 지속 CPU 성능을 제공하는 `m7i.xlarge` 1대로 진행하고, 플랫폼 가동 후 CPU 사용률과 비용을 관측해 `t3.xlarge` 전환을 비교한다. 이 선택은 후속 부하와 예산 확인에 따라 변경할 수 있다.

`t3.xlarge`는 vCPU당 기준 CPU 사용률 40%, 시간당 96 CPU 크레딧을 얻는 버스터블 유형이다. Unlimited 모드에서 기준치를 지속 초과하면 Linux 기준 추가 vCPU 시간당 $0.05가 발생할 수 있다. Standard 모드는 크레딧이 소진되면 CPU 성능이 제한된다. CPU 사용률과 크레딧 잔액·추가 청구를 측정해 T3의 총비용과 응답성을 판단한다. `m7i.xlarge`는 지속 CPU 사용과 크레딧 비용의 불확실성을 줄이는 후보이며, 결정은 실제 플랫폼 부하·예산을 함께 보고 내린다. [T3 사양](https://aws.amazon.com/ec2/instance-types/t3/), [Unlimited 크레딧](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode-concepts.html)

예를 들어 4 vCPU·16 GiB 노드에서 kubelet·OS에 CPU 0.6 vCPU와 메모리 0.6 GiB가 예약되고 다른 예약이 없다고 가정하면 allocatable은 3.4 vCPU·15.4 GiB다. 여기에 시스템·앱 requests 합계가 각각 2 vCPU·10 GiB라면 여유는 1.4 vCPU·5.4 GiB다. 이 수치는 계산 방법을 보여 주는 가상 입력이며 실제 설정·실측치가 아니다.

검증 시에는 노드의 capacity·allocatable·`maxPods`, 그 시점에 배포된 모든 namespace의 requests 및 DaemonSet·실제 Pod 수를 수집한다. 대상 subnet의 가용 IP와 추가 노드용 IP를 대조하고, 배포·확장 시 Pending·eviction, DNS 및 노드 교체 시 서비스와 관측 중단을 기록한다. 새 워크로드가 추가될 때 같은 산식을 다시 적용한다. 현재 구성에 대한 실측과 향후 워크로드의 수치를 구분한다.

## 완료 기준과 후속 검증

이슈 #42의 산출물은 위 버전 선택·지원 일정, CPU·메모리·Pod/IP 산식과 후속 재측정 기준이다. AWS 리소스 생성과 실제 배포는 이 이슈의 범위 밖이다. 버지니아 내 대상 AZ의 GPU 공급과 AMI 가용성을 확인한다. LBC 및 GPU 드라이버·플러그인의 호환성과 실제 노드의 CPU·메모리·Pod/IP는 해당 후속 구축 작업에서 검증한다. 새 Pod는 추가 시 requests와 여유를 산정한다.
