# AWS 비용과 서비스 쿼터

도쿄 GPU Spot 8 vCPU를 기준으로 운영안을 검증한다. EKS 종료에 따른 절감액은 CPU·GPU와 유휴 네트워크·스토리지 비용을 함께 실측해 산정한다. [v8 비용 절감과 복구](architecture-v8.md#비용-절감과-복구)

현재 산정에서는 CPU 상시·GPU 필요 시 기동과 개발 EKS 전체 종료의 순비용을 비교한다. EKS를 내려도 RDS·업무 S3·백업·유지 NAT 등의 비용은 남는다. 사설 NLB를 함께 제거한다면 CloudFront VPC origin 복구에 걸리는 시간도 운영안에 반영한다. 지정 PVC의 EBS 스냅샷, S3 Velero 메타데이터·내보내기 사본, OpenAI 임베딩·외부 가드레일 요청을 별도 항목으로 집계한다.

## OUTDATED — 이전 비용 산정

> 아래 ABSA·GPU·모델 가정은 당시 산정 기록이다.

[이슈 #41](https://github.com/hwaryongsunjeong/Papers/issues/41)의 산정 기록이다. 기준 리전은 `ap-northeast-1`이고 가격 출처 확인일은 2026-12-01이다. 4주 AWS 기본 예산은 $500이며 추가 $50+α는 협의 가능하다. 나머지 적용 쿼터·사용량과 실제 구성의 총액은 확인 중이다.

## 아키텍처의 산정 입력

이전 상세 아키텍처 v0.1은 4주 AWS 기본 예산 $500, 추가 $50+α 협의 가능, OpenAI 임베딩 약 $30 별도라는 가정을 둔다. 기준 기간은 28일 672시간이며, 기본 CPU On-Demand 노드 1대와 추가 CPU, GPU Spot 1대 합계 160시간, 관측 신호 28일 보관을 고려한다. CPU 기종, GPU 후보의 실측 적합성, 실제 트래픽·저장량, 세금·크레딧은 미정이다.

> 도쿄 GPU Spot 8 vCPU와 현재 비용 비교 기준은 [v8 인프라 아키텍처](architecture-v8.md)에 정리한다. 아래는 당시 비용 산정 기록이다.

2026-12-01 사용자가 알려준 GPU 후보는 다음과 같다. Spot의 실제 가격·공급·학습과 서빙의 자원 적합성은 아직 검증하지 않았다.

| 워크로드 | 모델과 GPU 후보 | 실행 방식 |
| --- | --- | --- |
| ABSA 학습 | `mDeBERTa-v3`, `g6.xlarge` Spot | Kubeflow 야간 파이프라인. 검증 시에는 사용자가 원하는 시점에 수동 트리거할 수 있어야 한다. |
| ABSA 추론 API | 학습된 ABSA 모델, `g4dn.xlarge` Spot | 학습 후 서빙. 아키텍처의 KServe 실행 환경과 연동 방식을 확인한다. |
| RAG 모델 서빙 | `Qwen/Qwen3.5-9B-FP8`, `g6.xlarge` Spot | 모델 가용성·정확한 저장소 식별자, vLLM·GPU 메모리와 추론 성능 검증 필요. |

GPU 후보 리전은 `ap-northeast-1`(도쿄) 또는 `ap-northeast-2`(서울)이며, 공급 가능한 리전과 가장 저렴한 AZ를 검토한다. 기존 환경 리전은 우선 도쿄다. 서울에서 GPU를 사용하는 경우 실행 환경·연결·데이터 이동 및 리전 간 비용을 별도로 설계해야 하므로 자동으로 기존 EKS에 연결된다고 가정하지 않는다. AZ별 가격은 시점에 따라 변하므로 실행 시점의 Spot 가격·공급을 확인한다. [Spot 가격 이력](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances-history.html)

기존 160시간은 GPU 한 대의 합계 가정이다. ABSA 학습·서빙과 RAG 서빙의 실제 가동시간 및 동시 실행 대수를 확정해 기종·리전별로 합산한다. 세 워크로드에 각각 160시간을 자동 배정하지 않는다.

표준 지원 EKS 클러스터 한 개를 672시간 운영하면 관리비는 $0.10 × 672 = **$67.20**이다. 확장 지원은 $0.60/시간이며 같은 시간 기준 $403.20이다. 컴퓨팅·네트워크와 다른 서비스 비용은 별도다. [EKS 가격](https://aws.amazon.com/eks/pricing/)

## 비용 모델

기본 시나리오는 웹·API 상시 운영과 GPU 시간제다. 상한 시나리오는 추가 CPU 및 GPU 사용량, 저장·네트워크 트래픽, 백업과 복구 반복에 대한 상한이 정해져야 계산할 수 있다. 표의 미정 값을 0으로 간주하지 않는다.

| 항목 | 4주 기본·상한 산정식 또는 필요한 입력 | 근거 |
| --- | --- | --- |
| EKS | 클러스터 수 × 지원 유형별 시간 × 시간 단가. 기본 1개·표준 지원·672시간 | [EKS](https://aws.amazon.com/eks/pricing/) |
| CPU·GPU | 기종별 인스턴스 수 × 시간 × 해당 On-Demand 또는 실제 Spot 단가. 기본 CPU 672시간, GPU 160시간 | [EC2 On-Demand](https://aws.amazon.com/ec2/pricing/on-demand/), [EC2 Spot](https://aws.amazon.com/ec2/spot/pricing/) |
| EBS | 볼륨 종류별 GB-월, 추가 IOPS·처리량, 스냅샷 저장·요청량 | [EBS](https://aws.amazon.com/ebs/pricing/) |
| NAT·endpoint·전송·공인 IPv4 | NAT 수와 시간·처리 GB, endpoint별 시간·처리량, AZ 간·인터넷 전송과 IPv4 개수·시간 | [VPC](https://aws.amazon.com/vpc/pricing/), [PrivateLink](https://aws.amazon.com/privatelink/pricing/), [공인 IPv4](https://aws.amazon.com/vpc/pricing/) |
| NLB·CloudFront | NLB 시간·사용량 단위, 요청·전송량과 리전별 단가 | [ELB](https://aws.amazon.com/elasticloadbalancing/pricing/), [CloudFront](https://aws.amazon.com/cloudfront/pricing/) |
| ECR | 이미지 저장 GB-월, 스캔·전송과 보존 이미지 수 | [ECR](https://aws.amazon.com/ecr/pricing/) |
| 로그·state | 수집·28일 보관 GB, 요청 수, state 버전·저장·요청량 | [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/), [S3](https://aws.amazon.com/s3/pricing/) |
| 후속 영역 여유 | RDS·업무 S3·Qdrant·백업, SNS/SQS, KFP/KServe·모델, 관측·복구 실행 비용을 따로 산정 | [RDS](https://aws.amazon.com/rds/pricing/), [AWS Backup](https://aws.amazon.com/backup/pricing/), [SNS](https://aws.amazon.com/sns/pricing/), [SQS](https://aws.amazon.com/sqs/pricing/) |

합계는 각 항목의 리전·사용량별 비용과 CodeBuild·Step Functions·KMS 및 기타 비용을 더한다. NAT는 시간과 처리량 모두 비용이 발생하며 AZ 간 전송도 별도 검토한다. [NAT 과금](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html)

2026-12-01 Pricing API의 도쿄 Linux·공유 테넌시 기준 `t3.xlarge`는 $0.2176/시간(672시간 $146.23), `m7i.xlarge`는 $0.2604/시간(672시간 $174.99)이다. T3 Unlimited의 추가 CPU 크레딧, EBS와 나머지 서비스는 별도다. 자세한 비교는 [버전·용량 검토](./platform-versions.md)를 따른다.

### GPU Spot 가격 예시

2026-12-01 10:29 KST 무렵 AWS `describe-spot-price-history`에서 Linux/UNIX 가격 이력을 조회했다. 아래는 조회 결과에 있던 AZ별 가장 최근 가격의 예시이며, 가격이 마지막으로 변경된 시각은 AZ마다 다르다.

| 리전 | `g6.xlarge` 조회 가격 중 최저 | `g4dn.xlarge` 조회 가격 중 최저 |
| --- | --- | --- |
| 도쿄 | `ap-northeast-1a` $0.5855/시간 | `ap-northeast-1d` $0.3432/시간 |
| 서울 | `ap-northeast-2c` $0.4742/시간 | `ap-northeast-2a` $0.3256/시간 |

160시간을 같은 가격으로 사용한다고 가정하면 `g6.xlarge`는 도쿄 약 $93.68, 서울 약 $75.87이다. `g4dn.xlarge`는 도쿄 약 $54.91, 서울 약 $52.10이다. 이는 각각 독립된 비교 예시이며 두 워크로드에 각각 160시간을 확정한 것은 아니다. 이력에 없는 AZ의 가격이나 용량은 판단할 수 없고, 과거 가격은 실제 공급과 향후 가격을 보장하지 않는다. 서울 사용 시 별도 실행 환경 및 리전 간 전송 비용을 포함해 비교한다. [Spot 가격 이력](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances-history.html)

## 종료·백업·복구의 비용 비교

아키텍처 §14의 대안은 데이터를 보존·백업한 뒤 EKS 클러스터와 노드를 종료하고 필요할 때 재생성·복구한다. 아래는 효과를 가늠하기 위한 **가상 비교**다. 운영 시간이나 전환을 확정한 것은 아니다.

- 4주 672시간 중 상시 운영안은 EKS 표준 지원 클러스터 1개와 CPU 노드 1대를 672시간 운영한다.
- 시간제 예시는 두 자원의 과금 시간이 각각 평일 8시간 × 20일 = 160시간이라고 가정한다. 실제 사용 가능 시간과 복구·종료에 걸리는 시간은 아직 모른다. GPU는 두 안에서 같은 시간에 동일하게 사용한다고 가정해 차이에서 제외한다.
- 도쿄 Linux 온디맨드 단가와 EKS 표준 지원 $0.10/시간을 사용한다. 약정·세금·크레딧은 제외하고, 표시값은 소수점 둘째 자리로 반올림한다.

| CPU 노드 | 비교 대상 | 상시 672시간 | 시간제 예시 160시간 | 두 항목의 차이 |
| --- | --- | --- | --- | --- |
| `m7i.xlarge` | EKS + CPU 1대 | $242.19 | $57.66 | 약 $184.52 |
| `t3.xlarge` | EKS + CPU 1대 | $213.43 | $50.82 | 약 $162.61 |

계산식은 `EKS 시간 × $0.10 + CPU 시간 × 해당 시간당 단가`다. 차이는 반올림 전 값으로 계산했다. 종료·재생성 주기가 잦을수록 작업 시간, 실제 과금 시간과 백업·복구 비용이 늘어나므로 위 차이를 순절감액으로 보지 않는다.

| 비용 항목 | 시간제에서 확인할 사항 |
| --- | --- |
| 유지 자원 | foundation의 NAT·endpoint·공인 IPv4, RDS, S3, ECR, Terraform state, Parameter Store와 CodeBuild 실행 기반 중 유지되는 자원은 종료 시간에도 과금될 수 있다. NAT는 게이트웨이를 유지하면 시간 비용이 계속된다. |
| 데이터·백업 | 보존한 EBS 볼륨의 프로비저닝 비용과 스냅샷·AWS Backup 저장·요청 비용을 계산한다. 백업 용량·보관 기간·증분 변경량과 복원된 새 볼륨의 비용을 확인한다. |
| 재생성·복구 | EKS·노드 기동과 검사 시간, CodeBuild 실행 분, Step Functions 상태 전이, 이미지·모델 다운로드 및 데이터 전송, 복원 작업에 발생하는 비용을 더한다. 기존 EBS 재연결과 백업으로 새 볼륨을 복원하는 경로를 구분한다. |
| 부하·가용성 | 종료 중 웹·API와 GPU 서비스는 사용할 수 없고 큐·배치가 지연될 수 있다. 재생성 후 DNS·NLB와 데이터 정합성 검증 및 복구 소요시간을 측정한다. |

순절감액은 `상시 운영 총비용 − (시간제의 EKS·노드 비용 + 두 안에서 유지되는 자원 비용 + 시간제에서 추가되는 백업·복구·재생성 비용 + 기타 차이)`로 계산한다. 두 안에서 같은 유지비는 비교할 때 상쇄되지만 총비용에는 포함한다. AWS Backup 복구는 대상 EKS 클러스터가 필요하며 기존 Kubernetes 객체를 덮어쓰지 않으므로 GitOps 재생성과의 순서를 검증한다. [AWS Backup 과금](https://docs.aws.amazon.com/aws-backup/latest/devguide/metering-and-billing.html), [EKS 복구](https://docs.aws.amazon.com/aws-backup/latest/devguide/restoring-eks.html)

다음 견적에서는 실제 일별 서비스 가동창, 종료·복구 횟수와 시간, 보존 볼륨·백업 크기, 유지 NAT·RDS 등과 추가 트래픽을 입력한다. 계획 종료·복구 시험에서 걸린 시간과 실제 비용을 수집해 상시 운영안과 비교한다.

## 쿼터와 용량 확인

| 대상 | 확인할 값 | 결과 |
| --- | --- | --- |
| EC2 CPU·GPU | On-Demand·Spot 계열별 적용 vCPU 한도, 현재 사용량과 인스턴스 공급 | 2026-12-01 도쿄 일반 On-Demand 5 vCPU, 일반 Spot 5 vCPU. 도쿄·서울 `All G and VT Spot Instance Requests` 각각 0 vCPU, 조정 가능. 현재 사용량·공급은 미확인 |
| VPC·IP·ENI | VPC·subnet·NAT·Elastic IP 한도, subnet 잔여 IP, 선택 인스턴스별 ENI·Pod 용량 | 2026-12-01 도쿄 VPC 5/리전, subnet 200/VPC, NAT 5/AZ, Elastic IP 5/리전. 사용량·잔여 IP는 미확인 |
| EKS·LB | 클러스터·NLB·대상 그룹 등 해당 리전 적용 한도와 사용량 | 미확인 |
| AZ | 선택 리전에서 계정에 제공되는 AZ와 CPU·GPU 기종별 가용성 | 도쿄에서 사용 가능 AZ 3개를 조회. 기종별 실제 공급은 미확인 |
| 예산·계정 한도 | 4주 AWS 기본 예산 및 초과 시 대응 | 기본 $500, 추가 $50+α 협의 가능. OpenAI 임베딩 약 $30 별도. 실제 지출과 알림 설정은 후속 확인 |

사용자는 현재 AWS 계정이 비어 있고 GPU 쿼터 증설을 신청할 예정이라고 확인했다. 2026-12-01 Service Quotas 조회에서 도쿄·서울의 G/VT Spot 적용 쿼터는 각각 0 vCPU였다. 증설 신청 상태와 실제 사용량은 조회하지 않았다. 적용 쿼터는 AWS 기본값과 다를 수 있으므로 계정·리전별 적용값과 사용량을 확인하고, 조회되지 않는 값은 미확인으로 남긴다. [AWS Service Quotas](https://docs.aws.amazon.com/servicequotas/latest/userguide/gs-request-quota.html)

도쿄 일반 On-Demand 5 vCPU는 같은 쿼터의 기존 사용량이 없으면 기본 CPU 노드 `m7i.xlarge` 한 대의 4 vCPU를 수용하지만, 두 번째 4 vCPU 노드까지는 수용하지 못한다. 다른 일반 인스턴스 사용량과 노드 교체·증설 계획을 확인해 필요한 경우 쿼터 증가를 검토한다. GPU는 사용자의 지시에 따라 8 vCPU 확보를 가정해 후속 설계를 진행한다.

아키텍처의 GPU Spot 경로는 GPU 개수가 아니라 인스턴스 계열별 vCPU 쿼터를 사용한다. 후속 작업은 선택 리전에 G/VT Spot 쿼터 8 vCPU가 확보된 것으로 가정한다. `g6.xlarge`와 `g4dn.xlarge`는 각각 4 vCPU이며 같은 G/VT Spot 쿼터에 속하므로 두 대까지 동시 실행할 수 있다. 세 워크로드를 각 한 대로 동시에 실행하면 12 vCPU가 필요하다. 이 계산에는 추가 여유가 없다. 실제 동시 실행 대수와 요청값은 미정이며 실제 승인과 공급은 확인되지 않았다. 리전별 쿼터를 따로 확인한다. [EC2 사양](https://docs.aws.amazon.com/ec2/latest/instancetypes/ac.html), [EC2 Spot 쿼터](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-limits.html)

## 초과 시 대응

인프라 담당이 실제 사용량과 예측치를 검토한다. 기본 예산을 넘을 것으로 예상되면 추가 CPU·GPU 가동시간, NAT·전송 및 보관량을 먼저 산정하고, 아키텍처의 시간제 EKS 운영안과 추가 예산안을 비교한다. 시간제 전환에는 남는 영구 자원 비용과 종료·복구 검증이 포함된다. 추가 예산과 실제 운영·배포 변경은 해당 승인 절차를 따른다.

## 남은 작업

GPU Spot 쿼터는 두 리전에서 0으로 확인했다. 나머지 적용 쿼터·사용량, AZ별 Spot 가격·공급을 확인하고 워크로드별 시간·동시성에 따른 기본·상한 금액을 채운다. 이슈 #41은 사용자의 요청대로 열린 상태다.
