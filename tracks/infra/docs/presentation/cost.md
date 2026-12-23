# Papers 인프라 비용 절감 보고서

## 1. 작성 목적과 근거 범위

이 보고서는 Papers 인프라를 운영하면서 비용이 발생하는 핵심 원인을 어떻게 식별하고, 구조·아키텍처·운영 자동화를 통해 실제로 얼마나 비용을 통제했는지 정량 수치와 함께 기록한다.

작성 기준은 2026년 12월 23일의 저장소 `main`, AWS Cost Explorer 실측 사용 요금(2026년 12월 1일~23일, 크레딧 차감 전 순수 사용액 기준), 그리고 AWS 실리소스 설정 및 부하·복구 검증 기록이다.

## 2. 실제 AWS 사용 요금 현황과 절감 효과 요약

프로젝트 4주 기본 예산은 `$500`이었으나, 시간제 클러스터 운영·ARM64 전환·Spot GPU 및 유휴 자동 회수·S3 Gateway Endpoint·CloudWatch 로그 억제를 종합 적용한 결과 **2026년 12월 1일~23일(23일간) 실제 AWS 총 사용 요금은 `$129.26`**(월말 31일 환산 약 `$170`대, 예산 대비 **약 65% 여유**)으로 통제됐다.

### 2.1 2026년 12월 1일~23일 서비스별 실제 사용 요금 (AWS Cost Explorer, 크레딧 차감 전)

| AWS 서비스 | 23일 실제 사용액 | 비중 | 주요 구성 및 비용 통제 결과 |
|---|---:|---:|---|
| **EC2 - Compute** | `$68.80` | 53.2% | 기본 CPU(`t4g.xlarge`) + GPU(`g6.xlarge` Spot/On-Demand) 실사용분 |
| **EC2 - Other** | `$17.66` | 13.7% | NAT Gateway(시간제) + EBS 볼륨·Velero 스냅샷 |
| **Amazon EKS** | `$16.52` | 12.8% | 컨트롤 플레인 `$0.10/hr` × **실가동 165.2시간** (상시 552시간 `$55.20` 대비 **70.1% 절감**) |
| **Amazon RDS** | `$13.93` | 10.8% | `db.t4g.micro` MySQL 8.4 LTS 상시 유지 (데이터 영속성 보존) |
| **Elastic Load Balancing** | `$3.75` | 2.9% | 사설 NLB (클러스터 가동 시간에만 존재) |
| **CodeBuild** | `$2.71` | 2.1% | Private EKS 접근용 GHA 러너 실행분 |
| **Amazon VPC** | `$2.41` | 1.9% | 공인 IPv4 등 네트워크 유지분 |
| **Secrets Manager** | `$1.61` | 1.2% | 서비스 시크릿 저장 및 External Secrets 동기화 |
| **ECR · Route 53 · S3 · KMS · CE** | `$1.86` | 1.4% | ECR `$0.65`, Route 53 `$0.51`, S3 `$0.49`, KMS `$0.15`, CE `$0.06` |
| **Amazon CloudWatch** | **`$0.03`** | **0.02%** | EKS 5종 로그 및 CodeBuild 로그 비활성화 완료로 사실상 `$0` 유지 |
| **합계 (12/01 ~ 12/23)** | **`$129.26`** | **100%** | 주말 완전 종료일(`12/12`, `12/13`) 일일 고정비 **`$0.72/일`** 실측 |

### 2.2 상시 운영(비최적화) 대비 핵심 절감 항목 비교 (23일 / 552시간 기준)

| 항목 | 24시간 상시 운영 기준 (us-east-1) | Papers 최적화 적용 후 | 절감 효과 |
|---|---:|---:|---|
| **EKS 컨트롤 플레인** | `$55.20` (`$0.10/hr × 552h`) | **`$16.52`** (실측, 165.2h 가동) | **`-$38.68` (-70.1%)** |
| **기본 CPU 노드 1대** | `$91.85` (`t3.xlarge` x86 `$0.1664/hr × 552h`) | **`~$22.20`** (`t4g.xlarge` ARM `$0.1344/hr × 165.2h`) | **`-$69.65` (-75.8%)** *(ARM 단가 -19.2% + 시간제 -70.1%)* |
| **NAT Gateway 시간비** | `$24.84` (`$0.045/hr × 552h`) | **`~$7.43`** (165.2h 가동) | **`-$17.41` (-70.1%)** |
| **GPU 노드 (`g6.xlarge` 2대)** | `$888.50` (`$0.8048/hr × 2대 × 552h`) | **`~$46.60`** (Spot 우선 + `WhenEmpty 2m` + `replicas: 0`, 전체 EC2 Compute `$68.80`에서 CPU분 제외) | **`-$841.90` (-94.8%)** |
| **모델 S3 전송 NAT 처리비** | 15.21 GiB × `$0.045/GB` = 회당 `$0.68` | **`$0.00`** (S3 Gateway Endpoint 경유) | **S3 모델 전송 NAT 처리비 100% 제거** |
| **CloudWatch Logs** | EKS 5종 + CodeBuild 로그 상시 수집 | **`$0.03`** (23일 실측, 양쪽 모두 비활성화 완료) | **로그 수집비 사실상 `$0`화** |

## 3. 비용 구조를 세 계층으로 분리한 전략

프로젝트 환경에서는 서비스 사용 시간이 하루 전체에 고르게 분포하지 않는다. 반면 EKS 컨트롤 플레인, EC2, NAT Gateway처럼 실행 시간에 따라 과금되는 자원은 사용자가 접속하지 않아도 비용이 누적된다.

이에 전체 비용을 세 계층으로 나눴다. 첫째는 데이터 보존을 위해 상시 유지하는 비용(RDS, S3, Route 53, Secrets Manager — 클러스터 종료일 실측 **`$0.72/일`**)이다. 둘째는 운영 시간에 맞춰 끄거나 유휴 회수하는 컴퓨팅·네트워크 비용(EKS, CPU/GPU 노드, NAT, NLB)이다. 셋째는 아키텍처와 설정으로 제거하는 부가 비용(NAT 경유 모델 다운로드, 중복 CloudWatch 로그)이다.

## 4. EKS Stop·Start로 유휴 시간 비용 70% 절감

### 4.1 Terraform 수명주기 분리
데이터의 수명과 컴퓨팅의 수명을 분리하기 위해 Terraform을 영속 계층(`bootstrap-*`, `foundation`, `data`)과 일일 종료·재생성 계층(`cluster`, `platform`)으로 나눴다. NAT Gateway와 EIP도 `cluster` 계층에 포함해 클러스터가 없는 시간에는 NAT 시간 요금(`$0.045/hr`)까지 완전히 차단했다.

### 4.2 안전한 종료·복구 순서와 권한 장애 개선
- `EKS Stop`은 CloudFront 점검 페이지 전환 → VPC Origin 해제 → Argo CD 자동 동기화 중지 → GPU·NLB 정리 → 필수 PVC Velero 백업 및 AWS EBS 스냅샷 교차 확인 → `platform`/`cluster` destroy → 분리된 원본 EBS 볼륨 정리 순서로 실행된다.
- 12월 11일 `cluster` destroy 중 `ec2:DeleteTags` 권한 누락으로 4단계가 실패하고 5단계 EBS 정리가 건너뛰어진 장애를 겪은 뒤, destroy IAM 정책에 보안 그룹 범위의 `ec2:DeleteTags` 권한을 추가해 잔여 유휴 볼륨 과금 위험을 해소했다.
- `EKS Start`는 `prepare-vpc-origin`과 `restore-and-start`를 병렬화해 클러스터 재구축 RTO를 **39분 33초에서 33분 15초로 단축**했고, 평일 오전 08:30 KST 자동 기동 스케줄러(`papers-eks-start-schedule`, `ENABLED`)로 운영 부담을 제거했다.

### 4.3 실측 결과
12월 1일~23일 EKS 컨트롤 플레인 실사용액이 `$16.52`(165.2시간 가동)로 상시 운영(`$55.20`) 대비 **70.1% 절감**됐으며, 주말 완전 종료일(`12/12`, `12/13`)의 일일 총 비용은 **`$0.72/일`**까지 낮아졌다.

## 5. ARM64 CPU 전환과 단일 기본 노드 밀도 최적화

일반 API·웹·관측 도구는 GPU가 필요하지 않으므로 기본 CPU 노드를 x86(`t3.xlarge`, `$0.1664/hr`) 대신 **ARM64 `t4g.xlarge` (`$0.1344/hr`, 시간 단가 19.2% 절감)**로 채택했다. 전 7종 앱의 GitHub Actions 빌드와 Trivy 취약점 스캔 플랫폼까지 `linux/arm64`로 통일해 아키텍처 불일치 비용을 없앴다.

또한 VPC CNI Prefix Delegation과 kubelet `maxPods` 조정을 통해 기본 CPU 노드를 1대로 집약하면서도 30개 이상의 시스템·앱 파드를 안정 수용했고, 피크 트래픽은 HPA + Karpenter `cpu-spot`(`t4g.large`)으로 탄력 흡수하도록 구성했다. 12월 23일 부하 테스트에서 `lms-api` 402.84 RPS 구간에 `t4g.large` Spot 노드가 **34.9초 만에 합류**하고 부하 종료 후 **6분 20초 만에 자동 회수**되는 것을 실증해, 피크 기준 상시 증설 없이도 확장성을 확보했다.

## 6. S3 Gateway Endpoint와 모델 캐시로 NAT 처리비 차단

GPU를 필요할 때만 기동하는 구조에서는 15.21 GiB 크기의 `Qwen3-14B-FP8` 가중치를 기동할 때마다 내려받아야 한다. 이 트래픽이 사설 서브넷의 NAT Gateway(`$0.045/GB`)를 거치면 모델 로딩 1회당 `$0.68`의 데이터 처리비가 반복 누적된다.

이를 해결하기 위해 모델 가중치를 동일 리전(`us-east-1`) S3 버킷(`papers-llm-models-prod`)에 캐시하고, vLLM 컨테이너 이미지는 ECR에 미러링한 뒤, VPC private route table에 **S3 Gateway Endpoint**를 연결했다. 이를 통해 모델 가중치 복사(12월 23일 실측 15.21 GiB, 2분 9초 완료)와 ECR 레이어(S3 백엔드) 전송이 NAT를 우회해 **S3 모델 전송 NAT 처리비를 `$0`으로 차단**했다.

## 7. CloudFront VPC Origin과 사설 NLB 공유

서비스별로 공개 로드밸런서를 두지 않고 CloudFront VPC Origin → 단일 사설 NLB → Istio Gateway 구조로 진입점을 통합했다. 이를 통해 웹·API·관리 도구 4개 도메인이 단일 NLB(`23일 실측 $3.75`)를 공유하며, 정적 산출물과 Storybook은 S3 + CloudFront로 분리해 EKS 컴퓨팅 부하를 완전히 제거했다.

## 8. Spot 우선 정책과 Karpenter로 GPU 유휴 비용 제거

GPU(`g6.xlarge`, On-Demand `$0.8048/hr`) 2대를 24시간 상시 운영하면 23일 기준 `$888.50`(월 `$1,175`)이 발생한다. 이를 방지하기 위해 세 가지 장치를 결합했다.

1. **기본 `replicas: 0` 및 자동 스왑**: 모든 `vllm-*` 매니페스트의 기본 레플리카를 `0`으로 두고, AI Lab은 `VllmSwapRunner`로 실험 시에만 후보 모델 1개를 올려 평가 완료 즉시 `0`으로 회수한다.
2. **Spot 우선 + On-Demand 폴백**: Karpenter `gpu-spot`(weight 100, `g6.xlarge` Spot ~60~70% 할인)을 우선 사용하고, Spot 재고 부족 시에만 `gpu-ondemand`(weight 10)로 자동 폴백한다.
3. **2분 자동 회수 (`WhenEmpty`)**: 마지막 GPU Pod가 종료되면 2분 뒤 EC2 GPU 인스턴스를 자동 삭제한다. 12월 23일 실제 `vllm-ailab-qwen14b` 평가 검증에서도 `gpu-spot-f2kbv`(`g6.xlarge` Spot)가 1분 10초 만에 기동돼 부하 테스트를 마친 뒤 `replicas: 0` 전환 후 자동 회수됐다.

그 결과 12월 1일~23일 전체 EC2 Compute 비용(CPU + GPU 합산)을 **`$68.80`**으로 유지해, GPU 상시 운영 대비 **90% 이상 비용을 절감**했다.

## 9. CloudWatch 로그 비활성화 적용 및 검증

CloudWatch 전송 대상을 전수 조사한 결과 앱 로그와 메트릭은 이미 자체 관측 스택(Loki·Prometheus·Tempo, S3 저장)으로 수집되고 있었으며, CloudWatch 과금 원인은 **EKS 컨트롤 플레인 5종 로그**와 **CodeBuild GHA 러너 플랫폼 로그** 두 곳뿐이었다.

- **EKS 컨트롤 플레인 로그**: `enabled_cluster_log_types = []`로 5종 로그 전송을 중지하고 로그 그룹 보관 기간을 30일에서 3일로 축소했다.
- **CodeBuild 러너 로그**: AWS CodeBuild API 실조회 결과 `papers-gha-runner`의 `cloudWatchLogs.status: DISABLED`, `s3Logs.status: DISABLED` 적용 완료를 확인했다. 실제 작업 로그는 GitHub Actions에서 그대로 확인할 수 있다.

적용 결과 2026년 12월 1일~23일 **전체 CloudWatch 사용 요금은 `$0.03`**으로 사실상 `$0` 수준을 유지했다.

## 10. 일일 FinOps 자동화(Cost Explorer → Lambda → Discord)

비용 절감 구조를 만든 뒤에도 예상치 못한 노드 방치나 전송량 급증을 당일 탐지하기 위해 일일 FinOps 리포트 파이프라인을 구축했다.

- `papers-finops-daily-schedule` EventBridge Scheduler(`ENABLED`, `cron(00 09 * * ? *)`, `Asia/Seoul`)가 매일 오전 9시 `papers-finops-daily-report` Lambda(Python 3.12 ARM64)를 호출한다.
- Lambda는 AWS Cost Explorer API(`GetCostAndUsage`, `GetCostForecast`)로 전일 비용, 서비스별 상위 5개 항목, 당월 누적 비용, 월말 예측 요금을 조회해 Discord Embed로 전송한다.
- Lambda CloudWatch Logs에서 **2026년 12월 23일 09:00:20 KST 정시 자동 실행 완료**를 확인했으며, 팀 전체가 콘솔 접속 없이 매일 비용 추이를 추적하는 FinOps 루프를 완성했다.

## 11. 근거 문서와 구현

- [운영 및 장애 대응](../operations-and-incident-report.md), [비용 관련 변경 이력](../infra-advanced-log.md)
- [복구 시간 실측](../dr-rto-rpo-report.md), [부하·확장·회수 검증](../load-test-autoscaling-report.md), [GPU 아키텍처 정리](../gpu-llm-architecture.md)
- [개발 로드맵 및 검증 기록](../development-roadmap.md)
- [EKS Start](../../../../.github/workflows/eks-start.yaml), [EKS Stop](../../../../.github/workflows/eks-stop.yaml)
- [기본 CPU 노드](../../../../infra/terraform/cluster/eks.tf), [NAT 수명주기](../../../../infra/terraform/cluster/network.tf), [S3 Gateway Endpoint](../../../../infra/terraform/foundation/network.tf)
- [GPU 풀과 회수 정책](../../../../infra/argocd/applications/karpenter/nodepools/resources/gpu-spot.yaml), [vLLM 모델 로딩](../../../../infra/argocd/applications/llm-gateway/resources/vllm-shared.yaml)
- [CodeBuild 러너 설정](../../../../infra/terraform/bootstrap-cicd/main.tf)
