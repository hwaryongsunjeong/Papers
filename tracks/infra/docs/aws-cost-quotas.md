# AWS 비용과 서비스 쿼터

이 문서는 Papers 운영 리전(`us-east-1`)의 실제 AWS 사용 요금(Cost Explorer 실측), 비용 절감 구조, 그리고 서비스 쿼터 현황을 최신 기준으로 정리한다. 상세 비용 절감 분석은 [비용 절감 보고서](presentation/cost.md)를 참고한다.

## 1. 실제 AWS 사용 요금 실측 (2026-12-01 ~ 2026-12-23, 크레딧 차감 전)

4주 기본 예산 `$500` 대비 **23일간 실제 총 사용 요금은 `$129.26`**(월말 환산 약 `$170`대, 예산 대비 **약 65% 여유**)으로 통제되었다.

| AWS 서비스 | 23일 실제 사용액 | 비중 | 비용 통제 근거 |
| --- | ---: | ---: | --- |
| **EC2 - Compute** | `$68.80` | 53.2% | 기본 CPU `t4g.xlarge` ARM64 시간제 + GPU `g6.xlarge` Spot 우선 · `WhenEmpty 2m` 회수 |
| **EC2 - Other** | `$17.66` | 13.7% | 시간제 NAT Gateway + EBS 볼륨 · Velero 스냅샷 |
| **Amazon EKS** | `$16.52` | 12.8% | 실가동 `165.2시간` (상시 552시간 `$55.20` 대비 **-70.1% 절감**) |
| **Amazon RDS** | `$13.93` | 10.8% | `db.t4g.micro` MySQL 8.4 LTS 상시 유지 (Extended Support 비활성) |
| **Elastic Load Balancing** | `$3.75` | 2.9% | 단일 사설 NLB 공유 (클러스터 가동 시에만 존재) |
| **CodeBuild** | `$2.71` | 2.1% | Private VPC GHA 러너 실행분 (`logsConfig: DISABLED`) |
| **Amazon VPC** | `$2.41` | 1.9% | 공인 IPv4 등 네트워크 유지분 |
| **Secrets Manager** | `$1.61` | 1.2% | External Secrets 원본 저장 |
| **ECR · Route 53 · S3 · KMS · CE** | `$1.86` | 1.4% | ECR `$0.65`, Route 53 `$0.51`, S3 `$0.49`, KMS `$0.15`, CE `$0.06` |
| **Amazon CloudWatch** | **`$0.03`** | **0.02%** | EKS 5종 로그 및 CodeBuild 로그 비활성화로 사실상 `$0` 유지 |
| **합계** | **`$129.26`** | **100%** | 주말 완전 종료일(`12/12`, `12/13`) 일일 고정비 **`$0.72/일`** 실측 |

## 2. 핵심 비용 절감 장치 요약 (23일 / 552시간 기준)

| 항목 | 24시간 상시 운영 기준 (`us-east-1`) | 최적화 적용 후 | 절감 효과 |
| --- | ---: | ---: | --- |
| EKS 컨트롤 플레인 | `$55.20` (`$0.10/hr × 552h`) | `$16.52` (실측 165.2h) | **`-$38.68` (-70.1%)** |
| 기본 CPU 노드 1대 | `$91.85` (`t3.xlarge` `$0.1664/hr × 552h`) | `~$22.20` (`t4g.xlarge` `$0.1344/hr × 165.2h`) | **`-$69.65` (-75.8%)** |
| NAT Gateway 시간비 | `$24.84` (`$0.045/hr × 552h`) | `~$7.43` (165.2h) | **`-$17.41` (-70.1%)** |
| GPU 노드 (`g6.xlarge` 2대) | `$888.50` (`$0.8048/hr × 2 × 552h`) | `~$46.60` (Spot 우선 + `WhenEmpty 2m` + `replicas: 0`) | **`-$841.90` (-94.8%)** |
| 모델 S3 전송 NAT 처리비 | 15.21 GiB × `$0.045/GB` = 회당 `$0.68` | **`$0.00`** (S3 Gateway Endpoint 우회) | **100% 제거** |
| CloudWatch Logs | EKS 5종 + CodeBuild 로그 수집 | **`$0.03`** (23일 실측) | **사실상 `$0`화** |

## 3. 서비스 쿼터 및 용량 확정 현황 (`us-east-1`)

| 대상 | 적용 쿼터 / 한도 | 실제 운영 및 검증 결과 |
| --- | --- | --- |
| **GPU G/VT Spot & On-Demand** | Karpenter 각 풀 `limits.cpu: "8"` (계정 G/VT 8 vCPU 쿼터) | `g6.xlarge`(4 vCPU, L4 24 GiB) 최대 2대 동시 기동 및 GPU 2장 물리 분리 바둑이 부하 테스트 실증 완료 (`gpu-spot` 우선, 부족 시 `gpu-ondemand` 폴백) |
| **CPU 노드** | 기본 On-Demand `t4g.xlarge` 1대 + 탄력 `cpu-spot` (`t4g.large` Spot) | VPC CNI Prefix Delegation + `maxPods` 확장으로 단일 기본 노드에 30+ 파드 수용. 피크 시 `t4g.large` Spot `34.9s` Ready / `6m 20s` 자동 회수 실증 완료 |
| **예산 및 일일 모니터링** | 4주 기본 예산 `$500` | `papers-finops-daily-schedule` (`ENABLED`, 매일 09:00 KST) → `papers-finops-daily-report` Lambda → Discord 일일 비용 브리핑 자동 운영 중 |

## 4. 초과 시 대응 기준

매일 09:00 KST Discord FinOps 리포트에서 일일 지출이 급증하거나 월말 예상 요금이 예산을 초과할 조짐이 보이면, ① 방치된 GPU Deployment(`replicas > 0`) 또는 미회수 NodeClaim 여부, ② `EKS Stop` 실패로 인한 잔여 EBS·NAT 유무, ③ 외부 LLM/임베딩 API 호출 급증 여부를 즉시 점검해 조치한다.
