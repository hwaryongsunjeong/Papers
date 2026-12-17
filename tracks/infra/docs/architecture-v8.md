# Papers v8 인프라 아키텍처

이 문서는 [v8 기획서](../../../docs/product/Papers_기획서_v8.md)의 인프라 구성과 검증 기준을 설명한다. 운영 기반은 N. Virginia(`us-east-1`) 리전이다. Terraform state·plan 버킷만 `ap-northeast-1`에 남는다. 아래의 권장 배치와 수명주기 전환은 설계안이며, 현재 배포 상태는 [인프라 STATUS](STATUS.md)를 따른다.

## 배치와 책임

```mermaid
flowchart LR
    U[사용자] --> CF[CloudFront] --> NLB[NLB] --> IST[Istio Ingress Gateway]
    IST --> WEB[Papers 웹 · LMS 웹]
    IST --> OPS[Argo CD · Grafana 로그인]
    WEB --> API[내부 업무 API]
    API --> DB[RDS MySQL]
    API --> S3[비공개 S3]
    API --> EDA[Outbox · SNS · SQS]
    EDA --> OM[오목이 인덱서]
    OM --> Q[Qdrant]
    OM --> EM[OpenAI Embeddings API]
    OM --> LGW[LLM 게이트웨이 · CPU]
    API --> LGW
    LGW --> OLLM[가드레일·플래너·보고서 vLLM · 9B-FP8 GPU Spot]
    WEB --> BLLM[AI Lab · 바둑이 vLLM · 9B-FP8 GPU Spot]
    API --> XLLM[외부 LLM API · 수강평 감정 분석]
```

| 영역 | 구성 |
|---|---|
| 환경·네트워크 | AWS `us-east-1`. 외부 진입은 CloudFront VPC origin → 사설 NLB → Istio Ingress Gateway → Papers 웹과 LMS 웹 및 공개 API 경로. Argo CD와 Grafana 로그인도 이 경로로 공개한다. 내부 API·워커·모델 서버·DB·Qdrant는 공개 경로를 두지 않는다. |
| IaC | Terraform과 CodeBuild. Git 소스와 plan을 같은 커밋에 고정하고 S3에 state·plan을 보관한다. 인프라 상태를 수명에 따라 분리한다. |
| CI/CD | GitHub Actions가 검증하고 ECR에 이미지 게시. Argo CD가 `main`에 기록된 이미지 digest와 Kubernetes 선언을 동기화한다. |
| 스케일링 | Karpenter로 GPU Spot 노드를 관리한다. KEDA는 이벤트 기반 워크로드의 스케일링이 필요한 경우 선택적으로 사용한다. |
| 데이터·이벤트 | RDS MySQL 한 인스턴스에 백엔드별 스키마·계정. 같은 스키마 안의 테이블끼리만 외래 키를 둔다. Qdrant는 EKS StatefulSet과 EBS CSI 기반 gp3 PVC. 서비스 간 연동은 API 또는 Outbox → SNS → SQS이며 소비 실패는 DLQ로 보낸다. 메시지 종류와 큐 구성은 아래 「서비스 데이터와 이벤트 흐름」을 따른다. |
| 문서·메일 | 비공개 S3에 내보내기 산출물 보관. Document가 권한 확인과 URL 발급, 학부모용 문서의 예약·수동 SES 발송을 담당한다. Route 53은 발신 DNS에 활용한다. |
| 관측 | Prometheus가 메트릭을 수집하고 Alloy가 로그를 Loki로, OTLP 트레이스를 Tempo로 전달한다. 앱 간 HTTP와 SNS/SQS에 OpenTelemetry 컨텍스트를 전파한다. Grafana에서 로그·메트릭·트레이스를 연결한다. 관측 데이터의 기존 28일 보관 목표를 이어가며 신호별 용량·샘플링·스토리지 비용을 검증한다. |
| 서비스 보안 | Istio Ambient mTLS로 워크로드 간 통신을 보호한다. 서비스 계정별 통신 허용 범위와 STRICT 적용은 ingress, probe, 운영 워크로드까지 검증하며 단계적으로 적용한다. HTTP 수준 메시 정책이 필요하면 waypoint를 검토한다. |

mTLS가 확인하는 것은 호출 서비스의 신원이다. 직원 신원과 팀·역할은 Identity API에서 확인하고 문서 접근은 Document가 판단한다. 신뢰할 수 있는 사용자 ID를 전달하는 방식과 세부 정책은 풀스택·보안·인프라가 함께 확정한다. AWS API는 EKS Pod Identity를 우선 검토하고 RDS에는 DB 전용 계정과 TLS를 적용한다. 외부 AI API 호출은 서버에서만 수행하며 전송 범위는 보안 담당이 정한다. [Istio Ambient 보안 정책](https://istio.io/latest/docs/ambient/usage/l4-policy/)

계획 종료 중에는 CloudFront가 점검용 오류 페이지를 제공하고, 복구 검증이 끝나면 서비스 경로로 전환한다. 점검 페이지의 저장 위치와 CloudFront 배포·origin 전환 절차는 복구 시험에서 검증한다.

CloudFront는 VPC origin으로 사설 NLB에 연결한다. NLB에 보안 그룹을 붙이고 TCP 리스너를 통해 Istio에서 origin TLS를 종료하는 구성을 검증한다. 인증된 응답의 캐싱, origin 우회 차단, 스트리밍 동작도 확인한다. NLB를 EKS와 함께 삭제하는 경우 CloudFront origin 연결 해제·재생성 경로까지 복구 시간에 포함한다. [CloudFront VPC origin 제약](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html)

### 적용 기반과 소유권

- v8의 배포 소스는 `main`으로 통일한다 `[확정]`. GitHub Actions 웹 이미지 게시(`papers_web.yaml`), CodeBuild 소스·SHA 확인, Argo CD root·자식 Application, GitHub OIDC 신뢰 조건을 모두 `main` 기준으로 운영한다.
- IaC 실행 및 종료·복구 오케스트레이션은 **GitHub Actions(`workflow_dispatch` / `workflow_call`) + AWS CodeBuild 기반 GHA 러너(Private VPC) + GitHub OIDC**로 통일한다 `[확정]`. AWS API만 호출하는 `bootstrap-*`·`foundation`·`cluster`와 사전 검증·EBS 정리는 GitHub 기본 러너(`ubuntu-latest`)에서, Private EKS API 접속이 필요한 `platform`·백업·복구 검증만 Private VPC CodeBuild 기반 GHA 러너(일회성, 유휴 비용 0)에서 실행한다. CodeBuild 러너 서비스 역할에는 ENI·로그 권한만 두고, 실제 AWS 권한은 GitHub OIDC(`sts:AssumeRoleWithWebIdentity`)로 `plan`·`apply`·`destroy`·`bootstrap` 역할에 최소 권한으로 분리한다. 모든 root의 state와 plan은 S3 버킷에 보관하며, 비민감 root 간 출력 전달은 **SSM Parameter Store**를 사용한다. [ADR-20261208](adr/ADR-20261208-codebuild-and-eks-api-access.md) · [교훈: NAT 수명 이동과 러너 분리](lessons/2026-12-09-infra-nat-gateway-lifecycle-and-runner-split.md)
- `foundation`은 영구 VPC·서브넷·IGW·IAM·ECR·Velero 백업 버킷을 관리한다. **NAT Gateway와 EIP는 유휴 비용(\$45/월) 절감을 위해 `cluster` 수명으로 이동**해 EKS 종료 시 함께 삭제하고 재기동 시 함께 생성한다. `cluster`는 NAT Gateway·EKS·노드·관리형 애드온·Access Entry·Pod Identity 연결을, `platform`은 LBC·Argo CD·Velero Helm 릴리스의 생성·제거를 관리한다. `root` Application은 `eks-start.yaml`이 Velero PVC 복구 완료를 확인한 뒤 적용한다. LBC가 생성하는 NLB와 TargetGroup은 Terraform의 직접 관리 대상으로 중복 등록하지 않는다.
- 현재 코드 기준은 EKS 1.36과 `us-east-1c`의 `t4g.xlarge` ARM64 온디맨드 노드 1대, CPU 크레딧 Standard, gp3 40 GiB다. AWS 접근은 Pod Identity를 우선한다. EKS API 엔드포인트는 **VPC 내부(노드·Pod·CodeBuild)의 Private EKS API 직접 접속(`endpoint_private_access = true`)**과 **운영자 `kubectl`용 IP 제한 Public 접속(`endpoint_public_access = true`, `public_access_cidrs`에 승인 IP `/32`만 허용, `0.0.0.0/0` 금지)**을 병행한다 `[확정]`. 관리자와 개발자 역할을 분리하며 개발자는 원칙적으로 읽기·로그를 조회한다. Terraform plan 실행기의 승인된 Helm 메타데이터 조회 권한은 별도다. [ADR-20261208](adr/ADR-20261208-codebuild-and-eks-api-access.md)
- 비밀값 원본은 클러스터 밖의 SSM Parameter Store SecureString에 두고 ESO가 필요한 Secret을 재생성한다. EKS 제어 평면 로그의 기존 CloudWatch 28일 설정은 앱 로그·메트릭·트레이스의 보존 결정과 구분한다.

### 관리 화면 공개

Argo CD와 Grafana는 CloudFront를 통해 HTTPS로 공개하고 각 제품의 사용자 이름·비밀번호 로그인으로 접근을 제한한다. 익명 접근은 끄고 초기 자격 증명은 운영용으로 교체한다. 이전에 정한 Route 53의 `papers.cloud`와 `argocd.papers.cloud`·`grafana.papers.cloud`를 도메인 구성 기준으로 삼는다. 실제 DNS·인증서, Argo CD CLI의 gRPC-Web 경로와 Grafana의 브라우저 동작은 배포 시 검증한다. [Argo CD CLI 옵션](https://argo-cd.readthedocs.io/en/stable/user-guide/commands/argocd/) EKS 관리 API 접근 정책은 관리 화면과 별개다.

## 서비스 데이터와 이벤트 흐름

2026-12-13 서비스별 DB 스키마 설계에서 정한 데이터 경계다 `[확정]`. 테이블·컬럼·제약은 [DB 스키마](../../../docs/product/db-schema-v8.md)를 따른다.

- **스키마와 참조**: 서비스마다 MySQL 스키마(`identity`, `document`, `lms`, `ailab`, `rag`)와 전용 계정을 둔다. 같은 스키마 안의 테이블끼리는 외래 키를 둘 수 있다. 다른 서비스의 엔티티는 외래 키 없이 ID 값만 저장한다. 서비스 간 데이터 전달은 Outbox → SNS → SQS를 쓴다.
- **LMS → Document 메시지**: `lms_api`는 대시보드에 필요한 내용만 사실 단위로 나눠 보낸다. Document는 받은 내용만 사본으로 저장하고, 대시보드와 `lms_*` 보고서를 그 사본과 자기 집계 테이블(CQRS 2단계)로만 만든다. 대시보드를 볼 때 `lms_api`를 호출하지 않는다.

| 메시지 | 내용 | Document에서 쓰는 곳 | 큐 |
|---|---|---|---|
| 학습 로그 | 필수 10개 항목(`log_id`·`event_time`·`user_id`·`content_id`·`event_name`·`progress_status`·`score`·`schema_version`·`batch_id`·`device_os`)과 `content_type`·`track_id` 등 추가 컬럼 | `lms_summary`·`lms_parent`(같은 사본 테이블, `lms_parent`는 학습자별로 묶은 결과), `lms_course`의 단계별 남은 학생 | 기본 큐 |
| 재생·응답 상세 | `log_id`와 재생 위치·이전 위치·재생 속도, 퀴즈 문항별 선택 답 | `lms_course` | SNS 필터 정책으로 분리한 상세 큐. 30초 간격 `video_heartbeat` 등 양이 많아 학습 로그 처리를 막지 않게 한다 |
| 수강평 | 원문, 별점, 감정 분석 결과(후기 전체 감정, 항목별 반응) | `lms_course` | 기본 큐 |
| 기준 정보 | 강좌·섹션·콘텐츠·문항·개념 구간·감정 분석 항목, 학습자 이름, 보호자 이메일·동의 변경 | 이름·강좌명 표시, 학부모 메일 | 기본 큐 |

- 큐 사이의 전달 순서는 보장하지 않는다. 상세 메시지가 학습 로그보다 먼저 도착해도 각각 저장한다. 소비 측은 이벤트 ID(Inbox)로 중복을 막고 원본 갱신 시각·버전이 오래된 메시지는 무시한다. 카탈로그 사본은 분석에 필요한 필드(구조·제목·길이·구간·보기·과목·난이도)만 받는다. 수강 등록·완료는 별도 메시지로 보내지 않고, Document가 학습 로그(`course_start`, `video_complete`, `quiz_submit`)로 수강생·완료 수를 계산한다. Document API와 `doc_export` 워커는 `document` 스키마의 Inbox를 소비 컴포넌트 이름으로 구분해 함께 쓴다.
- **수강평 감정 분석**: `lms_api`가 외부 LLM API로 수행한다(보안 승인). 수강평 저장과 분석을 분리해 비동기로 재시도하고, 결과는 수강평 메시지로 Document에 보낸다.
- **`lms_course` 보고서 문장**: 과목 분석 화면에서 미리보기 창을 열면 Document가 LLM 게이트웨이의 `papers-report-generator`(Node 2 vLLM)를 호출해 근거·제안 문장을 만들고 보고서 초안으로 저장한다. 같은 사용자·강좌·기간이고 집계 갱신 시각이 같으면 초안을 재사용한다. "문서로 만들기"는 초안을 그대로 확정 문서로 옮기고, 쓰지 않은 초안은 24시간 뒤 지운다.
- **`lab_report`**: `ailab`이 실험 원본을 소유한다. 실행 기록은 사용자별 최근 실행 1건만 남기고, 새 실행을 시작하면 그 사용자의 이전 실행·응답·지표를 지운다. 이전 실행이 아직 실행 중이면 새 실행을 시작할 수 없다. 보고서는 최근 완료된 실행으로만 만들며 범위별(모델 비교 1건, 모델 1개 평가 A·B·C 각 1건) 최대 4건이다. 보고서 요청 시 `ailab`이 보고서 데이터를 Outbox → SNS → SQS로 보내고 Document가 요청 ID당 한 번만 문서를 만든다. 응답 원문 전체는 SNS·SQS 메시지 한도(256KB)를 넘을 수 있으므로 보고서 데이터에는 모델별 지표와 대표 응답(모델별 기본 최대 3건)만 담는다.
- **AI Lab 실행 기록**: 슬롯마다 모델 ID·고정 revision·런타임 이미지 digest·추론 옵션과 모델 로딩·워밍업 시간을 저장한다. LLM 응답은 프롬프트·응답 원문, 지연, 토큰 수, 가드레일 결과 단위로 저장하고, Spot 중단 시 저장된 응답 위치부터 이어서 실행한다.

## Kubernetes 네임스페이스

| 네임스페이스 | 담당 워크로드 |
|---|---|
| `argocd` | Argo CD |
| `velero` | Velero 백업·복구 |
| `kube-system` | Kubernetes·EKS 시스템 구성요소와 인프라 애드온 |
| `istio-system` | Istio 제어 평면과 Ingress Gateway |
| `external-secrets` | External Secrets Operator |
| `papers` | Papers 웹, Identity, Document |
| `lms` | LMS 웹·API와 바둑이 서빙 |
| `omoki` | 오목이 검색·답변·인덱서와 Qdrant |
| `ailab` | AI Lab 실험 서비스와 모델 평가 실행 |
| `observability` | Prometheus, Loki, Alloy, Tempo, Grafana |

네임스페이스와 별개로 사용자·서비스 권한과 네트워크 정책은 보안 담당과 설계한다.

## 비용 절감과 복구

첨부 자료 「EKS 비용 절감 아키텍처」 1–9쪽의 수명주기 분리, Velero·EBS CSI, Step Functions·CodeBuild 연동을 설계 근거로 참고했다. PDF의 예시 명령, 운영 시간, 비용 수치와 ALB 경로는 이 프로젝트의 확정값으로 사용하지 않는다. 저장소에 이미 있는 [EKS 종료·재기동 설계](eks-recovery-design.md)를 바탕으로 아래 경계를 검증한다.

| 수명 | 관리 범위 |
|---|---|
| Bootstrap | S3 state·plan 버킷, 운영자 IAM, CodeBuild 기반 GHA 러너와 GitHub OIDC 역할. 클러스터 수명과 분리한다. |
| Foundation·Data | VPC·DNS·ECR·IAM 기반, RDS, 업무·백업 S3, SNS/SQS/DLQ. 지속적으로 과금되는 항목은 별도 계량한다. |
| Cluster·Platform | EKS, 노드와 관리형 애드온, Pod Identity 연결, GitOps 부트스트랩. Terraform으로 관리하는 Helm 기반 bootstrap 예외는 기존 복구 설계에 따른다. |
| GitOps | Kubernetes 워크로드, ingress와 서비스 설정. Argo CD가 선언을 복구하고 Velero는 지정된 볼륨 데이터 복구를 담당한다. |

1. 서비스가 필요한 시간에는 CPU 워크로드를 유지하고 실험용 GPU는 대기 작업이 없을 때 제거한다. EKS를 유지한 채 노드를 줄이면 제어 평면과 남겨 둔 네트워크·데이터 비용은 계속 발생한다.
2. 서비스 중단이 허용되는 개발 환경에서는 **검증 후** EKS 전체 종료·재기동을 시도한다. 먼저 쓰기와 작업 소비를 정리하고, 지정 PVC의 백업 성공과 스냅샷 복구 가능성을 확인한다. 컨트롤러가 살아 있는 동안 클러스터가 만든 NLB와 관련 자원을 정리한 후 승인 범위의 cluster·platform state만 내린다.
3. 재기동은 같은 소스 revision의 IaC로 cluster → platform을 복원하고 Argo CD로 선언을 동기화한다. 최초 기동과 백업 복원은 클러스터 밖의 기록으로 구분한다. 빈 PVC는 최초 설치에서만 허용한다. 복구 재기동에서 백업이 없거나 만료됐거나 조회에 실패하면 중단한다. Qdrant 워크로드를 열기 전에 PVC 복원을 확인하고, 인덱스 복원 지점 이후의 변경을 Document 원본으로부터 재처리해 검색과 권한을 확인한다. 이미 소비된 이벤트의 복구까지 SQS에 맡기지 않는다.
4. 클러스터 계획 종료·복구 오케스트레이션은 별도 Step Functions 대신 **GitHub Actions(`workflow_dispatch` + `concurrency` 동시 실행 방지) + Private VPC CodeBuild GHA 러너 + OIDC**로 구현하고 단계별 중단·재시도를 검증한다 `[확정]`. 첫 검증은 수동 종료·복구로 진행한다. 정기 종료는 서비스 중단 허용 시간과 백업·복구 목표를 합의하고 실측한 뒤 결정한다. 7일보다 오래 종료해야 할 때는 종료 전에 복구 지점 보관을 검토한다. [ADR-20261208](adr/ADR-20261208-codebuild-and-eks-api-access.md)

RDS와 S3 원본은 EKS 종료 대상에서 분리한다. Velero는 복구가 필요한 PVC만 백업한다. 첫 대상은 Qdrant와 Prometheus다. 계획된 EKS 종료 뒤에도 종료 전 메트릭을 조회할 수 있어야 한다. Prometheus 단일 인스턴스와 gp3 PVC를 초기 검증안으로 사용한다. 새 PVC는 원본에서 재구축할 수 있는지와 허용 복구 시간을 기준으로 서비스 담당과 인프라가 검토하며 백업 목록에 명시한다. PVC·PV와 CSI 스냅샷의 연관 관계 및 필수 목록 전체의 백업 성공을 종료 전에 확인한다. 평상시 자동 백업은 사용하지 않는다. 계획 종료 시 Velero 백업을 생성해 7일 보관한다. 예기치 않은 장애에서는 마지막으로 성공한 백업 이후의 Prometheus 데이터가 유실될 수 있으며 Qdrant는 Document 원본으로 재색인하는 경로를 검증한다. EBS 스냅샷과 S3의 Velero 메타데이터 수명은 따로 관리한다. [Velero 리소스 필터](https://velero.io/docs/main/resource-filtering/) Qdrant의 앱 일관성과 스냅샷 이후의 색인 재처리, Prometheus 과거 메트릭 조회를 복구 시험으로 검증한다. Loki 로그와 Tempo 트레이스는 S3를 영속 저장소로 사용해 클러스터 종료 후에도 보존한다. 종료 전 수집 중인 데이터와 로컬 WAL의 S3 반영·복구 방법을 검증한다. 월 비용 비교에는 EKS 제어 평면, CPU·GPU 실행 시간, NLB·NAT, EBS·스냅샷, RDS, S3, 네트워크 및 외부 API를 포함한다. 기존 4주 AWS 기본 예산은 500달러이며 추가 예산은 협의한다. 임베딩 약 30달러는 기존 별도 산정값이다. 현재의 실제 GPU 단가와 수강평 감정 분석용 외부 LLM API 비용은 다시 산정한다. [Amazon EKS 요금](https://aws.amazon.com/eks/pricing/) · [AWS EBS 스냅샷](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html)

복구 완료의 증거와 격리 실험 계획은 [기존 코드와 v8 복구 비교](eks-recovery-v8-gap.md)를 따른다. 허용 복구 시간(RTO)은 첫 격리 복구 실측 후 정한다.

## GPU와 AI Lab 모델 교체

버지니아 리전의 GPU Spot **8 vCPU 쿼터**를 `g6.xlarge`(4 vCPU, 16 GiB RAM, NVIDIA L4 24 GiB VRAM) **2대(4 + 4 = 8 vCPU)**로 배분한다 `[확정]`. 8 vCPU 쿼터를 전부 사용하므로 Spot 중단 시 기존 노드 종료 후 새 노드가 기동되며(선제 교체 불가), 호출 측에는 짧은 재시도와 일시 이용 불가 처리를 둔다. [EC2 리전별 쿼터](https://docs.aws.amazon.com/ec2/latest/instancetypes/ec2-instance-quotas.html) · [G6 사양](https://aws.amazon.com/ec2/instance-types/g6/) · [Kubernetes GPU 스케줄링](https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/)

| GPU Spot 노드 | 스펙 | 담당 워크로드 | 서빙 방식 |
|---|---|---|---|
| **Node 1** | `g6.xlarge` Spot (4 vCPU, L4 24 GiB) | `ailab`(및 바둑이) | 단일 vLLM (`Qwen 9B-FP8` 계열). **반드시 GPU Spot 서빙.** |
| **Node 2** | `g6.xlarge` Spot (4 vCPU, L4 24 GiB) | **LLM 가드레일·플래너** + **대시보드 문서/보고서 생성**(긴 입출력 토큰) | 단일 vLLM (`Qwen 9B-FP8` 계열, `--enable-prefix-caching`, `--enable-chunked-prefill`). **가드레일·플래너는 반드시 GPU Spot 서빙.** |

- **Node 2 단일 vLLM + LLM 게이트웨이 설계 배경**: 별도 모델 학습(LoRA 파인튜닝) 없이, `g6.xlarge`의 16 GiB Host RAM 한계와 24 GiB VRAM을 안전하게 쓰면서 9B 품질과 동시 처리를 모두 확보하기 위해 **단일 vLLM 프로세스(Continuous Batching)**로 두 역할을 동시 서빙한다. `--enable-prefix-caching`으로 역할별 시스템 프롬프트의 TTFT를 줄이고, `--enable-chunked-prefill`로 긴 보고서 입력 중에도 가드레일·플래너 요청의 지연 간섭을 최소화한다.
- **역할·정책·관측 분리 (LLM 게이트웨이)**: CPU 노드에 경량 **LLM 게이트웨이(예: LiteLLM Proxy)**를 배치해 가상 모델명 2개(`papers-guardrail-planner`, `papers-report-generator`)를 Node 2 vLLM으로 라우팅한다. 게이트웨이가 역할별로 `temperature`, `max_tokens`, `timeout`, RPM 제한을 다르게 적용하고, Prometheus·Loki·Tempo에 가상 모델명 라벨을 남겨 Grafana에서 역할별 RPS·TTFT·p95 지연·토큰 사용량·에러율을 완전히 분리 조회한다. 추후 보고서 생성을 별도 GPU나 외부 API로 분리할 때도 앱 코드 수정 없이 게이트웨이 라우팅만 변경한다.
- 오목이의 검색 API·Qdrant는 CPU에 두고, 임베딩은 **OpenAI Embeddings API**를 사용한다. 보안 담당이 권한 및 입출력 통제를 설계한다. 이미지 처리 필요 여부는 미정이다.
- **Node 1 (`ailab` 및 바둑이)**: AI Lab 평가 실행과 바둑이 서빙의 지표 오염·중단을 방지하기 위해 시간대 또는 명시적 전환 정책을 둔다. Spot 중단 시 실험 진행 상태를 저장하고 재실행한다. Karpenter의 GPU Spot 노드 프로비저닝·중단 처리·축소를 검증한다. KEDA는 큐 소비량 등 이벤트에 따른 워크로드 스케일링이 필요할 때 적용 여부와 기준을 정한다.
- AI Lab은 YAML에 모델 ID·고정 revision, 런타임 이미지 digest, 로그에 남길 추론 옵션을 지정한다. 호환 모델의 기본안은 **vLLM GPU Deployment + 내부 Service**다. 동일한 실험 Series에서 GPU 하나에 모델을 하나씩 띄운다. 기존 Pod 종료와 GPU 반환을 기다린 뒤 다음 revision을 띄우고, 준비 상태와 실제 응답 모델을 확인하고 워밍업한다. 기본 롤링 배포 대신 겹치지 않는 교체를 구성한다.
- 모델 A → B → C에 동일 CSV·초당 요청 수·대화별 맥락 옵션을 적용한다. 모델 로딩·워밍업 시간을 별도로 기록하고 같은 GPU·설정으로 응답 지연과 처리량을 비교한다. 모델 교체와 요청·지표 수집은 별도 평가 실행기가 조정한다. 초기에는 운영자가 모델 설정을 변경하고 검증하며, 자동화가 필요해지면 실험용 리소스로 권한을 제한한 실행기를 설계한다. 바둑이 모델 승격은 담당자가 검토 후 별도 Git 변경으로 적용하는 안이다.
- **Kubeflow와 KServe는 사용하지 않는다.** 학습 파이프라인이 없고, 순차 교체의 핵심은 GPU 반환·모델 준비 대기·평가 조정이므로 KServe를 추가해도 그 과정은 남는다. 다수의 동시 엔드포인트, 트래픽 분할, 서빙 런타임 표준화 등이 실제 요구가 되면 KServe를 재검토할 수 있다. [vLLM OpenAI 호환 서버](https://docs.vllm.ai/en/latest/serving/openai_compatible_server/) · [KServe 서빙 기능](https://kserve.github.io/website/docs/concepts/architecture/control-plane)

## 문서 내보내기 비교 실험

Document가 문서 버전, 출력 형식, 렌더러 버전과 출력에 영향을 주는 옵션이 같은 산출물을 비공개 S3에 저장한다. 다운로드를 요청할 때마다 현재 조회 권한을 확인한 뒤 짧은 만료의 GET presigned URL을 발급한다. 해당 URL은 만료 전까지 소지자가 재사용할 수 있으므로 URL을 로그에 남기지 않으며, 즉시 회수가 필요한 문서의 별도 다운로드 정책은 보안 담당이 검토한다. [S3 presigned URL 동작](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

| 실험 경로 | 측정 |
|---|---|
| A. 같은 문서 버전을 매번 새로 내보내기 | 렌더·업로드 시간, 서버 CPU·메모리, 요청부터 다운로드 시작·완료까지 |
| B. 동일 버전의 기존 S3 산출물을 재사용하고 URL 발급 | 조회·서명 시간, 요청부터 다운로드 시작·완료까지, S3 요청·전송 비용 |

형식별로 같은 문서·크기·동시성·클라이언트에서 반복해 p50/p95와 실패율을 비교한다. 가능하면 A도 같은 S3 다운로드 경로로 제공해 렌더링·업로드 비용의 차이를 분리한다. 최초 생성과 반복 다운로드 결과를 따로 기록하고, 권한 변경·문서 개정 후 예전 산출물이 새 요청에 재사용되지 않는지 확인한다. 성능 차이는 아직 실측하지 않았다.

## 구현 후 확인할 사항

- CloudFront를 통해 두 웹에 접속하고 Argo CD·Grafana는 로그인 전 관리 데이터 접근을 차단한다. NLB 직접 접근 경로도 차단한다. Ambient mTLS와 서비스 계정 정책을 검증하고 하나의 요청과 후속 이벤트를 Grafana에서 추적한다.
- 백업된 Qdrant를 복원한 뒤 문서 변경 이벤트를 재처리하고 검색 결과·권한·복구 시간을 확인한다. 백업 확인에 실패하는 경우 종료가 진행되지 않아야 한다.
- 버지니아에서 Spot 공급과 GPU 가용 메모리, 모델별 최장 대화와 설정 요청률의 처리량을 확인한다. A→B→C 교체 중 Pod 중복 점유와 결과 섞임이 없어야 한다.
- 동일 조건의 내보내기 비교와 실제 AWS 비용을 기록한 뒤 GPU 대기 시간, 복구 목표, 정기 종료 도입 여부를 결정한다.
