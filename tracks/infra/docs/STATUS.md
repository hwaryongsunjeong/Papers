# 인프라 STATUS 및 인수인계

## 2026-12-26 최종 구축·검증 완료 요약 (현행 `main` 기준)

- **전체 고도화 로드맵(`DEV-01 ~ DEV-09`, `DASH-01`, `EXP-01 ~ EXP-06`) 완료** ([development-roadmap.md](development-roadmap.md)):
  - **보안·메시 (`DEV-02`, `EXP-05`)**: Istio Ambient `1.32.1` (`STRICT` mTLS + Waypoint, 데이터플레인 `49m CPU / 131Mi RAM`) 및 L7 `AuthorizationPolicy` 4종(`document-internal`, `qdrant`, `llm-gateway`, `vllm-shared`) 비인가 `403` 차단 실증 완료.
  - **DevSecOps (`DEV-03`)**: 전 7종 ARM64 이미지 및 IaC `Trivy` 취약점 스캔 CI 통과 완료.
  - **DR·수명주기 (`DEV-04`)**: `EKS Start` `prepare-vpc-origin` 병렬화로 클러스터 재구축 RTO `39m 33s → 33m 15s` 단축 실증 ([dr-rto-rpo-report.md](dr-rto-rpo-report.md)). `papers-eks-start-schedule`(08:30 KST) `ENABLED` 운영 중.
  - **복원력·카오스 (`DEV-05`, `DEV-06`, `EXP-01`, `EXP-02`, `EXP-06`)**: SQS DLQ 6종 Grafana 알람 실증, `document`·`lms-api` PDB(`maxUnavailable: 1`) Spot 드레인 방어 실증, `lms-api`·`document`·`identity` `preStop` 5초(`5xx 5건 → 0건`), `cb-identity` Circuit Breaker(3배 Retry Storm `150건 → 5건`, `-96.7%`) 및 `internal-retry-lms-api` 정식 반영([PR #334](https://github.com/hwaryongsunjeong/Papers/pull/334)).
  - **관측성·대시보드 (`DEV-07`, `DASH-01`, `EXP-04`)**: 전 7종 앱 OTel `trace_id` 전파 및 Tempo ↔ Loki 1분 RCA 실증, Tempo `metricsGenerator` + `1536Mi` OOM 방지, 가상 모델 별칭별 LLM Grafana 대시보드(`papers-llm-model-alias`) 구축 완료.
  - **부하·오토스케일링·AI 튜닝 (`DEV-01`, `DEV-08`, `EXP-03`)**: 외부 `k6` `133.52 RPS` + `document` HPA `1→3→1`, 내부 `lms-api` `402.84 RPS` + Karpenter `cpu-spot` `34.9s` 기동 / `6m 20s` 자동 회수, GPU 2장 물리 분리 바둑이 `--max-num-seqs 16 → 32` 튜닝(추가 비용 `$0`, 동시성 24 TTFT P95 `-67.6%`, 최대 `66.1 Turns/min` `+46.2%`) 정식 반영 ([load-test-autoscaling-report.md](load-test-autoscaling-report.md), [resilience-and-tuning-experiments.md](resilience-and-tuning-experiments.md)).
  - **FinOps·정적 사이트 (`DEV-09`, PR #320, #333)**: 12월 1~23일 AWS 실제 사용 요금 **`$129.26`**(주말 종료일 `$0.72/일`, CloudWatch `$0.03`), 일일 FinOps Lambda(`09:00 KST`) 자동 실행 확인, `deliverables.paperbird.cloud` / `storybook.paperbird.cloud` S3+CloudFront CI/CD 구축 완료.
- *(아래 날짜별 항목은 과거 구축 단계별 히스토리 기록으로 보존한다.)*

## 2026-12-22 산출물 공개 도메인 철회

- 산출물과 Storybook의 별도 공개 호스트를 폐기한다. 전용 HTTPRoute 세 개와 CloudFront 별칭 두 개, Route 53 A·AAAA 네 개를 제거한다. 기존 서비스 도메인과 인증서는 유지한다.

## 2026-12-22 공개 산출물 도메인 (철회 전 기록)

- [산출물과 Storybook 공개 경로](adr/ADR-20261222-public-project-sites.md)를 기존 CloudFront 배포와 별도 HTTPRoute로 분리한다. foundation의 적용 범위는 별칭 두 개와 A·AAAA 네 개다.

## 2026-12-22 업로드 AI 보고서 미리보기

- [미리보기 경로 시간 제한](adr/ADR-20261222-upload-report-timeout.md)을 POST 단일 경로에 적용한다. 배포 후 Gateway의 Accepted·ResolvedRefs와 실제 미리보기 응답을 확인한다.

## 2026-12-21 LMS JavaScript Basic 영상 경로

- [CloudFront와 비공개 S3 경로 분리](adr/ADR-20261221-lms-js-media.md). foundation 변경은 팀장 검토와 main 반영 후 적용한다. 영상 경로에서 HTTP 206을 확인한 후 웹 플레이어를 배포한다.

## 2026-12-18 LMS ABSA 배포 준비

- [전용 Gateway·워커·수동 평가 Job](adr/ADR-20261218-lms-absa-gateway.md)과 VPC CNI 네트워크 정책 설정 초안. 워커와 Gateway는 0개, 실행 플래그는 비활성이다. Secret 생성, 운영 반영 및 EKS 기동은 하지 않았다.
- Kubernetes 1.36 스키마 12건 및 ESO 2.15.0 ExternalSecret 스키마 확인. Terraform 1.17.3은 로컬 플랫폼 체크섬을 임시 사본에 추가해 validate를 통과했다. 운영 plan과 실제 정책 적용 검증은 남았다.

## 2026-12-17 Document 신규 워커 배포 준비

- #191 메시징/IAM PR 머지. Access Analyzer 지적 0, foundation plan 0/2/0, data plan 12/4/0(추가/변경/삭제) 확인 후 저장 plan apply 실행.
- 운영 API 이미지 f1806f2 CI 성공. 신규 Document 워커 7개와 LMS 내부 동의 API, 런타임 Secret 연결을 준비하고 server dry-run 통과. 신규 요청 플래그는 검증 전 비활성이다.
- Chromium seccomp 예외는 사용자 확인 중이며 이 커밋에는 포함하지 않는다.

## 2026-12-17 Document 후속 운영 연결

- 사용자 승인으로 #186 → #190 머지 완료. 운영 015~021 마이그레이션 Job 성공, 기존 checksum 유지.
- 내보내기/메일 SNS·구독 및 메일 큐/DLQ, 기존 Document/doc-export IAM 권한 보완 준비. 저장 Terraform plan 확인 후 적용한다. [ADR](adr/ADR-20261217-document-runtime.md).
- 신규 워커 활성화·운영 검증은 후속, SES sandbox 제한 및 AI Lab 호출자 인증 연결은 별도 확인한다.


## 2026-12-17 Identity 계정 관리 설정 복구 준비

- 관리자 계정 생성 503 원인은 `IDENTITY_IDEMPOTENCY_HMAC_KEY` 누락. 사용자 승인으로 Secrets Manager `papers/identity/auth`를 생성했고 값은 출력/저장하지 않았다.
- 기존 ExternalSecret에 참조 추가. 운영 반영·Identity 재시작·계정 생성 재검증은 main 반영 후 진행한다.
- [결정과 복구 절차](adr/ADR-20261217-identity-idempotency-secret.md).

## 2026-12-17 학습로그 상시 집계 활성화 (main 반영 대기)

- document-learning-aggregator replicas=1, CPU requests=50m 준비. 기존 75m 예약 여유 내 배치, 한도 500m/512Mi 유지.
- 운영 재집계 성공(02:39:58 UTC). d7/d30 모두 로그 2건·학습자 1명·영상 조회 1·퀴즈 0이며 원본 SQL과 일치, 공유 Zod 검증 통과.
- 전날 자정까지의 일배치 기준 유지. 오늘 수신한 검증 로그 2건은 내일 집계 대상이다.
- 프론트는 LEARNING_API_READY=false로 운영 API 미연결. 화면 표시 성공으로 보고하지 않으며 별도 연결 범위 확인 중.
- [상시 실행 결정](adr/ADR-20261217-learning-aggregator-watch.md).

## 2026-12-17 LMS API·이벤트 워커 운영 배포 검증 완료

- #164/#165/#166/#168 머지 및 foundation/data/cluster 적용 완료. LMS API·웹 프록시 200, DB TLS·마이그레이션 검증 완료.
- LMS publisher / Document receiver / Document publisher 모두 1개 기동. 이벤트 워커 CPU requests 50m, limits 500m; 노드 추가 없음.
- 검증 video_start·video_pause 2건 → LMS Outbox 4건 모두 첫 시도 발행 → 로그·상세 SQS 분리 → Document log 2행/detail 2행/Inbox 4건 처리 완료(2026-12-17 02:35:44 UTC).
- 두 원본 큐와 두 DLQ의 visible/in-flight 모두 0. 공개 웹 이벤트 재전송 200, 중복 원본 생성 없음.
- LMS API·LMS 웹·Document Argo 앱 Synced/Healthy. 이번 작업의 최종 수신 검증 완료.
- [검증 기록](runbook/lms-runtime-validation-20261217.md), [배포 결정](adr/ADR-20261217-lms-event-runtime.md).

## 2026-12-14 오목이 4B Deployment 준비

- 사용자 요청으로 `omoki/vllm-guard` Deployment·Service와 Gateway 가드·Planner 라우팅을 준비했다. Qwen3-4B-Instruct-2507-FP8 모델 revision·vLLM v0.35.0 이미지 digest 고정, 초기 replicas는 0이다.
- 가드·Planner만 자체 vLLM을 사용하며 답변 DeepSeek·임베딩 OpenAI는 유지한다. ABSA 8B·AI LAB 약 12B 배치와 GPU 공유는 별도 작업이다.
- [ADR 초안](adr/ADR-20261214-omoki-guard-4b.md), [기동·인계 안내](../../../infra/docs/omoki-guard-4b.md). EKS Stop의 신규 Deployment 종료는 별도 harness PR이 필요하며 기동 선행 조건으로 기록했다.
- 코드 검사·컨테이너 실행·AWS 적용·모델 다운로드·추론은 하지 않았다. 팀장 확인과 사람이 요청하는 검사를 거쳐야 한다.

**2026-12-10 KST 기준.** 제품 요구는 [기획서 v8](../../../docs/product/Papers_기획서_v8.md), 서비스·데이터 경계는 [SPEC](../../../docs/SPEC.md), 기존 구현의 차이는 [v8 전환 현황](../../../docs/product/v8-transition.md)을 따른다. 인프라 설계는 [v8 아키텍처](architecture-v8.md), 실행 순서는 이 문서와 [AWS 실행 기반 안내](../../../infra/docs/bootstrap-guide.md), 복구 수용 기준은 [기존 코드와 v8 복구 비교](eks-recovery-v8-gap.md)를 먼저 읽는다. 아래 상태는 원격 `main`의 `c4450c8`([PR #42](https://github.com/hwaryongsunjeong/Papers/pull/42)) 및 **5단계 진입 경로·Istio Ambient mTLS 실증 완료 결과**를 기준으로 한다. 설계 문서에 남은 수동 bootstrap·`develop` 설명보다 아래의 후속 결정을 따른다.

## 지금 재개할 곳

1. **5단계 마감 완료 (표준 네임스페이스, Istio Ambient `1.32.1` + `STRICT` mTLS, 무료 티어 CloudFront VPC Origin + `argocd.paperbird.cloud` HTTPS).** [5단계 실증 보고서](stage5-edge-istio-report.md)
   - **네임스페이스 & Istio Ambient ([PR #39](https://github.com/hwaryongsunjeong/Papers/pull/39), [#40](https://github.com/hwaryongsunjeong/Papers/pull/40))**: 업무·관측 5개 네임스페이스(`papers`, `lms`, `omoki`, `ailab`, `observability`)에 `istio.io/dataplane-mode: ambient` 적용, 제어 계층(`istio-system`, `external-secrets`) 분리. Gateway API `v1.6.1` + Istio Ambient `1.32.1` 멀티소스(`sources:` + Git `values/*.yaml`) 배포, 사설 NLB(`k8s-istiosys-papersga-c35347539d`) 자동 생성 및 `STRICT` mTLS(메시 간 200 vs 비메시 평문 차단) 실측 통과.
   - **외부 진입 경로 ([PR #40](https://github.com/hwaryongsunjeong/Papers/pull/40)~[#42](https://github.com/hwaryongsunjeong/Papers/pull/42))**: `paperbird.cloud` Route 53 Alias + `us-east-1` ACM 인증서 + 무료 티어 CloudFront(`E1K8AID3DXERX2`, `PriceClass_200`, `sni-only`) + 비공개 점검 S3 버킷(`papers-maintenance-973042980684`, OAC) 구성. `EKS Start`([run #48457441166](https://github.com/hwaryongsunjeong/Papers/actions/runs/48457441166))로 VPC Origin(`vo_40zM4VDNovvDUtuABSMFng`) → 사설 NLB → Istio Gateway → `argocd.paperbird.cloud` HTTPS(`{"Version":"v3.6.3"}`) 접속 및 인터넷→사설 NLB 직접 접근 차단 실측 통과.
2. **6단계 시작 조건 (다음 작업).** 영속 데이터(`data` root: RDS MySQL 단일 인스턴스, 업무 S3, SNS/SQS/DLQ), External Secrets Operator(SSM SecureString 연동), Qdrant(`gp3` PVC + `papers.io/velero-backup=required`), 관측성(Prometheus `gp3` PVC · Loki/Tempo S3 · Alloy · Grafana `grafana.paperbird.cloud`) 대계획을 사용자와 확정하고 착수한다.

## 1단계 구성과 검증 증거

| 항목 | 상태와 근거 |
|---|---|
| 환경 재구축 | 기존 `paperbird` AWS 환경, 사용자 네 명, 기존 state·백업을 삭제하기로 승인했고 정리했다. 이후 `papers` 네이밍으로 새로 생성했다. S3로 이관한 것은 이번에 생성한 새 사용자·저장소의 state다. 이관 뒤 리소스 내용이 일치했고 원격 plan은 두 root 모두 변경 없음이었다. lineage·serial은 원격에서 새 값이 됐다. 로컬 원본 보관본을 현재 state로 사용하지 않는다. |
| Terraform 초기 준비 | `bootstrap-storage`가 버전 관리·SSE-S3·공개 차단·TLS 강제를 적용한 state/plan 버킷(`ap-northeast-1` 유지, 리전 이전 대상 아님)을 관리한다. state는 만료시키지 않고 plan은 현재 버전 15일, 비최신 버전 1일 정책이다. `bootstrap-identity`가 운영자를, `bootstrap-cicd`가 CodeBuild·CodeConnections와 실행 역할을 소유한다. 각 root의 S3 key는 별개다. bootstrap은 담당자가 Terraform으로 실행한다. [root와 입력](../../../infra/docs/terraform-layout.md) |
| AWS 사용자 | `papers-user`를 제자리에서 `papers-user1`로 변경하고 `papers-user2`~`4`를 생성했다. 네 명 모두 기본 AWS `ReadOnlyAccess`, 액세스 키 없이 콘솔 로그인 방식이다. 초기 비밀번호는 사용자가 직접 설정하기로 했다. 설정 완료 여부는 확인하지 않았다. AWS 운영자 계정은 Papers 서비스 계정과 별개다. |
| EKS 역할 | 네 명은 조회 역할을 통해 클러스터 범위의 모든 리소스와 Secret을 읽도록 합의했다. `papers-user1`만 EKS 전체 관리자 역할로 전환할 수 있으며 AWS 계정 전체 관리자 권한과 MFA 조건은 부여하지 않는다. 역할은 같은 계정의 사용자 ARN을 직접 신뢰한다. [PR #10](https://github.com/hwaryongsunjeong/Papers/pull/10)으로 중복 사용자 `AssumeRole` 정책을 제거했다. 역할과 Access Entry, Argo CD RBAC의 실제 동작은 EKS 구성 후 확인한다. |
| CodeBuild | `us-east-1`에는 GitHub Actions 러너용 CodeBuild 프로젝트 `papers-gha-runner`(서비스 역할 `papers-codebuild-gha-runner`)만 있다. Terraform 실행은 GitHub OIDC 역할 `papers-gha-tf-plan`·`papers-gha-tf-apply`·`papers-gha-tf-destroy`·`papers-gha-bootstrap`이 맡는다. 과거 `papers-terraform-{plan,apply,destroy}` 프로젝트와 역할은 이 구성으로 대체됐다. `papers-github-source`는 승인 후 `AVAILABLE`을 확인했다. [PR #12](https://github.com/hwaryongsunjeong/Papers/pull/12)에서 프로젝트별 자체 완결형 buildspec 3개(`buildspec-{plan,apply,destroy}.yml`)와 프로젝트별 환경변수로 분리하고 Terraform `1.17.3`으로 통일했으며, 중복 S3 진단 로그 업로드를 제거하고 CloudWatch Logs로 일원화했다. [실행기와 수동 재현 절차](../../../infra/operations/codebuild/README.md) |
| 저장 plan 실증 | 1차(`8dcad21`, `terraform_data`): plan `7887d045-ce1d-4016-9757-3ce7e9b03b34` → apply `26d5795d-fb86-44c2-b9c4-c45210a5578b` → 재plan `14c8b5c4-d50c-4f31-8707-00bc9d4553a1`(변경 없음) 성공. 2차(`4da8603`, 실제 AWS SSM 파라미터 `/papers/execution-check/verification`): plan `4c92ba71-30e3-43ac-acd7-01a3b9b459f3` → apply `caa6bbdf-9866-4944-87bf-2a31100c51a0` → 재plan `5e159e22-cca4-43d8-b76f-46425258346a`(변경 없음) 성공. 검증 완료 후 시험 SSM 파라미터와 `execution-check` 코드를 정리했다. |
| ECR·OIDC | 프로젝트 공통 자원이므로 `foundation` 소유를 유지한다. `papers/web`은 불변 SHA 태그를 사용하며 GitHub 역할(`papers-github-web-ecr`)은 저장소 ID `1486700509`의 `main` subject만 허용한다. `-target=aws_iam_role.github_web_ecr` 적용 후 `papers_web.yaml` [run #48021494038](https://github.com/hwaryongsunjeong/Papers/actions/runs/48021494038)에서 ARM64 이미지 게시 및 digest(`sha256:d43b68a067170701209d7a3664a2d8d79f0e69c0b971f02bc40d3663c4357b2e`) 일치를 검증했다. |
| GitHub·GitOps | [#5](https://github.com/hwaryongsunjeong/Papers/pull/5) 웹 게시 `main` 전환, [#6](https://github.com/hwaryongsunjeong/Papers/pull/6) Terraform·CodeBuild 기반, [#7](https://github.com/hwaryongsunjeong/Papers/pull/7) 웹 README 형식 수정, [#9](https://github.com/hwaryongsunjeong/Papers/pull/9) 실행 현황, [#10](https://github.com/hwaryongsunjeong/Papers/pull/10) OIDC·EKS 신뢰 수정, [#11](https://github.com/hwaryongsunjeong/Papers/pull/11) 인수인계, [#12](https://github.com/hwaryongsunjeong/Papers/pull/12) buildspec 3분할·Terraform `1.17.3`·`papers_web.yaml`·SSM 검증이 `main`에 반영됐다. Argo CD 선언도 `main` 기준이나 실제 클러스터 동기화와 digest 배포는 검증 전이다. |

## 확정된 인프라 결정

- AWS N. Virginia(`us-east-1`)에서 Terraform으로 리소스를 정의한다. CodeBuild로 검토한 저장 plan을 적용하고 GitHub Actions는 ECR에 게시하며 Argo CD는 `main`에 기록된 digest와 선언을 동기화한다. `bootstrap`은 Terraform 실행 기반, `foundation`은 ECR·VPC·공통 IAM·복구 자원 등 프로젝트 기반이다. `cluster`는 EKS, `platform`은 초기 Helm 릴리스와 Argo CD root, `data`는 영속 업무 데이터의 목표 경계다. 비민감 root 간 전달은 SSM을 사용한다. 기존 선언은 가독성과 유지보수 기준에 맞춰 다시 작성할 수 있으며, 실제 정상 동작에 필요 없는 코드는 제거할 수 있다. 새 리소스를 소유하는 state는 계속 유지한다.
- 외부 경로는 CloudFront VPC origin → 사설 NLB → Istio Ingress Gateway다. Argo CD와 Grafana도 공개 HTTPS 경로에 두고 각 제품의 아이디·비밀번호로 접근을 제한한다. 서비스 간 통신은 Istio Ambient mTLS를 사용한다. 사용자 인증 정보 전달과 세부 인가 정책은 풀스택·보안·인프라가 설계한다.
- 네임스페이스는 `argocd`, `velero`, `kube-system`, `papers`, `lms`, `omoki`, `ailab`, `observability`, `istio-system`, `external-secrets`다. Prometheus·Loki·Alloy·OpenTelemetry·Grafana를 사용하고 트레이스 저장소는 Tempo다. 메트릭은 단일 Prometheus와 gp3 PVC가 초기 검증안이다. Mimir 도입은 확정되지 않았다. Loki와 Tempo는 S3에 보존하고 종료 전에 로컬 WAL과 수집 중인 데이터가 반영되는지 검증한다.
- 클러스터 종료 시 CloudFront 점검 오류 페이지를 제공한다. RDS·업무 S3·backup/state·실행 기반을 보존한다. 계획 종료에만 Velero로 지정 PVC를 백업하며 정기 자동 백업은 제외한다. Qdrant와 Prometheus를 우선 대상으로 하고, 신규 PVC는 재구축 가능성과 허용 복구 시간을 기준으로 추가한다. 보관 설계는 7일이다. 백업과 스냅샷을 검증한 뒤 platform → cluster 순으로 내리고, cluster → platform 순으로 재생성한다. 빈 PVC는 최초 설치에만 허용한다. 복구에 필요한 백업이 없거나 만료됐거나 조회에 실패하면 중단한다. 지정 복원점 이후의 문서 변경을 원본에서 재처리하고, 사설 NLB 연결·검색과 권한·종료 전 메트릭을 확인한다. 첫 격리 복구 실측 뒤 RTO를 정한다.
- Karpenter로 GPU Spot을 관리하고, KEDA는 필요할 때 쓴다. 버지니아 GPU Spot 8 vCPU 쿼터를 `g6.xlarge`(4 vCPU, L4 24 GiB) 2대로 배분한다. **Node 1**은 `ailab`(및 바둑이)용 vLLM(Qwen 9B-FP8), **Node 2**는 **LLM 가드레일·플래너**와 **대시보드 문서/보고서 생성**을 동시 서빙하는 단일 vLLM(Qwen 9B-FP8, `--enable-prefix-caching`, `--enable-chunked-prefill`)으로 운영하며, CPU 노드의 경량 **LLM 게이트웨이(예: LiteLLM Proxy)**가 가상 모델명(`papers-guardrail-planner`, `papers-report-generator`)별로 정책·메트릭·로그를 분리한다. `ailab`과 가드레일·플래너는 반드시 GPU Spot에서 서빙한다. 임베딩은 OpenAI Embeddings API를 사용한다. 이미지 처리 필요 여부는 미정이다.

## 서비스·제품 합의

- 교육 회사 사내 협업 시스템이다. 목표 MSA는 `apps/papers_web`, `lms_web`, `lms_api`, `document`, `identity`, `omoki`, `ailab` 단위다. 기존 웹은 모두 Papers 웹이며 학습 로그 대시보드와 보고서도 여기서 제공한다. LMS 웹은 새로 구현하는 별도 학습자 화면이다. `docs/`는 공통 문서, `infra/`는 Terraform·Kubernetes 코드, `tracks/{ai,fullstack,infra,security}`는 팀 문서와 정책이다. 트랙에 런타임 코드를 넣지 않는다. ABSA·`tracks/ml`·Kubeflow·KServe는 제외한다. [디렉터리 명세](../../../setting.md)
- 서비스팀·LAB팀 두 부서로 시작한다. 제품의 대표·관리자는 한 명으로 계정을 만들고 승인된 전체 문서를 조회한다. 대표·관리자의 문서 작성·승인 권한은 없다. 팀장과 팀원은 자기 부서의 승인·미승인 문서를 조회·생성한다. 팀장은 팀원 문서와 자기 문서를 승인·반려한다. 정형 문서는 생성 즉시 승인한다.
- Identity가 인증과 사용자·팀·역할을 소유한다. 인증된 요청과 연결된 사용자 ID를 Document에 전달하고, Document가 Identity API에서 현재 사용자·팀·역할을 확인해 인가한다. 확인 실패 시 접근을 차단한다. Document는 일반 문서, LMS 로그 기반 대시보드·AI 문서, AI Lab 결과 보고서의 생성·조회·승인·내보내기를 맡는다. 비공개 S3 산출물을 권한 확인 후 presigned URL로 재사용하는 경로와 매번 다시 내보내는 경로를 같은 조건에서 비교한다.
- RDS MySQL 한 인스턴스에서 백엔드별 스키마와 DB 계정을 분리한다. 원본 학습 로그는 `lms_api`가 소유하고 Document가 집계·문서용 사본을 관리한다. 타 서비스 DB 직접 접근 대신 API와 Outbox → SNS → 소비자별 SQS를 사용한다. 생산 서비스에서 업무 데이터와 Outbox를 함께 커밋하고 실패는 DLQ를 사용한다. 스키마·이벤트 계약과 재처리 세부는 풀스택이 정한다. [계약 문서](../../../contracts/README.md)
- 학부모 문서는 저장한 뒤 Papers 웹에서 요청하고 Document가 수동·예약 SES 전송과 이력을 맡는다. 발송 직전에 LMS의 현재 동의를 확인한다. 미동의는 사용자에게 알리고, 일시 오류는 제한 재시도 후 실패를 알린다. Route 53과 SES를 사용하며 Cognito는 제외한다.
- 오목이는 문서 생성·변경 이벤트를 받아 외부 임베딩으로 Qdrant 인덱스를 갱신한다. 승인 여부와 관계없이 색인하고 질문자의 조회 권한을 검색 결과·LLM 입력·답변 근거에 적용한다. 미승인 문서는 해당 부서만 접근한다. 보안 담당이 권한 검사와 입력·출력 필터링, 외부 API 전달 범위를 설계한다.
- 바둑이는 LMS 학생 챗봇 페르소나다. AI Lab이 준비된 CSV와 사용자 업로드 CSV를 지원하고 한 GPU에서 A→B→C를 순차 평가한다. 모델별 동일한 초당 N건 설정과 맥락 유지 옵션을 적용한다. 유지 모드는 여러 대화를 분리해 대화별 이력을 누적하고, 비유지 모드는 요청을 독립 처리한다. 모델 교체는 YAML 설정과 vLLM Deployment를 기본안으로 하며 이전 Pod 종료와 GPU 반환 후 다음 모델의 준비·워밍업을 확인한다. 실험 결과는 AI Lab이 소유하고 보고서는 Document가 만든다. 담당자가 바둑이 적용 모델을 수동 선정하며 배포 전환과 평가 세부는 AI 담당이 설계한다.

## 후속 단계와 작업 규칙

1. ~~기초 CI/CD와 실행 기반을 마감한다.~~ *(완료 — PR #12 및 1단계 검증 통과)*
2. ~~격리된 최소 복구 시험 환경을 만든다.~~ *(완료 — PR #15~#26, GHA+CodeBuild 러너, EKS 1.36, Argo CD, RBAC, `gp3` PVC Velero 백업·복구 실증 통과)*
3. ~~지정 백업·복구점·최초 설치 분기·점검 페이지·NLB 정리·동시 실행 방지를 구현한다.~~ *(완료 — PR #28~#37, GHA Reusable Workflow + NAT 수명 이동 + S3 Gateway Endpoint)*
4. ~~격리 종료·복구를 시험해 PVC 복원, 과거 메트릭, 외부 경로, 인덱스 검색과 권한, 단계별 소요 시간을 확인한다.~~ *(합성 PVC 전체 종료·복구 사이클 및 안전장치 실증 완료 — RTO 18m50s, Qdrant·Prometheus·CloudFront 실물 복구는 5~6단계 구축 후 재측정)*
5. ~~진입 경로, 서비스 보안과 네임스페이스를 구성한다.~~ *(완료 — PR #39~#42, Istio Ambient 1.32.1 `STRICT` mTLS + 무료 티어 CloudFront VPC Origin + `argocd.paperbird.cloud` HTTPS 실증 통과)*
6. ~~영속 데이터, 메시징, ESO와 Qdrant를 구성한다.~~ *(완료 — PR #46~#48, `data` root RDS MySQL·서비스별 S3·SNS/SQS/DLQ·SES DKIM + ESO Pod Identity + Qdrant `gp3` PVC 실환경 검증 통과, [6단계 보고서](stage6-data-eso-qdrant-report.md))*
7. ~~핵심 서비스(AI 서빙 제외 웹·백엔드)를 먼저 배포·연동한다.~~ *(1차 완료 — PR #51~#53, `papers_web` GitOps 배포·`main` 자동 태그 갱신·`https://paperbird.cloud` HTTPS 실증, 타 서비스는 앱 구현 시 동일 패턴 편입)*
8. ~~관측성 스택(Prometheus·Loki·Tempo·Alloy·Grafana)과 AI 서빙·실험(GPU Spot)을 연동한다.~~ *(완료 — PR #54~#60, Prometheus·Alertmanager·Grafana·Loki·Tempo·Alloy + Karpenter `1.15.4`·GPU Operator `v26.7.3`·LLM Gateway ESO 연동 + Qdrant·Prometheus 실물 PVC 복구 실증, [7~8단계 보고서](stage7-8-services-observability-ai-report.md))*
9. ~~장애·복구 및 비용을 종합 검증하고 운영 문서를 인계한다.~~ *(완료 — `eks-stop` Karpenter `NodeClaim` 안전 정리 보강, `llm-gateway` 경량 옵션·`ServiceMonitor` 추가, [운영 인계서 & Runbook](runbook/operations-handover.md) 작성)*

각 대계획은 시작 전에 세부 작업을 설명하고 사용자 승인을 받는다. 단계가 끝나면 담당자가 수동 재현할 수 있도록 코드 관계와 선행 설정을 문서에 남긴다. 최신 `main`에서 작업 브랜치를 만들고 PR로 반영한다. 에이전트는 `main`에 직접 푸시하거나 병합하지 않는다. `.github/**` 변경은 하네스 PR로 분리한다. 검사·리뷰는 저장소가 정한 사용자 호출 절차를 따른다. 업무 승인이나 콘솔 접근 등 사람이 처리할 조건이 생기면 그 이유와 다음 조치를 함께 기록한다. [공통 하네스](../../../CLAUDE.md) · [작업 경계](../../../docs/BOUNDARIES.md)

## OUTDATED — 이전 작업 기록

이 아래의 모든 항목은 이전 환경의 이력이다. 아래에 적힌 이슈, 브랜치, 수동 설정과 검증 결과는 현재 작업 지시나 새 환경의 증거로 사용하지 않는다.

- 2026-12-07 [기획서 v7](../../../docs/product/Papers_기획서_v7.md) 채택: 배포 단위에 미니 LMS(`apps/lms`)가 추가되고 ABSA는 보류된다. 아키텍처 v0.1의 Steam·ABSA 내용은 서비스 목록 재확정 때 갱신한다. 문서만 수정했고 Terraform·AWS 변경은 없다. [v7 전환 현황](../../../docs/product/v7-transition.md)

- EKS 작업 브랜치에 foundation의 IAM·Velero 버킷·종료/재기동 Step Functions, cluster의 EKS·CPU 노드·관리형 애드온, platform의 Helm release·root Application과 복원 Job을 준비했다. 세 Terraform root의 구문 검증과 백업·복원·상태 기계 모의 검사를 통과했다. AWS 권한·CodeBuild 설정, 실제 plan·apply와 백업·복구 전체 경로는 미검증이므로 관련 이슈는 열린 상태다. 기존 IAM 사용자 네 명은 `eks_developer_user_names` 입력으로 지정한다.

- [인프라 저장소 목표 구조](../../../infra/README.md)와 영역별 역할 문서화 (#32)
- [RAG 인덱서](../../../apps/omoki/README.md)의 담당 경로를 MSA 규칙에 명시했다.
- [AWS·EKS, Terraform, GitOps, CI/CD 작업 계획](./platform-plan.md)을 정리했다. Terraform 실행은 CodeBuild, 이미지 빌드·게시는 배포 단위별 GitHub Actions, EKS 배포는 Argo CD를 기준으로 계획한다.
- [AWS 환경과 담당 범위](./aws-environment.md)에 #38의 수용 기준에 따른 환경·담당·작업 범위와 후속 확인 조건을 정리했다. 현재 존재하는 환경은 `prod` 하나이며 기존 VPC·외부망 연동은 후속 확인 사항이다. 문서는 PR 리뷰 중이다.
- [인프라 변경 경로와 리뷰](./change-review.md)에 #39의 `develop` 보호 설정과 Code Owner 적용 범위, 후속 검증 지점을 기록했다. 문서는 PR 리뷰 중이다.
- [서비스별 CI 입력과 권한](../../../infra/docs/service-ci.md)에 #40의 배포 단위와 미준비 입력을 조사했다. `develop`에 웹 코드와 검사 스크립트가 추가됐으나 Dockerfile·ECR 대상은 아직 없고, GitHub Actions OIDC 공급자와 도쿄 ECR 저장소는 확인 시 0개였다. 서비스별 권한과 이미지 게시 검증은 남아 있다.
- [AWS 비용과 서비스 쿼터](./aws-cost-quotas.md)에 #41의 산정 가정, 상시·종료/복구 운영 비교와 도쿄·서울 GPU Spot 가격 이력 예시를 정리했다. 도쿄 일반 On-Demand 적용 쿼터는 5 vCPU이며, GPU 후속 계획은 G/VT Spot 8 vCPU 확보를 가정한다. 나머지 쿼터·사용량 확인과 총액 산정은 미완료다.
- [플랫폼 버전과 용량 검토](./platform-versions.md)에 #42의 EKS 1.36 기준 조합, CPU 후보와 Pod/IP 용량 산식·재측정 기준을 정리했다. PR 리뷰 중이며 실제 배포 및 용량 실측은 후속 구축 작업에서 검증한다.
- #44에서 환경·변경·자원 소유권을 검토했다. 현재 합의는 [v8 아키텍처](architecture-v8.md#적용-기반과-소유권)에 정리했다. 인프라 담당 사용자가 팀장 승인 완료를 확인했으며 PR 리뷰 중이다. #41의 상세 비용·쿼터는 열린 상태로 추적한다.
- 인프라 담당자의 승인에 따라 CodeBuild Terraform 실행 기반과 실행 역할은 수동 관리하며 foundation Terraform 소유에서 제외한다. 생성·변경 기록과 복구 절차는 #48에서 마련한다.
- [Terraform root와 대상 입력](../../../infra/docs/terraform-layout.md)에 #45의 `foundation`·`cluster` root, 버전 및 계정·리전·환경 검증을 정리했다. `data` root는 후속 범위다. state용 S3 버킷은 인프라 담당자가 수동 생성했다.
- [Terraform 원격 state](../../../infra/docs/terraform-state.md)에 #46의 S3 backend와 버킷·접근·잠금 검증 결과를 정리했다. 두 root의 원격 초기화와 plan, 격리된 state의 동시 잠금 및 역할 접근·버킷 삭제 거부 검증을 마쳤다.
- #46은 원격 state 수용 기준을 충족해 완료 처리했다. CodeBuild plan·apply 역할의 state·버킷 삭제 명시적 거부를 IAM 시뮬레이션으로 확인했고, 사용자 승인에 따라 state 버킷은 루트와 두 CodeBuild 역할만 허용한다. 두 역할의 정상 접근과 S3 읽기 권한이 있는 미승인 역할의 접근 거부를 실제로 검증했다. apply 역할의 인프라 변경 권한과 적용 절차는 #49의 범위다.
- #48은 [CodeBuild Terraform 실행 기반](../../../infra/docs/codebuild-console.md)의 수용 기준 검증 후 완료했다. PR #93 병합 후 `develop` SHA로 실제 `foundation`·`cluster` plan을 실행해 암호화·해시와 생성·수정·삭제 대상 0개를 확인했다. 시험용 EC2에 한해 일시적으로 권한을 부여하고 담당자가 시작한 CodeBuild apply의 생성·종료를 검증했으며 시험 권한은 제거했다. #49의 저장 plan 운영 전환 후 검증을 진행 중이다. VPC·private EKS 경로는 K1/K2/K4에서 검증한다.
- 인프라 담당자는 `develop`의 동일 커밋으로 저장 plan을 확인하고 CodeBuild apply를 수동 실행하기로 했다. plan은 별도 버킷에서 루트와 apply 역할만 읽고 진단은 루트만 읽는다. 저장 plan의 일회성 무변경 apply를 검증했고 #49에서 CodeBuild 기본 설정을 새 경로로 전환했다. 기존 IAM 사용자 권한은 변경하지 않았다.
- [인프라 교훈](./lessons/)에 회사·워크스페이스 경계, 아키텍처 대조, 승인·가정 기록과 이슈 완료 판정의 교훈을 정리했다.
- Terraform root와 원격 state backend가 준비됐다. foundation에서 시험용 EC2의 생성·종료 apply를 확인하고 자원 및 임시 권한을 정리했다. 시험 코드는 별도 정리 PR에서 제거한다. 애플리케이션용 AWS 자원 선언, Argo CD 설정과 서비스별 CI 워크플로우 및 성능 실측은 진행 전이다.

### 당시의 다음 작업

1. #38 문서를 PR에서 리뷰하고 후속 확인 사항을 추적한다. 현재 환경이 하나라는 사실을 영구 단일 환경 정책으로 취급하지 않는다.
2. 비용·쿼터 확인(#41)을 이어간다. #42의 버전 선택과 재측정 기준을 PR에서 리뷰하고, 서비스 CI와 GitOps 자동 동기화 전에 #39에서 기록한 보호 경로를 다시 검증한다. 실제 작업은 해당 이슈 범위와 하네스의 승인 절차를 따른다.
3. 계정·비용·호환 버전·권한과 위험 변경의 승인 등 선행 조건을 충족한 뒤 원격 state·CodeBuild, VPC·EKS·Argo CD 및 첫 배포·롤백 검증을 순서대로 진행한다.

Document 스냅샷 이벤트와 Qdrant 적재 필드의 교차 트랙 협의는 후속 RAG 인덱서 작업에서 진행한다.

### 당시의 아키텍처 참고 및 후속 기록

- [v8 인프라 아키텍처](architecture-v8.md) · [SPEC](../../../docs/SPEC.md) · [작업 계획](platform-plan.md)

- Terraform 구조와 변경관리 정리 후 GitHub Actions 검사 및 이미지 게시 경로를 진행한다. `.github/**`는 별도 harness 이슈와 팀장 리뷰를 따른다.
- CodeBuild buildspec을 `infra/operations/codebuild/buildspec.yml`로 이동하고 PR #106 병합 후 두 프로젝트의 buildspec 경로·plan 버킷을 전환했다. 기본 설정으로 두 root plan이 성공했으며 cluster는 output 추가가 남았다.
- #47에서 격리된 합성 state의 이전 S3 버전을 복원하고 시험 버전을 정리했다. 별도 격리 key에서 복원 state의 CodeBuild Terraform 초기화·읽기도 검증했다. 비민감 값 전달에는 인프라 담당자가 Parameter Store 방식을 선택했다. 파라미터·권한 구현과 운영 state·실자원 복구는 미검증이다.
- 담당자 결정에 따라 현재 IAM 사용자 네 명의 CodeBuild plan·apply 로그 읽기를 허용했다. 향후 추가 사용자는 별도 제한한다. 운영 buildspec의 plan 결과 본문 출력을 확인했다. 기존 두 버킷의 plans/ 객체 버전은 모두 삭제했다.
- CodeBuild apply 시험용 EC2의 생성·종료를 확인했으며 자원·state·임시 IAM 권한을 정리했다. 시험 전용 Terraform 선언을 제거한다. 실행 상세는 #49와 인프라 콘솔 문서 PR을 따른다.
- plan 버킷에 plan 역할의 조건부 쓰기를 강제해 같은 tfplan key 덮어쓰기를 막았다. CodeBuild 두 역할은 새 state 경로의 읽기·쓰기/잠금을 허용하고 state 삭제를 거부하며 이전 `prod/` state 쓰기는 허용하지 않음을 IAM 시뮬레이션으로 확인했다.

- PR #109 병합 후 두 CodeBuild 프로젝트를 저장소 buildspec으로 전환했다. 병합 SHA `d40ee46`으로 두 root plan이 성공했고 담당자가 foundation 저장 plan을 수동 apply해 새 `foundation/terraform.tfstate` 생성을 확인했다. 실제 AWS 리소스 변경은 없었다. 두 프로젝트의 `TF_ROOT` 기본값은 담당자 요청으로 `example`이다. 담당자가 같은 plan을 다시 실행하자 `Saved plan is stale`로 거부됐고 state 버전이 변하지 않았다. 문서 리뷰는 #49에서 남았다.
- #47: root 간 비민감 output은 Parameter Store로 전달하기로 했으며 실제 파라미터와 권한은 자원 구현 시 검증한다. state·plan 버킷은 각각 수동 생성했다. 기존 임시 state·잠금의 72개 버전과 삭제 마커는 담당자 요청으로 영구 삭제했다.
- #40: 풀스택이 사용하는 Node.js `26.13.1`과 pnpm `10.33.2`로 격리 checkout의 웹 format·lint·typecheck·test·build를 모두 확인했다. GitHub Actions 적용은 별도 하네스 이슈 #43의 선행 조건과 팀장 리뷰를 따른다. 웹 Dockerfile·ECR 대상과 나머지 서비스 입력은 후속 준비 사항이다.
- #53: 담당자는 웹 ECR 이름 `papers/web`, 이미지 자동 삭제 없음, CI/CD 완료 후 보안 스캔 검토를 결정했다. foundation Terraform 선언을 준비했으며 AWS 적용과 게시 권한 검증은 아직 남았다. 웹 이미지는 ARM을 목표로 한다.
- #57: 담당자 승인으로 #52의 클러스터 IAM보다 웹 GitHub OIDC 역할을 먼저 진행한다. `develop` subject, 웹 ECR 게시 권한 및 ECR URL·역할 ARN output을 준비했다. 적용과 GitHub 토큰·게시 거부 검증은 아직 남았다.
- 웹 CI/CD: 담당자 요청에 따라 workflow와 인프라 Dockerfile을 함께 준비했다. Node 26.13.1 멀티스테이지 빌드와 develop에 웹 변경이 반영될 때의 검사·ARM ECR 게시를 구성한다. PR에서는 실행하지 않는다. GitHub Actions 실제 실행과 ECR 게시·OIDC 접근 거부 검증은 PR에서 확인해야 한다.
- 웹 이미지 게시 run `46881331769`는 OIDC subject가 GitHub의 immutable 형식과 달라 역할 획득 단계에서 실패했다. 대상 저장소·develop 범위는 유지하면서 subject에 owner·repository ID를 반영하는 수정과 재검증이 필요하다.
- #51: 담당자가 VPC `10.0.0.0/16`, `us-east-1`의 1a·1b·1c(이전 전 도쿄는 1a·1c·1d), AZ별 private `/20`·public/DB `/24`, 1c NAT 1개를 결정했다. 네트워크와 Parameter Store 전달 코드를 준비하고 있으며 실제 plan·apply와 클러스터 root 읽기는 미검증이다.
- #51/#47: 첫 네트워크 apply는 EIP·SSM 조회 권한 누락으로 부분 실패했다. 실제 자원과 state를 대조하고 담당자 승인으로 tainted 표시를 복구한 뒤 NAT·라우팅을 수동 apply했다. 1c NAT와 route table, 네트워크 파라미터 및 cluster plan 성공을 확인했다. 실제 노드 통신은 후속 검증이다.
- CodeBuild plan·apply 프로젝트에서 사용하지 않는 `TF_VAR_example`을 제거했다. 네트워크 보안 그룹은 EKS 구성에 맞춰 결정할 필요가 있다.
- EKS·GitOps의 논의 중 결정과 미결정 항목을 [인프라 교훈](./lessons/2026-12-03-infra-eks-gitops-design-decisions.md)에 기록했다. 전체 계획 확정 및 EKS Terraform 구현은 아직 진행 전이다.

## 2026-12-17 Chromium 운영 예외

사용자 명시 승인으로 PDF·메일 워커 컨테이너만 seccomp Unconfined로 설정한다. 다른 보안 설정과 Chromium sandbox는 유지한다. 실제 Outbox→SNS→SQS→CSV→S3 다운로드 501 bytes를 확인했다. PDF 확인 후 export 요청을 활성화할 예정이다.

## 2026-12-17 내보내기 운영 활성화

#193 적용 후 실제 Outbox→SNS→SQS→워커→S3 서명 다운로드에서 CSV 501 bytes와 PDF 106,085 bytes(PDF 헤더 포함)를 확인했다. 내보내기 요청을 활성화한다. 메일 요청은 SES sandbox로 false를 유지한다. 신규 노드·GPU 증설 없이 배포했다.

## 2026-12-17 Qwen 보고서 운영 설정

#196 사용자 머지 승인 및 운영 배포 요청에 따라 Document API 전용 Gateway Secret 참조, 기존 document-report 모델 라우팅, 초안 PUT 경로의 명시적 timeout을 준비했다. 기존 공유 Gateway 자격을 ESO로 전달하며 GPU·노드·다른 호출자는 변경하지 않는다. [ADR](adr/ADR-20261217-qwen-document-runtime.md).
