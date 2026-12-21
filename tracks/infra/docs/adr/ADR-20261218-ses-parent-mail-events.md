# SES 학부모 메일 전달 결과 이벤트 경로

- 상태: 적용 완료 (2026-12-18, 사용자 승인). 아래 「적용 결과」 참고.
- 관련 설계: [학부모 메일 전달·반송 결과 수신](../../../fullstack/docs/design/2026-12-18-parent-mail-delivery-events.md) §5.2

## 배경

학부모 메일의 `sent`는 SES 접수만 뜻한다. 실제 전달·반송·불만 결과를 받으려면 SES 구성 세트의 이벤트 대상이 필요하다. 현재 SES는 도메인 신원(`paperbird.cloud`)과 DKIM만 있고 구성 세트·이벤트 대상은 없다(Terraform과 실제 계정 모두 확인).

## 결정

- **새 SQS 큐·DLQ를 만들지 않는다.** SES 이벤트를 기존 `papers-document-parent-mail-jobs`(+ 기존 DLQ)로 받는다. 메일 워커가 이미 소비하는 큐이고, 볼륨이 하루 최대 200통(샌드박스 한도) 수준이라 큐를 나눌 이점보다 리소스·권한·설정 증가가 크다. 워커는 메시지 모양으로 SES 이벤트와 기존 Outbox 이벤트를 구분한다.
- **SNS 토픽은 새로 하나 만든다** (`papers-ses-parent-mail-events`). 기존 토픽은 AWS 관리형 키(`alias/aws/sns`)로 암호화돼 있는데, 이 키는 정책을 바꿀 수 없어 SES가 게시하지 못한다(AWS 문서). 기존 토픽의 암호화를 바꾸면 Outbox 발행 경로까지 영향을 받는다.
- **토픽은 전용 고객 관리형 KMS 키로 암호화한다** (`alias/papers-ses-parent-mail-events`, 자동 교체, 삭제 대기 30일). SES 이벤트에 수신 주소와 메일 헤더가 들어 있어 비암호화는 택하지 않았다. 키 정책은 계정 관리, Terraform apply 역할의 키 관리(키 정책 잠금 방지 검사 통과용), `ses.amazonaws.com`의 `GenerateDataKey*`·`Decrypt`(`aws:SourceAccount`·구성 세트 ARN 조건)만 허용한다.
- 구성 세트 `papers-parent-mail`, 이벤트 종류 SEND·DELIVERY·BOUNCE·COMPLAINT·REJECT·DELIVERY_DELAY. 토픽 정책은 계정 소유자 권한과 SES 게시(같은 조건)만 허용한다.
- 기존 메일 작업 큐 정책의 허용 토픽에 새 토픽 ARN을 추가한다. `event_consumers`의 다른 큐 정책은 바뀌지 않는다.
- 메일 워커(`papers-workload-doc-export`) IAM은 `ses:SendEmail`·`ses:SendRawEmail` 대상에 구성 세트 ARN만 추가한다. 큐 권한은 그대로다.
- Terraform CI 역할: plan·destroy 데이터 정책에 구성 세트·KMS 읽기/삭제 권한을 더한다. apply 데이터 정책(`papers-gha-tf-apply-data`)은 배포본이 5,681자로 관리형 정책 한도(6,144자)에 가깝다. 별도 정책을 만들지 않고 같은 정책 안에서 처리한다.
  - 기존 15개 구문의 `Sid`를 HCL 주석으로 바꾼다. `Sid`는 권한에 영향이 없어 기존 권한은 그대로이며 5,164자가 된다.
  - 추가 구문은 SES 구성 세트 관리(`configuration-set/papers-*`), KMS 키 생성(`aws:RequestTag/Project=Papers` 조건), 별칭(`alias/papers-*`) 세 개뿐이다. 합계 약 5,860자.
  - KMS 키 정책 수정·교체·삭제 예약 등 키 관리 권한은 IAM이 아니라 키 정책이 apply 역할에 직접 준다(키가 생기기 전에 필요한 생성·별칭 권한만 IAM에 둔다).
  - AWS 관리형 정책(`AmazonSESFullAccess`, `AmazonSNSFullAccess`, `AmazonSQSFullAccess` 등)으로 대체하는 안은 모두 `서비스:*`를 모든 리소스에 주어 권한이 크게 넓어지므로(CI 역할의 실제 메일·SMS 발송, 모든 큐 메시지 읽기 등) 택하지 않았다. `AWSKeyManagementServicePowerUser`는 `PutKeyPolicy`·`EnableKeyRotation`·`ScheduleKeyDeletion`이 없어 필요한 권한이 모자란다.
  - 다음 권한 추가 시 여유는 약 280자다. 그때는 리소스·조건이 같은 구문(`*` 대상 4개)을 합치는 방법(약 125자 절감)을 검토한다.

## 적용 순서

1. `bootstrap` (CI 역할 권한) — plan 확인 후 apply
2. `data` (구성 세트, KMS 키, 토픽, 기존 큐 구독·큐 정책) — plan 확인 후 apply
3. `foundation` (메일 워커 IAM) — plan 확인 후 apply

발송 코드가 `ConfigurationSetName`을 지정하기 전까지 이벤트가 생기지 않으므로, 앱 코드보다 먼저 적용해도 기존 큐·워커에 영향이 없다. 반대로 워커의 메시지 분기 코드가 배포되기 전에 발송 코드가 구성 세트를 지정하면 SES 이벤트가 파싱 실패로 DLQ에 쌓이므로 두 코드는 같은 릴리스에 넣는다.

## 비용·영향

- KMS 고객 관리형 키 1개(월 약 1달러와 소량의 API 요청 비용). SNS·SQS 추가 비용은 메일 볼륨 수준으로 미미하다.
- 노드·GPU·기존 토픽/큐 설정 변경 없음. 기존 메일 작업 큐의 정책만 허용 토픽이 하나 늘어난다.

## 검토한 대안

- 새 토픽 + 새 큐 + DLQ(원래 설계): 재시도·DLQ 분리 이점이 볼륨 대비 작다.
- 기존 토픽·큐 재사용: 기존 토픽 암호화를 고객 관리형 키로 바꿔야 해 Outbox 발행 권한까지 바뀐다.
- SES → EventBridge → 기존 큐: 문서상 EventBridge는 AWS 소유 키로 암호화된 SQS 대상을 지원하지 않아 현재 큐 암호화(SSE-SQS)와 호환 여부 확인이 필요하다.
- 토픽 비암호화: 권한이 단순하지만 수신 주소·헤더가 SNS에 암호화 없이 머물 수 있다.

## 검증 상태

Terraform 코드만 작성했다. `terraform fmt/validate/plan`과 실제 적용은 실행하지 않았다(저장소 규칙상 검사는 `/check` 등 사람이 입력한 스킬로만 실행하고, 적용은 수동 워크플로로 한다).

## 적용 결과 (2026-12-18)

사용자가 인프라 작업을 맡기고 plan 확인 후 apply를 승인했다. 각 단계는 저장된 plan의 SHA256·커밋(`8310da3`) 검증 후 적용됐고 삭제·교체는 없었다.

| 단계 | plan | 결과 |
|---|---|---|
| bootstrap | `50232383601-1` | `bootstrap-cicd` 정책 3개 변경(정책 크기 한도 통과), `bootstrap-identity`·`bootstrap-storage` 변경 없음 |
| data | `50232393535-1` | 추가 7(구성 세트, 이벤트 대상, KMS 키·별칭, 토픽·정책·구독), 변경 1(`papers-document-parent-mail-jobs` 큐 정책) |
| foundation | `50232403865-1` | 메일 워커 IAM 1개 변경 |

적용 후 읽기 확인: 이벤트 대상 6종 활성, 토픽 전용 KMS 키 암호화·자동 교체, 기존 메일 작업 큐 raw 구독(확인 대기 없음), 큐 정책 허용 토픽 2개.

### 발생한 문제: 이벤트 대상 생성 직후 메시지 1건

적용 직후 메일 작업 큐에 메시지 1건이 들어왔고, 메일 워커가 파싱하지 못해(`Parent mail receive deferred`) 재시도 중이다. 구성 세트를 지정한 발송은 아직 없으므로, 이벤트 대상 생성 시 SES가 토픽으로 보내는 일회성 확인 메시지로 추정한다. 재시도 5회 후 DLQ로 이동하며 실제 메일 요청과는 무관하다. "분기 코드 배포 전에는 이벤트가 없다"는 판단에서 이 확인 메시지를 고려하지 못했다. DLQ 도착 후 본문을 확인해 기록한다.

### SES 샌드박스 발송 테스트

- 운영 워커와 같은 형태(한글 제목·PDF 첨부 Raw MIME, `papers-mail-id` 태그)로 SES 메일박스 시뮬레이터(성공·반송·불만) 3통을 보냈고 모두 접수됐다(구성 세트 미지정, 실제 수신자 없음).
- 발신 도메인 `paperbird.cloud`는 발송 인증·DKIM `SUCCESS`. DNS에 DMARC·SPF(TXT)가 없어 `_dmarc` TXT(`v=DMARC1; p=none`)를 추가한다(같은 날 후속 PR).

### 후속: plan 가짜 변경 제거와 샌드박스 결정 (2026-12-18)

- DMARC 반영용 data plan(`50234150608-1`)에 예상 밖 변경 3건(구성 세트, KMS 키 정책, 토픽 정책)이 나왔다. 설정하지 않은 `delivery_options.max_delivery_seconds`를 AWS는 `0`으로 돌려주고 provider는 `null`로 맞추려 해 매 plan마다 구성 세트 변경이 생긴다. 두 정책 문서가 구성 세트 ARN 속성을 참조해, 구성 세트 변경이 대기 중이면 apply 시점에 다시 계산돼 함께 변경으로 표시된다. 실제 정책 내용은 같다.
- 정책은 이름으로 만든 구성 세트 ARN(local)을 쓰고, 구성 세트의 `delivery_options`는 `ignore_changes`로 둔다. 이 plan은 적용하지 않았다. 머지 후 다시 plan해 DMARC 레코드 1개 추가·변경 0을 확인하고 적용한다.
- SES 샌드박스는 해제하지 않고 샌드박스 안에서 팀이 실제 메일 테스트를 진행하기로 결정됐다. 프로덕션 액세스는 신청하지 않는다. DMARC는 도메인 사칭 구분용으로 유지한다.

### 이벤트 게시 일시 중지 (2026-12-18)

- DLQ로 간 첫 메시지는 SES 이벤트 대상 확인 메시지("Successfully validated SNS topic for Amazon SES event publishing.")였다.
- 팀이 샌드박스 테스트에서 구성 세트를 지정해 발송하자(05:44 구간 2통) 발송당 Send·Delivery 이벤트가 메일 작업 큐로 들어왔고, 기존 워커가 파싱하지 못해 재시도 후 DLQ로 간다. 발송 자체는 정상이다.
- 사용자 결정으로 이벤트 대상을 `enabled = false`(local `ses_parent_mail_event_publishing`)로 끈다. 메일 워커의 SES 이벤트 분기 코드(#208 설계)를 배포하는 릴리스에서 다시 켠다. 그 사이 발송 이벤트는 기록되지 않는다.
- 커밋 불일치로 거부된 DMARC apply(`50235806432-1`, 적용 전 중단)는 이 변경과 함께 새 plan으로 적용한다.

### 이벤트 게시 재개 (2026-12-18)

- 사용자 결정으로 이벤트 대상을 다시 켠다(`ses_parent_mail_event_publishing = true`). 워커 분기 코드(#208)는 아직 없으므로, 구성 세트를 지정한 발송의 이벤트는 파싱 실패 후 DLQ에 보관된다. 분기 코드 배포 후 DLQ를 원 큐로 되돌려 처리한다.
