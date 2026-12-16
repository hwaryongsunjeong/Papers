# Document 집계·API·웹 배포 준비

2026-12-16 사용자 지시: 오늘은 EKS 종료 유지, 배포 준비만 진행. 운영 최초 집계·EKS Start·실제 rollout은 실행하지 않는다. 이번 PR #162의 직접 머지만 예외 승인받았다.

## 준비 범위

- 공용 RDS Document 마이그레이션 001~014 적용·해시 검증 완료. 실제 DB 기능 검증은 STATUS 참고.
- Document/Papers 웹 CI는 main에서만 ARM 이미지를 발행하고 GitOps 이미지 태그를 갱신한다. 브랜치 workflow_dispatch는 검사만 실행한다.
- 집계 워커 Deployment `document-learning-aggregator`는 Document API와 같은 deployment.yaml에 두어 기존 CI가 이미지 태그를 함께 갱신하도록 했다. 최초에는 replicas=0이다. 기존 이미지에 집계 실행 파일이 없을 수 있으므로 새 이미지 확인 전 활성화하지 않는다.
- 워커는 `node dist/dashboard/main.js --watch`, 기존 Document DB Secret/CA/ConfigMap을 사용한다. 외부 공개 Service나 SNS/SQS 권한은 필요 없다. 임의의 학기 기간은 설정하지 않는다.
- 이번 워커는 학습 집계 전용이다. LMS publisher·Document receiver·Document Outbox publisher의 별도 상시 배포를 완료한 것으로 간주하지 않는다.

## 다음 운영 작업 순서

1. 인프라 담당과 기동 시점을 맞춘 뒤 EKS Start를 restore 모드로 실행한다. 현재 종료 중인 lifecycle 작업과 겹치지 않게 한다.
2. Argo CD의 Document/Papers 웹 이미지가 해당 main CI가 발행한 SHA인지 확인하고 API와 웹의 Ready/rollout, Identity 연결을 확인한다. 정지 중 이미지 발행은 실제 배포 검증이 아니다.
3. Document Pod에서 `dist/dashboard/main.js` 존재와 운영 DB/TLS 설정을 확인한다. DB 001~014 적용 상태를 확인한다.
4. 운영 최초 강제 집계: `kubectl -n papers exec deployment/document -c document -- node dist/dashboard/main.js`. watch 인자 없이 실행한다. `Learning aggregation: refreshed`를 확인한다. 소스 기준 정보 누락으로 실패하면 기존 결과를 보존하므로 누락/이벤트 수신을 먼저 복구한다. 원본 학습 데이터를 임의 생성하거나 집계 실패를 빈 성공으로 처리하지 않는다.
5. d7/d30 집계 기간·refreshed_at·report_ready와 서비스팀 인증 API 응답을 확인한다. 미설정 학기는 활성화하지 않는다. 대표/LAB 접근 차단도 확인한다.
6. 새 Document 이미지에서 최초 집계가 성공한 뒤 GitOps의 `document-learning-aggregator` replicas를 1로 변경한다. Recreate 전략과 DB advisory lock으로 중복 실행을 방어한다. watch 모드는 KST 09:00 이후 하루 한 번 집계하며 실패 시 재시도한다.
7. 실제 웹에서 Document 기능·개선 기록·체크리스트·캘린더를 확인한다. 학습 대시보드 UI 연동 범위는 별도 PR #160 및 실제 main 구현을 확인한다.

## 중단·복구

- 워커 문제는 GitOps replicas=0으로 중지하고 마지막 성공 집계를 유지한다.
- API·웹 문제는 직전 검증 이미지로 되돌린다. 이미 적용한 DB 테이블을 삭제하지 않는다.
- 운영 집계 결과와 API·웹 실제 확인 전에는 배포 완료로 보고하지 않는다.
