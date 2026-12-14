# 6단계 완료 보고서 — 영속 데이터 계층 · ESO · Qdrant

- **실행 일시**: 2026-12-10
- **적용 PR**: PR #46 (`6-1` 영속 `data` root + OIDC 데이터 계층 IAM), PR #47 (`6-2` ESO + Qdrant Argo CD 멀티소스), PR #48 (ESO·워크로드 Pod Identity IAM 권한 보완)
- **범위 조정**: 핵심 서비스(`papers_web` 등) 우선 배포를 위해 관측성 스택(Prometheus · Loki · Tempo · Alloy · Grafana)은 7단계 핵심 서비스 배포 이후(8단계)로 이관했다.

---

## 1. 6-1 영속 데이터 계층 (`infra/terraform/data/`)

`EKS Stop`/`Start` 수명 주기와 완전히 분리된 영속 리소스를 별도 Terraform root(`data`)로 구성하고, `papers-gha-tf-{plan,apply,destroy}-data` Customer Managed Policy를 부착해 인라인 정책 10,240B 한도를 회피했다.

- **실행 이력**: `bootstrap` `apply` ([#48499504835](https://github.com/hwaryongsunjeong/Papers/actions/runs/48499504835)) → `data` `plan` ([#48499721385](https://github.com/hwaryongsunjeong/Papers/actions/runs/48499721385), `57 to add`) → `data` `apply` ([#48499891549](https://github.com/hwaryongsunjeong/Papers/actions/runs/48499891549), **9m 40s, 57 added**)

| 영역 | 생성 리소스 | 실환경 검증 결과 |
|---|---|---|
| **RDS MySQL 8.0** | `papers-mysql` (`db.t4g.micro`, `20 GiB gp3`, 최대 50 GiB, 단일 AZ, Private DB 서브넷) | `available`, `8.0.46`, `Encrypted=True`, `Public=False`, `require_secure_transport=ON`, `manage_master_user_password=true` (Secrets Manager 자동 관리), Private 서브넷 CIDR에서만 3306 허용 |
| **비공개 S3 (서비스별 분리)** | `papers-document-exports-prod` (`document` 전용), `papers-ailab-artifacts-prod` (`ailab` 전용) | 퍼블릭 차단, 버전 관리, AES256, TLS 강제 정책, 미완료 멀티파트(7d)·이전 버전(30d) 수명 주기 |
| **SNS · SQS · DLQ** | `papers-lms-events` → `papers-document-lms-events`(+DLQ), `papers-document-events` → `papers-omoki-document-events`(+DLQ), `papers-ailab-events` → `papers-document-ailab-events`(+DLQ) | [contracts/README.md](../../../contracts/README.md) 기준 3개 비동기 경계, SSE 암호화, `raw_message_delivery=true`, `maxReceiveCount=5` |
| **SES 도메인 신원** | `paperbird.cloud` + Route 53 DKIM CNAME 3건 | `DkimStatus=SUCCESS`, `Verified=True` *(프로덕션 발송 샌드박스 해제는 콘솔 수동 요청 필요)* |
| **SSM Parameter Store** | `/papers/data/*` (RDS·S3·SNS·SQS·SES 비민감 엔드포인트·ARN 19종) | 정상 게시 완료 |

---

## 2. 6-2 External Secrets Operator & Qdrant

두 컴포넌트 모두 Argo CD **Multi-Source** (`sources:` — Helm 차트 + Git `values/*.yaml`) 구조로 선언했다.

- **실행 이력**: `bootstrap` `apply` ([#48507822677](https://github.com/hwaryongsunjeong/Papers/actions/runs/48507822677)) → `foundation` `apply` ([#48508266412](https://github.com/hwaryongsunjeong/Papers/actions/runs/48508266412)) → `cluster` `apply` ([#48509090755](https://github.com/hwaryongsunjeong/Papers/actions/runs/48509090755), ESO Pod Identity 연결)

| 컴포넌트 | 네임스페이스 / 차트 | 실환경 검증 결과 |
|---|---|---|
| **External Secrets Operator** | `external-secrets` (Istio 메시 제외) / `external-secrets` `2.15.0` | EKS Pod Identity(`papers-external-secrets` 역할) 연동 후 `ClusterSecretStore/aws-parameter-store`·`aws-secrets-manager` 모두 **`Valid / Ready=True`**. 임시 `ExternalSecret`으로 `/papers/data/rds/endpoint` → K8s `Secret` 실제 동기화(`SecretSynced / True`) 확인 후 정리 완료 |
| **Qdrant** | `omoki` (Istio Ambient `STRICT` mTLS) / `qdrant` `1.20.3` | `pod/qdrant-0` `1/1 Running`, `pvc/qdrant-storage-qdrant-0` `Bound` (`10Gi gp3`, **`papers.io/velero-backup=required`** 라벨 확인). 메시 내부 `http://qdrant.omoki.svc.cluster.local:6333/readyz` → **`all shards are ready`**, 메시 외부 평문 프록시 요청 → **`connection reset by peer`** (`STRICT` mTLS 차단 확인) |

---

## 3. 수동 재현 및 다음 단계

- **선행 적용 순서**: `bootstrap` → `foundation` → `data` → `cluster` → `platform` → Argo CD `root`
- **다음 단계 (7단계)**: 현재 빌드·ECR 파이프라인이 준비된 `apps/papers_web`을 먼저 EKS `papers` 네임스페이스 + `https://paperbird.cloud`로 배포하고, 이후 `identity`·`document`·`lms_web`·`lms_api`·`omoki`·`ailab` 구현이 완료되는 대로 동일 GitOps 패턴으로 순차 편입한다.
