# Papers 인프라 비용 최소화 철거(Teardown) 및 전체 복구(Recovery) 가이드

이 문서는 **정적 사이트(`deliverables.paperbird.cloud`, `storybook.paperbird.cloud`)만 유지하고 나머지 AWS 비용을 사실상 `$0`으로 정리**하기 위한 철거 절차와, 추후 Papers 전체 서비스를 다시 띄우고 싶을 때 **처음부터 끝까지 재구축하는 복구 절차**를 실제 코드(`infra/terraform/`, `infra/argocd/`, `.github/workflows/`) 기준으로 정리한다.

---

## 1. 철거 전 핵심 판단: 어디까지 지워야 하는가?

Terraform 계층과 AWS 리소스별 **유휴(미사용) 월간 비용**과 **정적 사이트 의존성**을 분리해 보면 아래와 같다.

| 대상 | 유휴 시 월간 비용 | 정적 사이트 의존성 | 철거 권고 |
| --- | ---: | --- | --- |
| **`cluster` + `platform`** (EKS, 노드, NAT, NLB, EBS) | 높음 (가동 시) | 없음 | **필수 제거** (`EKS Stop`) |
| **`data`** (RDS `db.t4g.micro`, Bastion `t4g.nano`+IPv4, KMS 키, S3 4종, SNS/SQS/SES) | 약 `$25~27/월` | 없음 | **필수 제거** (`data destroy`) |
| **Secrets Manager (`us-east-1`, `papers/*` 15종)** | `$6.00/월` (`$0.40 × 15`) | 없음 | **필수 제거** (수동 삭제) |
| **Velero EBS 스냅샷 · RDS 스냅샷** | `$0.05/GB-월` | 없음 | **필수 제거** (수동 삭제) |
| **ECR 8개 리포지토리 내 이미지** | 약 `$0.65~1.50/월` | 없음 | **이미지 전체 삭제** (리포지토리 자체는 `$0`) |
| **EventBridge Scheduler (`papers-eks-start-schedule`)** | `$0` (단, 자동 기동 시 과금!) | 없음 | **필수 비활성화** (`DISABLED`) |
| **`foundation`** (VPC, IAM, CloudFront, ACM, 빈 ECR/S3) | **`$0.00/월`** (이미지·객체 비울 시) | **매우 높음** (`papers-github-web-ecr` CI 역할 + `*.paperbird.cloud` ACM 인증서) | **유지 강력 권장 (옵션 A)** |
| **`bootstrap-*`** (state/plan S3 `<10MB`, OIDC 역할, CodeBuild) | **`$0.00/월`** | 복구 자동화 기반 | **유지 필수** (`prevent_destroy = true`) |
| **정적 사이트 & 도메인** (Route 53 Hosted Zone, `papers-deliverables-prod`, `papers-storybook-prod`, CloudFront `E1XNFAZ3N5HUO6`·`E2VWE935AD8CES`) | **`$0.50/월`** (Route 53 Hosted Zone 고정비) | **보존 대상** | **절대 삭제 금지** |

### 권장 전략: 옵션 A (비용 사실상 `$0.50/월` + 정적 사이트 CI·HTTPS 안전 보존)

- **`EKS Stop` + `data destroy` + Secrets Manager 15종 삭제 + ECR 이미지/S3 객체/스냅샷 삭제 + `papers-eks-start-schedule` 비활성화**만 수행하고, **`foundation`과 `bootstrap-*`는 유지**한다.
- **이유**:
  1. `foundation`의 VPC, 서브넷, IGW, S3 Gateway Endpoint, IAM 역할, CloudFront, ACM, 빈 ECR 리포지토리, 빈 S3 버킷은 **유휴 비용이 `$0.00/월`**이다.
  2. `.github/workflows/deliverables.yaml`과 `.github/workflows/storybook.yaml`이 `foundation/github-oidc.tf`의 **`papers-github-web-ecr`** IAM 역할을 사용해 `main` 푸시 시 S3 배포 및 CloudFront 캐시 무효화를 실행한다. `foundation`을 지우면 정적 사이트 CI가 끊어진다.
  3. `deliverables.paperbird.cloud`와 `storybook.paperbird.cloud` CloudFront가 `foundation/edge.tf`의 와일드카드 ACM 인증서(`*.paperbird.cloud`)를 공유하고 있다면, `foundation destroy` 자체가 `ResourceInUseException`으로 실패하거나 인증서 분리 전까지 HTTPS가 중단된다.
  4. 추후 복구 시 `foundation`과 `bootstrap-*`가 살아 있으면 **`data apply` → 시크릿 등록 → 이미지/모델 적재 → `EKS Start(mode=fresh)`**만으로 훨씬 빠르게 복구된다.

> **`foundation`까지 완전히 지우고 싶은 경우 (옵션 B)**는 아래 2.7절의 사전 분리 작업을 반드시 먼저 완료해야 한다.

---

## 2. 완전 철거(Teardown) 절차

모든 AWS CLI 명령은 운영자 프로파일(`--profile papers-user1`)과 **`us-east-1`** 리전을 기준으로 한다.

### 2.1 사전 확인 및 필요 시 로컬 백업

1. **추후 재사용할 외부 API 키·비밀값 보관 확인**
   - DB 비밀번호나 내부 토큰은 복구 시 새로 생성하면 되지만, 아래 외부 키·웹훅은 별도 비밀번호 관리자에 보관해 둔다.
     - DeepSeek API 키 (`papers/omoki/deepseek`)
     - OpenAI API 키 (`papers/omoki/openai`)
     - Discord Alertmanager 웹훅 (`papers/observability/alertmanager-discord`)
2. **(선택) RDS 데이터 백업이 필요한 경우**
   - 데이터를 살려야 한다면 `data destroy` 전에 SSM Bastion으로 연결해 `mysqldump`를 로컬에 백업하거나, AWS RDS 수동 스냅샷을 1개 남긴다. (단, 스냅샷 보관 시 `$0.095/GB-월` 발생)
3. **(선택) 점검 페이지 HTML 백업**
   ```bash
   aws s3 cp s3://papers-maintenance-973042980684/maintenance/index.html ./maintenance-index.html \
     --profile papers-user1 --region us-east-1
   ```

### 2.2 자동 기동 스케줄러 비활성화 (최우선)

철거 후 평일 오전 08:30 KST에 `EKS Start`가 자동 실행되지 않도록 EventBridge Scheduler를 즉시 끈다.

```bash
# 현재 스케줄 목록 확인
aws scheduler list-schedules --region us-east-1 --profile papers-user1

# EKS 자동 기동 스케줄 비활성화 (AWS 콘솔 EventBridge -> Schedules에서도 가능)
# papers-eks-start-schedule 상태를 DISABLED로 변경
# (선택) papers-finops-daily-schedule도 알림 중단이 필요하면 DISABLED로 변경
```

### 2.3 컴퓨팅 계층 철거 (`EKS Stop`)

이미 클러스터가 종료된 상태라면 이 단계는 건너뛴다.

```bash
gh workflow run eks-stop.yaml --ref main -f confirm_stop=stop
```

- 완료 확인: `platform` · `cluster`가 제거되고 EKS 클러스터, EC2 워커 노드, NAT Gateway, EIP, 내부 NLB, CloudFront VPC Origin이 모두 사라졌는지 확인한다.

### 2.4 `data` 계층 S3 버킷 비우기 및 `data destroy`

`infra/terraform/data/s3.tf`의 앱 S3 버킷 4종은 `force_destroy = false` 및 버전 관리(`Versioning: Enabled`)가 켜져 있으므로 **버전과 삭제 마커를 포함해 비운 뒤** `data destroy`를 실행해야 한다.

1. **비워야 할 `data` S3 버킷 4종** (`us-east-1`):
   - `papers-document-exports-prod`
   - `papers-ailab-artifacts-prod`
   - `papers-observability-prod`
   - `papers-llm-models-prod`
   - *(AWS 콘솔 → S3 → 각 버킷 선택 → **Empty(비우기)** 실행이 가장 안전하고 빠르다.)*
2. **`data` Terraform destroy 실행**:
   ```bash
   gh workflow run terraform.yaml --ref main \
     -f tf_root=data \
     -f action=destroy \
     -f confirm_destroy=destroy
   ```
   - 제거되는 리소스: RDS MySQL (`papers-mysql`) 및 자동 관리 마스터 시크릿(`rds!db-*`), SSM Bastion (`papers-rds-bastion`, `t4g.nano` + 공인 IPv4), KMS 키(`ses_parent_mail_events` 삭제 대기 예약), 앱 S3 4종, SNS/SQS/DLQ 6종, SES 도메인 신원 및 DKIM/DMARC 레코드, SSM `/papers/data/*`.

### 2.5 AWS Secrets Manager (`us-east-1`) 15종 전체 삭제

Terraform 밖에서 수동 관리하는 15개 시크릿을 삭제한다. (`$0.40/월 × 15 = $6.00/월` 즉시 차단)

> **주의**: `--force-delete-without-recovery` 옵션을 주면 7일 유예 없이 즉시 삭제되어 **같은 이름으로 즉시 재등록할 수 있고 과금도 즉시 중단**된다. 반면 실수 시 복구할 수 없으므로 외부 API 키 백업을 먼저 확인한다.

```bash
for secret in \
  papers/identity/db \
  papers/identity/auth \
  papers/document/db \
  papers/document/internal \
  papers/document/runtime \
  papers/lms/db \
  papers/lms/absa \
  papers/ailab/db \
  papers/ailab/llm-gateway \
  papers/omoki/db \
  papers/omoki/deepseek \
  papers/omoki/openai \
  papers/platform/argocd \
  papers/observability/grafana \
  papers/observability/alertmanager-discord; do
  aws secretsmanager delete-secret \
    --region us-east-1 \
    --profile papers-user1 \
    --secret-id "$secret" \
    --force-delete-without-recovery || true
done
```

### 2.6 잔존 과금 리소스 정리 (ECR 이미지 · Velero/Maintenance S3 · 스냅샷)

1. **ECR 8개 리포지토리 이미지 전체 삭제** (`us-east-1`):
   - 대상 리포지토리: `papers/web`, `papers/lms-web`, `papers/vllm-openai`, `papers/omoki`, `papers/ailab`, `papers/identity`, `papers/document`, `papers/lms-api`
   ```bash
   for repo in papers/web papers/lms-web papers/vllm-openai papers/omoki papers/ailab papers/identity papers/document papers/lms-api; do
     ids=$(aws ecr list-images --region us-east-1 --profile papers-user1 \
       --repository-name "$repo" --query 'imageIds[*]' --output json)
     if [[ "$ids" != "[]" ]]; then
       aws ecr batch-delete-image --region us-east-1 --profile papers-user1 \
         --repository-name "$repo" --image-ids "$ids" >/dev/null
       echo "Cleared ECR: $repo"
     fi
   done
   ```
2. **Velero · Maintenance S3 객체 비우기** (`us-east-1`):
   - `papers-velero-973042980684` 버킷 비우기 (객체 0개 → 비용 `$0`)
   - `papers-maintenance-973042980684`의 대용량 강의 MP4(`/videos/js-basic/*.mp4`)가 있으면 삭제 (점검 페이지 `maintenance/index.html`은 수 KB로 `$0` 수준이므로 유지하거나 비워도 무방)
3. **EBS 스냅샷 및 RDS 스냅샷 삭제** (`us-east-1`):
   - AWS 콘솔 → **EC2 → Snapshots** (Owned by me)에서 Velero가 생성한 스냅샷 전부 삭제
   - AWS 콘솔 → **RDS → Snapshots**에서 잔존 자동/수동 스냅샷이 있으면 전부 삭제

### 2.7 (선택 · 옵션 B) `foundation`까지 완전 `destroy`할 경우의 사전 조치

옵션 A만으로도 비용이 사실상 `$0.50/월`이지만, `foundation`까지 완전히 지워야 한다면 아래 4가지를 먼저 처리해야 한다.

1. **정적 사이트 ACM 인증서 분리 확인**: CloudFront `E1XNFAZ3N5HUO6`(`deliverables`)과 `E2VWE935AD8CES`(`storybook`)가 `foundation/edge.tf`의 ACM 인증서를 쓰고 있다면, 별도 ACM 인증서를 수동 발급해 두 배포에 먼저 교체 연결한다.
2. **정적 사이트 CI IAM 역할 분리**: `deliverables.yaml`과 `storybook.yaml`이 쓰는 `papers-github-web-ecr` 역할을 `foundation`에서 삭제하면 CI 배포가 실패하므로, 별도 수동 IAM 역할을 만들어 워크플로 ARN을 바꾸거나 정적 사이트 자동 배포를 비활성화한다.
3. **가드레일 일시 해제 PR**:
   - `infra/terraform/bootstrap-cicd/oidc-roles.tf`의 `DenyDestroyingControlPlaneOrBuckets`에서 `papers-velero-973042980684` 삭제 차단을 일시 해제하고 `bootstrap` `plan`/`apply` 실행.
   - `papers-velero-973042980684`, `papers-maintenance-973042980684` 버킷 및 ECR 8개가 완전히 비어 있는지 확인.
4. **`foundation` destroy 실행**:
   ```bash
   gh workflow run terraform.yaml --ref main \
     -f tf_root=foundation \
     -f action=destroy \
     -f confirm_destroy=destroy
   ```
   - *(주의: `bootstrap-*`는 `papers-tfstate-*` `prevent_destroy = true`와 GitHub OIDC 보호를 위해 절대 `destroy`하지 않는다.)*

### 2.8 철거 후 최종 확인 체크리스트

48시간 뒤 **AWS Billing → Cost Explorer**에서 아래 상태를 확인한다.

- [ ] **정적 사이트 정상 접속**: `https://deliverables.paperbird.cloud`, `https://storybook.paperbird.cloud` HTTP 200
- [ ] **EC2 / EKS / RDS / ELB / NAT / EIP / EBS 볼륨·스냅샷 (`us-east-1`)**: 모두 `0`
- [ ] **Secrets Manager (`us-east-1`)**: `0`개
- [ ] **ECR (`us-east-1`)**: 이미지 `0`개
- [ ] **EventBridge Scheduler (`us-east-1`)**: `papers-eks-start-schedule` `DISABLED`
- [ ] **월간 고정 잔여 비용**: Route 53 Hosted Zone(`paperbird.cloud`, `$0.50/월`) 외 전 항목 `$0.00`

---

## 3. 전체 복구(Recovery) 절차 — Zero에서 전체 서비스 재기동

나중에 Papers 전체를 다시 띄울 때는 아래 순서(Step 1 ~ Step 8)를 그대로 따르면 된다.

### Step 1. (옵션 B로 `foundation`까지 지웠을 때만) `foundation` & `bootstrap` 복구

옵션 A로 `foundation`을 유지했다면 **Step 2로 바로 건너뛴다.**

1. `foundation` `plan` → 로그의 `PLAN_KEY` 복사 → `apply`:
   ```bash
   gh workflow run terraform.yaml --ref main -f tf_root=foundation -f action=plan
   # PLAN_KEY 확인 후
   gh workflow run terraform.yaml --ref main -f tf_root=foundation -f action=apply -f plan_key=<PLAN_KEY>
   ```
2. `bootstrap` `plan` → `apply` (새로 생성된 VPC·서브넷·보안그룹 ID를 `papers-gha-runner` CodeBuild 프로젝트에 재연결하고 `papers-velero` 삭제 차단 복원):
   ```bash
   gh workflow run terraform.yaml --ref main -f tf_root=bootstrap -f action=plan
   gh workflow run terraform.yaml --ref main -f tf_root=bootstrap -f action=apply -f plan_key=<PLAN_KEY>
   ```
3. AWS 콘솔(`us-east-1`) → **Developer Tools → Connections**에서 `papers-github-source` 상태가 `Available`인지 확인한다 (`PENDING`이면 GitHub 앱 재승인).

### Step 2. `data` 계층 복구 (RDS · Bastion · S3 · SNS/SQS · SES)

```bash
gh workflow run terraform.yaml --ref main -f tf_root=data -f action=plan
# plan 로그에서 PLAN_KEY 복사 후
gh workflow run terraform.yaml --ref main -f tf_root=data -f action=apply -f plan_key=<PLAN_KEY>
```

완료 후 새로 생성된 **RDS MySQL 엔드포인트 주소**와 **Bastion 인스턴스 ID**를 조회해 메모한다.

```bash
aws ssm get-parameter --region us-east-1 --profile papers-user1 \
  --name /papers/data/rds/address --query 'Parameter.Value' --output text

aws ec2 describe-instances --region us-east-1 --profile papers-user1 \
  --filters Name=tag:Name,Values=papers-rds-bastion Name=instance-state-name,Values=running \
  --query 'Reservations[0].Instances[0].InstanceId' --output text
```

### Step 3. 신규 RDS 엔드포인트를 GitOps ConfigMap 5곳에 반영

RDS를 새로 만들면 엔드포인트의 랜덤 ID(`papers-mysql.<신규ID>.us-east-1.rds.amazonaws.com`)가 바뀐다. 아래 5개 파일의 `*_DB_HOST` 값을 Step 2에서 확인한 새 엔드포인트로 수정해 `main`에 PR 머지한다.

| 서비스 | 수정할 파일 | 환경변수 키 |
| --- | --- | --- |
| `identity` | `infra/argocd/applications/identity/resources/configmap.yaml` | `IDENTITY_DB_HOST` |
| `document` | `infra/argocd/applications/document/resources/configmap.yaml` | `DOCUMENT_DB_HOST` |
| `lms-api` | `infra/argocd/applications/lms-api/resources/configmap.yaml` | `LMS_DB_HOST` |
| `ailab` | `infra/argocd/applications/ailab/resources/configmap.yaml` | `AILAB_DB_HOST` |
| `omoki` | `infra/argocd/applications/omoki/resources/configmap.yaml` | `OMOKI_DB_HOST` |

### Step 4. AWS Secrets Manager (`us-east-1`) 15종 재등록

External Secrets Operator(ESO)가 참조하는 15개 시크릿을 **반드시 `us-east-1` 리전**에 정확한 이름과 JSON 키로 생성한다.

| # | Secrets Manager 이름 (`us-east-1`) | 필수 JSON 키 | 값 생성/입력 가이드 |
| :---: | --- | --- | --- |
| 1 | `papers/identity/db` | `password` | 새 랜덤 비밀번호 (Step 7의 `svc_identity`와 동일하게 설정) |
| 2 | `papers/identity/auth` | `idempotency_hmac_key` | `openssl rand -hex 32`로 생성 |
| 3 | `papers/document/db` | `password` | 새 랜덤 비밀번호 (Step 7의 `svc_document`와 동일하게 설정) |
| 4 | `papers/document/internal` | `rag_token`, `indexer_token` | 각각 `openssl rand -hex 32`로 생성 (`document` ↔ `omoki` 공유) |
| 5 | `papers/document/runtime` | `ailab_token`, `lms_document_token` | 각각 `openssl rand -hex 32`로 생성 (`document` ↔ `ailab`/`lms` 공유) |
| 6 | `papers/lms/db` | `password` | 새 랜덤 비밀번호 (Step 7의 `svc_lms`와 동일하게 설정) |
| 7 | `papers/lms/absa` | `token` | `openssl rand -hex 32`로 생성 (`lms-api` ↔ `lms-absa-gateway` 공유) |
| 8 | `papers/ailab/db` | `password` | 새 랜덤 비밀번호 (Step 7의 `svc_ailab`와 동일하게 설정) |
| 9 | `papers/ailab/llm-gateway` | `LITELLM_MASTER_KEY` | `sk-papers-$(openssl rand -hex 16)` 형식 (`llm-gateway` + 호출 서비스 공유) |
| 10 | `papers/omoki/db` | `password` | 새 랜덤 비밀번호 (Step 7의 `svc_rag`와 동일하게 설정) |
| 11 | `papers/omoki/deepseek` | `api_key` | 백업해 둔 DeepSeek API 키 |
| 12 | `papers/omoki/openai` | `api_key` | 백업해 둔 OpenAI API 키 |
| 13 | `papers/platform/argocd` | `admin-password-bcrypt` | `htpasswd -nbBC 10 "" '<비번>' \| tr -d ':\n'`로 bcrypt 해시 생성 |
| 14 | `papers/observability/grafana` | `admin-user`, `admin-password` | `admin` / 새 관리자 비밀번호 |
| 15 | `papers/observability/alertmanager-discord` | `webhook_url` | 백업해 둔 Discord Alertmanager 웹훅 URL |

CLI 일괄 등록 예시:
```bash
aws secretsmanager create-secret --region us-east-1 --profile papers-user1 \
  --name "papers/identity/auth" \
  --secret-string "{\"idempotency_hmac_key\":\"$(openssl rand -hex 32)\"}"
```

### Step 5. 컨테이너 이미지(ECR) 및 vLLM 모델(S3) 재적재

ECR 이미지를 비웠거나 `data`를 재생성했다면 아래 워크플로를 실행해 버지니아 ECR과 `papers-llm-models-prod` S3를 다시 채운다.

1. **애플리케이션 7종 이미지 빌드·푸시** (GitHub Actions에서 각각 `workflow_dispatch` 실행 또는 커밋 트리거):
   - `.github/workflows/papers_web.yaml` (`papers/web`)
   - `.github/workflows/lms_web.yaml` (`papers/lms-web`)
   - `.github/workflows/identity.yaml` (`papers/identity`)
   - `.github/workflows/document.yaml` (`papers/document`)
   - `.github/workflows/lms_api.yaml` (`papers/lms-api`)
   - `.github/workflows/omoki.yaml` (`papers/omoki`)
   - `.github/workflows/ailab.yaml` (`papers/ailab`)
   - *(참고: 각 앱 CI 워크플로에 `workflow_dispatch`가 없다면, 각 앱 디렉토리의 주석/문서 파일 등 무해한 변경으로 PR 머지하거나 로컬에서 `docker buildx build --platform linux/arm64`로 현재 `deployment.yaml`에 적힌 태그를 푸시한다.)*
2. **vLLM 이미지 및 HuggingFace 모델 S3 미러링** (`vllm-assets-mirror.yaml`):
   - 아래 표의 4개 모델을 필요한 것부터 실행한다. (최초 1회만 `mirror_image=true`, 나머지는 `mirror_image=false`)

   | 용도 | `hf_model_id` | `hf_revision` |
   | --- | --- | --- |
   | 공용·가드레일·바둑이 14B (`vllm-shared`, `vllm-ailab-qwen14b`) | `Qwen/Qwen3-14B-FP8` | `9a283b4a5efbc09ce247e0ae5b02b744739e525a` |
   | 경량 4B (`vllm-guard`, `vllm-ailab-qwen4b`) | `Qwen/Qwen3-4B-Instruct-2507-FP8` | `8591804019c8b22094c3b5b4454e0edc05dffc98` |
   | AI Lab 후보 Llama 8B (`vllm-ailab-llama8b`) | `RedHatAI/Meta-Llama-3.1-8B-Instruct-FP8` | `5bbe28ab517619a8766527ab71c5df1f6f162f1d` |
   | AI Lab 후보 Gemma 12B (`vllm-ailab-gemma12b`) | `RedHatAI/gemma-3-12b-it-FP8-dynamic` | `5fabe05100d41e76ef5e4e5a5685461dea9378f3` |

   ```bash
   gh workflow run vllm-assets-mirror.yaml --ref main \
     -f mirror_image=true \
     -f mirror_model=true \
     -f hf_model_id=Qwen/Qwen3-14B-FP8 \
     -f hf_revision=9a283b4a5efbc09ce247e0ae5b02b744739e525a
   ```

### Step 6. RDS 5개 스키마 · 전용 계정 생성 및 DB 마이그레이션

`EKS Start`를 띄우기 **전**에 RDS에 5개 스키마와 계정을 만들어 두면 앱 파드가 처음부터 에러 없이 기동한다.

1. **RDS 마스터 비밀번호 조회**:
   ```bash
   MASTER_ARN=$(aws ssm get-parameter --region us-east-1 --profile papers-user1 \
     --name /papers/data/rds/master-secret-arn --query 'Parameter.Value' --output text)
   aws secretsmanager get-secret-value --region us-east-1 --profile papers-user1 \
     --secret-id "$MASTER_ARN" --query 'SecretString' --output text
   ```
2. **SSM Bastion 포트포워딩 실행** (터미널 1):
   ```bash
   aws ssm start-session \
     --profile papers-user1 \
     --region us-east-1 \
     --target <Step2_Bastion_Instance_ID> \
     --document-name AWS-StartPortForwardingSessionToRemoteHost \
     --parameters '{"host":["<Step2_신규_RDS_엔드포인트>"],"portNumber":["3306"],"localPortNumber":["13306"]}'
   ```
3. **5개 스키마 및 서비스 전용 계정 생성** (터미널 2에서 `mysql -h 127.0.0.1 -P 13306 -u papers_admin -p --ssl-mode=REQUIRED` 접속 후 실행):
   ```sql
   CREATE DATABASE IF NOT EXISTS identity CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS document CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS lms      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS ailab    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS rag      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

   -- 각 비밀번호는 Step 4에서 Secrets Manager(papers/<svc>/db)에 등록한 값과 일치해야 한다.
   CREATE USER IF NOT EXISTS 'svc_identity'@'%' IDENTIFIED BY '<papers/identity/db>' REQUIRE SSL;
   CREATE USER IF NOT EXISTS 'svc_document'@'%' IDENTIFIED BY '<papers/document/db>' REQUIRE SSL;
   CREATE USER IF NOT EXISTS 'svc_lms'@'%'      IDENTIFIED BY '<papers/lms/db>'      REQUIRE SSL;
   CREATE USER IF NOT EXISTS 'svc_ailab'@'%'    IDENTIFIED BY '<papers/ailab/db>'    REQUIRE SSL;
   CREATE USER IF NOT EXISTS 'svc_rag'@'%'      IDENTIFIED BY '<papers/omoki/db>'    REQUIRE SSL;

   GRANT ALL PRIVILEGES ON identity.* TO 'svc_identity'@'%';
   GRANT ALL PRIVILEGES ON document.* TO 'svc_document'@'%';
   GRANT ALL PRIVILEGES ON lms.*      TO 'svc_lms'@'%';
   GRANT ALL PRIVILEGES ON ailab.*    TO 'svc_ailab'@'%';
   GRANT ALL PRIVILEGES ON rag.*      TO 'svc_rag'@'%';
   FLUSH PRIVILEGES;
   ```
4. **각 서비스 스키마 마이그레이션 적용**:
   - 로컬 포트포워딩(`127.0.0.1:13306`, TLS 필수) 상태에서 각 서비스의 마이그레이션 스크립트를 실행한다.
     - `apps/identity`: `apps/identity/migrations-v2/` (`apps/identity/src/migrate-v2.ts`)
     - `apps/document`: `apps/document/migrations-v2/` (`apps/document/src/migrate-v2.ts`)
     - `apps/lms_api`: `apps/lms_api/migrations/` (`apps/lms_api/src/migrate.ts`)
     - `apps/ailab`: `apps/ailab/migrations/`
     - *(데이터 덤프를 백업해 두었다면 마이그레이션 대신 백업 SQL 복원)*

### Step 7. `EKS Start` (`mode=fresh`) 실행

Velero 백업이 비어 있는 새 환경이므로 **`mode=fresh`**로 클러스터를 기동한다.

```bash
gh workflow run eks-start.yaml --ref main \
  -f mode=fresh \
  -f 'eks_public_access_cidrs=["<본인_공인IP>/32"]'
```

- 약 33~38분 동안 `cluster` → `platform` → `6a. restore-and-start`(신규 PVC 생성 + Argo CD `root` 동기화) || `6b. prepare-vpc-origin` → `7. connect-edge` → `8. notify-discord`가 순서대로 완료된다.
- 로컬 `kubectl` 연결:
  ```bash
  aws eks update-kubeconfig --name papers --region us-east-1 \
    --profile papers-user1 --role-arn arn:aws:iam::973042980684:role/papers-eks-admin
  ```

### Step 8. 마무리 점검 및 선택 설정 복원

1. **점검 페이지 재업로드** (비웠던 경우):
   ```bash
   aws s3 cp ./maintenance-index.html s3://papers-maintenance-973042980684/maintenance/index.html \
     --profile papers-user1 --region us-east-1
   ```
2. **ExternalSecret 동기화 및 전체 파드 정상 확인**:
   ```bash
   kubectl get externalsecret -A
   kubectl get pods -A | grep -v Running | grep -v Completed
   ```
3. **4개 HTTPS 엔드포인트 확인**:
   - `https://paperbird.cloud/` → HTTP 200
   - `https://lms.paperbird.cloud/` → HTTP 200
   - `https://argocd.paperbird.cloud/` → HTTP 200 (Step 4의 `admin` 비밀번호 로그인)
   - `https://grafana.paperbird.cloud/api/health` → HTTP 200 (Step 4의 `admin` 비밀번호 로그인)
4. **(필요 시) GPU Spot 기동 확인**:
   ```bash
   kubectl -n ailab scale deployment/vllm-shared --replicas=1
   # 기동 및 모델 로드 확인 후 비용 절감을 위해 다시 0으로 복귀
   kubectl -n ailab scale deployment/vllm-shared --replicas=0
   ```
5. **(필요 시) EventBridge Scheduler 재활성화**:
   - 일상 시간제 운영을 재개할 때만 `papers-eks-start-schedule`을 `ENABLED`로 전환한다.
