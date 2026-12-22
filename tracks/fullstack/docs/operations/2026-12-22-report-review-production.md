# 문서 가져오기와 자동 보고서 검토 운영 검증

2026-12-22 KST · GitOps 기준 `65e619a` · [검토 규칙과 배포 순서](../adr/2026-12-22-report-review.md)

## 배포

| 순서 | 반영 내용 | 확인 결과 |
| --- | --- | --- |
| [#293](https://github.com/hwaryongsunjeong/Papers/pull/293) | 계약과 OpenAPI `0a0b18b` | 문서 가져오기와 보고서 검토 계약 갱신 |
| [#295](https://github.com/hwaryongsunjeong/Papers/pull/295) | 웹과 공유 스키마 `b13c5fb` | [웹 CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/50957113313) 성공. 이전 응답 confirmed와 새 응답 completed를 모두 처리하도록 먼저 배포 |
| [#294](https://github.com/hwaryongsunjeong/Papers/pull/294) | 서버와 LMS 웹 `3ff690e` | [Identity](https://github.com/hwaryongsunjeong/Papers/actions/runs/50958083571)·[Document](https://github.com/hwaryongsunjeong/Papers/actions/runs/50958083605)·[LMS API](https://github.com/hwaryongsunjeong/Papers/actions/runs/50958083480)·[LMS 웹](https://github.com/hwaryongsunjeong/Papers/actions/runs/50958083405) CI 성공 |

서버 교체 직전 자동·강좌·LAB 대기 작업은 각각 0건이었다. 신규 요청을 강제로 중단하지는 않았다. DB 마이그레이션은 없었다. 배포 후 Deployment 19개가 새 이미지로 준비됐고 Argo CD 앱 5개가 Synced/Healthy였다. LMS API 교체 중 HPA가 일시적으로 CPU 지표를 받지 못했으나 1%/60%로 회복했다.

## 운영 확인 결과

- 웹, Identity, Document의 공개 상태 경로와 LMS API의 Pod 내부 `/health`, LMS 웹 `/courses`는 200이었다. 비로그인 사용자 정보와 문서 목록 요청은 각각 401이었다.
- 운영 Chrome에서 서비스팀 직원으로 Markdown 파일을 올렸다. 일반 문서 초안의 제목과 작성자, 첫 제목 블록, 본문 표시를 확인했다. 목록에서 제목으로 검색하고 1440px와 390px에서 페이지 가로 넘침이 없음을 확인했다. 삭제는 204, 재조회는 404였다. TXT는 이번 운영 검사에서 별도로 올리지 않았다.
- 직원과 같은 부서 팀장으로 각각 로그인해 시연 학습자의 30일 보고서를 API로 생성·검토했다. 두 건 모두 작업은 `completed`, 문서는 `review`였고 확정자가 없었다. 각 문서의 생성·검토 결과 이력은 2건이었다.

| 대상 | 직원 요청 | 팀장 처리와 후속 확인 |
| --- | --- | --- |
| 학부모용 | 수정 409, 승인 403, PDF 요청 409, 메일 미리보기 422 | 사유와 함께 반려해 rejected, 재검토 요청 409 |
| 학습 로그 통합본 | 수정 409, 승인 403, PDF 요청 409 | 승인해 confirmed, 본문 잠금 유지 |

검증용 문서 3건은 소프트 삭제했다. 일반 문서는 API로 삭제했고, 잠긴 보고서는 임시 작성자와 생성 요청 ID를 대조한 뒤 DB에서 삭제 표시와 변경 이벤트를 함께 기록했다. 각 문서의 마지막 버전까지 이벤트 발행을 확인했다. 발송·내보내기 레코드와 잔여 생성 작업은 0건이었다. 임시 계정 2개와 세션은 삭제했다.

이번 검증에는 강좌·LAB 신규 생성, 실제 메일 발송, 승인 후 내보내기, 추적 데이터의 수집기 도달 확인은 포함하지 않았다. [이전 Qwen 강좌 생성](2026-12-21-automatic-report-production.md)과 [팀 수신함 메일·PDF 검증](2026-12-21-parent-report-redesign-production.md)은 검토 절차 도입 전 기록이다.

## 풀스택 필수 요건과 제출 전 확인 사항

| 항목 | 확인한 근거와 남은 일 |
| --- | --- |
| 반복 업무와 설계 | 서비스팀 직원이 학부모용 학습 보고서를 만들고 같은 팀 팀장이 검토한다. 확정 후 서비스팀이 LMS 동의 수신자에게 PDF를 이메일로 전달한다. [문서 모델과 권한](../../../../contracts/specs/document.md), [메일 계약](../../../../apps/document/PARENT_MAIL_API.md) 참고. [SPEC](../../../../docs/SPEC.md)과 [v8](../../../../docs/product/Papers_기획서_v8.md)의 즉시 승인 설명은 최신 검토 절차와 달라 제출본에 정리가 필요하다. |
| 업로드와 분석 | UTF-8 TXT·Markdown을 일반 문서로 변환한다. 원본 파일은 보관하지 않는다. [강좌 분석 생성기](../../../../apps/document/src/course-reports/generator.ts)는 집계 근거를 Qwen에 보내며 30초 제한과 대체 양식을 둔다. 업로드 본문에서 핵심 정보를 추출해 보고서를 만드는 연결은 없다. |
| 검토와 수정 | 일반 문서는 수정·재검토가 가능하다. 자동 보고서는 확정 또는 사유 있는 반려만 허용한다. 필수 요건의 보고서 수정이 자동 생성본에도 적용된다면 현재 방식으로는 충족하지 못한다. |
| 권한과 전달 | 서버가 상태와 역할을 검사하고 LMS 기준 수신자와 동의를 사용한다. 브라우저에서 임의 주소를 지정할 수 없다. 메일 요청과 전달 결과는 별도 이력으로 조회한다. 새 절차에서 승인 후 전달까지 한 번에 검증한 기록은 아직 없다. |
| 실행·시연·API | [README](../../../../README.md), [환경 변수](../../../../.env.example), [Swagger UI와 명세](../../../../contracts/openapi/README.md), [가상 데이터](../../../../apps/lms_api/README.md)가 있다. 기본 시드는 관리자만 만든다. 시연 전에 역할별 계정을 생성하고 접근 정보를 별도로 전달해야 한다. |
| 보안 개선 | 이번 권한·상태 오류 검증만으로는 보안 과정의 지적을 개선했다고 판정할 수 없다. 보안팀이 확인한 사례의 최초 결과, 수정 PR, 같은 조건의 재검증 결과를 한 건 이상 연결해야 한다. |
