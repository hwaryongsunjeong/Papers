# 운영 확인용 읽기 전용 조회

각 서비스의 읽기 전용 계정과 독립된 세션을 사용한다. LMS 008, Document 025 기준이며 각 파일은 단일 SELECT다. 타임아웃이나 빈 결과를 성공으로 판정하지 않는다. 운영 식별자와 쿼리 결과는 공개 로그나 PR에 올리지 않는다.

## 서비스팀 자동 보고서

[025 작업 조회](document-automatic-report.sql)는 종류별로 현재 대기·실행·재시도와 최근 한 시간의 종료 결과를 반환한다. 세 행이 모두 나와야 한다. `retrying`은 대기 건에 포함된다. 처리 가능한 대기가 없을 때 SQL의 `oldest_due_seconds`는 NULL이고 주기 로그에서는 0이다. 종료 이력 집계는 테이블을 스캔할 수 있으므로 수동 진단에만 사용한다.

- Document API의 `automatic_report_queue` 로그는 60초마다 강좌(course)와 통합본·학부모용 합산(learning)을 구분한다. 동일 DB를 조회하는 복제본의 숫자를 더하지 않는다. `full`은 대기·실행 합계가 12건에 도달한 상태다. `delayed`는 대기 가능 시각을 120초 넘겼거나 선점이 만료됐을 때 기록한다. 120초는 초기 관찰 기준이다.
- `automatic_report_monitor_unavailable` 또는 주기 로그 누락 시 API Pod와 DB 연결부터 확인한다. `automatic_report_worker_unavailable`은 처리 루프 오류다. 60초 선점 회수 후에도 적체가 지속되면 Identity 내부 조회와 DB 상태, 강좌의 경우 공용 모델 잠금과 Gateway 응답을 확인한다.
- `automatic_report_job`의 status, attempts, error_code로 최종 결과를 확인한다. FORBIDDEN은 현재 계정·소속·권한, REPORT_TOO_LARGE는 집계 범위, GENERATION_FAILED는 워커 중단과 입력·의존 서비스 장애를 확인한다. 자동 확정 성공만으로 모델 응답 여부는 알 수 없다. 강좌는 권한 있는 문서 상세의 `report_data.data.text_source`를 확인한다.
- 응답 유실 시 본인 요청 ID로 상태를 먼저 확인한다. 실패가 확정되고 원인을 해소한 뒤에만 새 ID로 생성한다. 작업 행을 수동으로 변경하거나 수동 초안 API로 다시 확정하지 않는다.

## 수동 강좌 초안

[Document 작업 큐](document-report-queue.sql)는 만료되지 않은 미확정 요청의 상태를 집계한다. ready는 지금 처리할 수 있는 대기 건, expired_leases는 선점 시간이 지난 실행 건이다. 가장 오래 지연된 시간은 초 단위이며 대상이 없으면 NULL이다. 완료 시 작업이 삭제되므로 큐가 비어 있어도 모델 생성 성공으로 판단할 수 없다. 초안 생성 출처와 장애 시 대체 문구를 별도로 대조한다.

### 경보 적용 후 확인

Document Pod의 내부 포트 9464는 운영 설정에서만 활성화한다. Prometheus에서 `document_report_last_snapshot_timestamp_seconds{namespace="papers"}`의 갱신과 두 lane의 full·delayed 값을 확인한다. 스크레이프는 DB를 조회하지 않는다. 경보 규칙과 롤백 절차는 별도 infra PR의 `ADR-20261221-document-report-alerts`를 참고한다.

## 팀 메일 테스트

SES 샌드박스 유지가 전제다. 팀이 앱에서 발송한 테스트 요청의 내부 메일 ID를 Document 세션 변수 `@mail_id`에 바인딩한 뒤 [전달 결과](document-mail-delivery.sql)를 조회한다. 발송 요청의 멱등 키나 문서 ID를 넣지 않는다. 행이 없으면 대상부터 재확인한다.

- sent는 발송 접수 상태다. delivered 표시와 matched_deliveries 양수, matched_adverse_events 0, 요청 상세 API와 화면의 일치까지 확인한다. 수신함 확인은 별도다.
- received_events와 matched_events가 다르면 SES 메시지 ID가 다른 이벤트나 연결 실패를 확인한다. 중복 발송 위험이 있어 자동 재전송하지 않는다.
- `server_evidence`가 `server_delivered`인 경우에만 해당 요청의 수신 서버 전달 근거가 있다. `check_correlation`이면 연결 키를 조사하고 `adverse`이면 반송·거부·불만을 확인한다. `not_sent_or_unknown`과 `unconfirmed`는 재발송 허가가 아니다. 실제 수신자는 받은편지함·스팸함, 한글 제목, PDF 열림과 대상 일치를 별도로 확인한다.
- DLQ의 메시지 수만으로 테스트 여부를 판단하지 않는다. 새 메시지가 늘면 작업 요청과 SES 이벤트를 구분하고 요청 ID와 공급자 메시지 ID를 대조한다. 연결할 수 없는 과거 메시지를 전체 재전송하거나 일괄 삭제하지 않는다.

## 학습자 데이터 영향 범위

승인된 대상의 정확한 학습자 ID를 각 DB 세션 변수 `@learner_id`에 바인딩한다. [LMS 원본](lms-learner-impact.sql)과 [Document 사본](document-learner-impact.sql)을 별도로 조회한다. LMS에서 대상이 확인되지 않아도 Document에 사본이 남아 있을 수 있다. 합성 사용자 두 명을 사용해 범위 분리를 검증했다.

Document 025의 `pending_parent_snapshots`와 `pending_summary_snapshots`는 대기·실행 중 학습자 정보가 남은 작업 수다. 0보다 크면 생성 중인 사본이 있으므로 파기 완료로 처리할 수 없다. 작업 종료 후 스냅샷이 제거돼도 확정 문서에 사본이 남을 수 있어 두 건수를 함께 다시 확인한다. 기존 합성 사용자 검증은 이 두 열을 추가하기 전에 수행했다.

두 결과는 식별자로 직접 확인 가능한 일부 건수다. 통합본과 학부모 보고서는 소프트 삭제된 문서도 포함한다. 상세 로그 단독 도착, 자유 서술, 외부 파일, 검색 색인, 큐, 백업 등은 별도 조사 대상이다. JSON 조회는 스캔 비용이 있어 5초 제한을 두었다. 파기 승인이나 완료 증빙으로 사용하지 않는다. [미확정 정책과 검토 항목](../../design/2026-12-18-lms-learner-erasure.md)을 참고한다.
