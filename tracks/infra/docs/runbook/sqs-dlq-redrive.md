# SQS DLQ 알람 및 재처리(Redrive) 운영 런북 (DEV-05)

## 1. 대상 SQS DLQ 목록 (`us-east-1`)

모든 Consumer 큐는 `maxReceiveCount = 5` 초과 시 대응하는 DLQ(보관 기간 14일)로 자동 이동합니다.

| DLQ 이름 | 원본 Consumer 큐 | 담당 워크로드 |
|---|---|---|
| `papers-document-parent-mail-jobs-dlq` | `papers-document-parent-mail-jobs` | 학부모 메일 발송·SES 이벤트 워커 |
| `papers-document-lms-events-dlq` | `papers-document-lms-events` | LMS 학습 로그·리뷰·동의 수신 워커 |
| `papers-document-lms-details-dlq` | `papers-document-lms-details` | LMS 재생/퀴즈 상세 수신 워커 |
| `papers-omoki-document-events-dlq` | `papers-omoki-document-events` | 오목이 문서 색인 워커 |
| `papers-document-ailab-events-dlq` | `papers-document-ailab-events` | AI LAB 보고서 수신 워커 |
| `papers-doc-export-jobs-dlq` | `papers-doc-export-jobs` | PDF/CSV 비동기 내보내기 워커 |

---

## 2. 알람 구성 (Grafana CloudWatch Alert Rule)

- **Alert Rule**: `SQS DLQ Messages Detected` (Grafana Folder: `AlertManager`, UID: `fg7wae6llko3ke`)
- **메트릭**: `AWS/SQS` → `ApproximateNumberOfMessagesVisible` (`Maximum`, `period: 300s`, `us-east-1`)
- **조건**: 위 6개 DLQ 중 어느 하나라도 **5분 이상 `> 0`건** 유지 시 `warning` 알림 발송
- **Discord 연동 (1회 설정)**: Grafana → **Alerting → Contact points → Add contact point** → Type `Discord` + Webhook URL 등록 후 기본 Notification Policy에 연결

---

## 3. 장애 대응 및 Redrive(재처리) 절차

> **원칙**: DLQ를 자동 무한 재처리하면 버그 메시지가 무한 루프를 돌며 비용/장애를 유발합니다. 반드시 **① 원인 확인 → ② 수정/확인 → ③ 수동 Redrive** 순서를 따릅니다.

### Step 1. 실패 메시지 샘플 확인 (삭제하지 않고 조회만!)
- **AWS 콘솔**: `SQS (us-east-1)` → 해당 `*-dlq` 선택 → **Send and receive messages → Poll for messages** → 메시지 본문(`Body`)과 `Attributes` 확인
- **AWS CLI**:
  ```bash
  QUEUE_URL=$(aws sqs get-queue-url --profile papers-user1 --region us-east-1 \
    --queue-name "<DLQ_NAME>" --query QueueUrl --output text)

  aws sqs receive-message --profile papers-user1 --region us-east-1 \
    --queue-url "$QUEUE_URL" \
    --max-number-of-messages 5 \
    --visibility-timeout 30 \
    --attribute-names All --message-attribute-names All
  ```

### Step 2. 원인 파악 및 조치
- Grafana **Loki**에서 해당 워커 로그 조회 (`{namespace="papers", app=~"document.*"} |= "ERROR"` 등)
- **일시적 외부 장애**(RDS 재시작, SES 일시 제한, 일시적 503 등)였다면 바로 Step 3 진행
- **애플리케이션 버그/스키마 불일치**라면 패치 배포 완료 후 Step 3 진행
- **재처리하면 안 되는 오염 메시지(Poison Pill)**라면 해당 메시지만 콘솔에서 개별 삭제 후 나머지 Redrive

### Step 3. Redrive 실행 (DLQ → 원본 큐 일괄 이동)
- **AWS 콘솔 (권장 — 1클릭)**:
  1. `SQS (us-east-1)` → 해당 `*-dlq` 선택 → 우측 상단 **Start DLQ redrive**
  2. Destination: **Redrive to the source queue** (자동 선택)
  3. Velocity control: 기본값(초당 처리량 제한 필요 시 예: `10 msg/s` 설정) → **DLQ redrive** 클릭
- **AWS CLI**:
  ```bash
  DLQ_ARN=$(aws sqs get-queue-attributes --profile papers-user1 --region us-east-1 \
    --queue-url "$QUEUE_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)

  aws sqs start-message-move-task --profile papers-user1 --region us-east-1 \
    --source-arn "$DLQ_ARN"
  ```

### Step 4. 정상 처리 확인
- 약 1~3분 뒤 Grafana `AWS SQS` 대시보드 또는 콘솔에서 DLQ `Messages Available = 0` 및 워커 에러 로그 0건 확인.
