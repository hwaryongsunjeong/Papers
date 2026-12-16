# 오목이 앱(omoki-api · omoki-indexer) EKS 배포 안내

작성: 2026-12-15 · 대상: `infra` 담당자 검토 및 적용

## 포함된 구성

1. **ECR 저장소 + OIDC 푸시 권한 (`infra/terraform/foundation/`)**
   - `ecr.tf`: `papers/omoki` (`IMMUTABLE`, `AES256`)
   - `github-oidc.tf`: `papers-github-web-ecr` 역할에 `papers/omoki` 푸시 권한 추가
2. **인덱서 Pod Identity (`foundation/omoki-workloads.tf` + `cluster/workloads.tf`)**
   - IAM 역할 `papers-workload-omoki-indexer` (`papers-omoki-document-events` SQS 소비 최소 권한)
   - SSM `/papers/workloads/omoki-indexer-role-arn`
   - EKS Pod Identity Association (`omoki` / `omoki-indexer`)
3. **Argo CD 앱 (`infra/argocd/applications/omoki/`)**
   - `omoki-api` (무저장 HTTP API, 초기 `replicas: 0`, DB 비밀번호 미주입, `/healthz`·`/readyz`)
   - `omoki-indexer` (SQS 소비자, 초기 `replicas: 0`, `strategy: Recreate`)
   - `omoki-config` ConfigMap, `omoki-api-secrets`·`omoki-indexer-secrets` ExternalSecret, ServiceAccount 2개
4. **초기 마이그레이션 Job 템플릿 (`infra/operations/omoki/migrate-job.yaml`)**
   - `python -m indexer.run --migrate`로 `rag` 스키마(`index_state`, `rag_inbox`) 생성

## 적용 순서

1. **Terraform `foundation` plan → apply**: `papers/omoki` ECR, OIDC 권한, `papers-workload-omoki-indexer` 역할·SSM 생성
2. **Terraform `cluster` plan → apply**: `omoki-indexer` Pod Identity Association 연결
3. **Secrets Manager 외부 API 키 2개 등록** (값은 콘솔/CLI로 담당자가 직접 입력):
   - `papers/omoki/deepseek`: `{"api_key": "<DEEPSEEK_API_KEY>"}`
   - `papers/omoki/openai`: `{"api_key": "<OPENAI_API_KEY>"}`
   - *(참고: `papers/omoki/db`와 `papers/ailab/llm-gateway`는 이미 존재함)*
4. **이미지 빌드·푸시**: 별도 harness PR(`.github/workflows/omoki.yaml`) 머지 후 워크플로우 1회 실행 → `papers/omoki:<sha>` 푸시 및 `deployment-api.yaml`·`deployment-indexer.yaml` 이미지 태그 자동 갱신
5. **테이블 생성 및 기동**:
   - `infra/operations/omoki/migrate-job.yaml`의 `IMAGE_TAG`를 실제 SHA로 치환해 실행 → `rag.index_state`, `rag.rag_inbox` 생성 확인
   - `deployment-api.yaml`·`deployment-indexer.yaml`의 `replicas`를 `1`로 올려 GitOps 반영
