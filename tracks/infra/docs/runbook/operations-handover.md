# Papers v8 인프라 운영 인계서 & Runbook

이 문서는 **처음 팀에 합류한 개발자나 인프라 담당자도 별도 도움 없이** Papers AWS/EKS 환경을 켜고 끄고, 새 서비스를 올리고, 장애를 대응할 수 있도록 시나리오 중심으로 정리한 실전 핸드북입니다.

---

## 1. 한눈에 보는 Papers 인프라

### 접속 주소와 용도
| 주소 | 용도 | 로그인 방법 |
|---|---|---|
| https://paperbird.cloud | Papers 웹 서비스 (`papers_web`) | 서비스 계정 |
| https://argocd.paperbird.cloud | Kubernetes GitOps 배포 현황 (Argo CD) | 초기 `admin` 비밀번호는 `kubectl -n argocd get secret argocd-initial-admin-secret` 조회 |
| https://grafana.paperbird.cloud | 메트릭(Prometheus) · 로그(Loki) · 트레이스(Tempo) 대시보드 | 초기 `admin` 비밀번호는 `kubectl -n observability get secret kube-prometheus-stack-grafana` 조회 |

### 리소스 수명 주기 (왜 두 그룹으로 나누었나요?)
비용을 아끼기 위해 **"꺼도 되는 것"**과 **"절대 꺼지면 안 되는 것"**을 Terraform root 단위로 완전히 분리했습니다.

- **항상 켜져 있는 영속 계층** (`bootstrap-*` · `foundation` · `data`):
  - VPC, S3 Gateway(무료), ECR, CloudFront(무료 티어), Route 53, ACM 인증서, IAM 역할
  - **RDS MySQL (`papers-mysql`)**, **SSM Bastion (`papers-rds-bastion`, `t4g.nano`, Inbound 0개)**, 비공개 S3 버킷 4종(`papers-document-exports-prod`, `papers-ailab-artifacts-prod`, `papers-observability-prod`, `papers-llm-models-prod`), SNS/SQS/DLQ, SES(`paperbird.cloud`)
- **퇴근 시 끄고 출근 시 켜는 컴퓨팅 계층** (`cluster` · `platform`):
  - EKS 클러스터, `t4g.xlarge` CPU 노드, NAT Gateway, 내부 NLB, Argo CD/Istio/ESO/Qdrant/관측성 Pod
  - **데이터는 안 사라집니다!** `EKS Stop`이 Qdrant와 Prometheus의 `gp3` 볼륨을 Velero로 자동 백업하고, `EKS Start`가 앱을 띄우기 전에 먼저 복원합니다.

---

## 2. 일상 운영 시나리오 (그대로 따라 하기)

### 시나리오 A. 아침에 출근해서 서버 켜기 (`EKS Start`)
1. GitHub 저장소 → **Actions** 탭 → 왼쪽 메뉴 **`EKS Start`** 클릭 → **Run workflow**
2. 입력값 확인:
   - `mode`: **`restore`** *(어제 백업한 Qdrant·Prometheus 데이터를 그대로 복원합니다. `fresh`는 백업이 하나도 없는 최초 설치 전용이라 백업이 있으면 안전장치가 자동 차단합니다.)*
   - `target_backup`: **비워 두기** *(가장 최근 성공 백업을 S3 `metadata/recovery/latest.json`에서 자동으로 찾습니다.)*
   - `eks_public_access_cidrs`: 운영자 공인 IP JSON 배열 *(예: `["211.111.233.40/32","58.235.174.52/32","58.235.174.53/32"]`)*
3. 약 **18~20분** 뒤 7개 잡이 모두 초록불이 되면 끝입니다.
   - `https://paperbird.cloud/`, `https://argocd.paperbird.cloud/`, `https://grafana.paperbird.cloud/` 3곳이 모두 열리면 정상!

### 시나리오 B. 퇴근 전 비용 아끼기 (`EKS Stop`)
1. GitHub **Actions** → **`EKS Stop`** → **Run workflow**
2. `confirm_stop`에 **`stop`** 입력 후 실행
3. 약 **15~16분** 동안 아래 작업이 자동으로 순서대로 진행됩니다:
   - ① CloudFront를 점검 모드(`eks-stopped` → `/maintenance/index.html` HTTP 503)로 전환하고 VPC Origin 삭제
   - ② Argo CD 자동 동기화 중지 → 실행 중인 GPU Spot 노드(`NodeClaim`)와 내부 NLB 삭제
   - ③ `papers.io/velero-backup=required` 라벨이 붙은 PVC(Qdrant · Prometheus)를 Velero로 백업하고 AWS EBS 스냅샷 완료까지 교차 검증
   - ④ `platform` → `cluster`(EKS · 노드 · NAT Gateway · EIP) 제거 및 분리된 원본 EBS 볼륨 정리

> **알아두세요**: AWS CLI로 로컬에서 `kubectl`을 쓰고 싶을 때는 루트 계정이 아니라 **`papers-user1` 프로파일**을 써야 합니다. (AWS 보안 정책상 루트 계정은 EKS Access Entry와 `AssumeRole`이 모두 차단됩니다.)
> ```bash
> aws login --profile papers-user1
> aws eks update-kubeconfig --name papers --region us-east-1 \
>   --profile papers-user1 --role-arn arn:aws:iam::973042980684:role/papers-eks-admin
> kubectl get pods -A
> ```

### 시나리오 C. 새 마이크로서비스(`identity`, `document`, `lms_api` 등) 배포 추가하기
이미 배포된 `papers_web`을 그대로 복제해서 이름만 바꾸면 됩니다.
1. `infra/argocd/applications/papers-web/` 폴더를 복사해 `infra/argocd/applications/<서비스명>/` 생성
   - `application.yaml`의 `name`과 `destination.namespace` 수정 (`papers`, `lms`, `omoki`, `ailab` 중 선택)
   - `resources/deployment.yaml`의 이미지 경로·포트·환경변수 수정
   - 외부 공개가 필요하면 `resources/httproute.yaml` 유지, 내부 API 전용이면 `httproute.yaml` 삭제
2. `infra/argocd/applications/kustomization.yaml` 목록에 `<서비스명>/application.yaml` 한 줄 추가
3. PR 머지 → Argo CD가 3분 안에 자동 배포!
4. 자동 이미지 빌드·갱신이 필요하면 `.github/workflows/papers_web.yaml`을 복사해 서비스 경로·ECR 이름만 바꾸면 `main` 머지 시 자동 배포됩니다.

### 시나리오 D. 새 비밀값(DB 비밀번호, API 키 등) 안전하게 주입하기
비밀번호는 절대 Git에 적지 않고 **AWS Secrets Manager + ESO**로 주입합니다.
1. AWS 콘솔 → **리전을 반드시 N. Virginia(`us-east-1`)로 확인** → **Secrets Manager** → 새 보안 암호 저장
2. 이름을 반드시 **`papers/`**로 시작하게 지정 *(예: `papers/document/db` — `papers-external-secrets` IAM 역할이 `papers/*`만 읽을 수 있도록 최소 권한이 걸려 있습니다.)*
3. 서비스 폴더에 `ExternalSecret` YAML 추가 (`infra/argocd/applications/llm-gateway/resources/external-secret.yaml` 참고) → ESO가 K8s `Secret`을 자동 생성·갱신합니다.

### 시나리오 E. 새 비동기 이벤트(SNS · SQS · DLQ) 추가하기
1. `infra/terraform/data/messaging.tf`의 `local.event_topics` / `local.event_consumers` 맵에 항목 추가 후 PR 머지
2. GitHub **Actions** → **`Terraform`** → `tf_root: data`, `action: plan` 실행 → 로그의 `PLAN_KEY` 복사
3. 같은 워크플로에서 `tf_root: data`, `action: apply`, `plan_key: <복사한 PLAN_KEY>` 실행하면 SNS 구독 · SQS · DLQ · 정책 · SSM 파라미터(`/papers/data/sqs/*`)가 한 번에 생성됩니다.

### 시나리오 F. GPU Spot(`g6.xlarge`) 켜고 끄기 (AI Lab · 오목이 테스트)
평소에는 `vllm-ailab`과 `vllm-shared`가 **`replicas: 0`**이라 GPU 비용이 **\$0**입니다.
- **GPU 켜기**: `kubectl -n omoki scale deployment/vllm-shared --replicas=1` (또는 Argo CD GUI — `llm-gateway`는 `/spec/replicas`가 `selfHeal` 제외 설정됨)
  - Karpenter가 Spot 우선(`gpu-spot`: `g6.xlarge`, `g6.2xlarge`) → 용량 부족 시 On-Demand 폴백(`gpu-ondemand`: `g6.xlarge`)으로 1~2분 안에 GPU 노드를 자동 프로비저닝합니다.
- **GPU 끄기**: `kubectl -n omoki scale deployment/vllm-shared --replicas=0`
  - **2분 뒤** Karpenter(`consolidateAfter: 2m`)가 빈 GPU 노드를 자동 종료해 다시 **\$0**이 됩니다.

### 시나리오 G. Istio Ambient Waypoint(L7) · 분산 트레이싱 확인하기
- 비즈니스 4개 네임스페이스(`papers`, `lms`, `omoki`, `ailab`)는 `istio.io/use-waypoint: waypoint` 라벨과 네임스페이스별 공유 Envoy Waypoint로 **L7 메트릭(`istio_requests_total`) + L7 보안 정책 + 분산 트레이싱**이 동작합니다. (`observability`는 대량 메트릭·로그 특성상 L4 `ztunnel`만 유지)
- Istio Ingress / Waypoint 트레이스는 기존 **Grafana Alloy OTLP (`alloy.observability.svc.cluster.local:4317`) → Tempo → S3** 파이프라인으로 자동 수집되며, 앱 OTel SDK와 W3C `traceparent` 헤더를 공유해 Grafana Tempo에서 단일 워터폴로 통합 조회됩니다.

---

## 3. 자주 만나는 상황 & 장애 대응 체크리스트

### 1) 웹 접속 시 `503` 점검 페이지가 뜰 때
- **정상 점검 중(`EKS Stop` 상태)**: 의도된 동작입니다. 점검 HTML은 `s3://papers-maintenance-973042980684/maintenance/index.html`에 업로드하면 바로 반영됩니다.
- **EKS가 켜져 있는데 503이 뜰 때**:
  1. `kubectl -n papers get pods`로 앱 Pod가 `Running / Ready`인지 확인
  2. `kubectl -n istio-system get gateway papers-gateway`로 내부 NLB가 `PROGRAMMED=True`인지 확인
  3. CloudFront 콘솔(`E1K8AID3DXERX2`)에서 기본 동작 오리진이 `vpc-nlb`를 가리키고 있는지 확인 (`eks-stopped`로 되어 있으면 `EKS Start` 7번 잡 재실행)

### 2) Argo CD `root`가 `OutOfSync / Healthy`에 멈춰 있을 때
- Argo CD는 같은 커밋에서 자동 Sync가 5회 실패하면 더 이상 자동 재시도하지 않습니다.
- 해결: Argo CD UI(`https://argocd.paperbird.cloud`)에서 `root` → **Sync** 버튼을 누르거나 아래 명령 1줄 실행:
  ```bash
  kubectl -n argocd patch application root --type merge \
    -p '{"operation":{"initiatedBy":{"username":"admin"},"sync":{"revision":"main"}}}'
  ```

### 3) `ExternalSecret`이 `SecretSyncedError`일 때
1. AWS Secrets Manager에서 **리전이 `us-east-1`(N. Virginia)**인지 먼저 확인 (가장 흔한 실수!)
2. 시크릿 이름이 `papers/*` 패턴인지, JSON 키 이름이 `ExternalSecret`의 `property`와 일치하는지 확인
3. `kubectl -n external-secrets logs -l app.kubernetes.io/name=external-secrets --tail=20`으로 정확한 원인 확인

### 4) AI 없이 터미널에서 직접 백업·종료해야 할 때
- [eks-lifecycle-workflows.md](../../../../infra/docs/eks-lifecycle-workflows.md#6-수동-재현용-5줄-runbook-ai-없이-직접-종료할-때)의 **5줄 Runbook**을 그대로 따라 하면 됩니다.

### 5) RDS 서비스별 계정·인증 및 노트북 DBeaver 접속 가이드
- **인증 방식**: RDS MySQL 8.4(`papers-mysql`)는 IAM DB 인증 대신 **MySQL 비밀번호 + TLS 강제(`require_secure_transport=ON`) + AWS Secrets Manager + ESO 자동 주입** 방식을 사용합니다.
  - 마스터 계정(`papers_admin`)은 RDS가 자동 생성한 시크릿(`rds!db-<UUID>`, `us-east-1`, SSM `/papers/data/rds/master-secret-arn`)에 보관됩니다.
  - 각 마이크로서비스는 자기 스키마에만 권한을 갖는 전용 계정을 사용하며, 타 스키마 접근은 DB 레벨에서 차단됩니다.

  | 서비스 | 스키마 | MySQL 계정 | AWS Secrets Manager 경로 (`us-east-1`) |
  | :--- | :--- | :--- | :--- |
  | `identity` | `identity` | `svc_identity` | `papers/identity/db` |
  | `document` (+ `doc_export`) | `document` | `svc_document` | `papers/document/db` |
  | `lms_api` | `lms` | `svc_lms` | `papers/lms/db` |
  | `ailab` | `ailab` | `svc_ailab` | `papers/ailab/db` |
  | `omoki` | `rag` | `svc_rag` | `papers/omoki/db` |

  *(참고: 최초 1회 `.github/workflows/rds-bootstrap.yaml` 실행으로 5개 스키마·계정·시크릿을 자동 생성하며, 완료 후 보안을 위해 해당 워크플로우와 `data-policies.tf`의 `GetSecretValue` 권한은 제거합니다.)*

- **노트북에서 DBeaver 접속하기 — 방법 1 (권장): SSM Bastion 포트포워딩 (`EKS Stop` 상태에서도 24시간 가능)**
  - `papers-rds-bastion` (`t4g.nano`, Public Subnet, Inbound 0개 / SSH 미사용)을 경유해 로컬에서 바로 터널링합니다. (`papers-user1~4`에 SSM 포트포워딩 및 전원 제어 권한 부여 완료)
  - 최초 1회 로컬에 AWS `session-manager-plugin` 설치가 필요합니다.
  1. **터미널에서 SSM 포트포워딩 실행** (`Ctrl+C`로 종료):
     ```bash
     aws ssm start-session \
       --profile papers-user1 \
       --region us-east-1 \
       --target i-00ca0f9610e57fda6 \
       --document-name AWS-StartPortForwardingSessionToRemoteHost \
       --parameters '{"host":["papers-mysql.capqaqw2al4l.us-east-1.rds.amazonaws.com"],"portNumber":["3306"],"localPortNumber":["13306"]}'
     ```
     *(인스턴스 ID가 바뀌었거나 기억나지 않을 때: `aws ec2 describe-instances --region us-east-1 --filters Name=tag:Name,Values=papers-rds-bastion --query 'Reservations[0].Instances[0].InstanceId' --output text`)*
     *(미사용 시 비용 절약용 중지/시작: `aws ec2 stop-instances --region us-east-1 --instance-ids i-00ca0f9610e57fda6` / `start-instances`)*
  2. **DBeaver 연결 설정** (MySQL 8 드라이버):
     - **Server Host**: `127.0.0.1` / **Port**: `13306`
     - **Database**: 접속할 스키마명 (예: `document`, `lms`, `identity`)
     - **Username / Password**: N. Virginia(`us-east-1`) 리전 AWS Secrets Manager `papers/<service>/db` 값
     - **SSL 탭**: **`Use SSL` 체크 + `SSL mode: REQUIRED`** *(필수 — `require_secure_transport=ON` 미설정 시 접속 거부)*
     - *(드라이버 속성 탭에서 `allowPublicKeyRetrieval=true`가 필요할 수 있음 — MySQL 8.4 `caching_sha2_password` 사용 시)*

- **노트북에서 DBeaver 접속하기 — 방법 2 (대안): `kubectl` 임시 파드 (`EKS Start` 상태에서만 가능)**
  1. **터미널 1** — 임시 포트 중계 Pod 실행 (`Ctrl+C`로 종료하면 자동 삭제):
     ```bash
     kubectl run rds-proxy --rm -it --restart=Never --image=alpine/socat \
       -- TCP-LISTEN:3306,fork,reuseaddr TCP:papers-mysql.capqaqw2al4l.us-east-1.rds.amazonaws.com:3306
     ```
  2. **터미널 2** — 로컬 `13306` 포트로 터널링:
     ```bash
     kubectl port-forward pod/rds-proxy 13306:3306
     ```
  3. **DBeaver 연결 설정**: 위 방법 1의 2번과 동일 (`127.0.0.1:13306`, SSL `REQUIRED`).

    4. **Grafana 전체 스키마 읽기 전용 DB 계정** (한 번만 실행)
    ```
    CREATE USER IF NOT EXISTS 'svc_grafana_ro'@'%'
      IDENTIFIED BY '<비밀번호>'
      REQUIRE SSL;

    GRANT SELECT ON identity.* TO 'svc_grafana_ro'@'%';
    GRANT SELECT ON document.* TO 'svc_grafana_ro'@'%';
    GRANT SELECT ON lms.*      TO 'svc_grafana_ro'@'%';
    GRANT SELECT ON ailab.*    TO 'svc_grafana_ro'@'%';
    GRANT SELECT ON rag.*      TO 'svc_grafana_ro'@'%';

    FLUSH PRIVILEGES;
    ```

---

## 4. 월간 예상 비용 비교 (도쿄 `ap-northeast-1` 기준)

*2026년 AWS 도쿄 리전 온디맨드/스팟 표준 단가 기준 근사치(부가세·트래픽 변동 제외)*

| 리소스 | 24시간 상시 운영 (월 730h) | 야간 `EKS Stop` 운영 (평일 10h/일 ≈ 월 220h) | 비고 |
|---|---:|---:|---|
| EKS Control Plane (`$0.10/h`) | \$73.0 | **\$22.0** | 종료 시 \$0 |
| CPU 노드 `t4g.xlarge` (`$0.1728/h`) | \$126.1 | **\$38.0** | 종료 시 \$0 |
| NAT Gateway (`$0.062/h`) | \$45.3 | **\$13.6** | `cluster` 수명 연동, S3 Gateway는 무료 |
| 내부 NLB (`$0.0243/h`) | \$17.7 | **\$5.3** | 종료 시 삭제 |
| RDS MySQL `db.t4g.micro` + 20GiB `gp3` (상시) | \$18.5 | **\$18.5** | 영속 유지 (프리티어 적용 시 더 낮음) |
| S3 + EBS 스냅샷 + Secrets Manager(2개) + Route 53 | ~\$5.0 | **~\$5.0** | CloudFront·SQS·S3 Gateway는 무료 티어 |
| **소계 (GPU 제외)** | **약 \$285.6/월** | **약 \$102.4/월** | **야간 종료만으로 약 64% 절감** |
| GPU Spot `g6.xlarge` (필요 시만 가동, `~$0.30~0.40/h`) | 가동 시간만큼 | 가동 시간만큼 | 미사용 시 5분 후 자동 0대 (**\$0**) |

---

## 5. 추후 고도화 백로그 (정식 운영 전환 전)

1. **LLM Gateway 성능 벤치마크**: 모든 서비스 연동 후 현재 **A안(LiteLLM Proxy + `ServiceMonitor`)**으로 부하테스트 기준선 측정 → **B안(Go 기반 초경량 프록시)** 교체 후 메모리·지연시간 벤치마크 비교
2. **SES 프로덕션 전환**: AWS 콘솔에서 `paperbird.cloud` SES 샌드박스 해제 요청 (현재 DKIM `Verified=True` 완료)
3. **RDS 보호 플래그 전환**: 정식 오픈 시 `infra/terraform/data/variables.tf`의 `rds_deletion_protection = true`, `rds_skip_final_snapshot = false`로 상향
4. **`main` 브랜치 보호 강화**: 팀 규모 확대 시 `main` PR 필수 규칙 활성화 + `papers_web CI`용 GitHub App bypass actor 연결
5. **잔존 테스트 볼륨 정리**: 4단계 테스트 시 남은 1 GiB 미사용 EBS 볼륨 2개(`vol-0499ae1df7475738c`, `vol-0ef447f89ccf7193a`) EC2 콘솔에서 삭제
