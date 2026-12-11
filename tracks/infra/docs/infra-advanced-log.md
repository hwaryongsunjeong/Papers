# Infra Advanced Log (9단계 이후 변경 기록)

9단계(하드닝·비용·인수인계) 종료 이후 인프라 아키텍처의 수정·변경·추가 사항을 시간순으로 기록한다.
변경이 생길 때마다 **맨 아래에 항목을 추가**한다. 최신 항목이 가장 아래에 온다.

## 기록 양식

각 항목은 아래 틀을 따른다. 측정하지 못한 수치는 지어내지 않고 "미측정"으로 적는다.

| 섹션 | 내용 |
| :--- | :--- |
| 문제상황 | 무엇이 왜 문제였는지, 어떻게 발견했는지 |
| 변경 내용 | 무엇을 바꿨는지(코드·설정·PR) |
| 수치 | 변경 전후 값, 소요 시간, 영향 범위 |
| 결과 | 실제 반영 결과와 검증 방법 |
| 개선점 | 남은 위험, 후속 작업, 다음에 같은 일을 할 때의 교훈 |

## 목차

| # | 날짜 | 제목 | PR / 실행 |
| :--- | :--- | :--- | :--- |
| 001 | 2026-12-11 | EKS Stop 4단계 `ec2:DeleteTags` 권한 누락 수정 | PR #63, bootstrap apply #48753239723 |
| 002 | 2026-12-11 | RDS MySQL 8.0 → 8.4 LTS 업그레이드와 Extended Support 과금 차단 | PR #64, #65, #66 |
| 003 | 2026-12-11 | CloudWatch 전송 대상 전수 조사 (비용 사전 산정) | 조사 기록 (코드 변경 없음) |

---

## 001. EKS Stop 4단계 `ec2:DeleteTags` 권한 누락 수정

- **날짜**: 2026-12-11
- **영역**: CI/CD IAM (`bootstrap-cicd`), EKS 중지 워크플로우

### 문제상황
- `EKS Stop`(#48749120353)이 1~3단계(CloudFront 분리, NLB·Karpenter 정리와 PVC 백업, Platform 제거)까지 성공했다.
- 4단계 `cluster` destroy에서 `UnauthorizedOperation: ec2:DeleteTags`로 실패했다. 대상은 `aws_ec2_tag.eks_cluster_sg_karpenter`가 붙인 `karpenter.sh/discovery` 태그다(보안 그룹 `sg-0e67f32897792830d`).
- 4단계가 실패하자 5단계(분리된 EBS 볼륨 정리)도 실행되지 않았다.
- 원인: Karpenter 디스커버리 태그를 **만들 때**는 권한이 있었지만, **지울 때** 쓰는 destroy 역할(`papers-gha-tf-destroy-data`)에는 `ec2:DeleteTags`가 없었다.

### 변경 내용
- `infra/terraform/bootstrap-cicd/data-policies.tf`의 `papers-gha-tf-destroy-data` 정책에 `ec2:DeleteTags`를 추가했다.
- 범위는 `ap-northeast-1`의 `security-group/*` 리소스로 제한했다(PR #63).
- 적용 순서: `bootstrap` plan → apply(#48753239723) → 실패했던 `cluster` destroy를 수동으로 재실행(#48753497421).

### 수치
| 항목 | 값 |
| :--- | :--- |
| 실패 지점 | `EKS Stop` 5개 잡 중 4번째 |
| 추가한 권한 | 1개 (`ec2:DeleteTags`, 보안 그룹 한정) |
| `bootstrap` apply 소요 | 약 1분 |
| `cluster` destroy 재실행 소요 | 3분 38초 |

### 결과
- `cluster` destroy가 성공해 EKS 클러스터, 노드 그룹, NAT Gateway, EIP까지 정리됐다.
- 다음 `EKS Start(mode=restore)`에서 쓸 백업(`pvc-data-48749120353`)은 그대로 보존됐다.
- 5단계가 건너뛰어져, 원본 EBS 볼륨 4개(테스트용 1GiB 2개, Qdrant·Prometheus 10GiB 2개)가 `available` 상태로 남았다. 스냅샷이 이미 있어서 삭제해도 안전함을 확인했고, 사용자가 콘솔에서 직접 정리하기로 했다.

### 개선점
- 생성 권한(plan/apply)과 삭제 권한(destroy)은 서로 대칭이어야 한다. 태그 리소스를 새로 만들 때는 destroy 정책도 같이 검토한다.
- `EKS Stop`은 4단계가 실패하면 5단계가 자동으로 건너뛰어진다. 이번 일처럼 "4단계 재실행 후 5단계 누락"이 생길 수 있어, 복구 후 남은 EBS 볼륨을 한 번 확인하는 절차가 필요하다.
- `papers-user1`에는 `ec2:DeleteVolume` 권한이 없어 볼륨 삭제는 콘솔에서 해야 한다.

---

## 002. RDS MySQL 8.0 → 8.4 LTS 업그레이드와 Extended Support 과금 차단

- **날짜**: 2026-12-11
- **영역**: 데이터 계층 (`infra/terraform/data/rds.tf`)

### 문제상황
- 운영 중인 `papers-mysql`이 MySQL `8.0.46`이었다. 8.0은 RDS 표준 지원이 끝나, 인스턴스가 `EngineLifecycleSupport = open-source-rds-extended-support`로 잡혀 있었다.
- 즉 **Extended Support 추가 요금이 발생하는 상태**였다. 사용자가 비용 항목에서 발견했다.
- 요청 사항이 함께 들어왔다. Database Insights Standard를 쓰지 않아 비용이 나가지 않게 하고, DB Exporter를 쓸 예정이므로 `performance_schema`와 `slow_query_log`를 켜 달라는 것이다.

### 확인한 사실 (AWS 실측)
| 항목 | 조회 결과 |
| :--- | :--- |
| 변경 전 엔진 | `8.0.46-rds.20260908` |
| 변경 전 수명주기 지원 | `open-source-rds-extended-support` |
| 인스턴스 사양 | `db.t4g.micro` |
| Performance Insights | 꺼짐. `db.t4g.micro`는 지원 자체가 없음(`SupportsPerformanceInsights=false`) |
| Enhanced Monitoring | 꺼짐 (`MonitoringInterval=0`) |
| 8.0.46에서 바로 올릴 수 있는 최신 | `8.4.13` (8.4 계열 전부 메이저 업그레이드로 직행 가능) |
| 8.4 계열 중 최신 Innovation | `9.7.4` (8.0에서 직행 불가) |
| `performance_schema` 적용 방식 | static (재부팅 필요) |
| `slow_query_log` 적용 방식 | dynamic |

### 변경 내용
1. **버전 선택**: `latest`(9.7.4) 대신 **8.4 LTS**를 선택했다. 9.x는 지원 주기가 짧은 Innovation 릴리즈라 몇 달마다 다시 메이저 업그레이드를 해야 한다.
2. **엔진**: `engine_version = "8.4"` (현재 `8.4.13`), `auto_minor_version_upgrade = true` 유지.
3. **과금 차단**: `engine_lifecycle_support = "open-source-rds-extended-support-disabled"`를 명시했다. 앞으로 8.4가 지원 종료를 맞아도 Extended Support가 자동으로 켜지지 않는다.
4. **파라미터 그룹**: `papers-mysql8`(family `mysql8.0`) 대신 `papers-mysql84`(family `mysql8.4`)를 새로 만들었다. 문자셋, 시간대, `require_secure_transport`는 기존 값을 그대로 옮기고 아래를 추가했다.
   - `performance_schema = 1` (`apply_method = pending-reboot`, 업그레이드 재부팅 때 함께 반영)
   - `slow_query_log = 1`
5. **Insights 비용**: `performance_insights_enabled = false`를 명시했다. 현재 사양에서는 어차피 꺼져 있지만, 나중에 인스턴스를 키워도 모르는 사이에 유료로 켜지는 일을 막는다.
6. **적용 옵션**: `allow_major_version_upgrade = true`, `apply_immediately = true`를 업그레이드 동안만 썼고, 완료 후 정리 PR에서 제거했다.

### 수치
| 항목 | 값 |
| :--- | :--- |
| 엔진 | `8.0.46` → `8.4.13` (메이저 1단계 상승) |
| 파라미터 그룹 | `papers-mysql8` → `papers-mysql84` |
| 추가된 모니터링 파라미터 | 2개 (`performance_schema=1`, `slow_query_log=1`) |
| 최종 `apply` 소요 (인스턴스 수정) | 10분 58초 |
| 최종 `apply` 전체 | 11분 25초 (#48791611785) |
| 최종 plan | 0 add / 3 change / 0 destroy (재생성 없이 인플레이스) |
| 정리 apply | 1분 54초 (#48794249855), `papers-mysql8` 삭제 |
| 다운타임 | 단일 AZ 인스턴스의 메이저 업그레이드와 재부팅 구간. 서비스 연결 영향은 EKS가 내려가 있던 시간대에 진행해 피함 |
| Extended Support 월 절감액 | **미측정.** 청구서(Cost Explorer)에서 사용 유형 `ExtendedSupport`가 사라지는지 다음 청구 주기에 확인 필요 |

### 중간에 겪은 문제와 해결
- **1차 `apply` 실패** (#48790021196, 3분 41초): 새 파라미터 그룹(`papers-mysql84`)은 만들어졌지만, Terraform이 인스턴스를 8.4로 바꾸기 **전에** 기존 `papers-mysql8` 삭제를 먼저 시도했다. 아직 인스턴스가 그 그룹을 쓰고 있어서 `InvalidDBParameterGroupState` 오류가 났다.
- **해결 (PR #65)**: 기존 파라미터 그룹을 일단 코드에 남겨 두고, 인스턴스만 먼저 전환했다. 전환이 끝난 뒤 **후속 PR #66**으로 `papers-mysql8`을 지웠다.
- 교훈: 파라미터 그룹 family가 바뀌는 메이저 업그레이드는 "새 그룹 추가 → 인스턴스 전환 → 옛 그룹 삭제" 3단계로 나눈다. 한 번에 바꾸면 삭제가 먼저 실행될 수 있다.

### 결과
- 총 4번의 PR/적용으로 `papers-mysql`은 **MySQL 8.4 LTS**로 올라갔고, Extended Support는 꺼진 상태다.
- DB Exporter가 읽을 `performance_schema`와 `slow_query_log`가 켜졌다.
- 미사용이 된 `papers-mysql8`은 삭제됐다.
- 검증 한계: 업그레이드 직후 AWS 세션이 만료돼 `describe-db-instances`로 최종 상태를 재조회하지 못했다. 위 결과는 Terraform apply 로그(`Apply complete! Resources: 0 added, 3 changed, 0 destroyed`)를 근거로 한다. 다음 세션에서 한 번 재조회해 이 항목에 보완한다.

### 개선점
- **slow query 로그는 지금 CloudWatch로 나가지 않는다.** `slow_query_log=1`만으로는 인스턴스 안에만 기록된다. DB Exporter는 지표(`performance_schema` 기반)를 가져가는 용도이고, slow 로그 원문을 보려면 로그 내보내기(`cloudwatch_logs_exports`)나 별도 수집이 필요하다. 켜면 CloudWatch Logs 요금이 생기므로 003번 조사와 함께 결정한다.
- `long_query_time`은 아직 기본값이다. 서비스가 올라오면 기준 시간을 정하고 파라미터에 추가한다.
- 앱의 MySQL 드라이버와 ORM이 8.4에서 문제없는지(예: 인증 플러그인 변경으로 `mysql_native_password` 기본 비활성화)는 서비스가 연결될 때 확인이 필요하다.
- 청구서에서 Extended Support 항목이 사라졌는지 다음 청구 주기에 확인하고, 절감액을 이 항목에 기록한다.

---

## 003. CloudWatch 전송 대상 전수 조사 (비용 사전 산정)

- **날짜**: 2026-12-11
- **영역**: 비용 분석 (코드 변경 없음)

### 문제상황
- CloudWatch 요금을 미리 계산하려는데, 어떤 서비스가 CloudWatch로 데이터를 보내는지 정리된 목록이 없었다.

### 변경 내용
- 저장소의 Terraform과 Argo CD 매니페스트에서 CloudWatch 관련 리소스를 전수 검색했다.
- 코드 변경은 없다. 조사 결과만 기록한다.

### 수치 (코드 기준)
**요금이 발생하는 항목 (CloudWatch Logs)**

| 서비스 | 로그 그룹 | 보관 | 비고 |
| :--- | :--- | :--- | :--- |
| EKS 컨트롤 플레인 | `/aws/eks/papers/cluster` | 30일 | 5종(`api`, `audit`, `authenticator`, `controllerManager`, `scheduler`) 전부 활성. 클러스터 가동 중에만 수집 |
| CodeBuild GHA 러너 | `/papers/codebuild/gha-runner` | 14일 | 러너를 쓰는 잡마다 빌드 로그 기록 |

**요금이 없는 기본 메트릭**: EC2/EBS, RDS(1분 기본), NAT Gateway, NLB, SQS/SNS, SES, S3(일별 스토리지), CloudFront(표준), EventBridge, CodeBuild.

**없는 것(확인함)**: RDS 로그 내보내기, Enhanced Monitoring, Performance Insights, VPC Flow Logs, Route 53 쿼리 로깅, CloudFront 액세스 로그, WAF, Container Insights, CloudWatch Agent, 알람, 대시보드, 커스텀 메트릭.

### 결과
- 앱 로그와 메트릭은 Loki, Prometheus, Tempo(저장소 S3 `papers-observability-prod`)로 가므로 CloudWatch 비용과 무관하다.
- 월 로그량(GB)은 코드로 알 수 없어서 **미측정**이다.

### 개선점
- AWS 로그인 후 `aws logs describe-log-groups`와 CloudWatch 사용량으로 EKS 로그 수집량을 실측한다.
- 컨트롤 플레인 로그에서 `audit`, `controllerManager`, `scheduler`를 끄면 수집량을 크게 줄일 수 있다. 수집량 실측 후 필요 여부를 결정한다.
- 콘솔에서 수동으로 만든 로그 그룹, 알람, 트레일이 있는지는 코드로 확인할 수 없어 별도 점검이 필요하다.

---

<!-- 새 항목은 이 줄 위에 "## 004. ..." 형식으로 추가한다. -->
