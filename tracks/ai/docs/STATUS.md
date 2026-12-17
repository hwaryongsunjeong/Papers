# AI STATUS

## 2026-12-17 취소 기능 운영 DB 반영

- #198 머지 및 운영 ailab 001 마이그레이션 완료. 실제 RDS의 격리 실행으로 취소 repository 동작을 검증하고 임시 데이터를 정리했다. AI LAB·웹 이미지 79cdb365 발행과 main GitOps 태그 갱신을 확인했다. 사용자 지시로 EKS/GPU는 종료 유지하며 Pod 배포/운영 화면 검증은 다음 기동 후 진행한다. [운영 기록](../../fullstack/docs/operations/2026-12-17-ailab-cancellation-release.md).

## 2026-12-17 평가 취소 연결

- 사용자 요청으로 본인 평가 취소 API/화면과 cooperative 중단, 늦은 응답 저장 차단, 취소 상태 DB 보존을 구현했다. [설계·마이그레이션·복구](adr/ADR-20261217-ailab-cancellation.md). 기존 21개/취소 7개 테스트와 웹 20개, 타입/린트 및 390px 브라우저 취소 동작을 확인했다. 운영 DB 적용은 위 후속 기록 참조. 운영 Pod 배포/실제 GPU 취소 검증은 미실행.

## 현재 상태 (2026-12-17)

- 브랜치 `feat/ai/ailab-v1-service`에 `origin/main` 최신(PR #167 후보 모델 4종 vLLM Deployment 및 Gateway 라우트 포함)을 반영하고, AI Lab v1 백엔드(`apps/ailab`)를 업데이트했다.
  - **후보 모델 4종 시드 및 Gateway 라우팅 연결**: `Qwen3-14B-FP8`, `Gemma3-12B-IT-FP8`, `Llama-3.1-8B-Instruct-FP8`, `Qwen3-4B-Instruct-FP8` 4종을 `DEFAULT_CANDIDATE_MODELS`에 등록하고, `OpenAICompatRunner`가 `default_inference_options.gateway_model`(`ailab-*`)로 LiteLLM Gateway를 호출하도록 연결.
  - **DDL 정합성 확인**: `us-east-1` RDS에 적용된 `ailab` 11개 테이블과 `apps/ailab/db/repository.py`의 테이블·컬럼 일치 확인.
  - **계약 보완 (`POST /v1/runs`, 보고서)**:
    - `Idempotency-Key`(UUID) 중복 요청 재반환 및 본문 불일치 `409 IDEMPOTENCY_CONFLICT` 처리 추가.
    - 새 실행 시작 전 Document `POST /internal/v2/lab-reports/status` fail-closed 확인 추가(미수신·`processing`·`failed`·통신 장애 시 `409 REPORT_IN_PROGRESS`).
    - 보고서 Outbox 페이로드 `LabReportData`를 `contracts/specs/events.md` 형식(`models`, `samples`, `model_revision`, `loading`) 및 `traceparent` 전파에 맞춤.
  - **Outbox → SNS 발행 워커 (`apps/ailab/outbox/publisher.py`)**: `ailab_outbox` `pending` 행을 `contracts/common-rules.md` §10 공통 봉투 + SNS 속성(`type`, `version`)으로 `papers-ailab-events` 토픽에 발행하고 `published` 전환·실패 시 재시도 카운트 증가 구현(`requirements-prod.txt`에 `boto3` 추가, `Dockerfile` 반영).
  - **단위 테스트 보강**: `apps/ailab/tests/test_ailab.py`에 `Idempotency-Key`, `409 REPORT_IN_PROGRESS`(fail-closed), Outbox SNS 발행·재시도 테스트 추가.
  - 미실행: `/check` 단위 테스트·문법 검사, 실제 `us-east-1` RDS/SNS 연동 검증, PR 리뷰·머지.

## 이전 상태

- `tracks/ml`과 ABSA 범위를 폐기하고 AI 팀 문서·정책 경로를 `tracks/ai`로 정리했다.
- AI Lab은 바둑이에 사용할 후보 모델을 비교하고 결과를 보고서로 남긴다.
- 초기 비교 화면은 같은 CSV와 세 모델 비교를 출발점으로 한다.

## 다음 작업

- `/check`로 `apps/ailab` 단위 테스트·문법 검사를 실행하고 `feat/ai/ailab-v1-service` PR을 마무리한다.
- 시연용 후보 모델 3종(Llama · Qwen · Gemma) 체급 확정 및 `candidate_model` 시드·평가 CSV(함정 45문항 포함)·채점기(Judge) 구성을 마무리한다.
- 풀스택·인프라와 `papers_web` `/ai-lab` 화면 연동, `apps/ailab` EKS 배포, `vllm-ailab` GPU 스왑 구조를 연결한다.

상세 제품 결정은 [SPEC](../../../docs/SPEC.md)을 따른다.
