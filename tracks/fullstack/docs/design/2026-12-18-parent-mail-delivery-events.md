# 학부모 메일 전달·반송 결과 수신 설계

- 상태: 설계 승인(사용자, 2026-12-18). 구현 전이며 DB 스키마·공개 API·인프라 변경은 팀장 확인 후 시작한다(§6).
- 결정 기록: [ADR-20261218-parent-mail-delivery-events](../adr/ADR-20261218-parent-mail-delivery-events.md)
- 트랙: fullstack (인프라 리소스는 infra 트랙과 계약으로 연결한다)
- 선행: [학부모 메일 SES 워커](../adr/ADR-20261217-parent-mail-worker.md), `apps/document/PARENT_MAIL_WORKER.md`

## 1. 목적

학부모 메일의 `sent`는 SES가 메일을 **접수**했다는 뜻일 뿐이다. 실제로 수신 서버에 전달됐는지, 반송됐는지, 보호자가 스팸으로 신고했는지는 시스템이 모른다. SES 결과 이벤트를 받아 문서 화면에 보여주고, 발송 응답을 잃어 `DELIVERY_UNKNOWN`으로 멈춘 건을 근거와 함께 해소한다. 학부모 메일 실발송을 켜기 전에 있어야 하는 기능이다.

## 2. 범위

**목표**
- SES 이벤트(Send·Delivery·Bounce·Complaint·Reject·DeliveryDelay)를 안전하게 수신해 메일별 전달 결과를 기록한다.
- 문서 화면의 기존 발송 상태 영역에 전달 결과 상태와 시각을 표시한다.
- `DELIVERY_UNKNOWN`을 SES 이벤트 근거로 `sent`로 해소한다.
- 이벤트 중복·순서 뒤바뀜·유실 재처리(DLQ)에 안전하다.

**비목표 (후속)**
- 직원 알림(앱 알림·메일·Discord 등)과 재발송·주소 수정 유도 UI. 이번에는 상태 표시만 한다.
- 수신 열람·클릭 추적(Open·Click), 구독 취소 처리.
- SES 샌드박스 해제와 발신 도메인 정책(인프라·계정 작업).
- 대시보드·집계(반송률 통계 등).

**안티 목표**
- `status`의 기존 의미(`sent` = SES 접수)와 기존 클라이언트를 깨지 않는다.
- 이벤트 처리가 중복·재발송을 일으키지 않는다. 이벤트는 읽기·기록만 하고 메일을 다시 보내지 않는다.
- 보호자 이메일 주소를 이벤트 저장소·로그에 남기지 않는다.

## 3. 현재 상태 (코드·AWS로 확인한 사실)

| 항목 | 현재 |
|---|---|
| 상태 모델 | `document_parent_mail.status`는 `queued·scheduled·processing·sent·failed·blocked·cancelled`. `sent`는 종결이며 이후 결과를 받는 경로가 없다. |
| 발송 | `SesMailSender`가 SESv2 Raw `SendEmail`을 호출한다. SDK 재시도 없음. 태그 `papers-mail-id=<메일 UUID>`를 이미 넣는다. **구성 세트(`ConfigurationSetName`)는 지정하지 않는다.** |
| DELIVERY_UNKNOWN | `send_started_at`이 커밋된 뒤 응답이 불명확하면 `failed`/`DELIVERY_UNKNOWN`으로 종결한다. `provider_message_id`는 NULL이다. 자동 재발송과 같은 버전의 새 요청을 막는다. 해소 절차는 없다. |
| SES 계정 | 샌드박스(`ProductionAccessEnabled=false`, 24시간 200통, 초당 1통). 발신 도메인 `paperbird.cloud` 인증됨. 계정 suppression(BOUNCE·COMPLAINT) 켜짐. |
| 구성 세트·이벤트 대상 | **없음** (구성 세트 0개). |
| IAM | 메일 워커 역할의 `ses:SendEmail`·`ses:SendRawEmail` 대상은 `identity/*`뿐이다. 구성 세트를 지정하면 구성 세트 ARN에도 권한이 필요하다. |
| 메시징 패턴 | `infra/terraform/data/messaging.tf`: SNS 토픽 → 소비자별 SQS + DLQ(maxReceiveCount 5), `raw_message_delivery=true`. 토픽은 `alias/aws/sns`로 암호화한다. |
| 워커 | `parent-mail/main.ts`가 due 스케줄러와 SQS 소비 루프를 한 프로세스에서 돌린다. 잠금 순서는 document → mail. |
| 공개 계약 | `packages/schemas/src/document/v2/parent-mail.ts`의 `parentMailSchema`는 `strictObject` 판별 유니온이다. 알 수 없는 키가 오면 구버전 클라이언트가 파싱에 실패한다. |
| 화면 | `ParentMailHistory.tsx`가 상태 라벨·실패 문구·이력을 그린다. `sent`면 폴링을 멈춘다. |

## 4. 접근 방식

| | 내용 | 장점 | 단점 |
|---|---|---|---|
| **A (선택)** | SES 구성 세트 → 전용 SNS 토픽 → 기존 메일 작업 큐 → 기존 메일 워커가 소비. append-only 이벤트 테이블 + 메일 행의 요약 컬럼 | 기존 SNS/SQS/DLQ 패턴. 중복·순서 안전. 해소 근거가 남는다 | 테이블·컬럼, 구성 세트·SNS 토픽·KMS 키·IAM 추가 |
| B | 같은 전송 경로, 이벤트 테이블 없이 요약 컬럼만 덮어쓰기 | 구현이 가장 작다 | 중복·역순 이벤트로 상태가 뒤로 갈 수 있고 해소 감사 근거가 없다 |
| C | SNS HTTPS 웹훅을 Document API에 직접 연결 | 큐·소비자 불필요 | 외부 노출 엔드포인트·서명 검증이 필요하고 장애 시 유실. DLQ 없음. 기존 구조와 어긋남 |

A를 선택한다(사용자 승인). 실발송 직전 안전장치라서 이력과 해소 근거가 남는 편이 낫다고 판단했다.

## 5. 설계

### 5.1 흐름

```
SendEmail(ConfigurationSetName=papers-parent-mail, Tags: papers-mail-id)
   → SES 구성 세트 이벤트 대상
   → SNS 토픽 papers-ses-parent-mail-events (전용 고객 관리형 KMS 키로 암호화)
   → 기존 SQS papers-document-parent-mail-jobs (+ 기존 -dlq, raw delivery)
   → 기존 메일 워커 루프가 메시지 모양으로 분기
        ├ SES 이벤트(eventType·mail 필드) → 배송 결과 처리(새)
        │    ├ 파싱·검증(Zod) → 정규화 이벤트
        │    ├ document_parent_mail_delivery_event INSERT (dedup_key unique)
        │    └ document_parent_mail 요약 컬럼 갱신 / DELIVERY_UNKNOWN 해소
        └ 그 외 → 기존 Outbox 이벤트(requested·cancelled·dispatch) 처리
   → API(parentMail.delivery) → 문서 화면 배지
```

새 큐는 만들지 않는다. 기존 메일 작업 큐에 SES 토픽 구독을 하나 더 추가하고, 기존 `start:parent-mail-worker` 루프가 받은 메시지의 모양으로 처리기를 고른다. 별도 Deployment도 만들지 않는다(워커 Pod 하나를 유지해 CPU 여유를 지킨다). 하루 최대 200통(샌드박스 한도) 수준의 볼륨이라 큐와 DLQ를 나눌 이점보다 리소스·권한·설정 증가가 더 크다고 판단했다(2026-12-18 사용자 결정, 1안).

### 5.2 인프라 계약 (infra 트랙에 전달)

| 리소스 | 값·조건 |
|---|---|
| SES 구성 세트 | `papers-parent-mail` |
| 이벤트 대상 | 구성 세트 → SNS 토픽. 이벤트 종류: `SEND`, `DELIVERY`, `BOUNCE`, `COMPLAINT`, `REJECT`, `DELIVERY_DELAY` |
| SNS 토픽 | 새 토픽 `papers-ses-parent-mail-events` 하나만 만든다. 토픽 정책에 `ses.amazonaws.com`의 `sns:Publish`를 `AWS:SourceAccount`·구성 세트 ARN 조건으로 허용. |
| 토픽 암호화 | 전용 고객 관리형 KMS 키 `alias/papers-ses-parent-mail-events`(자동 교체). 키 정책에 `ses.amazonaws.com`의 `kms:GenerateDataKey*`·`kms:Decrypt`를 같은 조건으로 허용. 기존 토픽의 AWS 관리형 키(`alias/aws/sns`)는 키 정책을 바꿀 수 없어 SES가 게시하지 못한다(AWS 문서 확인). SES 이벤트에 수신 주소·메일 헤더가 들어 있어 비암호화 대신 고객 관리형 키를 쓴다. |
| SQS | **새 큐 없음.** 기존 `papers-document-parent-mail-jobs`(+ 기존 DLQ, maxReceiveCount 5)에 새 토픽을 `raw_message_delivery=true`로 구독한다. 큐 정책의 허용 토픽에 새 토픽 ARN을 추가한다. |
| IAM(메일 워커 역할) | 큐 권한은 기존 그대로. **`ses:SendEmail`·`ses:SendRawEmail`의 resources에 `configuration-set/papers-parent-mail` ARN 추가** |
| IAM(Terraform CI 역할) | plan·destroy 데이터 정책에 구성 세트·KMS 읽기/삭제 권한 추가. apply 데이터 정책(`papers-gha-tf-apply-data`)은 크기 한도(6,144자)에 맞추려고 `Sid`를 주석으로 바꾸고(권한 변화 없음) 구성 세트 관리·KMS 키 생성·별칭 권한만 추가한다(약 5,860자). KMS 키 관리 권한은 키 정책이 apply 역할에 직접 준다. |
| 앱 설정(ConfigMap) | `DOCUMENT_PARENT_MAIL_SES_CONFIGURATION_SET`만 추가(큐 URL은 기존 값 재사용). 코드가 이 값을 읽도록 구현할 때 함께 넣는다. |

SES 계정이 샌드박스여도 구성 세트·이벤트 게시는 동작한다. 발송 코드가 `ConfigurationSetName`을 지정하기 전까지는 이벤트가 생기지 않으므로, 인프라를 먼저 적용해도 기존 큐와 워커에 영향이 없다.

**같은 큐를 쓰는 데 따른 규칙**

- 워커는 메시지를 JSON으로 읽은 뒤 SES 이벤트 모양(`eventType`과 `mail` 필드)이면 배송 결과 처리기로, 아니면 기존 `parentMailEventSchema` 처리기로 보낸다. 어느 쪽에도 맞지 않으면 형식 오류다.
- **배포 순서 제약**: 분기 코드가 배포되기 전에 SES 이벤트가 들어오면 기존 파서가 실패해 DLQ로 간다. 발송 코드의 구성 세트 지정은 분기 코드와 같은 릴리스에 넣는다.
- DLQ를 기존 작업과 공유한다. DLQ 메시지는 본문 모양으로 구분하고, 재처리할 때는 원 큐로 되돌린다.

### 5.3 DB 마이그레이션 022

새 테이블 `document_parent_mail_delivery_event` (append-only):

| 컬럼 | 설명 |
|---|---|
| `id` BIGINT AI PK | |
| `mail_id` CHAR(36) NOT NULL, FK `document_parent_mail(id)` | 태그 `papers-mail-id` 값 |
| `provider_message_id` VARCHAR(200) NOT NULL | 이벤트의 `mail.messageId` |
| `event_type` VARCHAR(12) NOT NULL | `send·delivery·delay·bounce·complaint·reject` |
| `occurred_at` DATETIME(3) NOT NULL | 이벤트 본문의 발생 시각(UTC) |
| `detail` VARCHAR(40) NULL | 반송 유형/하위 유형(`Permanent/General` 등), 불만 유형, 지연 유형. 자유 텍스트·주소 없음 |
| `dedup_key` CHAR(64) NOT NULL UNIQUE | 아래 5.4 |
| `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) | |
| 인덱스 | `(mail_id, occurred_at, id)` |

`document_parent_mail` 컬럼 추가 (모두 NULL 허용, 기존 행·API 영향 없음):

| 컬럼 | 설명 |
|---|---|
| `delivery_status` VARCHAR(12) NULL | `delayed·delivered·bounced·rejected·complained`. NULL이면 결과 대기 |
| `delivery_detail` VARCHAR(40) NULL | 요약을 만든 이벤트의 `detail` |
| `delivery_updated_at` DATETIME(3) NULL | 요약을 만든 이벤트의 `occurred_at` |

CHECK: `delivery_status IS NULL OR delivery_status IN (...)`, `event_type IN (...)`. 기존 `status` CHECK·이력 action CHECK는 변경하지 않는다.

### 5.4 이벤트 파싱·정규화

- Zod 스키마를 `packages/schemas`에 둔다(`parentMailDeliveryEventSchema`). SES 이벤트 JSON의 필요한 필드만 검증한다: `eventType`, `mail.messageId`, `mail.tags['papers-mail-id'][0]`(UUID), 종류별 시각(`delivery.timestamp`, `bounce.timestamp`, `complaint.timestamp`, `deliveryDelay.timestamp`, `mail.timestamp`/`reject`는 `mail.timestamp`), 종류별 상세.
- 수신자 주소 등 개인정보 필드는 파싱 결과에서 버린다. 저장·로그에 쓰지 않는다.
- SNS 봉투(`Type`, `Message`)로 오면 한 단계 풀어서 같은 스키마로 검증한다. raw delivery가 기본이지만 설정 실수에도 견디게 한다.
- `dedup_key = sha256(mail_id | provider_message_id | event_type | occurred_at | feedbackId 또는 '')`. 같은 이벤트가 SNS/SQS에서 다시 와도 한 건만 기록한다. `feedbackId`는 Bounce·Complaint에 있다.
- 태그가 없거나 UUID가 아니면 형식 오류다. ACK하지 않아 큐 redrive로 DLQ에 간다(기존 잘못된 메시지 정책과 동일).
- `mail_id`에 해당하는 행이 없으면 경고 로그(메일 UUID 없이 개수만) 후 ACK한다. 이 구성 세트는 우리 발송에만 쓰므로 정상 경로에서는 발생하지 않는다.

### 5.5 요약 상태 병합 규칙 (순서 무관)

이벤트 → 후보 상태와 순위:

| 이벤트 | 후보 `delivery_status` | 순위 |
|---|---|---|
| Send | (요약 변경 없음, 기록만) | – |
| DeliveryDelay | `delayed` | 1 |
| Delivery | `delivered` | 2 |
| Bounce | `bounced` | 3 |
| Reject | `rejected` | 3 |
| Complaint | `complained` | 4 |

요약은 **순위가 현재보다 높거나, 같고 `occurred_at`이 더 늦은 이벤트일 때만** 교체한다. 결과는 도착 순서와 무관하게 같고(교환·결합 가능), 같은 이벤트를 다시 적용해도 변하지 않는다. 예: Delivery 뒤에 Complaint가 오면 `complained`, 늦게 온 DeliveryDelay는 `delivered`를 덮지 못한다. `bounced`의 하위 유형(Transient/Permanent 등)은 `delivery_detail`로 구분해 화면에서 문구만 달리한다.

### 5.6 DELIVERY_UNKNOWN 해소

조건: 메일 `status='failed' AND error_code='DELIVERY_UNKNOWN'` 이고 `provider_message_id IS NULL` 일 때 **어떤 유효한 이벤트든** 도착하면(SES가 접수한 증거) 한 트랜잭션에서:

1. `status='sent'`, `sent_at`=`mail.timestamp`(없으면 이벤트 시각), `provider_message_id`=이벤트의 `mail.messageId`, `error_code=NULL`, `version+1`. `last_error_code`는 `DELIVERY_UNKNOWN`으로 남긴다.
2. 이력에 `sent` 액션 1건(버전당 한 건 규칙 유지).
3. 요약 병합(5.5)을 이어서 적용한다.

`sent` 상태 메일에 도착한 이벤트는 `provider_message_id`가 같을 때만 반영한다. 다르면 이벤트 행은 `mail_id` 기준으로 기록하되 요약은 바꾸지 않고 경고 로그를 남긴다(다른 발송의 이벤트일 가능성).

**경합 (이벤트가 먼저 도착하는 경우)**: 이벤트가 워커의 `sent` 커밋보다 먼저 도착해 메일이 아직 `processing`(`send_started_at` 있음, `provider_message_id` NULL)이면, 이벤트 행과 요약 컬럼만 기록하고 상태는 건드리지 않는다. 워커가 이어서 `sent`를 커밋하면 정상이다. 그 뒤 워커가 중단돼 `DELIVERY_UNKNOWN`으로 종결되면 승격 트리거(이벤트 도착)가 이미 지나갔으므로, 기존 due 스케줄러 루프에 **조정 단계**를 둔다: `status='failed' AND error_code='DELIVERY_UNKNOWN'`이면서 이벤트 행이 있는 메일을 찾아 위 승격을 적용한다. 같은 승격 함수를 쓰며 여러 번 실행해도 결과가 같다(멱등).

락 순서는 기존 규칙과 같다: 메일 행으로 `document_id`를 찾고(락 없음) → document → mail 순으로 잠근 뒤 상태를 다시 읽는다. 해소는 재발송을 일으키지 않는다. 이후 같은 문서 버전의 새 요청은 `sent` 때문에 계속 막힌다(기존 동작).

### 5.7 발송 쪽 변경

- `SesMailSender`가 `ConfigurationSetName`을 `SendEmailCommand`에 넣는다(설정값 `DOCUMENT_PARENT_MAIL_SES_CONFIGURATION_SET`).
- 구성 세트 이름이 비어 있으면 워커 기동을 실패시키고, 접수 플래그(`REQUESTS_ENABLED`)가 켜져 있으면 더 엄격히 막는다. 이벤트 없이 실발송을 열면 `DELIVERY_UNKNOWN`을 영영 해소하지 못하기 때문이다.

### 5.8 공개 API 계약

- `parentMailSchema`의 `sent` 변형에 선택 필드 `delivery`를 추가한다:
  `delivery?: { status: 'delayed'|'delivered'|'bounced'|'rejected'|'complained'; detail: string | null; occurred_at: ISO8601 }`
- `status`·`can_cancel` 등 기존 필드와 의미는 그대로다. 목록·단건 조회가 같은 뷰를 쓰므로 둘 다 반영된다.
- `strictObject`라서 새 키를 구버전 클라이언트가 거부한다. **배포 순서: 웹(스키마 지원) 먼저 또는 동시, 그다음 API/워커**. 이벤트는 구성 세트가 활성화되기 전에는 흐르지 않으므로 순서를 지키기 쉽다.
- 이력 API는 변경하지 않는다. 전달 이벤트는 이력에 넣지 않고 요약만 노출한다(YAGNI). 원본 이벤트는 DB에 남아 필요하면 후속으로 노출한다.

### 5.9 화면 (기존 디자인 유지)

`ParentMailHistory.tsx`의 상태 영역에서 `sent`일 때만 전달 결과를 표시한다. 기존 라벨·배치·색 토큰을 재사용한다.

| `delivery` | 표시 문구 | 톤 |
|---|---|---|
| 없음 | 발송 접수 완료 · 전달 결과를 기다리는 중이에요. | 보조 |
| `delivered` | 수신 서버에 전달됐어요. (열람 여부는 알 수 없어요.) | 보조 |
| `delayed` | 전달이 지연되고 있어요. SES가 재시도 중이에요. | 보조 |
| `bounced` | 반송됐어요. 보호자 주소를 확인해 주세요. (Transient면 "일시적으로 반송됐어요.") | 경고 |
| `rejected` | 메일 서비스가 발송을 거부했어요. | 경고 |
| `complained` | 보호자가 스팸으로 신고했어요. 추가 발송은 피해 주세요. | 경고 |

- 요청 목록(`ParentMailActions.tsx`의 상태 줄)에서도 `sent` 항목 뒤에 같은 결과 라벨(짧은 형태: 전달됨·지연·반송·거부·신고)을 붙인다. 문구와 라벨 매핑은 `ParentMailHistory.tsx`의 한 곳에서 내보내 재사용한다.
- 결과가 없거나 `delayed`이면 `sent_at`으로부터 30분간 30초 주기로 폴링한다. 이후에는 멈춘다.
- `DELIVERY_UNKNOWN` 문구는 "SES 결과 이벤트가 오면 자동으로 확인돼요"로 보강한다.
- 재발송·알림 버튼은 넣지 않는다.

### 5.10 오류 처리와 재처리

- 처리 성공·중복·무관한 이벤트는 ACK한다.
- DB 일시 오류·잠금 경합은 ACK하지 않고 재시도한다. 5회 수신 후 DLQ로 간다.
- 형식 오류는 ACK하지 않아 같은 경로로 DLQ에 간다.
- DLQ 메시지는 사람이 원인을 고친 뒤 원 큐로 되돌리면 같은 `dedup_key`로 안전하게 재처리된다. DLQ는 기존 메일 작업과 공유하므로 본문 모양(SES 이벤트 여부)으로 구분한다.
- 요약은 이벤트 테이블에서 다시 계산할 수 있다(복구 스크립트는 후속, 병합 규칙이 순서 무관이라 단순 재적용으로 충분하다).

### 5.11 보안·개인정보

- 이벤트 본문은 수신자 주소를 포함하지만 파싱 단계에서 버린다. 저장·로그 금지.
- 소비자는 기존 메일 작업 큐만 읽는다. 다른 서비스 DB는 읽지 않는다.
- 이벤트 출처는 큐 정책(허용한 두 SNS 토픽 ARN 조건)과 SNS 토픽 정책·KMS 키 정책(SES 구성 세트 조건)이 보장한다. 큐에 임의 메시지가 들어와도 `mail_id`·`messageId` 일치 규칙과 UUID 검증을 통과해야 반영된다.
- 요약 병합은 순위 상승만 허용하므로, 위조 이벤트가 있어도 `status`를 되돌리거나 재발송을 유발하지 못한다(최악은 잘못된 배지 표시).

### 5.12 검증 계획

- **단위**: 정규화·dedup_key·병합 규칙(모든 이벤트 순서 조합, 중복 적용)·SNS 봉투 풀기.
- **통합(실제 MySQL 격리 테이블)**: 이벤트 소비 → 요약·해소·락 순서·중복 ACK·형식 오류·무관 메일. 기존 `check-parent-mail-api.mjs` 패턴을 따른다.
- **계약**: 공유 Zod 라운드트립. 기존 클라이언트용 응답(전달 결과 없음)이 그대로 통과.
- **프론트**: 상태별 문구·폴링 중단 조건·모바일 390px·기존 라벨 유지.
- **AWS 실검증(SES 샌드박스에서도 가능)**: 메일박스 시뮬레이터 주소 `success@`·`bounce@`·`complaint@simulator.amazonses.com`로 전달·반송·불만 경로를 실제 이벤트로 확인한다. 실제 보호자 주소로는 보내지 않는다. 단, 이 검증을 위한 발송 경로(접수 플래그·동의·수신자)는 격리 데이터로 만든다.

### 5.13 배포 순서

1. (infra) CI 역할 권한(bootstrap) → 구성 세트·KMS 키·토픽·기존 큐 구독(data) → 메일 워커 IAM(foundation). 코드 변경 전에도 무해하다(이벤트가 아직 없다). Terraform 코드는 작성했고 적용은 별도 승인 후 수동 워크플로로 한다.
2. 마이그레이션 022 운영 적용(팀장 확인·ADR 필요). 컬럼은 NULL 허용이라 기존 코드와 호환.
3. 웹 배포(스키마가 `delivery`를 허용).
4. Document API·메일 워커 배포(새 소비자, 구성 세트 지정 발송).
5. 시뮬레이터 주소로 실검증.
6. 결과 확인 후 실발송 활성화 판단(샌드박스 해제와 별도 결정).

## 6. 팀장 확인이 필요한 항목

루트 CLAUDE.md §3에 따라 구현 시작 전 확인한다.

- DB 스키마: 마이그레이션 022(테이블 1개 + 컬럼 3개).
- 공개 API 계약: `parentMail.delivery` 선택 필드 추가, `strictObject` 때문에 배포 순서 제약.
- 배포 설정·인프라: SES 구성 세트, SNS 토픽과 전용 KMS 키, 기존 큐 구독·큐 정책, 메일 워커·Terraform CI IAM 변경. 새 큐는 없다. infra 트랙 승인.

## 7. 제 판단으로 정한 값 (바로잡아 주세요)

| 항목 | 정한 값 | 이유 |
|---|---|---|
| 해소 방식 | `DELIVERY_UNKNOWN`을 `sent`로 승격 | `sent` = SES 접수의 기존 의미와 일치하고, 같은 문서 버전 중복 요청 차단이 유지된다. 대안은 `failed`를 유지하고 배지만 덧붙이는 것이지만 사용자에게 "실패"와 "전달됨"이 함께 보여 혼란스럽다. |
| 해소 이력 | 새 action 없이 기존 `sent` 사용 | 이력 CHECK 변경을 피한다. 근거는 이벤트 테이블에 남는다. |
| 구독 이벤트 | Send·Delivery·Bounce·Complaint·Reject·DeliveryDelay | 열람·클릭은 비목표. Send는 해소용. |
| 병합 순위 | 지연 < 전달 < 반송·거부 < 불만 | 불만과 반송은 이후 발송 판단에 더 중요하다. |
| 폴링 | 발송 후 30분, 30초 주기 | 보통 수초~수분 안에 결과가 온다. 이후엔 사용자가 새로고침한다. |
| 구성 세트 필수 | 이름이 없으면 워커 기동 실패 | 이벤트 없이 실발송을 열지 않기 위해. |
| 이력 노출 | 전달 이벤트는 이력 API에 넣지 않음 | 범위를 상태 표시로 제한. |

## 8. 열린 사항 (구현 단계에서 확정)

- (결정됨, 2026-12-18) SNS 토픽 암호화는 전용 고객 관리형 키. 큐는 기존 메일 작업 큐 재사용.
- 이벤트 테이블 보관 기간(예: 90일 후 삭제)은 데이터 보관 정책이 정해질 때 함께 결정한다.
- 재발송·알림 후속 작업은 이 설계의 `delivery_status`를 그대로 입력으로 쓸 수 있다.
