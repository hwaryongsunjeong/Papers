# 에듀페이퍼스 학부모 보고서와 자동 보고서 경보 운영 검증

2026-12-21 KST · [이전 양식 발송 기록](2026-12-21-parent-mail-check.md) · [전달 근거 조회](checks/document-mail-delivery.sql) · [경보 운영 절차](../../../infra/docs/adr/ADR-20261221-document-report-alerts.md)

수신자가 새 양식 메일과 첨부 PDF를 직접 확인했다. SES 샌드박스와 일반 발송 접수 비활성 설정을 유지했다.

## 배포 순서

| PR | 머지 커밋 | 운영 확인 |
| --- | --- | --- |
| [#274](https://github.com/hwaryongsunjeong/Papers/pull/274) | `180b5fc` | 웹 검사 통과. 이전 이미지 태그로 덮어쓰지 않도록 대기 중인 발행을 취소하고 #276에 포함해 배포했다. |
| [#276](https://github.com/hwaryongsunjeong/Papers/pull/276) | `4893f4c` | [웹](https://github.com/hwaryongsunjeong/Papers/actions/runs/50750720285)과 [Document](https://github.com/hwaryongsunjeong/Papers/actions/runs/50750720292) CI 성공. 생성 전 미리보기와 메일 워커의 새 템플릿을 확인했다. |
| [#277](https://github.com/hwaryongsunjeong/Papers/pull/277) | `ee0f9e8` | [Identity](https://github.com/hwaryongsunjeong/Papers/actions/runs/50750902809) 이미지에 v2 SQL 5개가 포함됐다. [Document](https://github.com/hwaryongsunjeong/Papers/actions/runs/50750902993) 배포 12개 모두 새 이미지로 Ready 1/1인 것을 확인한 뒤 #278을 머지했다. |
| [#278](https://github.com/hwaryongsunjeong/Papers/pull/278) | `a72a15c` | Document 재배포 후 12개 모두 준비됐고 웹·Identity·Document의 Argo CD 상태는 Synced/Healthy였다. |

## 새 양식 1건 발송과 수신

1. 운영 Chrome에서 시연 학습자를 선택하고 생성 전 에듀페이퍼스 미리보기에 가로 넘침이 없음을 확인했다. 생성 요청이 202로 접수된 직후 탭을 닫았다. 서버에서 한 번에 확정됐고 칸반 확정 열에 카드 1건이 등록됐다.
2. 기존 메일 요청이 없는 검증 문서에 한해 시연 학습자의 보호자 주소와 동의를 임시 변경했다. Document 미리보기에서 인증된 팀 수신함과 동의 버전 4를 대조했다.
3. 운영 Document Pod의 루프백 전용 임시 API 프로세스에서 로그인 세션과 CSRF 토큰으로 즉시 발송 1건을 접수했다(202). 일반 사용자가 보는 발송 버튼은 비활성 상태로 유지했다.
4. SES Send 16:31:10과 Delivery 16:31:11의 공급자 메시지 ID가 모두 요청과 일치했다. 전달 1건, 조회 시점 반송·불만·거부 0건이었다. API의 `sent` / `delivered`, 운영 웹의 전달 상세, 수신자의 메일·PDF 확인을 각각 대조했다.

## 원복과 경보

- 기존 보호자 주소와 동의 해제 상태를 복원하고 Document 미리보기에서 버전 5를 확인했다. 임시 계정과 세션을 삭제했다. 검증 문서는 소프트 삭제하고 삭제 이벤트 발행 1건을 확인했다. 발송·동의 변경 이력은 보존했다.
- 메일 큐 대기·처리 중·지연은 모두 0건이었다. DLQ는 기존 7건으로 유지됐다. 재전송이나 삭제 없이 14일 자동 만료 정책을 유지했다.
- Prometheus 수집 대상은 `up`이었고 두 큐 모두 지연·포화가 없었다. 첫 수집 중 잠시 대기 상태였던 수집 중단 경보를 포함해 최종 조회에서 경보 3개 모두 `inactive` / `ok`였다. 운영 장애를 유도하지 않았으며 Discord의 실제 발생·해제 알림 수신은 확인하지 않았다.
