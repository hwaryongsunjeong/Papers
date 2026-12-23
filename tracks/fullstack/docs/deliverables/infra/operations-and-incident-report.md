# Papers 인프라 운영 및 장애 대응 보고서

- 작성일: 2026년 12월 22일
- 대상 시스템: Papers 프로덕션 인프라 (AWS `us-east-1`)

---

## 1. 개요

- 본 문서는 사내 문서 협업, 학습 데이터 분석, AI 모델 평가 기능을 제공하는 Papers 서비스의 인프라 구성과 운영 기준을 정리하고, 표준 배포와 롤백 절차 및 장애 대응 기준을 명문화하기 위해 작성하였다.
- 실제 운영과 검증 과정에서 재현하거나 직접 겪었던 주요 장애 및 병목 사례를 중심으로, 증상부터 근본 원인 분석과 개선 결과까지 함께 기록한다.
- 운영 리전은 미국 버지니아 북부(`us-east-1`)를 기준으로 삼고 있으며, Terraform 원격 상태와 저장 플랜 버킷만 기존 도쿄(`ap-northeast-1`) 리전에 유지한다.

| 도메인 | 역할 | 대상 네임스페이스 |
|---|---|---|
| `https://paperbird.cloud` | 사내 문서 협업 웹 및 백엔드 API (`identity`, `document`, `omoki`, `ailab`) | `papers`, `omoki`, `ailab` |
| `https://lms.paperbird.cloud` | 학습자용 미니 LMS 웹 및 API (`lms-api`) | `lms` |
| `https://argocd.paperbird.cloud` | 쿠버네티스 GitOps 배포 현황 조회 및 제어 | `argocd` |
| `https://grafana.paperbird.cloud` | 메트릭, 로그, 분산 트레이스 및 CloudWatch 통합 관측 | `observability` |

---

## 2. 인프라 구성 및 운영 기준

### 2.1 계층형 인프라 구조와 수명 주기 분리

- 운영 비용을 통제하고 장애 영향 범위를 분리하기 위해 모든 AWS 리소스를 다섯 개 Terraform 루트로 나누어 관리하며, 상태가 남아야 하는 영속 계층과 필요할 때만 기동하는 컴퓨팅 계층을 명확히 구분한다.

```mermaid
flowchart TB
    User["사용자 및 운영자 (HTTPS)"] --> CF["CloudFront + ACM"]
    CF -- "정상 가동 시 (VPC Origin)" --> NLB["Internal NLB (Private Subnet)"]
    CF -- "클러스터 종료 시 (503 점검 페이지)" --> S3M["S3 점검 버킷"]

    subgraph EKS["컴퓨팅 계층 (일일 기동 및 야간 종료)"]
        NLB --> IGW["Istio Ingress Gateway"]
        IGW --> WP["Istio Ambient Waypoint (papers, lms, omoki, ailab)"]
        WP --> APPS["애플리케이션 7종 및 Qdrant"]
        WP --> GPU["Karpenter GPU 노드풀 (Spot 우선, On-Demand 폴백)"]
        APPS --> OBS["관측성 스택 (Prometheus, Loki, Tempo, Alloy, Grafana)"]
    end

    subgraph PERSIST["영속 계층 (24시간 상시 유지)"]
        RDS["RDS MySQL 8.4 LTS"]
        S3["비공개 S3 버킷 4종"]
        MSG["SNS, SQS 6종, DLQ 6종, SES"]
        SM["AWS Secrets Manager"]
        BASTION["SSM Bastion (t4g.nano)"]
    end

    APPS --> RDS
    APPS --> S3
    APPS --> MSG
    OBS --> S3
    EKS -. "종료 직전 Velero EBS 스냅샷" .-> S3
    BASTION -. "클러스터 종료 중 DB 접속" .-> RDS
```

- **영속 계층 (`bootstrap-storage`, `bootstrap-identity`, `bootstrap-cicd`, `foundation`, `data`)**: VPC(`10.0.0.0/16`), 무료 S3 Gateway Endpoint, ECR 이미지 저장소 8종, GitHub OIDC와 워크로드 IAM 역할, CloudFront, Route 53, ACM 인증서, RDS MySQL 8.4 LTS, 비공개 S3 버킷 4종, SNS와 SQS 및 DLQ 6종, SES, 그리고 DB 접속용 SSM Bastion이 포함된다. 이 자원들은 24시간 상시 유지되어 클러스터를 종료하더라도 데이터와 네트워크 기반이 그대로 보존된다.
- **컴퓨팅 계층 (`cluster`, `platform`)**: EKS 컨트롤 플레인, CPU 워커 노드 그룹, NAT Gateway, 내부 NLB, 그리고 Argo CD, Velero, Istio, 관측성 스택, 애플리케이션 워크로드 전체가 여기에 속한다. 비업무 시간에는 `EKS Stop` 파이프라인으로 컴퓨팅 계층을 삭제해 시간당 과금을 차단하고, 업무 시작 전 `EKS Start`로 재구축한다.
- **클러스터 내부 볼륨 보존**: Prometheus(10Gi), Grafana(5Gi), Qdrant 벡터 저장소처럼 클러스터 내부 PVC를 쓰는 데이터는 종료 직전 Velero가 AWS EBS 스냅샷으로 자동 백업하며, 다음 기동 시 애플리케이션이 올라오기 전에 먼저 복원하도록 순서를 고정해 두었다.

---

### 2.2 네트워크와 보안 운영 기준

- **퍼블릭 노출 최소화**: 모든 외부 트래픽은 CloudFront에서 AWS VPC Origin을 거쳐 프라이빗 서브넷의 내부 NLB와 Istio Ingress Gateway로 전달된다. 퍼블릭 ALB나 워커 노드 공인 IP가 없으므로 외부에서 노드로 직접 접근할 경로가 존재하지 않는다.
- **운영자 접근 통제**: EKS API 서버는 GitHub Actions 변수에 등록된 운영자 공인 IP 목록만 허용하며, IP 목록은 저장소 코드에 커밋하지 않는다. 데이터베이스 운영 접속이 필요할 때는 SSH 포트와 인바운드 규칙이 전혀 열려 있지 않은 `t4g.nano` Bastion(`papers-rds-bastion`)을 경유해 AWS SSM 포트포워딩으로만 연결하므로, 클러스터가 꺼진 야간에도 안전하게 DB를 조회할 수 있다.
- **정적 자격 증명 미사용**: 장기 AWS 액세스 키를 발급하지 않는 것을 원칙으로 한다. CI/CD 파이프라인은 GitHub OIDC로 실행 시점마다 단기 STS 토큰을 발급받으며 Terraform의 계획, 적용, 삭제 역할을 서로 분리했다. 클러스터 내부 파드는 EKS Pod Identity로 자기 역할에 필요한 최소한의 S3, SQS, SNS, SES, CloudWatch 권한만 부여받는다.
- **시크릿 자동 주입**: 데이터베이스 비밀번호, 외부 API 키, 알림 웹훅 같은 민감 정보는 AWS Secrets Manager의 `papers/` 경로에 보관하고, External Secrets Operator가 이를 쿠버네티스 시크릿으로 자동 동기화한다.
- **Istio Ambient Mesh 기반 mTLS와 L7 인가**: 클러스터 내부의 모든 파드 간 통신은 `ztunnel`이 L4 수준에서 mTLS로 자동 암호화하며, 각 파드는 SPIFFE 기반 서비스 어카운트 신분증을 발급받는다. 비즈니스 워크로드가 동작하는 `papers`, `lms`, `omoki`, `ailab` 네 개 네임스페이스에는 L7 Waypoint 프록시를 배치해 HTTP 메트릭, 분산 트레이싱, L7 접근 제어를 수행하고, 대량 메트릭과 로그가 몰리는 `observability` 네임스페이스는 리소스 효율을 위해 L4 암호화만 유지한다.
- **내부 핵심 서비스 4종 화이트리스트 차단**: 내부 전용 서비스 네 곳에 Istio `AuthorizationPolicy`를 `ALLOW` 모드로 적용해 비인가 파드의 요청을 애플리케이션 도달 전 Waypoint에서 즉시 차단한다. 실제 파드에서 비인가 호출과 인가 호출을 검증한 결과는 아래와 같다.

| 보호 대상 서비스 | 허용된 호출 주체 | 비인가 파드 호출 결과 | 인가 파드 호출 결과 |
|---|---|---|---|
| `papers/document-internal:4021` | `omoki/sa/omoki-indexer`, `papers` 네임스페이스 | `403 RBAC: access denied` | `401` (내부 인증 계층 정상 도달) |
| `omoki/qdrant:6333` | `omoki/sa/omoki-api`, `omoki/sa/omoki-indexer` | `403 RBAC: access denied` | `200 all shards are ready` |
| `ailab/llm-gateway:4000` | `omoki`, `ailab`, `papers/sa/document`, `observability` | `403 RBAC: access denied` | `200 "I'm alive!"` |
| `omoki/vllm-shared:8000` | `ailab`, `observability` | `403 RBAC: access denied` | Waypoint 선차단 확인 |

---

### 2.3 컴퓨팅과 오토스케일링 및 가용성 기준

- **기본 CPU 노드 최적화**: ARM64 기반 `t4g.xlarge` 단일 노드에 AWS VPC CNI Prefix Delegation을 활성화하고 AL2023 kubelet의 `maxPods`를 100으로 상향했다. 기본 ENI 제한(58개)을 넘어 현재 약 68개 파드를 여유 있게 수용한다.
- **CPU 버스트 노드풀**: 트래픽 급증이나 롤링 배포로 기본 노드의 여유 자원이 부족해질 때를 대비해 Karpenter `cpu-spot` 노드풀을 두었다. `t4g.large` 인스턴스를 Spot 우선, On-Demand 폴백 정책으로 최대 1대(`limits.cpu: 2`)까지만 프로비저닝하며, 부하가 끝나 노드가 비거나 통합 가능해지면 5분 뒤 자동으로 회수한다.
- **GPU 노드풀과 유휴 비용 차단**: LLM 추론 워크로드(`vllm-shared`와 AI LAB 후보 모델 4종)는 평소 `replicas: 0`을 유지해 유휴 GPU 비용이 발생하지 않게 한다. 추론 요청이 들어오면 Karpenter가 우선순위가 높은 `gpu-spot`(`g6.xlarge`, `g6.2xlarge`) 풀을 먼저 시도하고 재고가 없을 때만 `gpu-ondemand`(`g6.xlarge`, `g6.2xlarge`)로 폴백하며, 작업이 끝나 파드가 내려가면 2분 뒤 GPU 노드를 자동 종료한다. 또한 vLLM 이미지는 ECR에 미러링하고 모델 가중치는 전용 S3 버킷에 캐싱해 S3 Gateway Endpoint로 내려받도록 구성함으로써, 기동 시 대용량 트래픽이 NAT Gateway를 통과하며 과금되는 문제를 차단했다.
- **파드 수평 오토스케일링(HPA)**: 핵심 API인 `document`와 `lms-api`에 CPU 사용률 60%(파드 Request 100m 기준 60m 초과)를 기준으로 파드를 1개에서 최대 3개까지 확장하는 HPA를 적용했다. HPA가 조정한 파드 개수를 Argo CD가 원래 값으로 되돌리지 않도록 해당 애플리케이션에 `ignoreDifferences: [/spec/replicas]`와 `RespectIgnoreDifferences=true`를 함께 설정했다.
- **가용성 보호(PDB)**: HPA가 걸린 `document`와 `lms-api`에 `PodDisruptionBudget`을 `maxUnavailable: 1`로 설정했다. 단일 파드 상태에서 `minAvailable: 1`을 걸면 노드 드레인이나 `EKS Stop`이 영구 차단되지만, `maxUnavailable: 1`을 적용하면 평소 파드 1개일 때는 노드 교체를 방해하지 않으면서도 부하로 파드가 2개 이상 확장된 상태에서 Karpenter Spot 중단이나 노드 축소가 일어날 때 파드가 한꺼번에 내려가는 상황을 막을 수 있다.
- **워크로드별 타임아웃 분리**: 외부 인그레스 `HTTPRoute`에서 빠른 응답이 필요한 `identity`에는 10초(백엔드 8초), `document` 기본 경로에는 15초(백엔드 12초), 강좌 보고서 초안 생성 경로에는 45초(백엔드 40초)를 설정해 하류 장애가 스레드 고갈로 번지지 않게 했다. 반대로 LLM 추론이 포함된 `omoki`에는 180초(백엔드 170초), `ailab`에는 300초(백엔드 290초)의 충분한 타임아웃을 부여해 정상 생성 도중 조기 시간 초과가 나지 않도록 했다.
- **내부 호출 재시도 제어**: 클러스터 내부 서비스 간 호출을 제어하는 Istio `VirtualService`에서 `identity` 호출에는 5초 타임아웃과 일시적 연결 오류(`connect-failure`, `refused-stream`, `reset`, `503`)에 한정한 최대 2회 재시도를 적용했다. 반대로 `llm-gateway` 호출에는 120초 타임아웃과 재시도 비활성(`attempts: 0`)을 명시해 느린 추론 요청이 중복 실행되며 GPU 부하와 비용이 폭증하는 현상을 방지했다.

---

### 2.4 데이터, 관측성 및 비용 관리 기준

- **데이터베이스 스키마 격리**: 단일 RDS MySQL 8.4 LTS(`db.t4g.micro`) 인스턴스 안에 `identity`, `document`, `lms`, `ailab`, `rag` 다섯 개 스키마와 서비스별 전용 계정을 분리해 애플리케이션이 다른 서비스의 테이블에 접근할 수 없도록 DB 레벨에서 차단했다. 모든 연결은 `require_secure_transport=ON`으로 TLS를 강제하며, `extended-support-disabled` 옵션으로 향후 구버전 연장 지원 요금이 자동 부과되지 않게 했다.
- **비동기 메시징과 DLQ 보호**: 서비스 간 비동기 이벤트는 Outbox 패턴을 통해 SNS와 SQS로 전달되며, 소비자 큐 6종 모두 5회 처리 실패 시 대응하는 DLQ(14일 보관)로 자동 격리된다.
- **3축 관측성 통합**: Grafana 단일 화면에서 메트릭, 로그, 분산 트레이스를 함께 조회할 수 있도록 구성했다.
  - **메트릭**: Prometheus가 10Gi `gp3` PVC에 15일간 지표를 보관하며 Istio L7 및 L4 트래픽, 노드와 파드 리소스, vLLM 5종과 LiteLLM, 문서 자동 보고서 큐 지표를 수집한다.
  - **로그**: Grafana Alloy DaemonSet이 모든 파드의 표준 출력을 수집해 S3 기반 Loki로 전송한다.
  - **분산 트레이스**: Istio Gateway, 4개 Waypoint, 그리고 애플리케이션 7종에 내장된 OpenTelemetry SDK가 Alloy를 거쳐 S3 기반 Tempo로 트레이스를 전송한다. 백엔드 서비스가 요청 완료 시 W3C `trace_id`를 포함한 JSON 액세스 로그를 출력하도록 구성해 Grafana에서 특정 트레이스 구간을 클릭하면 동일한 `trace_id`의 Loki 로그로 바로 이동할 수 있다.
- **Discord 통합 알람과 일일 브리핑**:
  - 쿠버네티스 파드 크래시, OOM, 컨테이너 메모리 85% 초과 10분 지속 경고는 Alertmanager가 직접 Discord로 발송하며, 단일 노드 환경에서 항상 오탐이 발생하는 `Watchdog`, `KubeCPUOvercommit`, `KubeMemoryOvercommit`, `CPUThrottlingHigh`와 EKS 관리형 컨트롤 플레인 알람은 비활성화해 알림 피로를 없앴다.
  - SQS DLQ 6종에 실패 메시지가 5분 이상 1건이라도 쌓이면 Grafana CloudWatch Alert Rule이 이를 감지해 Discord로 알린다.
  - 평일 오전 8시 30분(KST)에는 EventBridge Scheduler와 Lambda가 `EKS Start`를 자동 트리거하고 완료 시 총 소요 시간을 Discord로 보고하며, 매일 오전 9시(KST)에는 Cost Explorer API를 조회하는 Lambda가 전일 비용, 당월 누적 비용, 월말 예상 요금을 Discord로 전송한다.

---

## 3. 배포, 롤백 및 장애 대응 절차

### 3.1 애플리케이션 배포 절차

- **PR 사전 검증**: 모든 애플리케이션 변경은 `main` 브랜치에 직접 푸시하지 않고 Pull Request로만 반영한다. PR 단계에서 대상 앱의 포맷, 린트, 타입 검사, 단위 테스트가 자동 실행되며, `infra/` 경로 변경이 포함된 경우 별도의 Trivy IaC 워크플로우가 Terraform과 쿠버네티스 매니페스트의 설정 취약점을 병렬로 점검한다.
- **이미지 빌드와 Trivy 보안 스캔**: PR이 `main`에 병합되면 해당 앱의 CI/CD 워크플로우가 ARM64 도커 이미지를 빌드해 ECR에 커밋 SHA 기반 불변(`IMMUTABLE`) 태그로 푸시한다. 푸시 직후 `aquasecurity/trivy-action`이 `linux/arm64` 플랫폼 기준으로 `HIGH`와 `CRITICAL` 취약점 스캔을 수행한다.
- **GitOps 자동 배포**: 스캔이 끝나면 워크플로우가 GitOps 매니페스트의 Deployment 이미지 태그를 새 커밋 SHA로 자동 갱신하고, Argo CD가 최대 3분 주기로 변경을 감지해 클러스터에 롤링 배포한다.

### 3.2 인프라(Terraform) 변경 절차

- **플랜 저장과 검토**: Terraform 코드 변경 역시 PR을 통해 `main`에 병합한 뒤 GitHub Actions의 `Terraform` 워크플로우로만 실행한다. 대상 루트를 지정해 `plan`을 실행하면 변경 내역이 로그에 출력되고 바이너리 플랜 파일이 S3에 저장되며 고유 `PLAN_KEY`와 SHA-256 해시가 발급된다.
- **무결성 검증 후 적용**: 담당자가 플랜 결과에서 의도치 않은 리소스 삭제나 교체가 없는지 확인한 뒤 동일한 `PLAN_KEY`로 `apply`를 실행하면, 워크플로우가 저장된 플랜의 커밋과 해시 일치 여부를 검증한 다음 실제 AWS 환경에 반영한다.

### 3.3 롤백 절차

- **애플리케이션 표준 롤백 (1분에서 3분)**: GitOps 원칙에 따라 GitHub에서 문제가 된 기능 PR이나 이미지 태그 갱신 커밋을 `git revert`하여 `main`에 반영한다. ECR 이미지 태그가 불변으로 유지되므로 이전 커밋 SHA로 되돌리면 Argo CD가 자동으로 직전 정상 이미지로 롤링 복구한다.
- **애플리케이션 긴급 롤백 (약 30초)**: 즉각적인 복구가 필요한 장애 상황에서는 Argo CD UI의 `History and Rollback` 기능으로 직전 정상 리비전을 먼저 복원할 수 있다. 다만 자동 복구(`selfHeal`)가 켜져 있으므로 복원 직후 반드시 Git 저장소도 동일하게 되돌려 상태를 일치시켜야 한다.
- **인프라 롤백 (2분에서 5분)**: 문제가 된 Terraform PR을 `git revert`한 뒤 동일하게 `plan`과 `apply` 절차를 거쳐 복원하며, 상태 드리프트를 막기 위해 AWS 콘솔에서 수동으로 리소스를 수정하지 않는다.
- **영속 볼륨(PVC) 복원**: Prometheus, Grafana, Qdrant 데이터에 이상이 생겼을 때는 `EKS Start` 실행 시 `mode`를 `restore`로 두고 `target_backup`에 이전 정상 Velero 백업 이름을 지정해 특정 시점의 EBS 스냅샷으로 복원한다.
- **데이터베이스 시점 복구(PITR)**: RDS 스키마 손상이나 대량 오삭제 같은 치명적 장애 시에는 AWS RDS 콘솔의 시점 복구 기능을 사용해 장애 직전 시점(최대 약 5분 RPO)으로 새 인스턴스를 복원한다.

### 3.4 장애 등급 분류와 표준 대응 절차

| 등급 | 기준 | 대표 상황 | 대응 목표 |
|---|---|---|---|
| SEV-1 (긴급) | 전체 서비스 접속 불가 또는 인증 및 DB 전면 장애 | `paperbird.cloud` 503 지속, RDS 접속 불가, `identity` 지속 재시작 | 5분 내 원인 계층 분리 및 점검 페이지 전환 또는 긴급 롤백 |
| SEV-2 (중요) | 핵심 API 일부 오류 또는 비동기 처리 적체 | 특정 서비스 5xx 급증, SQS DLQ 메시지 누적, GPU 노드 기동 실패 | Tempo와 Loki 교차 추적으로 원인 특정 후 롤백 또는 DLQ 재처리 |
| SEV-3 (경고) | 리소스 임계치 근접 또는 자동화 작업 실패 | 메모리 85% 경고, `EKS Start` 지연, CI 파이프라인 실패 | 업무 시간 내 근본 원인 분석 및 재발 방지 PR 반영 |

- **웹 접속 시 503 오류가 발생할 때**: 먼저 클러스터가 `EKS Stop` 상태인지 확인한다. 정상 종료 상태라면 S3 점검 페이지가 의도대로 노출되는 것이다. 클러스터가 켜져 있음에도 503이 지속된다면 `kubectl -n papers get pods`로 앱 파드 상태를 확인하고, `kubectl -n istio-system get gateway papers-gateway`에서 `PROGRAMMED=True` 여부를 점검한다. 둘 다 정상이라면 CloudFront 배포의 기본 오리진이 `vpc-nlb`가 아닌 `eks-stopped`로 남아 있는 경우이므로 `EKS Start`의 트래픽 전환 단계를 재실행한다.
- **`identity` 서비스에 장애가 발생했을 때**: `document` 서비스는 무단 문서 접근을 막기 위해 Fail-Closed 원칙으로 동작한다. 롤링 배포나 순간적인 네트워크 끊김처럼 1초에서 2초 내에 회복되는 일시 오류는 Istio `VirtualService`가 중간에서 최대 2회 자동 재시도해 사용자가 오류를 겪지 않도록 흡수한다. 반대로 `identity` 파드가 완전히 내려간 상황이라면 Istio가 5초 안에 빠르게 포기하고 503을 반환하며, `document`는 즉시 `503 IDENTITY_UNAVAILABLE` 응답으로 요청을 차단한다. 이 과정에서 `document` 파드 자체는 스레드가 묶이거나 함께 죽지 않고 격리된 상태를 유지하며, `identity`가 복구되는 즉시 별도 재시작 없이 정상화된다.
- **Argo CD `root`가 `OutOfSync`에 정체될 때**: `kubectl -n argocd get applications`로 어느 자식 애플리케이션이 `Degraded`나 `Progressing`에 걸려 있는지 먼저 확인한다. 하위 원인이 해소된 뒤에도 `root`가 이전 재시도 한도를 소진해 멈춰 있다면 `kubectl -n argocd patch application root --type merge -p '{"operation":{"initiatedBy":{"username":"admin"},"sync":{}}}'` 명령으로 동기화를 다시 트리거한다.
- **SQS DLQ 알림이 수신될 때**: 버그 메시지가 무한 루프를 도는 것을 막기 위해 곧바로 재투입하지 않고 반드시 원인 확인을 선행한다. AWS SQS 콘솔에서 해당 DLQ의 `Poll for messages`로 실패 메시지 본문을 조회하고, Grafana Loki에서 대응하는 워커 파드의 에러 로그를 확인한다. 일시적 외부 장애였거나 앱 버그 패치가 완료됐다면 `Start DLQ redrive`로 원본 큐에 일괄 재투입하고, 과거 테스트나 재처리하면 안 되는 오염 메시지라면 확인 후 개별 삭제하거나 `Purge`로 비워 알람이 `Normal`로 돌아오는지 확인한다.
- **API 응답 지연이나 5xx 에러가 급증할 때**: Grafana Explore에서 Tempo 데이터소스를 열고 대상 서비스명과 지연 시간 또는 에러 조건으로 트레이스를 검색한다. 워터폴 화면에서 Istio Gateway, 웹 SSR, 백엔드 API, Waypoint, 내부 서비스 호출 중 어느 구간에서 시간이 소요됐는지 밀리초 단위로 확인한 뒤, 해당 스팬의 `Logs for this span` 기능으로 동일한 `trace_id`가 기록된 Loki 로그를 바로 열어 상세 원인을 파악한다.

---

## 4. 장애 재현, 원인 분석 및 개선 결과

### 4.1 클러스터 완전 손실 DR 재현 및 기동 시간(RTO) 병목 개선

- **재현 방식과 문제 발견**: 클러스터 전체 손실 시나리오를 검증하기 위해 매일 `EKS Stop`으로 EKS 컨트롤 플레인, 노드 그룹, NLB, EBS 볼륨을 완전 삭제하고 다음 날 `EKS Start`로 0에서 전체 서비스를 재구축했다. 단일 시도 성공 이력을 초 단위로 집계한 결과 평균 총 복구 시간(RTO)은 39분 33초였으며, Velero PVC 복구 및 Argo CD 동기화(11분 28초)와 CloudFront VPC Origin 연결(10분 35초)이 합계 22분 3초 동안 완전히 직렬로 실행되는 것이 핵심 병목이었다.
- **원인 분석**: CloudFront VPC Origin 생성에 필요한 내부 NLB는 Argo CD 동기화 초반(`sync-wave: -12`)에 이미 생성 완료되는데, 기존 파이프라인은 나머지 20여 개 앱이 모두 올라올 때까지 기다린 뒤에야 약 10분 30초가 걸리는 VPC Origin 배포를 시작했다.
- **개선 조치**: `Platform Apply` 직후 Velero 및 Argo CD 기동 단계와 병렬로 실행되는 `CloudFront VPC Origin 사전 프로비저닝` 잡을 신설했다. 이 잡은 10초마다 내부 NLB가 `active` 상태가 되기를 기다렸다가 즉시 VPC Origin을 생성하고 배포 완료까지 선행 대기하되, CloudFront 라우팅 대상은 변경하지 않아 점검 페이지를 유지한다. 이후 앱 전체 동기화와 VPC Origin 배포가 모두 끝나면 마지막 트래픽 전환 잡이 `update-distribution`만 수행하도록 분리했다.
- **개선 결과**: 병렬 구간(6단계와 7단계 합산)이 22분 3초에서 15분 28초로 6분 35초(29.9%) 단축되었고 마지막 트래픽 전환은 9초 만에 완료되어, 전체 클러스터 복구 시간(RTO)이 **39분 33초에서 33분 15초로 6분 18초(15.9%) 단축**되었다. 복구 직후 4개 HTTPS 도메인 정상 응답, 기존 Grafana 대시보드 유지, Prometheus의 15시간에서 20시간 전 과거 시계열 30개 타깃 보존을 모두 검증했다. RPO는 계획 종료 시 전 계층 0이며, 비계획 장애 기준으로는 RDS 약 5분(PITR), S3 0, Velero EBS PVC 최대 24시간(일 1회 백업 기준)이다.

---

### 4.2 HPA 초기 메트릭 미수집으로 인한 `EKS Start` `OutOfSync` 정체

- **증상**: `document`와 `lms-api`에 HPA를 적용한 직후 첫 `EKS Start`에서 Velero 복구 및 Argo CD 기동 검증 단계가 23분 이상 `root: sync=OutOfSync` 상태에 정체되어 `sync-wave: 20`에 속한 앱 6종(`papers-web`, `lms-web`, `observability-ingress`, `llm-gateway`, `omoki`, `ailab`)이 생성되지 않았다.
- **원인 분석**: `lms-api`(`sync-wave: 19`)가 막 기동된 직후 파드가 준비되기 전 약 1분 동안 `metrics-server`에서 CPU 메트릭을 수집하지 못한 HPA가 `FailedGetResourceMetric` 경고를 내며 일시적으로 `Degraded` 상태가 되었다. 이때 `root-app.yaml`에 별도의 `retry.backoff` 설정이 없어 Argo CD가 기본 5회 재시도를 1분 만에 소진하고 `SyncError`로 동기화를 영구 포기해 버렸다. 잠시 뒤 `lms-api`와 HPA가 `Healthy`로 회복됐음에도 `root`는 이미 실패 종료된 상태라 wave 20으로 진행하지 못했다.
- **개선 조치**: 당일 기동은 `root`에 수동 Sync를 트리거해 29개 애플리케이션 전체를 즉시 복구했다. 영구 재발 방지를 위해 `root-app.yaml`에 `limit: 10`, `backoff: 15s`에서 최대 `2m`까지 지수 백오프하는 재시도 정책을 추가하고, `document`와 `lms-api`의 HPA에 `argocd.argoproj.io/sync-wave: "1"`을 지정해 Deployment가 먼저 `Ready` 상태가 된 뒤 HPA가 생성되도록 순서를 분리했다.

---

### 4.3 Istio에서 Alloy 및 Tempo로 이어지는 분산 트레이스 0건 장애

- **증상**: Istio `Telemetry`에서 샘플링 100%로 `otel-alloy`(`alloy.observability.svc.cluster.local:4317`)를 지정하고 Alloy에서 Tempo로 트레이스를 넘기도록 구성했으나, Tempo 검색 API에서 조회되는 트레이스가 지속적으로 0건이었다.
- **원인 분석**: `papers-gateway-istio` 파드의 Envoy 관리 인터페이스에서 클러스터 통계를 직접 조회한 결과, `outbound|4317||alloy.observability.svc.cluster.local`로 보낸 OTLP gRPC 요청 4건이 모두 `rq_error`(실패율 100%)로 실패하고 있었다. 원인은 Alloy 서비스의 4317 포트 이름이 `otlp-grpc`로 선언되어 있고 `appProtocol`이 비어 있었던 점이다. Istio는 포트 이름이 `grpc`로 시작하거나 `appProtocol: grpc`가 명시되어야만 Envoy 업스트림 클러스터에 HTTP/2 gRPC 프로토콜 옵션을 활성화한다.
- **개선 조치**: Alloy의 포트 정의를 `grpc-otlp`(`appProtocol: grpc`)와 `http-otlp`(`appProtocol: http`)로 수정하자마자 Istio Gateway와 Waypoint의 트레이스가 Tempo에 즉시 수집되기 시작했다. 이어서 서비스 간 `traceparent` 헤더 전파와 로그 연동을 완성하기 위해 NestJS 3종(`@papers/server` 공통 모듈), Next.js 2종(`instrumentation.ts`), FastAPI 2종(`common/tracing.py`) 전체에 경량 OpenTelemetry 자동 계측 SDK와 W3C `trace_id` JSON 액세스 로그를 적용하고, K8s 워크로드에 `OTEL_EXPORTER_OTLP_ENDPOINT`를 주입했다.
- **개선 결과**: Tempo에 전 7종 서비스와 Istio Gateway, Waypoint가 모두 등록되었으며, 실제 트래픽(`trace_id: f67d48b14e789f3905d578d6e296ca8e`)에서 `papers-gateway-istio` → `document`(147.13ms) → `identity` Waypoint → `identity`(0.96ms)까지 4개 홉이 단일 워터폴로 연결되는 것을 확인했다. 동일한 `trace_id`로 Loki를 조회했을 때도 `document`와 `identity` 양쪽의 액세스 로그가 함께 반환되어 교차 추적이 정상 동작함을 검증했다.

---

### 4.4 ARM64 환경 CI Trivy 이미지 스캔 연속 실패 해결

- **증상**: 7개 앱 CI 워크플로우에 Trivy 이미지 스캔을 도입한 직후 세 가지 오류가 순차적으로 발생했다. 첫째는 `@0.30.0` 태그 참조 오류(공식 저장소는 `v` 접두사 사용), 둘째는 `amd64` 러너에서 ARM64 전용 ECR 이미지를 조회할 때 발생한 `no child with platform linux/amd64` 오류, 셋째는 `papers-github-web-ecr` 역할의 `ecr:GetDownloadUrlForLayer` 권한 누락 오류였다.
- **개선 조치**: 액션 참조를 최신 안정 버전 `v0.36.0`의 전체 커밋 SHA로 고정해 공급망 보안을 강화하고, 7개 앱 워크플로우의 Trivy 스텝에 `TRIVY_PLATFORM: linux/arm64` 환경변수를 추가했다. 이어서 Terraform `foundation`의 OIDC 정책에 `ecr:GetDownloadUrlForLayer` 1줄을 기존 8개 앱 ECR ARN 범위로만 한정해 추가하고 적용했다.
- **개선 결과**: 전 7종 ARM64 이미지의 Trivy 스캔과 GitOps 배포가 모두 통과했으며 최초 취약점 기준선을 확보했다. `ailab`은 HIGH와 CRITICAL 0건, `omoki`는 HIGH 3건 및 CRITICAL 0건, `identity`와 `lms-api` 및 웹 2종은 OS 계층 HIGH 18건과 Node 계층 HIGH 32건(CRITICAL 0건), PDF 렌더링용 Chromium이 포함된 `document`는 OS 계층 HIGH 51건과 CRITICAL 2건, Node 계층 HIGH 32건으로 집계되었다. IaC 정적 스캔 역시 17초 만에 통과함을 확인했다.

---

### 4.5 SQS DLQ 알람 파싱 오류 수정 및 실운영 7건 적체 포착

- **증상**: 6개 SQS DLQ를 감시하는 Grafana CloudWatch Alert Rule(`SQS DLQ Messages Detected`)의 런타임 상태를 점검한 결과, 표현식 B의 리듀서 모드가 지원되지 않는 값(`dropNonNumber`)으로 들어가 `Alerting (Error)` 상태에 빠져 있었다. 또한 API로 프로비저닝된 룰이라 Grafana UI에서 담당자가 직접 편집할 수 없는 잠금 상태였다.
- **개선 조치**: Grafana API로 리듀서 모드를 `dropNN`으로 수정하고 `X-Disable-Provenance: true` 옵션으로 UI 편집 잠금을 해제한 뒤 Discord Contact Point를 기본 Notification Policy에 연결했다.
- **개선 결과**: 알람이 정상 평가를 시작하자마자 별도의 테스트 메시지를 넣기도 전에 실운영 중인 `papers-document-parent-mail-jobs-dlq`에 실패 메시지 7건이 누적되어 있음을 즉시 감지해 알림을 발생시켰다. SQS 콘솔에서 7건의 본문을 확인한 결과 과거 테스트 실패 건으로 판명되어 `Purge`로 정리했고, 이후 CloudWatch 지표가 0으로 내려가며 알람이 `Normal` 상태로 복귀하는 전 과정을 실전으로 검증했다.

---

### 4.6 RDS MySQL 8.0 연장 지원 과금 차단 및 8.4 LTS 업그레이드

- **문제 상황**: 비용 점검 과정에서 `papers-mysql`이 MySQL `8.0.46`으로 실행되어 AWS RDS의 유료 연장 지원(`open-source-rds-extended-support`)이 자동 활성화되어 있음을 확인했다. 추후 DB 메트릭 수집을 위해 `performance_schema`와 `slow_query_log` 활성화도 함께 필요했다.
- **원인 분석**: MySQL 8.4 LTS(`8.4.13`)로 올리고 `extended-support-disabled`를 명시하려 했으나, 첫 번째 적용 시도에서 Terraform이 인스턴스를 8.4로 전환하기 전에 기존 `mysql8.0` 패밀리 파라미터 그룹(`papers-mysql8`)을 먼저 삭제하려다 `InvalidDBParameterGroupState` 오류로 실패했다.
- **개선 조치 및 결과**: 파라미터 그룹 패밀리가 바뀌는 메이저 업그레이드를 세 단계로 분리해 진행했다. 신규 파라미터 그룹 `papers-mysql84`를 추가한 상태로 기존 그룹을 코드에 남겨 둔 채 인스턴스를 8.4.13 LTS로 인플레이스 업그레이드(소요 시간 11분 25초, 클러스터 종료 시간대에 진행해 서비스 영향 회피)하고, 전환 완료 후 후속 적용(1분 54초)으로 구 파라미터 그룹을 삭제했다. 이를 통해 데이터 손실 없이 LTS 전환과 모니터링 파라미터 활성화를 완료하고 향후 연장 지원 과금을 영구 차단했다.

---

### 4.7 GPU Spot 고갈 전 리전 마이그레이션 및 단일 노드 파드 한계 돌파

- **문제 상황**: 초기 운영 리전이었던 도쿄(`ap-northeast-1`)에서 GPU Spot 재고가 지속적으로 부족해 LLM 추론 노드를 안정적으로 띄울 수 없었다. 동시에 마이크로서비스와 워커, Istio Waypoint가 늘어나면서 단일 `t4g.xlarge` 노드의 기본 파드 상한(58개)과 CPU Request 할당률(96%)이 포화되어 롤링 배포 시 신규 파드가 `Pending`에 걸릴 위험이 커졌다.
- **개선 조치**: 먼저 GPU 쿼터와 재고가 확보된 미국 버지니아 북부(`us-east-1`)로 영속 계층과 컴퓨팅 계층 전 리소스를 무누락 이관하고 도쿄 리전의 잔여 ENI, NLB, S3, 시크릿을 정리해 이중 과금을 막았다. 이어서 VPC CNI Prefix Delegation과 AL2023 kubelet `maxPods: 100`을 적용해 단일 노드 수용 파드 상한을 58개에서 100개로 늘렸고, 실사용량이 낮은 애드온(`snapshot-controller`, `coredns`, `metrics-server`)과 Istio 및 Waypoint의 CPU Request를 현실화해 총 1,285m의 CPU Request 여유분을 확보했다. 여기에 Karpenter `cpu-spot`(`t4g.large` 최대 1대)과 `gpu-ondemand` `g6.2xlarge` 최후 폴백을 추가했다.
- **개선 결과**: 현재 단일 CPU 노드에서 약 68개 파드를 안정적으로 수용하고 있으며, 야간 `EKS Stop` 운영과 결합한 결과 GPU 제외 월간 고정 인프라는 24시간 상시 운영(약 \$285.6/월) 대비 약 64% 절감된 약 \$102.4/월 수준으로 유지되고 있다.
