# AI Lab

LMS 학생 챗봇 바둑이에 사용할 후보 모델을 교체하며 비교 실험하고 결과를 보고서로 남기는 별도 서비스다. 현재는 역할을 정리한 README만 있다.

- 초기 화면은 같은 CSV 하나와 세 후보 모델 비교를 출발점으로 한다. 구체적인 평가 데이터·지표·선정 기준은 AI 팀이 정한다.
- 실험 실행·모델 교체·배포 설정은 YAML 중심으로 검토한다. 호환되는 모델은 vLLM과 Kubernetes Deployment·Service로 한 모델씩 교체하는 방안을 기본안으로 둔다. Kubeflow와 KServe는 제외한다. [GPU와 모델 교체](../../tracks/infra/docs/architecture-v8.md#gpu와-ai-lab-모델-교체)
- AI Lab은 실험 결과를 소유한다. 보고서 생성 요청 시 결과를 Document에 전달하고 보고서 생성·조회·내보내기와 승인 관리는 Document가 담당한다. Papers 대시보드는 `apps/papers_web`에서 제공한다.
- 팀별 문서와 정책은 `tracks/ai`에 두고 애플리케이션 코드는 이 경로에 둔다.

제품 기준은 [기획서 v8](../../docs/product/Papers_기획서_v8.md), 서비스 경계와 미확정 항목은 [SPEC](../../docs/SPEC.md)을 따른다.

## 평가 실행 방향

- 미리 준비한 프롬프트 CSV를 선택하거나 사용자가 CSV를 업로드한다.
- 모델 A, B, C를 순서대로 평가하며 각 모델에 같은 초당 N건 요청 옵션을 적용한다.
- 맥락 유지 또는 비유지를 선택한다. 유지 시 여러 대화를 구분하여 각 대화의 맥락을 따로 유지하고, 비유지 시 각 프롬프트는 독립적으로 처리한다.
- CSV 형식, 대화 구분 방법, 요청 속도 제한의 세부 동작과 평가지표는 AI 담당이 설계한다.

- 바둑이에 적용할 모델은 담당자가 선정하며 자동 교체하지 않는다. LMS 적용 방법은 설계 필요다.

## 평가 취소

`POST /v1/runs/{run_id}/cancel` — Identity 쿠키와 `X-CSRF-Token` 필요. 본인 LAB 실행만 가능하며 202 `RunResponse`를 반환한다. `status`는 `cancelling` → `cancelled`; 기존 `GET /v1/runs/current`로 상태를 확인한다. 반복 요청은 멱등, 완료된 일반 실행은 409, 타인 실행은 404다. 취소된 실행은 재개/보고서 생성 불가, 완료된 결과 조회는 유지한다.

운영 API 배포 전에 **AI LAB 스키마**에 `migrations/001_run_cancellation.sql`을 한 번 적용해야 한다. nullable 컬럼 2개를 추가하며 기존 status CHECK를 바꾸지 않는다. SQLite는 기동 시 누락 컬럼을 추가한다. 취소 중에는 새 실험을 시작할 수 없다. HTTP 실행 중 요청은 timeout/응답까지 기다리며, GPU 정리 실패나 프로세스 종료 시 자동으로 성공 처리하지 않는다. [설계·장애 복구](../../tracks/ai/docs/adr/ADR-20261217-ailab-cancellation.md)를 따른다.
