# 자동 보고서 모니터링 운영 검증

2026-12-21 KST · [PR #273](https://github.com/hwaryongsunjeong/Papers/pull/273) · [큐 점검 SQL](checks/document-automatic-report.sql) · [운영 절차](checks/README.md)

## 배포

[Document CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50744526077)에서 검사와 이미지 발행이 성공했다. GitOps 커밋 `a67b644` 반영 후 Argo CD는 Synced/Healthy였고, Document 배포 12개 모두 이미지 `64a7a05`로 Ready 1/1, 재시작 0회였다. 기존 Document 025를 사용해 추가 마이그레이션은 없었다.

## 큐 로그와 DB 대조

15:42:19와 15:43:19에 `course`와 `learning`에서 각각 `automatic_report_queue`가 기록됐다. 두 번 모두 대기·실행·재시도·선점 만료가 0건이고 `full`과 `delayed`는 false였다. 검증 전후 SQL 결과와 일치했다. 처리 시각이 지난 대기 작업이 없을 때 `oldest_due_seconds`는 SQL에서 NULL, 로그에서 0으로 표시된다.

| 최근 1시간 작업 | 15:38:54 확정 | 15:43:35 확정 | 두 조회 시점의 실패 |
| --- | ---: | ---: | ---: |
| 강좌 분석 | 1 | 1 | 0 |
| 학습 통합본 | 1 | 1 | 0 |
| 학부모용 | 1 | 2 | 0 |

집계에는 검증 후 소프트 삭제한 문서의 작업도 포함된다. 현재 칸반 카드 수와 다를 수 있다.

## 학부모용 보고서 1건 추적

1. 운영 Chrome에서 임시 서비스팀 계정으로 시연 학습자를 선택했다. `POST /v2/reports/jobs`가 202를 반환하자 탭을 닫고 별도 확정 요청 없이 브라우저를 종료했다.
2. 15:42:57에 `automatic_report_job` 로그가 `lms_parent`, `confirmed`, 시도 1회, 오류 코드 null로 기록됐다. 로그에 식별자와 본문은 없었다.
3. 새 브라우저에서 확정 상태, 편집 잠금, 작성자와 학습자 일치를 확인했다. 같은 요청을 다시 보내자 200과 기존 문서가 반환됐다. 칸반 확정 열에는 해당 카드가 1건이었다.
4. DB에서 작업 스냅샷이 비워졌고 확정 이력과 발행 완료된 생성 이벤트가 각각 1건임을 확인했다. 검증 문서만 소프트 삭제하고 삭제 이벤트 발행 1건을 확인한 뒤 임시 계정과 세션을 정리했다.

## 검증 범위

메일 접수 설정은 비활성 상태였고 발송 요청은 0건이었다. 이번 검증에서는 Qwen과 AI LAB을 호출하지 않았다. [자동 보고서 3종 검증](2026-12-21-automatic-report-production.md)은 앞선 배포 기록을 참고한다. 지연·선점 만료는 격리 DB에서 검사했고 운영에는 장애를 유도하지 않았다. 외부 경보 연동은 이번 배포 범위에 포함되지 않았다.
