# Identity·Document 운영 이미지와 Discord 알림 검증

2026-12-21 KST · [PR #280](https://github.com/hwaryongsunjeong/Papers/pull/280) · [자동 보고서 경보 배포 기록](2026-12-21-parent-report-redesign-production.md)

## Discord 발생·해제 알림

#280 배포 전 운영 Alertmanager에 테스트 경보 `DocumentReportDiscordTest` 한 건을 등록하고 해제했다. 수신자가 Discord에서 `[FIRING]`과 `[RESOLVED]`를 모두 확인했다.

| 관측 시각 | Discord 누적 알림 | 누적 전송 실패 |
| --- | ---: | ---: |
| 16시 42분 55초 | 4 | 0 |
| 16시 43분 26초 | 5 | 0 |
| 16시 48분 33초 | 6 | 0 |

마지막 조회에서 활성 테스트 경보는 0건이었다. 임시 포트 전달을 종료했다. 확인 범위는 Alertmanager에서 Discord까지다. 운영 큐에 장애를 유도하거나 Prometheus의 실제 경보 조건을 발동하지 않았다.

## 레거시 SQL 분리와 운영 배포

[PR #112](https://github.com/hwaryongsunjeong/Papers/pull/112)는 머지 없이 닫았다. #280에서 로컬 실행에 필요한 기존 SQL 10개를 파일명과 내용 그대로 각 앱의 `migrations-legacy/`로 옮겼다. 운영 DB 변경은 없었다.

[Identity CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50756511857)와 [Document CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50756511941)에서 검사, ARM 이미지 발행, GitOps 갱신이 성공했다. 두 Argo CD 앱 모두 리비전 `65c9b5b`에서 Synced/Healthy였다.

| 서비스 | GitOps 커밋 | 실행 이미지 태그 앞 7자리 | 준비된 Pod | 재시작 | v2 SQL 대조 |
| --- | --- | --- | ---: | ---: | ---: |
| Identity | `48307aa` | `c95a686` | 1/1 | 0 | 5/5 |
| Document API·워커 | `65c9b5b` | `c95a686` | 12/12 | 0 | 25/25 |

두 API 컨테이너의 작업 디렉터리에 `migrations/`와 `migrations-legacy/`가 없었다. `migrations-v2/`의 파일명과 SHA-256 체크섬을 배포 소스와 대조해 30개 모두 일치했다. 각 워커는 실행 이미지 태그와 준비 상태를 확인했다.

인증 없이 호출한 `GET /api/identity/v2/auth/me`와 `GET /api/document/v2/documents`는 모두 HTTP 401을 반환했다. 이번 배포 점검에서 로그인 후 쓰기 작업이나 운영 마이그레이션을 실행하지 않았다.
