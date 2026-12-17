# AI LAB 취소 기능: 운영 DB 적용 및 이미지 발행

## 범위

사용자가 PR #198 머지를 승인했다. 작업 시작 시 별도 EKS Stop 실행이 클러스터를 제거 중이었고, 사용자는 **오늘은 EKS 종료 유지, DB 적용·이미지 발행까지만** 진행하도록 명시했다. EKS Start와 GPU 기동은 실행하지 않았다. 운영 Pod 배포/로그인 화면 검증은 다음 기동 후 작업이다.

## DB 적용

- 운영 RDS `ailab` 스키마에 `apps/ailab/migrations/001_run_cancellation.sql` 적용.
- `cancel_requested_at`, `cancelled_at`: nullable DATETIME(3). 기존 running/done/failed CHECK 유지.
- 적용 전 running 평가 0건, 기존 failed 평가 1건 확인. 마이그레이션 후 기존 데이터 유지.
- EKS 없이 기존 SSM Bastion `papers-rds-bastion` 경유. `svc_ailab`과 Secrets Manager 자격증명 사용, RDS CA/호스트 이름 검증 및 TLS_AES_256_GCM_SHA384 확인. 자격증명은 채팅·파일·Git에 남기지 않았다.
- 실제 MySQL에서 격리된 임시 실행/슬롯으로 repository를 호출하여 타인 취소 차단, 중복 요청, cancelling/cancelled, 늦은 응답 저장 차단, finish_run 덮어쓰기 차단, 취소 후 재개 거절 검증.
- 임시 행을 정리하고 기존 failed 1건만 남은 것을 재확인. SSM 세션과 로컬 터널 종료. GPU 모델 호출/실제 평가 실행은 하지 않았다.

## 머지·이미지

- [PR #198](https://github.com/hwaryongsunjeong/Papers/pull/198) squash merge: `79cdb365b981d78834dfc1f27ba8b133ebb1b0d9`.
- [AI LAB CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50024548196): 검사 및 이미지 발행 성공. API와 Outbox GitOps 태그 갱신.
- [웹 CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50024548317): 검사·이미지 발행·GitOps 갱신 모두 성공.

## 다음 기동 시

1. 승인된 EKS restore 후 AI LAB API/Outbox·Papers 웹 이미지가 위 merge SHA인지 확인한다. GPU 모델 replicas=0 유지.
2. AI LAB readiness와 로그의 DB 컬럼 오류 여부를 확인한다.
3. LAB 계정으로 새 취소 버튼/CSRF·본인 실행 권한·상태 재조회 연결을 확인한다. 실제 GPU 평가 검증이 필요하면 별도 기동 후 검증 완료 즉시 종료한다.
4. 이번 작업은 운영 이미지 **발행** 완료이며, 운영 실행/화면 검증 완료로 보고하지 않는다.

## 발행 확인

- 공통 태그: `79cdb365b981d78834dfc1f27ba8b133ebb1b0d9`.
- ECR `papers/ailab`: `sha256:5a2bd6c6b2bffd84a9d49a9097c82eafc6106a9393b882bb9ba29217330be5e5`.
- ECR `papers/web`: `sha256:44528fd17cf336b7c4782a14e6d8dd4781264529d2bffe8bb2f32a5f21064d69`.
- main의 AI LAB API/Outbox 및 Papers 웹 Deployment 이미지 태그를 각각 조회해 동일 버전 확인.
- 별도 [EKS Stop 실행](https://github.com/hwaryongsunjeong/Papers/actions/runs/50021427742)은 성공 완료. 이번 작업에서는 EKS Start/GPU 기동을 실행하지 않았다.
