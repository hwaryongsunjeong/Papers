# Papers 인프라 자동화와 운영 정보 공유 보고서

작성 기준은 2026년 12월 23일의 저장소 구현 및 운영 기록이다. 이 보고서는 인프라 운영자가 반복 작업을 어떤 절차로 자동화했고, 실행 결과와 장애·비용 정보를 팀이 어떻게 확인하도록 했는지 설명한다. 저장소에 선언된 동작, 운영 문서에 남은 실증, 후속 확인이 필요한 사항을 함께 적었다. 발표 자료를 준비할 때 필요한 배경과 세부 근거를 제공하는 원문 보고서다.

## 1. 자동화가 필요했던 운영 환경

Papers는 문서 협업, 학습 데이터 처리, 검색과 AI 실험을 함께 제공한다. 웹만 실행하는 환경과 달리 Kubernetes 애플리케이션, 데이터베이스, 메시지 큐, GPU 모델, 영속 볼륨과 외부 진입점이 서로 의존한다. 클러스터가 생성됐다는 사실만으로 사용자가 정상 접속할 수 있는 상태가 되는 것은 아니다. 이전 볼륨을 복원하고 앱을 배포한 뒤, 내부 NLB와 CloudFront 연결까지 준비돼야 한다.

개발 비용을 줄이기 위해 EKS 컴퓨팅 계층을 종료하고 다음 날 다시 생성하는 운영 방식을 사용했다. 이때 사람이 매번 명령을 기억해 실행하면 백업 이전 삭제, 복구 중 트래픽 연결, 이전 NLB를 참조하는 CloudFront 설정 같은 문제가 생길 수 있다. 따라서 작업 순서와 검증 조건을 GitHub Actions에 기록하고, 실행 결과를 팀이 찾아볼 수 있도록 했다.

자동화와 함께 정보 공유도 필요했다. 기동이 끝났는지, 어느 단계에서 실패했는지, 비용이 늘었는지, 워커가 실패 메시지를 쌓고 있는지 알아야 팀원이 자신의 작업을 진행할 수 있다. GitHub Actions는 실행과 이력, Discord는 결과 전달, Grafana는 상세 상태 확인, runbook은 대응 절차를 담당하도록 구성했다.

## 2. 클러스터 기동과 복구를 자동화한 절차

[EKS Start 워크플로](../../../../.github/workflows/eks-start.yaml)는 기동 모드와 복구 지점을 검증한 다음 Terraform 계획·적용, 데이터 복원, 앱 기동, 외부 트래픽 연결을 수행한다. 이 절차는 사용자가 최종 접속할 수 있는 상태까지를 하나의 운영 흐름으로 다룬다.

| 단계 | 수행 내용과 이유 |
|---|---|
| 사전 검증 | 실행 조건과 복구 모드, 사용할 백업을 확인한다. 작업 시작 시각도 기록해 전체 소요 시간을 계산한다. |
| Cluster Plan과 Apply | EKS, 노드와 애드온 등 컴퓨팅 기반을 Terraform으로 생성한다. 계획과 적용을 나눠 실행 내용을 이력에 남긴다. |
| Platform Plan과 Apply | Argo CD, 로드밸런서 컨트롤러, Velero 등 클러스터 운영 도구를 준비한다. |
| Velero 복구와 Argo CD 기동 | 볼륨 복원과 애플리케이션 배포를 수행한다. 영속 데이터가 필요한 앱이 빈 볼륨으로 시작하는 문제를 방지하기 위한 순서다. |
| VPC Origin 준비 | 내부 NLB가 준비되면 CloudFront VPC Origin을 생성하고 배포 상태를 기다린다. |
| CloudFront 전환 | 앱 복구와 VPC Origin 준비가 모두 성공한 뒤 서비스 경로를 연결한다. |
| 결과 통지 | 각 단계의 실행 결과와 전체 경과 시간, 실행 링크를 Discord로 전달한다. |

운영 보고서에는 평일 오전 8시 30분 KST에 EventBridge Scheduler와 Lambda가 EKS Start를 실행하는 구성이 기록돼 있다. 워크플로 자체의 구현과 예약 호출의 운영 기록은 구분해서 보아야 한다. 이 보고서 작성에서는 스케줄러의 현재 실행 상태나 다음 예약 실행을 별도로 AWS에서 재조회하지 않았다.

### 기동 시간의 병목을 찾아 개선한 과정

[복구 시간 보고서](../dr-rto-rpo-report.md)는 클러스터 적용, 볼륨 복구와 앱 기동, CloudFront 연결의 단계별 시간을 조사했다. 기존에는 앱 복구가 끝난 뒤 VPC Origin 준비를 시작해 두 작업의 대기가 직렬로 누적됐다. 그러나 NLB는 앱 전체가 준비되기 전에 이미 생성될 수 있어 VPC Origin 준비를 먼저 진행할 여지가 있었다.

이에 `prepare-vpc-origin`을 분리해 `restore-and-start`와 병렬로 실행하고, 최종 `connect-edge`는 두 작업이 성공한 뒤 실행하도록 구성했다. CloudFront 전환의 선행 조건을 유지하면서 AWS 리소스 생성 대기를 겹치게 한 것이다.

보고서에는 개선 전 평균 39분 33초와 개선 후 33분 15초가 기재돼 있다. 전자는 Job 시간 합계, 후자는 전체 wall-clock 측정이므로 두 숫자로 동일 조건의 개선율을 확정해서는 안 된다. 확인할 수 있는 성과는 병렬화가 구현됐고, 개선 후 한 실행에서 앱 복구와 VPC Origin 준비가 동시에 진행됐으며 최종 트래픽 전환은 9초로 기록됐다는 점이다. 추가 비교는 같은 시작·종료 기준으로 반복 측정해야 한다.

## 3. 종료와 백업을 자동화한 절차

[EKS Stop 워크플로](../../../../.github/workflows/eks-stop.yaml)는 수동 실행 시 `confirm_stop`에 `stop`을 입력해야 진행한다. 기동과 종료는 `papers-eks-lifecycle` 동시 실행 그룹을 사용하고 진행 중 실행을 취소하지 않도록 설정했다. 수명주기를 바꾸는 작업이 서로 겹치지 않게 직렬화한 구성이다.

종료 시에는 먼저 CloudFront를 점검 경로로 바꾸고 VPC Origin 연결을 해제한다. 이어 Argo CD 자동 동기화를 중지하고 Gateway, NLB와 GPU 자원을 정리한다. GitOps가 종료 중 삭제된 자원을 다시 만들지 않도록 동기화를 통제해야 하기 때문이다.

그다음 `papers.io/velero-backup=required` 라벨을 기준으로 필수 PVC를 확인하고 Velero 백업을 수행한다. Kubernetes 백업의 완료 표시와 AWS EBS 스냅샷 상태를 교차 확인한 뒤 플랫폼과 클러스터를 제거한다. 마지막에는 분리된 원본 EBS 볼륨을 정리한다. 이 흐름의 핵심은 비용이 발생하는 컴퓨팅을 제거하기 전에 복구 지점과 대상 볼륨의 누락 여부를 확인하는 데 있다.

종료 자동화가 모든 데이터의 손실 가능성을 없애는 것은 아니다. RDS와 S3가 유지되는 조건, 백업 성공 여부, 백업 이후 기록된 데이터, 불시 장애 시점에 따라 복구 범위가 달라진다. 또한 현재 종료 워크플로에서는 기동과 같은 Discord 결과 알림 작업을 확인하지 못했다. 팀은 종료 결과를 GitHub Actions 이력에서 확인해야 한다.

## 4. 이미지 게시와 GitOps 배포 자동화

앱의 변경이 `main`에 반영되면 해당 앱의 GitHub Actions가 검사와 이미지 게시를 수행한다. [Papers 웹 워크플로](../../../../.github/workflows/papers_web.yaml)는 ARM 러너에서 `linux/arm64` 이미지를 빌드하고 커밋 SHA를 태그로 사용해 ECR에 게시한다. 빌드 캐시를 사용하며 게시한 이미지의 digest도 실행 로그에 기록한다.

AWS 접근에는 GitHub OIDC로 역할을 사용한다. 워크플로의 단기 인증을 통해 ECR 게시 권한을 얻는 구조이며, 장기 AWS 액세스 키를 앱 배포 과정에 유지하는 부담을 줄인다. 배포가 사용하는 권한과 신뢰 범위는 Terraform IAM 설정과 함께 관리한다.

게시 후에는 Trivy가 HIGH와 CRITICAL 취약점을 조사한다. 현재 웹 워크플로의 `exit-code`는 `0`이므로 취약점이 발견됐다는 이유만으로 이 단계가 배포를 차단한다고 설명하면 부정확하다. 스캔 결과는 기준선과 후속 조치를 위한 정보이며, 실제 차단 정책은 별도 결정 사항이다.

이후 워크플로는 Git의 Deployment 이미지 태그를 갱신해 커밋한다. Argo CD는 해당 선언을 읽어 클러스터를 동기화한다. CI가 이미지를 만드는 단계와 Argo CD가 원하는 배포 상태를 적용하는 단계가 이어지는 구조다. 앱 변경, 이미지, 선언 변경과 동기화 상태를 각각 추적할 수 있다.

정적 사이트인 산출물과 Storybook은 별도 워크플로에서 빌드 결과를 S3에 게시하고 CloudFront 캐시를 무효화한다. 이는 ECR에 게시하는 앱 이미지 배포와 실행 대상이 다르다. 관련 구현은 [산출물](../../../../.github/workflows/deliverables.yaml)과 [Storybook](../../../../.github/workflows/storybook.yaml)에서 확인할 수 있다.

## 5. Discord를 통한 실행 결과와 장애 전달

### 5.1 기동 결과 알림

EKS Start의 `notify-discord`는 `main`에서 `always()` 조건으로 실행되고 선행 단계 결과를 모은다. 성공한 경우에만 알리는 구조를 피하고 실패·취소·건너뜀도 결과에 담도록 했다. 다만 워크플로 실행 자체가 불가능하거나 Webhook이 없으면 전달되지 않을 수 있다.

메시지는 Discord Embed 형태다. 모든 단계가 성공하면 초록색 완료 제목과 Papers, LMS, Argo CD, Grafana 주소를 제공한다. 그렇지 않으면 빨간색 실패 제목과 실패·중단 단계를 표시한다. 본문에는 복구 모드, 백업 이름, 전체 경과 시간, 실행자, 단계별 결과, GitHub Actions 실행 링크가 들어간다. 팀원이 '사용 가능한가'를 확인한 다음 같은 메시지에서 상세 로그로 이동할 수 있게 했다.

Webhook은 GitHub Secret `DISCORD_WEBHOOK_URL`에서 읽는다. 값이 없으면 알림을 건너뛴다는 로그를 남기며, HTTP 전송에는 15초 제한을 둔다. 알림 코드는 비밀 값을 출력하지 않고 Discord 응답 상태를 출력한다. 이 경로의 전송 이력은 Actions 로그에서 확인할 수 있다.

### 5.2 Prometheus와 Alertmanager 경고

[관측성 설정](../../../../infra/argocd/applications/observability/values/kube-prometheus-stack.yaml)은 Prometheus 경고를 Alertmanager의 Discord 수신자로 보낸다. 예를 들어 `ContainerMemoryNearLimit`은 지정된 업무 및 관측 네임스페이스에서 컨테이너 메모리가 limit의 85%를 10분 동안 넘으면 warning을 발생시킨다. 순간적인 상승과 지속적인 자원 압박을 구분하기 위한 조건이다.

Alertmanager는 `alertname`과 `namespace`로 경고를 묶고 첫 알림은 30초, 그룹 간격은 5분, 반복 간격은 4시간으로 설정한다. `send_resolved`를 활성화해 정상 복구도 알린다. 메시지에는 상태, 경고명, 심각도, 네임스페이스와 Pod, 요약 및 설명을 포함한다.

Webhook은 [ExternalSecret](../../../../infra/argocd/applications/external-secrets/admin-secrets/resources/alertmanager-discord-secret.yaml)을 통해 Secrets Manager에서 Kubernetes Secret으로 동기화하고 Alertmanager가 파일로 읽는다. GitHub 기동 알림의 Secret 경로와 별도다. 실제 Webhook 값은 보고서에 기록하지 않는다.

단일 CPU 노드 환경에서는 overcommit 경고가 계속 울릴 수 있어 `KubeCPUOvercommit`, `KubeMemoryOvercommit`과 일부 throttling 경고를 비활성화했다. Watchdog와 정보성 알림도 제외한다. 계속 발생하는 알림 때문에 중요한 경고를 놓치는 상황을 줄이려는 조치다. 이 설정은 해당 경고로 포착하던 징후를 다른 지표와 운영 확인으로 살펴야 한다는 의미도 가진다.

### 5.3 DLQ 경고와 대응 연결

[DLQ runbook](../runbook/sqs-dlq-redrive.md)에는 애플리케이션용 DLQ 6개를 대상으로 Grafana가 CloudWatch `AWS/SQS`의 `ApproximateNumberOfMessagesVisible`을 평가하도록 기록돼 있다. 어느 하나라도 5분 이상 메시지가 남으면 경고를 발생시키고 Discord Contact Point와 Notification Policy로 전달한다.

이 경로는 Prometheus → Alertmanager 경로와 다르다. Grafana에서 CloudWatch 데이터와 알림 정책을 연결한 구성이다. 운영 기록에는 데이터가 없는 구간 처리와 Contact Point 연결을 조정한 내용도 남아 있다. 설정의 존재와 실제 경고 전달 여부는 함께 확인해야 한다.

경고 이후에는 메시지와 워커 로그를 조사하고, 원인이 해소된 뒤 수동 Redrive를 수행한다. 무한 자동 재처리는 동일한 버그 메시지를 반복 처리해 장애와 비용을 늘릴 수 있어 적용하지 않았다. runbook은 원본 큐와 담당 워커를 대응시키고, 메시지 확인, 원인 수정, 재처리, 정상 처리 확인 순서를 제시한다.

### 5.4 일일 비용 브리핑

[개발 및 운영 기록](../development-roadmap.md)의 DEV-09에는 `papers-finops-daily-report` Lambda와 `papers-finops-daily-schedule` 구축, 수동 테스트의 Discord 수신 완료가 남아 있다. Lambda는 Python 3.12 ARM64이며 Scheduler는 `Asia/Seoul` 기준 매일 09:00에 실행하도록 기록돼 있다.

절차는 Scheduler → Lambda → Cost Explorer의 `GetCostAndUsage` 및 `GetCostForecast` → Discord Embed 전송이다. 전일 비용, 서비스별 상위 5개, 당월 누적과 월말 예측을 공유한다. 팀은 비용 증가가 시작된 시점에 서비스를 좁혀 살펴보고 불필요한 자원이 남아 있는지 판단할 수 있다.

현재 저장소에서 Lambda 구현과 Scheduler IaC를 확인하지 못했다. 따라서 구축 및 수동 수신 이력까지가 근거이며, 매일 예약 실행이 빠짐없이 성공했다거나 특정 임계치 알림이 실증됐다고 확장하지 않는다. 비용 API 조회와 예측값도 최종 청구 확정액과 동일하다고 볼 수 없다.

## 6. Grafana와 문서로 상세 상황을 공유한 방식

Discord는 짧은 결과 전달에 적합하고 Grafana는 원인 조사에 필요한 상세 자료를 제공한다. Prometheus는 메트릭, Alloy와 Loki는 로그, Tempo는 트레이스를 담당하며 Grafana에서 연결한다. 컨테이너 자원 부족인지, 특정 API 요청이 느린지, 다른 서비스 호출에서 지연되는지에 따라 확인할 자료가 달라진다.

OTel 경로를 정비하는 과정에서는 Alloy의 gRPC 포트 이름과 `appProtocol`을 수정한 기록이 있다. 운영 문서는 이 조치 이후 Gateway, 앱과 Waypoint의 트레이스 수집을 확인했고, Document에서 Identity로 이어지는 요청을 동일 trace ID로 연결한 사례를 남겼다. 앱 JSON 로그의 trace ID와 Tempo의 `tracesToLogsV2` 설정은 요청 구간에서 관련 로그로 이동할 수 있게 한다. 이는 모든 요청의 완전한 추적을 보장하는 주장은 아니며 실제 계측과 보존, 수집 상태에 영향을 받는다.

[운영 인계서](../runbook/operations-handover.md)는 서비스 주소와 일상적인 기동·중지, 신규 서비스 추가와 장애 대응을 시나리오로 정리한다. [운영 및 장애 대응 보고서](../operations-and-incident-report.md)는 ARM 이미지 스캔, 관측 경로와 자원 문제를 증상과 조치로 기록한다. 팀원이 담당자의 기억에만 의존하지 않고 실행 절차와 과거 판단을 확인하게 하려는 문서화다.

## 7. 현재 자동화의 범위와 남은 확인 사항

현재 근거로 설명할 수 있는 범위는 수명주기 워크플로, 이미지와 GitOps 배포, 기동 결과와 관측 경고의 Discord 전달, 운영 기록에 남은 비용 브리핑과 예약 기동, Grafana와 runbook을 통한 팀 공유다. CloudTrail 보안 감사 Discord 자동화는 DEV-10에서 취소됐으므로 완료 성과에 포함하지 않는다.

알림을 보냈다는 사실과 실제 서비스의 정상 동작은 별도 확인 대상이다. 기동 결과 링크에서 실패 단계를 보고, Grafana와 앱 응답으로 영향을 판단하고, runbook에 따라 조치하는 흐름이 필요하다. 후속 운영에서는 예약 실행 성공 이력, Webhook 실패, 백업 복구 가능성과 복구 시간의 동일 조건 반복 측정을 함께 남겨 자동화의 신뢰도를 확인할 수 있다.
