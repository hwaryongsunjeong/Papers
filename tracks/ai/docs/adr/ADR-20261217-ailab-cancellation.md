# AI LAB 평가 취소

- 상태: 사용자 요청으로 구현. 운영 배포·마이그레이션은 별도.
- 범위: AI LAB API/실행기와 기존 Papers 평가 화면. 공유 Qwen 기동·후보 모델 추가·보고서 계약 변경은 제외.

## 결정

본인 LAB 평가에 `POST /v1/runs/{run_id}/cancel`을 제공한다. Identity 세션 및 CSRF 토큰을 확인하고, 다른 사용자의 실행은 404, LAB 외 사용자는 403, 종료된 평가는 409로 거절한다. 반복 취소는 202와 현재 상태를 반환한다.

DB의 기존 running/done/failed CHECK는 유지한다. nullable `cancel_requested_at`, `cancelled_at`으로 공개 상태 cancelling/cancelled를 도출한다. 운영에서는 `apps/ailab/migrations/001_run_cancellation.sql`을 API 이미지보다 먼저 적용한다. 이전 앱에는 컬럼 추가가 호환되지만 취소 요청 처리는 새 실행기에서만 지원하므로 배포 중 실험을 시작하지 않는다.

취소는 cooperative 방식이다. 모델 로딩 health 대기, 문항 발송, RPS 대기, Judge 배치, 포화 측정에 체크포인트를 둔다. 이미 발송된 동기 HTTP 호출은 응답/timeout까지 기다린다. 취소 접수와 결과 저장은 부모 실행 행 잠금으로 직렬화하여 늦은 응답·지표 저장을 막는다. 실행 종료 쓰기도 취소를 덮어쓰지 않는다.

실행 중이던 요청이 모두 멈추고 후보 모델 release가 끝나야 cancelled로 전환한다. release 실패 시 cancelling을 유지하여 새 평가·재개를 막고 로그로 알린다. 공유 vllm-shared는 release 대상이 아니다. 기존 후보 Deployment 허용 목록만 사용한다.

완료된 슬롯 결과는 유지한다. 미완료 슬롯은 failed, 실행은 cancelled로 반환하며 재개/보고서 생성을 거절한다. 화면은 취소 중 버튼을 비활성화하고 취소 결과를 완료 결과와 구별한다. 데이터 없는 취소 슬롯의 상세 버튼도 비활성화한다.

## 장애 한계와 운영 복구

프로세스가 취소 처리 중 종료되거나 GPU 정리가 실패하면 DB의 cancelling은 유지된다. 기존 orphan resume 경로로 평가를 다시 시작하지 않는다. 자동 강제 정리는 다른 사용자의 평가 모델까지 내릴 수 있으므로 수행하지 않는다. 운영자가 API 실행 스레드/Pod와 후보 Deployment 상태를 확인해 잔여 실행을 중단하고 후보 replicas=0을 확인한 뒤, 해당 실행에 한해 repository.finish_cancelled(run_id)로 완료 처리한다. 공유 Qwen은 내리지 않는다. 이 복구는 이번 검증에서 실제 운영에 실행하지 않았다.

## 검증

SQLite 실제 DB/FastAPI HTTP + 제어 가능한 실행기로 취소 중 재접속, 소유권/부서/CSRF, 중복 요청, 늦은 결과 차단, 다음 문항 차단, 로딩 중 취소, 정리 완료 전 상태, 정리 실패, 완료된 평가 거절, 재개·보고서 차단을 확인한다. 실제 GPU 취소를 검증했다는 의미는 아니다.
