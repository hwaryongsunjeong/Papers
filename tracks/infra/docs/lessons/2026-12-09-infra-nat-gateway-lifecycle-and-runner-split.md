# 교훈: NAT Gateway를 `foundation`에서 `cluster`로 옮긴 비용 절감 결정과 러너 분리

- **날짜**: 2026-12-09
- **영역**: `infra` (`foundation`, `cluster`, GitHub Actions 러너 전략)
- **관련 문서**: [v8 아키텍처](../architecture-v8.md) · [EKS 종료·재기동 파이프라인](../../../../infra/docs/eks-lifecycle-workflows.md) · [AWS 비용과 쿼터](../aws-cost-quotas.md)

---

## 1. 문제 배경 (원래 설계와 비용 충돌)

전통적인 Terraform 계층 분리 원칙에서는 VPC·서브넷·IGW·**NAT Gateway**가 모두 영구 네트워크 기반인 `foundation`에 들어가는 것이 정석이다. 초기 구성도 `foundation/network.tf`가 도쿄 1c NAT Gateway(`aws_nat_gateway.main`)와 EIP(`aws_eip.nat`), Private 기본 경로(`aws_route.private_nat`)를 소유하도록 설계했다.

하지만 4주 기본 AWS 예산이 **\$500**인 프로젝트에서 계획 종료(`EKS Stop`)의 비용 절감 효과를 검토하던 중 큰 병목이 드러났다.
- 도쿄 리전 Managed NAT Gateway 1대는 트래픽이 전혀 없어도 **시간당 \$0.062(월 약 \$45)**가 고정 과금된다.
- EKS와 노드를 내려도 `foundation`에 묶인 NAT Gateway가 계속 살아 있으면 **전체 예산의 ~9%가 유휴 NAT 유지비로 소모**된다.

## 2. 핵심 발상 전환: “`cluster`는 정말 Private VPC 러너가 필요한가?”

처음에는 *"Private VPC CodeBuild 러너(`papers-gha-runner`)가 GitHub/AWS API로 나가려면 NAT Gateway가 필요하므로, NAT을 `foundation`에 남겨두어야 재기동이 가능하다"*고 가정했다.

그러나 모든 워크플로와 Terraform 프로바이더를 전수 조사한 결과는 달랐다.

| 워크플로 / Job | 사용 프로바이더·도구 | Private EKS API 접속 필요 여부 | 최종 러너 |
|---|---|---|---|
| `terraform.yaml` (`bootstrap`, `foundation`) | `aws` | 불필요 | **`ubuntu-latest`** |
| `terraform.yaml` (`cluster`) | `aws` (EKS·노드·애드온·Access Entry는 전부 AWS API) | **불필요** | **`ubuntu-latest` (전환)** |
| `terraform.yaml` (`platform`) | `aws` + `helm` (EKS API 직접 호출) | **필요** | `papers-gha-runner` (Private VPC) |
| `eks-stop.yaml` (`backup-and-check`) | `kubectl` + `aws` | **필요** | `papers-gha-runner` (Private VPC) |
| `eks-stop.yaml` (`cleanup-ebs`) | `aws` | 불필요 | **`ubuntu-latest`** |
| `eks-start.yaml` (`prepare-recovery`) | `aws` | 불필요 | **`ubuntu-latest`** |
| `eks-start.yaml` (`restore-and-start`) | `kubectl` + `aws` | **필요** | `papers-gha-runner` (Private VPC) |
| `papers_web.yaml` | Docker + `aws` (ECR) | 불필요 | **`ubuntu-latest`** |

즉, **`cluster` root는 Private EKS API에 접속하지 않으므로 `ubuntu-latest`에서 실행할 수 있으며**, 덕분에 NAT Gateway가 없는 상태에서도 `cluster`를 생성·삭제할 수 있다!

## 3. 적용한 해결책

1. **NAT 리소스 수명 이동 (`foundation` → `cluster`)**:
   - `foundation/network.tf`에서는 VPC, 서브넷, IGW, 빈 Private Route Table만 유지하고, SSM으로 `/papers/network/public-subnet-1c-id`와 `/papers/network/private-route-table-id`를 게시한다.
   - `cluster/network.tf`가 `aws_eip.nat`, `aws_nat_gateway.main`, `aws_route.private_nat`을 소유한다.
   - `cluster/eks.tf`의 `aws_eks_node_group.cpu`에 `depends_on = [..., aws_route.private_nat]`을 걸어, 재기동 시 NAT 경로가 완전히 열린 뒤 워커 노드가 뜨도록 보장한다.
2. **러너 최소화 (`terraform.yaml`)**:
   - Private VPC CodeBuild 러너는 실제로 Private EKS API 접속이 필요한 `platform`·`backup-and-check`·`restore-and-start`에만 사용하고, `cluster`를 포함한 나머지 모든 job은 `ubuntu-latest`로 통일했다.

## 4. 효과 및 결과

- **유휴 NAT 비용 \$0 달성**: `EKS Stop` 시 `platform destroy`(NAT 유지 상태) → `cluster destroy`(`ubuntu-latest` 실행) 순으로 내려가면서 **EKS·노드·NAT Gateway·EIP가 함께 삭제**된다.
- **월 NAT 비용 약 78% 절감**: 평일 8시간 × 20일(160시간/월) 운영 기준 **월 \$45 → 약 \$10**로 줄어든다.
- **재기동 경로 완전성**: `EKS Start` 시 `ubuntu-latest`가 `cluster`(NAT + EKS)를 먼저 띄운 뒤, 방금 생성된 NAT를 통해 Private VPC 러너가 `platform`과 `restore-and-start`를 수행하므로 닭과 달걀 문제가 없다.
- **실행 속도 개선**: `cluster` plan/apply/destroy에서 CodeBuild 러너 프로비저닝 대기(~30초)가 사라졌다.

## 5. 교훈 요약

- 이론적 계층 분리(“네트워크는 `foundation`”)보다 **실제 과금 단위와 수명주기 결합**이 소규모 예산 프로젝트에서는 훨씬 중요하다.
- Private VPC 러너는 **“정말 VPC 내부 엔드포인트에 붙어야 하는 job”에만 최소한으로 배치**해야 비용·속도·의존성(특히 NAT 순환 의존)이 모두 풀린다.
