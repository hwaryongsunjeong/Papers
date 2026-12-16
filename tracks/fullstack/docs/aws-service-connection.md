# Identity · Document · LMS AWS 연결 인계

2026-12-16, `feat/fullstack/aws-service-connection`. API 이미지/EKS Deployment 배포는 인프라 담당. 이 문서는 DB·메시지·프론트 연결 준비와 실제 적용 상태를 구분한다.

## 실제 조회 결과

- 계정 `973042980684`, 리전 `us-east-1`, 기본 로그인 `papers-user4`.
- EKS `papers` ACTIVE, RDS `papers-mysql` available / MySQL 8.4.11 / 자동 백업 7일.
- EKS 인증 주체는 `assumed-role/eks-developer-role/EKSGetTokenAuth`, 그룹 `papers-developers`다. AssumeRole 자체는 성공한다.
- Identity, Document, Document internal, Papers web, LMS web Pod는 Running. LMS API와 LMS publisher/Document LMS consumer Deployment는 없다.
- 초기 developer 역할에서는 default/rds-proxy port-forward가 RBAC Forbidden이었다. 사용자가 인프라 담당의 papers-eks-admin 부여를 확인한 후 해당 역할로 전환해 터널 접속에 성공했다. 영구적으로 관리자 권한이 필요하다는 뜻은 아니다.
- `papers-lms-events` SNS와 `papers-document-lms-events`(+DLQ)는 있다. 기본 구독은 raw=true, 필터 없음. 기본 큐 visible/in-flight는 조회 시 각각 0. 상세 전용 큐는 없다.
- IAM 시뮬레이션에서 papers-user4의 `sqs:CreateQueue`, `sns:Subscribe`, `sns:SetSubscriptionAttributes`는 implicitDeny. 발행/수신 데이터 권한은 있지만 리소스 변경 권한은 별개다.
- 공개 Papers `/api/identity/v2/auth/me`는 익명 401로 API까지 도달한다. Identity/Document `/health`는 미등록 404이므로 DB 정상 증거로 사용하지 않는다.
- 공개 LMS catalog는 XML AccessDenied 403, port-forward로 직접 조회한 LMS 웹은 JSON SERVICE_UNAVAILABLE 503이다. CloudFront가 502/503/504를 maintenance/index.html로 바꾸는 설정도 확인했다. 외부 오류 응답이 원본 API 오류를 가리고 있으며, LMS API 미배포/웹의 연결 설정 누락부터 해결해야 한다.
- RDS 실제 적용: Identity 001~004는 이미 적용되어 해시 확인만 수행, Document 006~008을 추가 적용, 빈 LMS에 001~006을 적용했다. 재조회 결과 모두 pending=[]이다. LMS 시드 강좌 6·학습자 5를 확인했다. 이후 기존 SNS/SQS로 129건을 발행·수신하고 Document 커밋 후 ack했다. 큐/구독 생성·변경과 Deployment 설정 변경은 실행하지 않았다.
- 실제 공개 HTTPS에서 전용 임시 LEAD 계정으로 Identity 로그인/me와 Document 목록/생성/조회/삭제를 통과했다. 문서는 soft-delete, 계정 c8a49c5c-c5bc-427b-b648-8793cdae305e는 비활성화하고 모든 세션을 폐기했다. 기존 사용자 계정·암호는 바꾸지 않았다.
- 임시 로컬 LMS 프로세스가 AWS RDS를 사용하도록 실행해 health/강좌/학습자/후기 목록 200을 확인했다. 공용 EKS의 LMS API 검증과는 구분한다.

## 2. RDS 마이그레이션

목적: 코드가 기대하는 계정·문서·학습 데이터 테이블을 공용 RDS에 준비한다. 로컬 DB를 덤프해서 덮어쓰는 작업이 아니다.

[인계서](../../infra/docs/runbook/operations-handover.md)의 터널을 사용한다. 현재 실행 중인 rds-proxy를 재사용한다. 기존 kubeconfig를 덮어쓰지 않으려면 별도 파일을 지정한다.

```sh
aws eks update-kubeconfig --name papers --region us-east-1 \
  --role-arn arn:aws:iam::973042980684:role/papers-eks-admin \
  --kubeconfig /tmp/papers-backend-aws-kubeconfig
kubectl --kubeconfig /tmp/papers-backend-aws-kubeconfig -n default \
  port-forward pod/rds-proxy 13306:3306
```

터널 권한이 준비되면 저장소 루트에서 실행한다. AWS CLI 기본 프로파일을 사용하며 `.env`를 읽지 않는다.

```sh
node tracks/fullstack/scripts/aws-rds.mjs inspect identity
node tracks/fullstack/scripts/aws-rds.mjs inspect document
node tracks/fullstack/scripts/aws-rds.mjs inspect lms
```

도구는 계정·실제 RDS 대상·DB 계정·TLS·마이그레이션 해시를 확인하고 테이블 이름과 pending 파일만 출력한다. Secrets Manager `papers/{identity,document,lms}/db`의 username/password는 메모리로만 전달한다. TCP는 루프백 터널을 쓰지만 인증서는 실제 RDS DNS 이름으로 검증한다. 비밀번호·인증서 검증을 끄는 우회 설정은 없다.

계획 확인 후 `inspect` 대신 `apply`를 서비스별로 실행한다. Identity/Document는 migrations-v2, LMS는 migrations를 적용한다. 최근 1시간 내 복구 가능 시점과 자동 백업을 요구하고, 공유 migrator가 잠금·해시 검증·적용 기록을 수행한다. 기존 테이블이 있는데 ledger가 없거나 알 수 없는 ledger가 있으면 중단한다. DDL은 전체 트랜잭션 롤백이 불가능하므로 오류 후 무작정 재실행하지 않는다. 적용 후 inspect를 다시 실행한다.

최초 관리자 계정·LMS 시드는 별도다. 이번에는 기존 Identity 관리자 계정은 보존하고 빈 LMS에 기존 데모 시드만 적용했다. 기존 계정이나 동의를 덮어쓰지 않으며, DB 상태를 확인한 뒤 없는 데이터만 승인된 시드 절차로 준비한다. 이 도구는 관리자 암호를 생성/변경하지 않는다.

### 임시 AWS 연결 실행 도구

공유 DB 설정의 `<SERVICE>_DB_TUNNEL_PORT`를 명시하면 RDS DNS 이름과 TLS 검증을 유지하면서 루프백 터널로 통신한다. EKS 런타임에서는 이 변수를 지정하지 않고 RDS에 직접 연결한다.

```sh
# packages/server와 해당 서비스 빌드 후 실행
node tracks/fullstack/scripts/aws-service.mjs lms seed
node tracks/fullstack/scripts/aws-service.mjs lms references
PORT=14030 node tracks/fullstack/scripts/aws-service.mjs lms api
# 실제 큐/필터가 준비되어야 시작됨. 외부 AWS에 실제 메시지를 처리한다.
node tracks/fullstack/scripts/aws-service.mjs lms publisher
node tracks/fullstack/scripts/aws-service.mjs document receiver
```

이 도구는 노트북의 단기 검증용이며 영구 워커 배포가 아니다. worker 모드는 두 큐/구독 필터/raw 설정을 먼저 확인하고 하나라도 없으면 발행/수신 전에 중단한다. 실제 서비스 실행 권한과 IAM 권한은 별도로 필요하다.

`aws-http-smoke.mjs`는 공개 HTTPS Identity/Document를 검사한다. 실행할 때마다 독립 LEAD 계정을 만들고 마지막에 비활성화하며, 시험 문서는 정상 삭제 API로 soft-delete한다. 감사 이력은 남고 기존 사용자 데이터는 건드리지 않는다. 재실행은 이 테스트 데이터 생성을 수반한다.

## 3. 실제 SNS/SQS 연결

목적: LMS에 기록된 학습·후기·동의 변경을 Document가 자기 DB 사본으로 받도록 한다.

향후 상세 큐 분리를 위한 제안([patch](lms-detail-queue-proposal.patch), 미적용):

- 기본 큐 `papers-document-lms-events`: message_type = learning_log/reference/review.
- 새 상세 큐 `papers-document-lms-details`와 DLQ: message_type = learning_detail.
- 두 구독 모두 raw delivery, MessageAttributes 필터 사용.
- 상세 큐 URL/ARN을 `/papers/data/sqs/document-lms-details-{url,arn}`에 게시.
- 기존 큐의 메시지는 삭제하거나 purge하지 않는다. 필터는 기존 backlog를 재분류하지 않는다.

작업 트리의 infra 파일은 원래대로 유지했고 제안만 patch로 남겼다. 분리 시 인프라 리뷰 후 기존 Terraform data plan/apply 경로로 반영해야 한다. 운영 Terraform plan/apply는 미실행이며, Docker 저장소 I/O 오류로 Terraform 컨테이너 fmt 검사도 완료하지 못했다. 이번 실제 연결 검증은 기존 큐만 사용했다.

배포 담당에게 필요한 워커 입력:

| 실행 프로세스 | 설정 |
|---|---|
| LMS publisher (`node dist/events/main.js`) | LMS DB 환경, AWS_REGION=us-east-1, LMS_EVENTS_TOPIC_ARN=SSM `/papers/data/sns/lms-events-arn` |
| Document receiver (`node dist/learning/main.js`) | Document DB 환경, AWS_REGION=us-east-1, DOCUMENT_LMS_LOG_QUEUE_URL=기본 큐 URL, DOCUMENT_LMS_DETAIL_QUEUE_URL=상세 큐 URL |

운영에서 `LMS_SNS_ENDPOINT`, `DOCUMENT_SQS_ENDPOINT`를 지정하지 않는다(LocalStack 전용). 클라우드 자격 증명은 Pod Identity로 주입하며 로컬 액세스 키를 이미지/환경 파일에 복사하지 않는다.

IAM 선행 조건: publisher의 LMS 토픽 Publish와 해당 SNS 암호화 키 사용 권한, receiver의 두 큐 ReceiveMessage/DeleteMessage/ChangeMessageVisibility/GetQueueAttributes가 필요하다. 현재 Terraform의 Document 역할은 상세 큐 ARN이 빠져 있고 LMS publisher 역할/연결이 없다. 이 역할·ServiceAccount 연결은 워커 배포 담당과 맞춰야 한다. 여기서는 IAM 정책을 변경하지 않았다.

필터 전파를 확인한 뒤 실제 API에 식별 가능한 테스트 활동 하나를 기록하고, 같은 log_id/event_id로 Outbox published → Document Inbox processed → 사본 일치를 확인한다. 공용 큐에는 임의 문자열 테스트 메시지를 넣지 않는다. 이번에는 `aws-existing-queue-smoke.mjs`로 기존 unfiltered 기본 큐에서 검증을 완료했다. 분리된 두 큐의 운영 검증과는 구분한다.


### 기존 큐의 실제 연결 검증

```sh
# 기준 정보 snapshot/Outbox를 만든 뒤 실행. 실제 AWS 메시지를 처리한다.
node tracks/fullstack/scripts/aws-existing-queue-smoke.mjs
# 별도 터미널의 임시 LMS API(14030)가 AWS RDS에 연결된 상태에서만 실행.
node tracks/fullstack/scripts/aws-lms-activity.mjs
node tracks/fullstack/scripts/aws-existing-queue-smoke.mjs
```

이 도구는 현재 raw=true/unfiltered 기본 구독을 확인한 뒤 기존 OutboxPublisher와 LearningReceiver를 재사용한다. 해당 LMS DB의 알려진 event_id만 처리하고, Document 커밋 뒤 삭제한다. 알 수 없는 메시지는 삭제하지 않는다. 이 실행은 user4 기본 자격 증명을 사용하며 EKS 관리자 역할을 SNS/SQS에 사용하지 않는다. 상시 서버 워커나 분리 큐 아키텍처를 대체하지 않는 운영자용 일회성 검증이다.

## 4. 프론트 연결

목적: 사용자 브라우저가 개발자 노트북 localhost가 아닌 공용 API와 통신하게 한다.

Papers v2 클라이언트는 production에서 이미 `/api/identity`, `/api/document`를 사용한다. 해당 경로의 Gateway 라우팅도 main에 있다. 인증 후 문서 조회/변경 검증은 DB와 서비스 계정 준비 후 진행한다.

LMS는 브라우저 → `/api/catalog/*` → Next 서버 → 내부 LMS API로 연결한다. 배포 환경에 다음 두 값을 반드시 넣는다.

```text
LMS_API_URL=http://lms-api.lms.svc.cluster.local:4030
LMS_WEB_ORIGIN=https://lms.paperbird.cloud
```

`lms-api`는 배포 담당과 맞출 Service 이름이며 아직 존재하지 않는다. 실제 Service 이름이 다르면 URL도 맞춘다. API 프로세스에도 같은 LMS_WEB_ORIGIN을 지정한다.

코드를 수정해 production 설정이 없으면 localhost로 우회하지 않고 503을 반환하게 했다. HTTPS가 프록시에서 종료되고 Next에 HTTP로 전달돼도 정상 쓰기를 허용하도록, 등록된 외부 Origin을 비교한다. 공격자가 보낸 Host/Forwarded 헤더를 신뢰하지 않는다. API 컨테이너 및 웹 설정 배포 자체는 인프라 담당 범위다.

## 검증 및 완료 조건

- LMS 웹 단위 테스트 38개(신규 프록시 회귀 6개 포함), 공유 서버 9개(터널/TLS 회귀 3개 포함), 두 패키지 타입·린트 검사와 공유 서버 빌드 통과.
- RDS inspect/apply 및 재조회 성공. 초기 터널 권한 문제는 사용자에게 부여된 admin 역할로 해결했다.
- 기존 AWS SNS/SQS 전달 검증 완료: 기준 정보 125·학습 로그 2·영상 상세 1·수강평 1, 총 129개 Outbox 이벤트의 Document 처리와 원본/사본 payload 해시 일치 확인. learner01/integer-m1의 연결 검증용 데모 후기 1개와 학습 활동 2개는 검증 표시와 함께 남겼다. 실제 학부모 메일은 발송하지 않았다.
- 중단 후에는 이미 published/processed된 이벤트를 재생성하지 않고 이어서 처리했다. 최종 비교 도구의 누락 import를 수정한 후 125건 및 129건 비교를 통과했다.
- 공개 Papers API 로그인/문서 요청은 실제 EKS 서비스에서 검증했다. LMS는 임시 로컬 프로세스+RDS로 검증했으며 공용 LMS 웹의 전체 사용자 동선은 아직 검증되지 않았다.
- 남은 완료 조건: main에 선행 LMS 기능 반영 → API/워커 Pod Identity·배포 → 웹의 LMS_API_URL/LMS_WEB_ORIGIN 반영 → 공용 LMS 전체 동선 검증. 정식 두 큐 구성을 사용할 때는 상세 큐/필터 적용도 선행한다.
- 최종 조회 시 기본 큐와 DLQ 모두 visible/in-flight 0건. 임시 LMS API(14030)와 RDS 터널(13306)은 종료했고, 임시 관리자 kubeconfig도 삭제했다. 상시 서버 프로세스나 RDS/rds-proxy 리소스를 중지하지 않았다.
- 이 브랜치는 PR #147 후속이다. #142/#143/#147과 main의 인프라 변경을 배포 전에 통합해야 한다.

근거: [RDS TLS 공식 문서](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html), [SNS 필터 공식 문서](https://docs.aws.amazon.com/sns/latest/dg/sns-subscription-filter-policies.html). SNS 필터 변경은 전파 시간이 있으므로 apply 직후 성공을 단정하지 않는다.

## LMS API CI 확인 (PR 생성 시점)

main의 `.github/workflows/lms_api.yaml` 및 `apps/lms_api/Dockerfile`은 이미 존재한다. CI는 검사 후 ARM 이미지를 ECR `papers/lms-api:<sha>`에 게시하고 GitOps 이미지 태그 갱신을 시도한다. 따라서 CI를 새로 만드는 작업은 필요하지 않다.

다만 현재 main에는 `infra/argocd/applications/lms-api/resources/deployment.yaml`이 없으며, CI도 해당 파일이 없으면 태그 갱신을 건너뛰도록 작성되어 있다. 인프라 담당의 Deployment/Service·DB 환경·Pod Identity·워커 구성 및 LMS 웹 환경변수 반영이 남아 있다.

자동 실행 경로 필터는 `apps/lms_api/**`뿐이다. 이번 공유 `packages/server` 변경만 따로 머지하는 경우에는 자동 이미지 갱신을 보장하지 않으므로 기존 CI를 수동 실행하거나 공유 패키지 트리거 보완을 인프라/하네스 담당과 확인한다. 이 작업에서 CI 실행·수정은 하지 않았다.
