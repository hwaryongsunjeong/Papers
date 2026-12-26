# EKS 설치·종료·재기동 운영 설계

이 문서는 Papers의 일일 시간제 클러스터 운영(`EKS Stop → EKS Start`)과 클러스터 레벨 재해 복구(DR) 절차를 실제 운영 코드(`.github/workflows/eks-start.yaml`, `.github/workflows/eks-stop.yaml`, `infra/terraform/`) 기준으로 정리한다. 단계별 실측 RTO/RPO 수치는 [DR RTO/RPO 보고서](dr-rto-rpo-report.md)를 따른다.

## 1. 수명주기별 관리 경계

| 계층 | 관리 도구 및 수명 | 포함 리소스 |
| --- | --- | --- |
| **Bootstrap** | Terraform (`bootstrap-*`), 영구 유지 | S3 state·plan 버킷(`ap-northeast-1`), 운영자 IAM, CodeBuild GHA 러너(`papers-gha-runner`), GitHub OIDC 역할 |
| **Foundation** | Terraform (`foundation`), 영구 유지 | `us-east-1` VPC·서브넷·IGW·S3 Gateway Endpoint, ECR, Route 53, ACM, CloudFront, 점검 S3, Velero 백업 버킷, 공통 IAM |
| **Data** | Terraform (`data`), 영구 유지 | RDS MySQL 8.4 LTS(`db.t4g.micro`), 업무·관측·모델 S3, SNS/SQS/DLQ, SSM Bastion(`t4g.nano`) |
| **Cluster** | Terraform (`cluster`), **일일 종료·재생성** | NAT Gateway·EIP, EKS `1.36`, `t4g.xlarge` ARM64 관리형 노드, 관리형 애드온, Access Entry, Pod Identity 연결 |
| **Platform** | Terraform (`platform`), **일일 종료·재생성** | AWS Load Balancer Controller, Argo CD, Velero Helm 릴리스 |
| **GitOps** | Argo CD (`main` → `root-app.yaml`), **재생성 시 자동 동기화** | Istio Ambient, Karpenter, GPU Operator, ESO, 관측성 스택, 전 7종 앱 및 워커 (`syncPolicy.retry` + HPA `sync-wave: "1"`) |

## 2. 클러스터 종료 절차 (`EKS Stop`)

오케스트레이션은 별도 Step Functions 대신 **GitHub Actions(`.github/workflows/eks-stop.yaml`) + Private VPC CodeBuild GHA 러너 + GitHub OIDC**로 수행한다. 기동과 종료는 `concurrency: { group: papers-eks-lifecycle, cancel-in-progress: false }`로 직렬화한다.

1. **안전 확인**: 수동 실행 시 `confirm_stop` 입력값이 `stop`인지 검증한다.
2. **외부 진입점 점검 전환**: CloudFront를 점검 페이지(`s3://papers-maintenance-973042980684/maintenance/index.html`, HTTP 503)로 전환하고 VPC Origin 연결을 해제한다.
3. **클러스터 정리 및 필수 PVC 백업**: Argo CD 자동 동기화를 중지하고 Gateway·NLB·GPU 노드를 정리한다. `papers.io/velero-backup=required` 라벨 기준으로 필수 PVC(Qdrant, Prometheus, Grafana)를 Velero 백업(7일 보관)한 뒤, Backup `Completed` 상태와 AWS EBS 스냅샷 생성 완료를 교차 검증한다. 백업 실패 시 종료를 즉시 중단한다.
4. **컴퓨팅 계층 제거**: `platform` → `cluster` 순서로 Terraform destroy를 실행해 EKS, 노드, NAT Gateway, EIP를 삭제한다. (12월 11일 장애 교훈을 반영해 destroy 역할에 보안 그룹 `ec2:DeleteTags` 권한 포함)
5. **원본 EBS 정리**: 스냅샷 검증이 끝난 분리된 원본 EBS 볼륨을 삭제해 유휴 볼륨 과금을 방지한다.

## 3. 클러스터 기동 및 복구 절차 (`EKS Start`)

`.github/workflows/eks-start.yaml`은 평일 오전 08:30 KST `papers-eks-start-schedule`(`ENABLED`)로 자동 실행되거나 수동 트리거된다.

1. **사전 검증**: 기동 모드(`restore` / `fresh`)와 사용할 Velero 백업 존재 여부를 확인하고 시작 시각을 기록한다. `restore` 모드에서 백업이 없거나 만료됐으면 빈 PVC 기동을 막기 위해 즉시 중단한다.
2. **Cluster · Platform Plan & Apply**: `cluster` → `platform` 순서로 Terraform을 적용해 EKS, 노드, NAT, LBC, Argo CD, Velero를 생성한다.
3. **병렬 복구 (`6a` || `6b`)**:
   - **`6a. restore-and-start`**: Velero로 필수 PVC를 복원한 뒤 Argo CD `root` Application을 적용해 전 서비스를 동기화한다. (`root-app.yaml` `syncPolicy.retry`로 초기 HPA 메트릭 지연 `OutOfSync` 방지)
   - **`6b. prepare-vpc-origin` (병렬 실행)**: `5단계` 완료 직후 `6a`와 동시에 시작해 내부 NLB가 `active`가 되자마자 CloudFront VPC Origin을 생성하고 `Deployed`까지 대기한다.
4. **CloudFront 트래픽 전환 (`7. connect-edge`)**: `6a`와 `6b`가 **모두 성공**한 뒤에만 CloudFront 배포를 정상 경로로 전환한다(실측 9초 소요).
5. **결과 통지 (`8. notify-discord`)**: `always()` 조건으로 전체 소요 시간, 4개 서비스 URL, 단계별 결과를 Discord Embed로 전송한다.

## 4. 실측 DR 지표 (RTO / RPO)

- **클러스터 레벨 RTO**: 직렬 구조 평균 `39m 33s` → `6a || 6b` 병렬화 후 **`33m 15s`** (`-6m 18s`, 병렬 구간 `-29.9%` 단축 실증).
- **스토리지별 RPO**:
  - **RDS MySQL 8.4 LTS**: 계획 중단 `0` / 비계획 장애 `~5분` (AWS 자동 백업 PITR)
  - **Amazon S3 (업무·모델·Loki·Tempo)**: 계획·비계획 모두 `0`
  - **EBS PVC (Qdrant, Prometheus, Grafana)**: 계획 중단 `0` / 비계획 장애 최대 24시간 (일 1회 백업 기준; Qdrant는 Document 원본 재색인 가능)
