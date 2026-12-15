# Papers AWS 리전 이전 실행 계획서 (`ap-northeast-1` → `us-east-1`)

> **작성일**: 2026-12-15
> **목적**: 도쿄(`ap-northeast-1`) 리전의 GPU Spot(`g6.xlarge`) 재고 부족 해소 및 전 리소스 단가 20~30% 절감을 위해, Papers의 모든 운영 리소스를 **미국 동부 버지니아 북부(`us-east-1`)**로 완전 이전하고 도쿄 리전 유지 비용을 **\$0.00/월**로 정리한다.
> **사용 방법**: 이 문서는 이전 전 사전 합의 기준이자, 이전 중 진행 상태를 체크(`- [x]`)하고 실행 이력을 기록하는 **실행 관리 대장**이다.

---

## 1. 리소스별 이전 전략 요약

| 구분 | 대상 리소스 | 처리 방식 | 이유 |
| :--- | :--- | :--- | :--- |
| **완전 이전 (`ap-northeast-1` → `us-east-1`)** | VPC/Subnet/IGW/NAT/S3 Gateway, EKS/노드/Karpenter, RDS MySQL 8.4, 앱 S3 4개, Velero/Maintenance S3 2개, ECR 4개, SNS/SQS/DLQ, SES 도메인 신원, CodeBuild GHA 러너, CodeConnections, Secrets Manager 10개, SSM Parameter Store | 도쿄 삭제 후 버지니아에 동일 Terraform 코드로 재생성 | 교차 리전 전송비(\$0.09/GB)·DB 지연(170ms) 제거 및 무료 S3 Gateway Endpoint(vLLM 이미지·모델 NAT \$0) 유지 |
| **도쿄 그대로 유지 (비용 \$0)** | **`bootstrap-storage`** (`papers-tfstate-*`, `papers-tfplan-*` S3 버킷) | **도쿄 유지 (건드리지 않음)** | Terraform 상태 파일 용량 <10MB(월 \$0.00 수준). 상태 버킷을 유지해야 안전하게 도쿄 삭제 → 버지니아 생성 가능 |
| **글로벌 유지 (삭제 금지)** | **GitHub OIDC Provider** (`token.actions.githubusercontent.com`), **Route 53 Hosted Zone** (`paperbird.cloud`), **IAM 운영자 사용자** (`papers-user1~4`) | **기존 리소스 유지** | OIDC Provider를 삭제하면 GitHub Actions 인증이 즉시 끊김. `foundation`에서 `removed { destroy = false }`로 상태만 분리 후 `data` 소스로 참조 전환 |

---

## 2. 역할 분담 한눈에 보기 (🤖 에이전트 vs 👤 운영자)

| 담당 | 수행하는 작업 | 예상 소요 |
| :--- | :--- | :---: |
| **👤 운영자 (직접 수행 필수)** | 1. 도쿄 콘솔에서 **S3 버킷 6개 비우기** (버전 포함) + **도쿄 ECR 4개 이미지 삭제** (또는 `force_delete` 승인)<br>2. PR 리뷰 및 **머지 승인** (총 4~5개 PR)<br>3. 버지니아 콘솔에서 **CodeConnections (`papers-github-source`) GitHub 앱 연결 1회 승인**<br>4. 버지니아 콘솔(또는 CLI)에서 **수동 Secrets Manager 5개 재등록**<br>5. 이전 완료 후 도쿄 콘솔에서 **잔존 유료 항목 최종 정리** (도쿄 EBS 스냅샷, RDS 스냅샷, 도쿄 Secrets Manager 10개 삭제, 구 CodeBuild/CodeConnections 삭제) 및 48시간 뒤 Cost Explorer 확인 | 총 ~20분 (대기 제외) |
| **🤖 에이전트 (자동화·코드 수행)** | 1. 이전용 PR 작성 (`bootstrap` 듀얼 리전 IAM, OIDC Provider 상태 분리, 전 리소스 `us-east-1` 전환, `rds-bootstrap` 일회성 복원 등)<br>2. 도쿄 `EKS Stop` → `data` `destroy` → `foundation` `destroy` 실행 및 모니터링<br>3. 버지니아 `bootstrap` → `foundation` → `data` `plan`/`apply` 실행<br>4. `omoki` ConfigMap의 신규 버지니아 RDS 엔드포인트 반영<br>5. `papers_web CI` · `lms_web CI` · `omoki CI` · `Mirror vLLM Assets` 1회씩 실행 (버지니아 ECR·S3 채우기)<br>6. 버지니아 `EKS Start(mode=fresh)` → 5개 RDS 계정 부트스트랩 → `db-schema-v8` 적용 → 일회성 권한 회수<br>7. 4개 HTTPS 엔드포인트 + `vllm-guard` GPU Spot 기동 검증 및 이 문서에 결과 기록 | 총 ~90~120분 |

---

## 3. 이전 중 절대 놓치면 안 되는 기술 함정 3가지 (설계 반영 완료)

1. **GitHub OIDC Provider 보호 (`foundation` 삭제 시 인증 단절 방지)**
   - 현재 `aws_iam_openid_connect_provider.github`가 `foundation` state에 들어 있고 `papers-gha-tf-destroy` 정책에서 삭제가 금지되어 있다.
   - **해법**: 도쿄 `foundation` `destroy` 전에 먼저 PR로 `removed { from = aws_iam_openid_connect_provider.github; lifecycle { destroy = false } }`를 적용해 **AWS의 실제 OIDC Provider는 살려둔 채 state에서만 분리**하고, 이후 `data "aws_iam_openid_connect_provider" "github"`로 참조한다.
2. **`bootstrap-cicd` ↔ `foundation` 순환 의존성 해소 (2단계 전환)**
   - `bootstrap-cicd/main.tf`는 `foundation`이 만든 `/papers/network/*` SSM 파라미터를 읽어 CodeBuild 러너를 Private VPC에 붙인다.
   - **해법**:
     - **1단계**: `bootstrap-cicd` 프로바이더는 도쿄에 둔 채 **IAM 정책만 `ap-northeast-1` + `us-east-1` 둘 다 허용**하도록 먼저 `apply` → 그 상태에서 버지니아 `foundation`을 먼저 `apply`해 `/papers/network/*`를 `us-east-1`에 생성 (`foundation`은 `ubuntu-latest`에서 실행되므로 러너 불필요).
     - **2단계**: `/papers/network/*`가 `us-east-1`에 생긴 뒤 `bootstrap-cicd/providers.tf`를 `us-east-1`로 전환하고 IAM 정책을 `us-east-1` 전용으로 축소 `apply`.
3. **S3 `force_destroy = false` 및 `DenyDestroyingControlPlaneOrBuckets` 가드레일**
   - 도쿄의 S3 버킷 6개(`papers-document-exports-prod`, `papers-ailab-artifacts-prod`, `papers-observability-prod`, `papers-llm-models-prod`, `papers-velero-973042980684`, `papers-maintenance-973042980684`)는 전 세계 유일 이름이며 비어 있지 않으면 삭제되지 않는다.
   - **해법**: 도쿄 `data`/`foundation` `destroy` 전에 **버전 포함 객체 비우기**를 먼저 수행하고, `papers-velero-973042980684` 삭제 차단만 이전 PR 1단계에서 일시 해제했다가 버지니아 구축 후 즉시 복원한다. (점검 페이지 `maintenance/index.html`이 있으면 비우기 전에 로컬에 백업한다.)

---

## 4. 단계별 실행 체크리스트 (Phase 0 ~ Phase 4)

### Phase 0. 사전 확인 및 백업 (약 5분)
- [x] 👤 **버지니아(`us-east-1`) GPU Spot 쿼터 확인**: `All G and VT Spot Instance Requests` 확보 완료 (2026-12-15 확인)
- [ ] 👤 **도쿄 수동 Secrets Manager 5개 값 메모/백업** (도쿄 삭제 후 버지니아에 재등록할 값 확인):
  1. `papers/ailab/llm-gateway` → 키: `LITELLM_MASTER_KEY`
  2. `papers/observability/grafana` → 키: `admin-user`, `admin-password`
  3. `papers/platform/argocd` → 키: `admin-password-bcrypt`
  4. `papers/omoki/deepseek` → 키: `api_key`
  5. `papers/omoki/openai` → 키: `api_key`
- [ ] 👤 *(선택)* 도쿄 `s3://papers-maintenance-973042980684/maintenance/index.html` 파일이 있다면 로컬에 다운로드 백업
- [ ] 👤 *(선택)* Grafana GUI에 꼭 살려야 할 커스텀 대시보드가 있다면 JSON 내보내기 백업 *(버지니아는 `mode=fresh`로 깨끗하게 기동)*

---

### Phase 1. 도쿄(`ap-northeast-1`) 리소스 완전 철거 (약 35분)

- [ ] **1-1. 🤖 도쿄 `EKS Stop` 실행** (~18분)
  - `gh workflow run eks-stop.yaml --ref main -f confirm_stop=stop`
  - 검증: 1~5단계 모두 통과 → 도쿄 EKS, 노드, NAT Gateway, EIP, NLB, CloudFront VPC Origin, 분리된 EBS 볼륨 제거 완료.
- [ ] **1-2. 🤖→👤 PR #A 작성·머지: 이전 준비 (듀얼 리전 IAM + OIDC 상태 분리 + ECR `force_delete`)**
  - 🤖 `bootstrap-cicd/oidc-roles.tf` & `data-policies.tf`: `ap-northeast-1` + `us-east-1` 듀얼 리전 허용, `papers-velero` 삭제 차단 일시 해제, `secretsmanager:GetSecretValue`·`kms:Decrypt` 일시 허용(버지니아 `rds-bootstrap`용)
  - 🤖 `foundation/github-oidc.tf`: `aws_iam_openid_connect_provider.github`를 `removed { destroy = false }` + `data "aws_iam_openid_connect_provider" "github"`로 전환
  - 🤖 `foundation/ecr.tf`: 도쿄 ECR 4개 일시적으로 `force_delete = true` 설정 (이미지 포함 삭제 허용)
  - 👤 PR #A 머지
  - 🤖 `bootstrap` `plan` → `apply` 실행, 이어서 `foundation` `plan` → `apply` 실행(OIDC Provider state 분리 + ECR `force_delete` 반영)
- [ ] **1-3. 👤 도쿄 S3 버킷 6개 비우기 (버전 포함)** (~3분)
  - 도쿄(`ap-northeast-1`) AWS 콘솔 → S3에서 아래 **6개 버킷**을 각각 선택 → **Empty(비우기)** 실행 (※ **절대 건드리지 말 것**: `papers-tfstate-*`, `papers-tfplan-*`!)
    1. `papers-document-exports-prod`
    2. `papers-ailab-artifacts-prod`
    3. `papers-observability-prod`
    4. `papers-llm-models-prod`
    5. `papers-velero-973042980684`
    6. `papers-maintenance-973042980684`
  - *(CLI로 한 번에 비우고 싶다면 `aws login` 후 에이전트가 실행 가능)*
- [ ] **1-4. 🤖 도쿄 `data` `destroy` 실행** (~6분)
  - `gh workflow run terraform.yaml --ref main -f tf_root=data -f action=destroy -f confirm_destroy=destroy`
  - 검증: 도쿄 RDS MySQL (`papers-mysql`), 앱 S3 4개, SNS/SQS/DLQ, SES 도메인 신원 및 DKIM 레코드, SSM `/papers/data/*` 완전 삭제.
- [ ] **1-5. 🤖 도쿄 `foundation` `destroy` 실행** (~8분)
  - `gh workflow run terraform.yaml --ref main -f tf_root=foundation -f action=destroy -f confirm_destroy=destroy`
  - 검증: 도쿄 VPC/Subnets/IGW/S3 Gateway, ECR 4개, Velero/Maintenance S3 2개, CloudFront/ACM/Route 53 레코드, Karpenter SQS/EventBridge, CloudWatch 로그 그룹, IAM 역할 완전 삭제 *(GitHub OIDC Provider는 안전하게 생존!)*.

---

### Phase 2. 코드 `us-east-1` 전환 및 버지니아 기반 구축 (약 25분)

- [ ] **2-1. 🤖→👤 PR #B 작성·머지: 전 리소스 `us-east-1` 전환**
  - 🤖 변경 대상 파일 일괄 수정:
    - `infra/terraform/foundation/`: `variables.tf` (`us-east-1`), `network.tf` (`us-east-1a`, `us-east-1b`, `us-east-1c`, `"public-subnet-1c-id"` → `us-east-1c`), `ecr.tf` (`force_delete = false` 복원), `github-oidc.tf` (`removed` 블록 제거)
    - `infra/terraform/data/`: `variables.tf` (`us-east-1`), `rds.tf` (서브넷 CIDR 동일 확인)
    - `infra/terraform/cluster/`: `variables.tf` (`us-east-1`), `platform/providers.tf` (`us-east-1`)
    - `.github/workflows/`: `terraform.yaml`, `eks-start.yaml`, `eks-stop.yaml`, `papers_web.yaml`, `lms_web.yaml`, `omoki.yaml`, `vllm-assets-mirror.yaml`, `rds-apply-v8-schema.yaml`의 리전·ECR 주소를 `us-east-1`로 변경 + 일회성 `rds-bootstrap.yaml` 임시 추가
    - `infra/argocd/applications/`: `cluster-secret-stores.yaml`, `loki.yaml`, `tempo.yaml`, `papers-web`, `lms-web`, `omoki`, `db-schema-v8`, `vllm-guard`의 리전·ECR·SQS 주소를 `us-east-1`로 변경
    - *(주의: `bootstrap-storage`와 모든 `backend.tf`의 `tfstate` 리전은 `ap-northeast-1` 그대로 유지!)*
  - 👤 PR #B 머지
- [ ] **2-2. 🤖 버지니아 `foundation` `plan` → `apply`** (~8분)
  - `ubuntu-latest`에서 실행 → 버지니아 VPC, Subnets(`1a/1b/1c`), S3 Gateway, `/papers/network/*` SSM, ECR 4개, Velero/Maintenance S3 2개, CloudFront/ACM/Route 53, Pod Identity IAM 역할 전체 생성!
- [ ] **2-3. 🤖 버지니아 `data` `plan` → `apply`** (~10분)
  - `ubuntu-latest`에서 실행 → 버지니아 RDS MySQL 8.4(`papers-mysql`), 앱 S3 4개, SNS/SQS/DLQ, SES `paperbird.cloud` DKIM, `/papers/data/*` SSM 전체 생성!
  - 🤖 생성된 신규 **버지니아 RDS 엔드포인트 주소** (`papers-mysql.<신규ID>.us-east-1.rds.amazonaws.com`) 확인 및 기록!
- [ ] **2-4. 🤖→👤 PR #C 작성·머지: `bootstrap-cicd` `us-east-1` 이전 + IAM `us-east-1` 고정 + `omoki` 신규 RDS 호스트 반영**
  - 🤖 `infra/terraform/bootstrap-cicd/providers.tf` → `us-east-1` 변경
  - 🤖 `infra/terraform/bootstrap-cicd/oidc-roles.tf`, `data-policies.tf`, `bootstrap-identity/main.tf` → `ap-northeast-1` 제거하고 **`us-east-1` 전용**으로 축소 + `papers-velero` 삭제 차단 복원
  - 🤖 `infra/argocd/applications/omoki/resources/configmap.yaml` → `OMOKI_DB_HOST`를 2-3에서 확인한 신규 버지니아 RDS 엔드포인트로 갱신
  - 👤 PR #C 머지
  - 🤖 `bootstrap` `plan` → `apply` 실행 → `us-east-1`에 `papers-gha-runner` 및 `papers-github-source` 생성!
- [ ] **2-5. 👤 버지니아 CodeConnections GitHub 앱 승인 (1분)**
  - AWS 콘솔 → 리전 **N. Virginia (`us-east-1`)** 선택 → **Developer Tools → Connections**
  - `papers-github-source` (`PENDING`) 클릭 → **Update pending connection** → GitHub 앱(`hwaryongsunjeong/Papers`) 선택 후 저장 → 상태 **`Available`** 확인!

---

### Phase 3. 버지니아 시크릿 · 이미지/모델 · EKS 기동 · DB 초기화 (약 50분)

- [ ] **3-1. 👤 버지니아(`us-east-1`) 수동 Secrets Manager 5개 등록** (~3분)
  - AWS 콘솔 → 리전 **N. Virginia (`us-east-1`)** → **Secrets Manager**에서 아래 5개 생성 (`papers-user1~4`로도 등록 가능):
    1. `papers/ailab/llm-gateway` (`LITELLM_MASTER_KEY`)
    2. `papers/observability/grafana` (`admin-user`, `admin-password`)
    3. `papers/platform/argocd` (`admin-password-bcrypt`)
    4. `papers/omoki/deepseek` (`api_key`)
    5. `papers/omoki/openai` (`api_key`)
  - *(선택)* 백업해 둔 점검 페이지가 있으면 `s3://papers-maintenance-973042980684/maintenance/index.html` 업로드
- [ ] **3-2. 🤖 버지니아 ECR 이미지 빌드 & vLLM 에셋 미러링 (4개 워크플로우 병렬 실행)** (~6분)
  - `papers_web CI` → `us-east-1` ECR `papers/web` 게시 + `deployment.yaml` 태그 갱신
  - `lms_web CI` → `us-east-1` ECR `papers/lms-web` 게시 + `deployment.yaml` 태그 갱신
  - `omoki CI` → `us-east-1` ECR `papers/omoki` 게시 + `deployment-*.yaml`, `db-schema-v8/job.yaml` 태그 갱신
  - `Mirror vLLM Assets (ECR & S3)` → `us-east-1` ECR `papers/vllm-openai:v0.35.0` + `us-east-1` S3 `papers-llm-models-prod` 캐시 완료
- [ ] **3-3. 🤖 버지니아 `EKS Start` (`mode=fresh`) 실행** (~35분)
  - `gh workflow run eks-start.yaml --ref main -f mode=fresh -f 'eks_public_access_cidrs=["211.111.233.40/32","58.235.174.52/32","58.235.174.53/32"]'`
  - 검증: 7단계 전체 성공, Qdrant(10Gi)·Prometheus(10Gi)·Grafana(5Gi) 신규 PVC 생성, CloudFront VPC Origin 연결 완료!
- [ ] **3-4. 🤖 버지니아 RDS 5개 계정 생성 + v8 스키마 적용** (~3분)
  - `RDS Service Accounts Bootstrap (One-time)` 실행 (`confirm_bootstrap=bootstrap`) → `us-east-1` RDS 5개 스키마·계정·Secrets Manager(`papers/{identity,document,lms,ailab,omoki}/db`) 생성 및 TLS 검증
  - `rds-apply-v8-schema.yaml` 실행 → v8 테이블 전체 적용
- [ ] **3-5. 🤖→👤 PR #D 작성·머지: 일회성 `rds-bootstrap.yaml` 및 임시 `GetSecretValue` 권한 회수**
  - 👤 PR #D 머지 → 🤖 `bootstrap` `plan` → `apply`
- [ ] **3-6. 🤖 최종 라이브 검증**
  - `https://paperbird.cloud/` → `HTTP 200`
  - `https://lms.paperbird.cloud/courses` → `HTTP 200`
  - `https://argocd.paperbird.cloud/` → `HTTP 200` (ESO 비밀번호 로그인 확인)
  - `https://grafana.paperbird.cloud/api/health` → `HTTP 200` (ESO 비밀번호 로그인 + PVC 확인)
  - `omoki/vllm-guard` GPU Spot(`g6.xlarge`) 기동 테스트 (`us-east-1` Spot 확보 및 S3 모델 오프라인 로드 확인!)
  - 로컬 kubeconfig 갱신 안내: `aws eks update-kubeconfig --region us-east-1 --name papers --profile papers-user1 --role-arn arn:aws:iam::973042980684:role/papers-eks-admin`

---

## 5. Phase 4: 도쿄(`ap-northeast-1`) 비용 \$0.00 완전 정리 및 검증 체크리스트

> **중요**: Terraform `destroy`가 끝나더라도 **스냅샷, Secrets Manager, 구 CodeBuild 프로젝트**처럼 state 밖에 있거나 자동 삭제되지 않는 항목에서 매월 소액~수십 달러가 새어 나갈 수 있습니다. 아래 항목을 도쿄(`ap-northeast-1`) 콘솔에서 **빠짐없이 0으로 확인**해야 합니다.

| # | 도쿄(`ap-northeast-1`) 콘솔 메뉴 | 확인 기준 (목표: 0) | 누락 시 예상 누수 비용 | 담당 | 완료 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | **EC2 → Instances** | 실행/중지 인스턴스 `0` | `t4g.xlarge` ~\$126/월 | 🤖/👤 | [ ] |
| 2 | **EC2 → NAT Gateways / Elastic IPs** | NAT `0`, 미할당 EIP `0` | NAT \$45/월, EIP \$3.6/월 | 🤖/👤 | [ ] |
| 3 | **EC2 → Load Balancers** | NLB/ALB `0` | \$18/월 | 🤖/👤 | [ ] |
| 4 | **EC2 → Volumes** | EBS 볼륨 `0` | \$1~4/월 | 🤖/👤 | [ ] |
| 5 | **EC2 → Snapshots** *(자동 삭제 안 됨!)* | **구 Velero EBS 스냅샷 전부 삭제 (`0`)** | 스냅샷당 \$0.05/GB-월 | **👤 수동** | [ ] |
| 6 | **EKS → Clusters** | 클러스터 `0` | \$73/월 | 🤖/👤 | [ ] |
| 7 | **RDS → Databases & Snapshots** | DB 인스턴스 `0`, **자동/수동 DB 스냅샷 `0` 확인·삭제** | DB \$18.5/월 + 스냅샷 | **👤 수동 확인** | [ ] |
| 8 | **Secrets Manager (`ap-northeast-1`)** *(자동 삭제 안 됨!)* | **구 도쿄 시크릿 10개 전부 삭제** (`papers/*` 전체 — 즉시 삭제 또는 최소 7일 대기 예약) | **10개 × \$0.40 = \$4.00/월** | **👤 수동** | [ ] |
| 9 | **ECR → Repositories** | 도쿄 리포지토리 `0` | 이미지 15GB ≈ \$1.50/월 | 🤖/👤 | [ ] |
| 10 | **S3 (글로벌 콘솔에서 리전 `ap-northeast-1` 확인)** | `papers-tfstate-*`, `papers-tfplan-*` **2개만 남고 나머지 6개는 삭제 확인** | 모델·로그 저장료 | 🤖/👤 | [ ] |
| 11 | **CodeBuild & CodeConnections (`ap-northeast-1`)** | 구 도쿄 `papers-gha-runner` 프로젝트, `papers-github-source` 연결이 남아 있으면 수동 삭제 | 유휴 \$0 (정리 목적) | **👤 수동 확인** | [ ] |
| 12 | **CloudWatch → Log groups (`ap-northeast-1`)** | 남아 있는 로그 그룹 삭제 (또는 3일 보관 만료 확인) | 저장료 소액 | **👤 수동 확인** | [ ] |
| 13 | **Billing → Cost Explorer (48시간 뒤 최종 확인)** | 필터: **`Region = Asia Pacific (Tokyo)`** → 일별 비용 **`$0.00`** 확인! | 최종 검증 | **👤 수동** | [ ] |

---

## 6. 실행 이력 기록 (이전 진행 중 갱신)

| 단계 | PR / Run ID | 완료 시각 (KST) | 결과 | 비고 |
| :--- | :--- | :--- | :---: | :--- |
| Phase 1-1 도쿄 `EKS Stop` | — | — | 대기 | |
| Phase 1-2 PR #A (듀얼 IAM · OIDC 분리) | — | — | 대기 | |
| Phase 1-3 도쿄 S3 6개 비우기 | (수동) | — | 대기 | |
| Phase 1-4 도쿄 `data` `destroy` | — | — | 대기 | |
| Phase 1-5 도쿄 `foundation` `destroy` | — | — | 대기 | |
| Phase 2-1 PR #B (`us-east-1` 전환) | — | — | 대기 | |
| Phase 2-2 버지니아 `foundation` `apply` | — | — | 대기 | |
| Phase 2-3 버지니아 `data` `apply` | — | — | 대기 | 신규 RDS 엔드포인트: `(기록 예정)` |
| Phase 2-4 PR #C (`bootstrap-cicd` 이전) | — | — | 대기 | |
| Phase 2-5 CodeConnections 승인 | (수동) | — | 대기 | |
| Phase 3-1 버지니아 시크릿 5개 등록 | (수동) | — | 대기 | |
| Phase 3-2 CI 3종 + vLLM 미러링 | — | — | 대기 | |
| Phase 3-3 버지니아 `EKS Start (fresh)` | — | — | 대기 | |
| Phase 3-4 RDS 계정 + v8 스키마 적용 | — | — | 대기 | |
| Phase 3-5 PR #D (임시 권한 회수) | — | — | 대기 | |
| Phase 4 도쿄 비용 \$0 최종 검증 | (수동) | — | 대기 | Cost Explorer 확인일: `(기록 예정)` |
