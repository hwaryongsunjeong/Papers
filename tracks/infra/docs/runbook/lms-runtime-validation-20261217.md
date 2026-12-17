# LMS runtime 운영 검증 — 2026-12-17

> **최종 결과: 배포 및 실제 전달 검증 완료** (2026-12-17 11:35~11:37 KST).
> 아래 단계별 기록의 “대기/미완료”는 당시 상태이며, 최종 결과는 이 요약과 마지막 절을 기준으로 한다.
> #164/#165/#166/#168 모두 main 반영. LMS API·웹 및 이벤트 워커 정상, 두 검증 이벤트의 Document 저장 확인.

## 실제 적용

클러스터 papers / us-east-1. 운영자 papers-user4, Kubernetes 인증만 papers-eks-admin.
이미지 LMS API·Document: ed4d550a3d7eac8789ae2a53376d62e80a05f646.
새 리소스만 수동 적용했으며 main 머지 뒤 Argo CD가 인계받아야 한다.

| 항목 | 결과 |
|---|---|
| LMS API | Ready 1/1, 재시작 0 |
| ESO papers/lms/db | SecretSynced=True; 비밀값 출력 없음 |
| DB | svc_lms / lms, TLS_AES_256_GCM_SHA384 |
| migrations | 001~006 이미지 SQL SHA256 = RDS 이력 |
| health/tracks/learners | 200 / 200(6개) / 200(5명) |
| Document publisher | Ready 1/1, 기존 대기 2건 published, pending=0/blocked=0 |
| LMS publisher / Document receiver | 0개, IAM/상세 큐 반영 대기 |
| 웹 환경변수 | 배포 파일 준비, main GitOps 반영 대기 |

## 실제 API 학습 이벤트

- 시간: 2026-12-17T02:04:27.794Z
- 기존 데모 learner01 / fraction-5-v1, video_start, watched_sec=0 (완료·퀴즈 점수 생성 없음).
- log_id: `68c51357-f07c-4a6b-a17d-e0542fa2a25b`
- log event_id: `208e4229-cb0e-44e2-93ad-8dc3548a19d5`
- detail event_id: `6aab548e-8e39-47ce-aa76-b6a38b62956b`
- API 최초/동일 요청 재전송 모두 200, 공유 Zod 응답 검증, 응답 동일, 원본 log 1행.
- 잘못된 Origin 403.
- **Outbox 2건 published_at=NULL. SNS→SQS→Document 최종 수신 검증은 아직 미완료.**
- 계속 검증할 때 이 event_id를 추적한다. 검증 레코드를 임의 삭제하거나 새 log_id를 반복 생성하지 않는다.

## 변경 검증

- Kubernetes server dry-run: LMS 리소스, Document 신규 worker/config/SA, 웹 Deployment, LMS Argo Application 통과.
- root Argo Kustomize 렌더 및 git diff --check 통과.
- Terraform 1.17.3 foundation/data/cluster validate 통과 (임시 복사본에서 실행, 운영 apply/plan 아님).
- 기존 lock 파일은 Linux 전용 체크섬이어서 macOS 설치 시 불일치했다. 임시 복사본에서 공식 서명 provider를 초기화해 검증했으며 저장소 lock은 수정하지 않았다.
- IAM Access Analyzer: LMS trust·publisher permission·Document 확장 permission·신규 detail SQS policy 모두 findings 0.
- IAM simulation: 현재 papers-user4는 큐 생성, SNS 구독 설정, 역할 생성/정책 변경/PassRole, Pod Identity association 생성 implicitDeny.

## 남은 적용

[ADR](../adr/ADR-20261217-lms-event-runtime.md)의 순서대로 main → Terraform 3개 root → 구독 필터 전파 확인 → receiver/publisher 활성화 → 웹 프록시/최종 DB 수신 검증.
GitHub Terraform workflow는 main 전용이다. 에이전트 머지 금지 규칙에 따라 사람의 머지 또는 이번 PR에 대한 명시적 예외 승인이 필요하다.

장애 시 신규 worker를 0으로 내려 중지한다. 큐·DLQ·Outbox를 삭제/purge하지 않는다.

## PR #164 반영 후

- main 5ae38f2 반영. LMS 웹 프록시 /api/catalog/tracks가 503 → 200(6개)으로 전환.
- foundation 실제 plan: 3 add / 1 change / 0 destroy (LMS 역할/정책/SSM와 Document 상세 큐 권한만).
- data 실제 plan에서 필터 없는 기존 구독에도 filter_policy_scope를 지정한 오류 발견. validate에서는 발견되지 않았고 plan은 실패했으므로 data apply는 실행하지 않음.
- 후속 수정: scope를 LMS 두 구독에만 지정. 필터 있음/없음 3개 경우를 실제 provider의 격리 plan으로 검증(3 add / 0 change / 0 destroy, apply 없음).
- RDS require_secure_transport의 기존 ON 표기를 AWS가 반환하는 1로 정규화하여 실제 계획에서 드러난 범위 외 DB 설정 drift를 제거. TLS 필수 의미는 동일하며 운영 DB 변경 목적이 아님.

## 인프라 적용·이벤트 발행 및 용량 보정

- #165 머지 후 foundation apply 3 add / 1 change / 0 destroy, data apply 6 add / 1 change / 0 destroy, cluster apply 1 add / 0 change / 0 destroy 완료.
- 운영 발행 이미지/Pod Identity를 쓰는 임시 Pod로 첫 검증 이벤트를 발행. 두 Outbox 모두 attempts=1/published, 로그·상세 큐에서 각각 기대한 event_id 확인 후 visibility=0 복원(삭제 없음). 임시 Pod 삭제 완료.
- #166 머지 후 상시 LMS publisher가 공개 웹의 새 video_pause 이벤트도 발행. log_id `8242116c-f645-4adb-b600-55bf21365527`, event_time `2026-12-17T02:20:03.721Z`.
- Document receiver는 Insufficient cpu로 Pending. CPU 노드 allocatable=3920m, requests=3895m, 실제 CPU=14%. GPU taint 유지.
- 실제 publisher CPU는 Document 3m / LMS 4m. 새 이벤트 워커 3개만 requests 100m→50m 조정하고 limits 500m 유지한다. 기존 API/다른 서비스/노드 수는 변경하지 않는다.
- receiver 기동 후 두 log_id의 Document 저장 및 Inbox, DLQ를 최종 확인해야 한다.

## 최종 수신 검증 완료

- #168 merge: `3463e68ef9600d7734e0a6150b072b6a45ea2794`. 3개 이벤트 워커 CPU requests 50m 반영.
- Document receiver rollout 성공, Running 1/1, 재시작 0. 로그 `Document LMS receive: stored` 4회.
- 검증 로그 `68c51357-f07c-4a6b-a17d-e0542fa2a25b`(video_start), `8242116c-f645-4adb-b600-55bf21365527`(video_pause)가 Document에 각각 1행씩 저장됨.
- document_learning_detail도 각 log_id당 1행, document_inbox 4개 event_id가 모두 processed_at 설정됨(2026-12-17 02:35:44 UTC).
- 두 번째 로그 이벤트 ID: `95c8c89b-fa8a-43b9-86a9-7b760316ed19`, 상세 이벤트 ID: `52e393ca-96bd-4a5c-a008-b14cd6efd205`.
- LMS Outbox 검증 대상 4건 모두 attempts=1 / published_at 설정 / blocked_at 없음. 공개 웹 POST 재전송은 같은 응답을 반환했고 중복 로그·이벤트를 생성하지 않음.
- papers-document-lms-events / papers-document-lms-details / 각각의 DLQ: visible=0, in-flight=0 확인.
- LMS API·LMS 웹·Document Argo 앱 Synced/Healthy, 공개 웹 /api/catalog/tracks 최종 HTTP 200.
- 대기 중 이벤트가 있었던 검증용 임시 publisher Pod는 삭제했으며 상시 Deployment가 운영한다. DB 테스트 로그는 추적용으로 유지, 큐 purge/DB 삭제 없음.

### 적용 workflow 기록

- foundation plan `49956619645`, apply `49957044425`: 3 added / 1 changed / 0 destroyed.
- data 수정 후 plan `49957393944`, apply `49957607198`: 6 added / 1 changed / 0 destroyed.
- cluster plan `49957401402`, apply `49957607174`: 1 added / 0 changed / 0 destroyed.
- data 최초 plan `49956623641`은 필터 설정 오류로 실패; 해당 계획을 apply하지 않고 #165로 수정했다.

### 검증 범위

이번 완료는 API·웹 프록시 연결, Outbox 발행, 두 큐 라우팅, Document 수신·멱등성의 운영 확인이다.
집계 상시 워커 활성화, 학부모 메일 발송, 기타 Document 기능 전체의 완료를 의미하지 않는다.
