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
| 004 | 2026-12-11 | EKS 컨트롤 플레인 로그 끄기 | chore/disable-cloudwatch-logs |
| 005 | 2026-12-11 | CodeBuild GHA 러너 CloudWatch 로그 끄기 | chore/disable-cloudwatch-logs |
| 006 | 2026-12-12 | `papers-user2~4`에 EKS 관리자(cluster-admin) 역할 전환 권한 부여 | PR #69, foundation apply #48931575421 |
| 007 | 2026-12-12 | `doc_export` 비동기 워커용 SQS·DLQ 및 `document`·`doc-export` Pod Identity 추가 | PR #71, #72, data apply #48982276679, foundation apply #48982294115 |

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

## 004. EKS 컨트롤 플레인 로그 끄기

- **날짜**: 2026-12-11
- **영역**: 비용 절감 (`cluster`, `foundation`)

### 문제상황
- EKS 컨트롤 플레인 로그 5종(`api`, `audit`, `authenticator`, `controllerManager`, `scheduler`)가 모두 CloudWatch Logs `/aws/eks/papers/cluster`로 수집되고 있었다.
- 사용자가 비용 항목에서 "CloudWatch에 로그가 계속 쌓여 꽤 비용이 나간다"는 점을 발견했다.
- 이 로그는 지금 단계에서 읽는 사람이 없고, 필요할 때 다시 켜면 된다는 판단이었다.

### 변경 내용
1. `cluster/eks.tf`: `enabled_cluster_log_types`를 5종 전체에서 `[]`로 변경했다.
2. `foundation/eks-logs.tf`: 로그 그룹은 삭제하지 않고 보관 기간을 **30일 → 3일**로 줄였다.
   - 그룹을 지우면 나중에 로그를 다시 켰을 때 EKS가 보관 기간 무제한 그룹을 자동으로 만들어 비용이 다시 쌍인다. 그룹을 남겨 두면 보관 정책이 유지된다.
   - 이미 쌓인 로그는 3일이 지나면 자동 삭제된다.

### 수치
| 항목 | 변경 전 | 변경 후 |
| :--- | :--- | :--- |
| 수집하는 로그 종류 | 5종 | 0종 |
| 로그 그룹 보관 기간 | 30일 | 3일 |
| 월 로그 수집량, 절감 금액 | 미측정 | 미측정 (다음 청구 주기 CloudWatch 항목으로 확인 필요) |

### 결과
- 보관 기간 변경(`foundation`)은 2026-12-12에 적용했다. plan `0 add / 2 change / 0 destroy`(로그 그룹 `30 → 3`일과 004와 별개인 006의 신뢰 정책), apply #48931575421 성공(25초).
- 클러스터 설정(`cluster`, `enabled_cluster_log_types = []`)은 클러스터가 내려가 있어 다음 `EKS Start` 때 적용된다. 적용 후 로그 수집이 멈췄는지 이 항목에 보완한다.
- 실제 절감 효과는 다음 청구 주기 CloudWatch 항목으로 확인한다.

### 개선점
- 장애 분석이 필요해지면 `audit`과 `authenticator`만 다시 켜는 것이 가장 저렴하다(`audit`은 보안 추적, `authenticator`는 접근 실패 추적에 쓴다).
- 다시 켜더라도 운영 중에 모두 켜둔 채로 두지 말고, 필요한 종류만 단기간 켜는 운영 규칙을 정한다.

---

## 005. CodeBuild GHA 러너 CloudWatch 로그 끄기

- **날짜**: 2026-12-11
- **영역**: 비용 절감 (`bootstrap-cicd`)

### 문제상황
- Private EKS API 접속용 GHA 러너(`papers-gha-runner`)가 로그를 CloudWatch Logs `/papers/codebuild/gha-runner`(보관 14일)에 쌓고 있었다.
- 사용자가 "GitHub Actions에 다 찍히는데 필요한가"라는 질문을 했다.

### 판단 근거
- 러너 프로젝트에서 실행되는 잡의 명령 출력(`terraform`, `kubectl` 등)은 워크플로우 실행 화면(GitHub Actions 로그)에 그대로 남는다. 실제로 지금까지 실패 원인은 모두 GitHub Actions 로그에서 확인했다.
- CodeBuild 스트림에는 러너 등록·종료 같은 플랫폼 쪽 로그만 추가로 남는다. 러너가 시작되지 못한 실패는 CodeBuild 콘솔의 빌드 상태/이벤트로도 확인할 수 있다.

### 변경 내용
1. `bootstrap-cicd/main.tf`: `aws_codebuild_project.gha_runner`의 `logs_config.cloudwatch_logs`를 `status = "DISABLED"`로 변경했다.
2. 로그 그룹 `/papers/codebuild/gha-runner` 리소스를 삭제했다(기존 로그도 함께 사라진다).
3. 러너 역할(`papers-codebuild-gha-runner`)의 `WriteRunnerLogs` 권한(`logs:CreateLogStream`, `logs:PutLogEvents`)을 제거해 최소 권한을 유지했다. 정책 이름은 `runner-connection`으로 바뀔다.
4. `bootstrap-cicd/README.md`의 관련 설명을 수정했다.

### 수치
| 항목 | 변경 전 | 변경 후 |
| :--- | :--- | :--- |
| CodeBuild CloudWatch 로그 그룹 | 1개 (14일) | 0개 |
| 러너 역할의 `logs:*` 권한 | 2개 | 0개 |
| 월 로그량, 절감 금액 | 미측정 | 미측정 |

### 결과
- 2026-12-12에 `bootstrap` plan(#48931115339) → apply(#48931324163)로 적용했다. 결과는 `1 added, 1 changed, 2 destroyed`이다.
  - 로그 그룹 삭제 1, CodeBuild 프로젝트 인플레이스 수정 1.
  - 러너 역할 정책은 이름을 `runner-connection`으로 바꿔서 Terraform이 교체(삭제 1, 생성 1)했다.
- 적용 이후 첫 러너 잡(`EKS Start`/`Stop` 등)이 정상 실행되는지 아직 확인하지 못했다. 다음 `EKS Start`에서 확인하고 이 항목에 기록한다.

### 개선점
- 러너 기동 실패처럼 CodeBuild 쪽 원인을 봐야 하는 상황이 생기면, 로그를 다시 켜기 전에 먼저 CodeBuild 빌드 상세와 이벤트를 확인한다.
- 로그가 필요해지면 보관 기간을 짧게(예: 3일) 두고 다시 켜는 방향으로 한다.

---

## 006. `papers-user2~4`에 EKS 관리자(cluster-admin) 역할 전환 권한 부여

- **날짜**: 2026-12-12
- **영역**: 접근 제어 (`foundation`)

### 문제상황
- `papers-eks-admin`(cluster-admin) 역할은 `papers-user1`만 맡을 수 있었고, `papers-user2~4`는 읽기 전용 `eks-developer-role`만 가능했다.
- 사용자가 4명 모두에게 관리자 권한을 주도록 요청했다.

### 변경 내용
- `foundation/variables.tf`: `eks_admin_user_name`(문자열 1개)을 `eks_admin_user_names`(집합, 기본값 `papers-user1~4`)로 바꿨다.
- `foundation/cluster-iam.tf`: `data.aws_iam_user.eks_admins`를 `for_each`로 읽고, `papers-eks-admin` 신뢰 정책의 신뢰 대상을 4명 전체로 넓혔다(PR #69).
- `cluster`의 Access Entry에는 변경이 없다. 이 역할에 이미 `AmazonEKSClusterAdminPolicy`가 클러스터 전체 범위로 붙어 있기 때문이다.

### 수치
| 항목 | 변경 전 | 변경 후 |
| :--- | :--- | :--- |
| 관리자 역할을 맡을 수 있는 사용자 | 1명 (`papers-user1`) | 4명 (`papers-user1~4`) |
| 읽기 전용 개발자 역할 대상 | 4명 | 4명 (변경 없음) |
| plan 결과 | - | `foundation` 0 add / 2 change / 0 destroy (신뢰 정책 1, 004의 로그 그룹 1) |
| apply | - | #48931575421 성공 (25초) |

### 결과
- 신뢰 정책에 `papers-user1~4` 4개 ARN이 들어간 것을 plan 로그로 확인했고 apply는 성공했다.
- 검증 한계: AWS 세션이 만료돼 `aws iam get-role`로 실제 역할 상태를 재조회하지 못했다. 각 사용자가 실제로 `papers-eks-admin`을 맡아 `kubectl`이 되는지도 아직 확인하지 못했다.

### 개선점
- 4명 모두 Secret을 포함한 전체 리소스를 읽고 쓰고 지울 수 있다. 직접 `apply`한 리소스는 클러스터를 내리면 사라지지만, 클러스터 밖 AWS 리소스와 `papers.io/velero-backup=required` PVC는 남는다.
- 다음 `EKS Start` 후 `user2~4` 중 한 명으로 역할 전환과 `kubectl get nodes`를 확인한다.
- 감사 추적이 필요해지면 EKS 컨트롤 플레인 로그의 `audit`를 단기간 다시 켜는 방법이 있다(004 참고).

---

## 007. `doc_export` 비동기 워커용 SQS·DLQ 및 `document`·`doc-export` Pod Identity 추가

- **날짜**: 2026-12-12
- **영역**: 데이터·권한 아키텍처 (`docs`, `data`, `foundation`, `cluster`)

### 문제상황
- `lms_api` 기반 대시보드 보고서에 **강의별 분석 보고서(`lms_course`: 별점·강의평·퀴즈 수치)**가 추가되면서 `document`가 다루는 보고서 축이 3개(`lms_summary`/`lms_parent`, `lms_course`, `lab_report`)로 늘어났다.
- 무거운 PDF/CSV 렌더링(Chromium 등)과 학부모 메일 예약·수동 발송(SES)이 `document` API Pod 안에서 함께 돌면 CPU·메모리 스파이크가 일반 문서 CRUD API까지 전파되고, API Pod에 S3 쓰기·SES 발송 권한까지 몰리는 문제가 있었다.

### 변경 내용
1. **기획서·SPEC 정비 (PR #71)**:
   - 대시보드 기반 정형 보고서 3개 축 명시, `doc_export` SQS 비동기 워커(NestJS) 분리, `document` 내부 CQRS 2단계(코드 분리 + 같은 `document` 스키마 내 대시보드 집계 테이블) 및 Saga 미사용(Outbox + SQS + 멱등성 + DLQ 전방 복구) 명시.
   - 미니 LMS 로그인·계정 기능 제거(데모 학습자 프로필 선택 방식) 및 `lms`·`document` 단일 스키마 원칙 확정.
2. **인프라 선반영 (PR #72)**:
   - `data`: Point-to-Point 작업 큐 `papers-doc-export-jobs`(`visibility_timeout = 180s`) + `papers-doc-export-jobs-dlq`(`maxReceiveCount = 5`), SSM `/papers/data/sqs/doc-export-jobs-{url,arn}` 추가.
   - `foundation`: `papers-workload-document`(SQS 소비/발행, SNS 발행, S3 읽기)와 `papers-workload-doc-export`(SQS 소비, S3 쓰기·읽기, SES 발송) Pod Identity 역할 2개 및 SSM ARN 게시.
   - `cluster`: `papers/document`, `papers/doc-export` Pod Identity Association 추가.

### 수치
| 항목 | 값 |
| :--- | :--- |
| `data` plan / apply | `4 to add, 2 to change, 0 to destroy` / #48982276679 성공 (1분 51초) |
| `foundation` plan / apply | `6 to add, 0 to change, 0 to destroy` / #48982294115 성공 (28초) |
| 추가 유휴 비용 | \$0 (SQS 유휴 무료, IAM/SSM 무료) |

### 결과
- `data`(SQS·DLQ·SSM)와 `foundation`(Pod Identity 역할 2개·SSM) 적용 완료.
- `cluster`의 Pod Identity Association 2개는 현재 클러스터가 내려가 있어 다음 `EKS Start`에서 자동 연결된다.

### 개선점
- 실제 `document` 및 `doc_export` 백엔드 구현 시 ECR 리포지토리, GitHub Actions CI, Argo CD Application을 추가하고, Pod Identity 권한으로 SQS·S3·SES가 정상 동작하는지 실측한다.
- 트래픽 증가 시 `papers-doc-export-jobs` 큐 길이 기반 KEDA 오토스케일링 도입을 검토한다.

---

<!-- 새 항목은 이 줄 위에 "## 004. ..." 형식으로 추가한다. -->
