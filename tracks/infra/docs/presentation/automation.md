# Papers 인프라 자동화와 운영 정보 공유 보고서

작성 기준은 2026년 12월 23일의 저장소 구현, AWS 실운영 상태 조회, 그리고 실제 운영·검증 기록이다. 이 보고서는 반복 인프라 작업을 어떤 절차로 자동화했고, 실행 결과와 장애·비용 정보를 팀이 어떻게 실시간으로 공유받도록 구축했는지 설명한다.

## 1. 자동화가 필요했던 운영 환경

Papers는 문서 협업, 학습 데이터 처리, 검색과 AI 실험을 함께 제공한다. 단순 웹 서버와 달리 Kubernetes 애플리케이션, 데이터베이스, 메시지 큐, GPU 모델, 영속 볼륨과 외부 진입점이 서로 의존한다. 클러스터가 생성됐다는 사실만으로 서비스가 열리지 않으며, 이전 볼륨 복원, 앱 배포, 내부 NLB 생성과 CloudFront VPC Origin 연결까지 순서대로 완료돼야 사용자가 접속할 수 있다.

개발 비용을 줄이기 위해 EKS 컴퓨팅 계층을 매일 종료하고 다음 날 다시 생성하는 시간제 운영 방식을 채택했다. 이 과정을 수동 명령으로 수행하면 백업 이전 삭제, 복구 중 트래픽 조기 연결, 이전 NLB를 참조하는 CloudFront 오류 같은 사고가 발생하기 쉽다. 따라서 전체 작업 순서와 검증 조건을 GitHub Actions 워크플로로 코드화하고, 실행 결과·장애·비용 정보를 팀이 별도 콘솔 없이 즉시 파악할 수 있도록 Discord와 Grafana에 연결했다.

## 2. 클러스터 기동과 복구를 자동화한 절차

[EKS Start 워크플로](../../../../.github/workflows/eks-start.yaml)는 기동 모드와 복구 지점을 검증한 다음 Terraform 계획·적용, 데이터 복원, 앱 기동, 외부 트래픽 연결까지를 하나의 파이프라인으로 실행한다.

| 단계 | 수행 내용과 이유 |
|---|---|
| 1. 사전 검증 | 실행 조건, 복구 모드(`restore`/`fresh`), 사용할 Velero 백업 존재 여부를 확인하고 시작 시각을 기록한다. |
| 2~3. Cluster Plan·Apply | EKS 컨트롤 플레인, 노드 그룹, 애드온, NAT Gateway를 Terraform으로 생성한다. |
| 4~5. Platform Plan·Apply | Argo CD, AWS Load Balancer Controller, Velero 등 클러스터 운영 도구를 준비한다. |
| 6a. Velero 복구·Argo CD 기동 | 영속 볼륨(Qdrant, Prometheus, Grafana)을 복원하고 애플리케이션을 동기화한다. 빈 볼륨 기동을 방지한다. |
| 6b. VPC Origin 사전 준비 (병렬) | 5단계 직후 `6a`와 병렬 실행된다. 내부 NLB가 `active`가 되자마자 CloudFront VPC Origin을 생성하고 `Deployed`까지 대기한다. |
| 7. CloudFront 트래픽 전환 | `6a`와 `6b`가 모두 성공한 뒤에만 서비스 경로를 연결해 미완성 앱 노출을 원천 차단한다. |
| 8. Discord 결과 통지 | 단계별 결과, 전체 소요 시간, 4개 서비스 URL, GitHub Actions 실행 링크를 Discord로 전송한다. |

AWS EventBridge Scheduler 조회 결과 `papers-eks-start-schedule`이 **`ENABLED`** 상태로 등록돼 있으며(`Asia/Seoul` 기준 오전 08:30 자동 트리거), 평일 업무 시작 전에 별도 수동 개입 없이 클러스터가 자동 기동된다.

### 기동 시간(RTO) 병목 개선 실증

[복구 시간 보고서](../dr-rto-rpo-report.md)의 GitHub Actions 초 단위 로그 분석에서 기존 직렬 구조의 핵심 병목을 발견했다. 기존에는 `6. Velero/Argo CD 기동`(평균 11분 28초)이 완전히 끝난 뒤에야 `7. CloudFront VPC Origin 연결`(평균 10분 35초)을 시작해 두 구간에서만 **22분 03초**가 직렬로 누적됐다. 그러나 내부 NLB는 앱 동기화 초반(`sync-wave: -12`)에 이미 생성되므로 VPC Origin 생성 대기(~10분 30초)를 앱 복구와 겹칠 수 있었다.

이에 `prepare-vpc-origin(6b)`을 분리해 `restore-and-start(6a)`와 병렬화하고, 최종 `connect-edge(7)`는 두 작업이 모두 성공한 뒤 배포 전환만 수행하도록 개선했다. 개선 후 12월 21일 08:30 KST 자동 기동 실측(`#50695056959`)에서 병렬 구간(`6a` 10분 51초 / `6b` 15분 12초)과 트래픽 전환(9초)을 합쳐 **해당 구간이 22분 03초에서 15분 28초로 6분 35초(-29.9%) 단축**됐고, 전체 클러스터 재구축 RTO도 **39분 33초에서 33분 15초로 6분 18초(-15.9%) 줄었다.** 복구 직후 4개 HTTPS 도메인 정상 응답, Grafana 대시보드, Prometheus 15~20시간 전 시계열 보존, Velero PVC 복구(`Completed`)까지 교차 검증했다.

## 3. 종료와 백업을 자동화한 절차

[EKS Stop 워크플로](../../../../.github/workflows/eks-stop.yaml)는 실수 방지를 위해 수동 실행 시 `confirm_stop` 입력값으로 `stop`을 요구한다. 기동과 종료는 동일한 동시 실행 그룹(`papers-eks-lifecycle`, `cancel-in-progress: false`)을 사용해 수명주기 작업이 절대 겹치지 않도록 직렬화했다.

종료는 다음 순서로 진행된다.
1. CloudFront를 점검 페이지 경로(`s3://papers-maintenance-973042980684/maintenance/index.html`, HTTP 503 안내)로 전환하고 VPC Origin 연결을 해제한다.
2. Argo CD 자동 동기화를 중지해 정리 중인 리소스가 재생성되지 않게 막고, Gateway·NLB·GPU 노드를 정리한다.
3. `papers.io/velero-backup=required` 라벨 기준으로 필수 PVC를 확인해 Velero 백업을 실행하고, Kubernetes 백업 완료 상태와 AWS EBS 스냅샷 생성 완료를 교차 검증한다.
4. 백업 검증이 통과한 뒤에만 `platform`과 `cluster`를 Terraform destroy로 제거하고, 분리된 원본 EBS 볼륨을 정리한다.

종료 실행 이력과 단계별 결과는 GitHub Actions(`EKS Stop`)에서 확인하며, 12월 11일 `ec2:DeleteTags` 권한 누락 장애 이후 destroy IAM 정책을 보완해 전체 5단계가 중단 없이 완료되도록 안정화했다.

## 4. 이미지 게시, 보안 스캔과 GitOps 배포 자동화

앱 변경이 `main`에 병합되면 해당 앱의 GitHub Actions 워크플로가 자동 실행된다.
- **ARM64 이미지 빌드 및 OIDC 게시**: 7종 앱(`papers-web`, `lms-web`, `identity`, `document`, `lms-api`, `omoki`, `ailab`)은 `linux/arm64` 이미지를 빌드해 커밋 SHA 태그로 ECR에 게시한다. AWS 인증에는 장기 액세스 키 대신 GitHub OIDC 단기 역할을 사용한다.
- **Trivy 이미지·IaC 취약점 스캔**: 전 7종 앱 이미지(`TRIVY_PLATFORM: linux/arm64`, `ignore-unfixed: true`, `CRITICAL,HIGH`)와 `infra/terraform`·`infra/argocd` IaC 정적 점검(`trivy-iac.yaml`)을 CI 파이프라인에 내재화했다. 현재는 리포트 기반 취약점 가시화 단계(`exit-code: 0`)로 운영하며 전 7종 이미지의 취약점 기준선(`ailab` 0건, `omoki` HIGH 3건 등)을 지속 추적한다.
- **GitOps 자동 동기화**: 이미지 게시 후 워크플로가 Git의 Deployment 이미지 태그를 갱신 커밋하면 Argo CD가 변경을 감지해 클러스터에 자동 반영한다. `root-app.yaml`에는 `syncPolicy.retry` (`limit: 10`, `15s → 2m`)와 HPA `sync-wave: "1"`을 적용해 클러스터 재기동 직후 초기 메트릭 지연으로 인한 `OutOfSync`를 영구 해소했다.
- **정적 사이트 CI/CD**: [산출물](../../../../.github/workflows/deliverables.yaml)(`papers-deliverables-prod`, `E1XNFAZ3N5HUO6`)과 [Storybook](../../../../.github/workflows/storybook.yaml)(`papers-storybook-prod`, `E2VWE935AD8CES`)은 각 폴더 변경 시 자동 빌드 → S3 동기화 → CloudFront 캐시 무효화까지 별도 파이프라인으로 자동화했다.

## 5. Discord를 통한 실행 결과·장애·비용 전달

팀원이 AWS 콘솔이나 터미널을 열지 않아도 운영 상태를 즉시 파악할 수 있도록 4개 알림 채널을 Discord로 일원화했다.

### 5.1 클러스터 기동 결과 알림 (`EKS Start`)
- `notify-discord` 잡이 `always()` 조건으로 실행돼 성공뿐 아니라 실패·취소·건너뜀 상태까지 빠짐없이 Discord Embed로 보고한다.
- 성공 시 초록색 Embed에 Papers, LMS, Argo CD, Grafana URL과 전체 경과 시간, 백업 이름, 실행 링크를 제공하고, 실패 시 빨간색 Embed에 실패 단계와 로그 링크를 즉시 표시한다.
- Webhook은 GitHub Secret `DISCORD_WEBHOOK_URL`로 관리하며 전송 타임아웃은 15초다.

### 5.2 클러스터 자원·장애 경고 (Prometheus → Alertmanager)
- [관측성 설정](../../../../infra/argocd/applications/observability/values/kube-prometheus-stack.yaml)을 통해 업무·관측 네임스페이스의 컨테이너 메모리 85% 10분 초과(`ContainerMemoryNearLimit`) 등 실질 장애 징후를 Alertmanager가 Discord로 전송한다.
- `alertname`·`namespace` 기준 그룹핑(최초 30초, 그룹 간격 5분, 반복 4시간)과 `send_resolved: true`(정상 복구 통보)를 적용했다.
- 단일 CPU 노드 환경에서 불필요한 노이즈를 일으키는 `KubeCPUOvercommit`, `KubeMemoryOvercommit`, `Watchdog`, `InfoInhibitor`는 억제해 알림 피로를 방지했다. Webhook은 Secrets Manager → ExternalSecret으로 안전하게 주입한다.

### 5.3 비동기 큐 실패 경고 (CloudWatch → Grafana Alerting → Discord)
- [DLQ runbook](../runbook/sqs-dlq-redrive.md) 기준으로 애플리케이션 전용 SQS DLQ 6개의 `ApproximateNumberOfMessagesVisible`을 Grafana CloudWatch Alert Rule(`SQS DLQ Messages Detected`, `dropNN`)로 5분 이상 지속 감시해 Discord Default Policy로 전송한다.
- 12월 22일 실운영 환경에서 `papers-document-parent-mail-jobs-dlq` 대기 메시지 **7건이 실제 감지(`Firing`)돼 Discord 알림이 전달됐고, 원인 확인 및 Purge 후 `Normal`로 정상 복구**되는 전체 루프를 실증 완료했다.
- 버그 메시지의 무한 재처리를 막기 위해 자동 Redrive는 두지 않고, 알림 → 로그 분석 → 원인 수정 → 수동 Redrive 절차를 runbook으로 표준화했다.

### 5.4 일일 AWS 비용 브리핑 (EventBridge Scheduler → Lambda → Discord)
- `us-east-1`에 `papers-finops-daily-report` Lambda(Python 3.12 ARM64)와 `papers-finops-daily-schedule` EventBridge Scheduler를 구축했다.
- AWS 실조회 결과 `papers-finops-daily-schedule`은 **`ENABLED`** (`cron(00 09 * * ? *)`, `Asia/Seoul`) 상태로 정상 가동 중이며, Lambda CloudWatch Logs에서 **2026년 12월 23일 09:00:20 KST 정시 자동 실행 및 Discord 전송 성공**을 직접 확인했다.
- 매일 오전 9시 전일 비용, 서비스별 상위 5개 항목, 당월 누적 비용, 월말 예측 비용을 Discord Embed로 공유해 비용 이상 징후를 당일 즉시 탐지한다.

## 6. Grafana와 문서로 상세 상황을 공유한 방식

Discord가 "이상 발생과 결과의 즉각 인지"를 담당한다면, Grafana는 "근본 원인 분석(RCA)"을 담당한다.
- **3축 관측성 연결**: Prometheus(메트릭), Alloy·Loki(로그), OpenTelemetry·Tempo(트레이스)를 Grafana에서 통합 조회한다. Alloy 4317 포트를 `grpc-otlp`(`appProtocol: grpc`)로 정비해 Istio → Alloy OTLP 수집을 정상화했고, Tempo `metricsGenerator(local-blocks)` 활성화 및 메모리 튜닝(`limits: 1536Mi`, `GOMEMLIMIT: 1200MiB`)으로 OOMKilled 없이 TraceQL 드릴다운과 `tracesToLogsV2`(트레이스 → Loki 로그 점프)를 안정 운영한다.
- **운영 표준 문서화**: [운영 인계서](../runbook/operations-handover.md), [운영 및 장애 대응 보고서](../operations-and-incident-report.md), [DLQ 재처리 런북](../runbook/sqs-dlq-redrive.md), [부하 테스트·재현 가이드](../load-test-autoscaling-report.md)로 일상 기동·중지, 신규 서비스 온보딩, 장애 대응과 부하 재현 절차를 표준화했다.

## 7. 자동화 운영 체계 요약

Papers 인프라는 **수명주기(EKS Start/Stop + Velero 백업·복구) → 배포·보안(GitHub Actions ARM64 빌드·Trivy·Argo CD·정적 사이트 CI) → 실시간 통지(Discord 4종 채널) → 상세 분석(Grafana 3축 관측성 + Runbook)**으로 이어지는 완전한 운영 자동화 루프를 구축하고 전 구간을 실운영에서 검증 완료했다. *(참고: CloudTrail 보안 감사 자동 알림 DEV-10은 보안 트랙과 협의해 범위에서 제외했다.)*
