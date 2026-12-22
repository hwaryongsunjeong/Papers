# 직원 계정 삭제 운영 검증

2026-12-22 KST · [삭제 정책과 보존 범위](../adr/ADR-20261222-account-retirement.md)

## 배포와 기존 계정

1. [#303](https://github.com/hwaryongsunjeong/Papers/pull/303)으로 Identity 계약과 OpenAPI를 반영했다(`e1d7992`).
2. 운영 Identity의 001~005 이력과 체크섬을 대조한 뒤 `006_account_retirement.sql`만 적용했다. 적용 후 001~006 체크섬과 기존 계정 9개의 ID, 활성 상태, 버전, 수정 시각이 예상과 일치했다.
3. [#304](https://github.com/hwaryongsunjeong/Papers/pull/304)를 머지했다(`cbe565f`). [Document](https://github.com/hwaryongsunjeong/Papers/actions/runs/50978877174), [Identity](https://github.com/hwaryongsunjeong/Papers/actions/runs/50978877230), [웹](https://github.com/hwaryongsunjeong/Papers/actions/runs/50978877226) CI가 성공했고 GitOps 이미지 태그 갱신은 각각 `e1650af`, `61d8fcd`, `2547b5d`에 반영됐다.

기존 비활성 팀장 4명은 과거 비활성 시각이 없어 적용일부터 30일을 부여했다. 삭제 예정 시각은 2027-01-21 14:12:50 KST다. 기한 전 재활성화하면 해당 예약이 취소된다. 활성 5명은 예약이 없었다.

## 운영 검증 범위

| 경로 | 확인 결과 |
| --- | --- |
| Identity Pod 내부 HTTP | 배포된 인증 모듈을 별도 프로세스의 루프백에서 실행했다. 단일 DB 연결의 임시 테이블에 합성 관리자와 직원을 만들었다. 활성 계정 삭제 409, 비활성화 시 30일 예약, 재활성화 시 취소, 이메일 불일치 400, 오래된 버전 409, 삭제 204, 재삭제 404를 확인했다. 목록에서 제외됐고 수동 처리 관리자 ID가 남았다. |
| 운영 자동 삭제 | 비활성 테스트 계정 한 건의 기한만 앞당겼다. 약 36초 후 주기 작업이 로그인 ID와 이름을 대체하고 비밀번호 해시를 지웠다. 프로필·알림 설정·세션이 남지 않았고 삭제 시각이 기록됐다. 자동 처리이므로 관리자 ID는 비어 있었다. |
| Document 동기화 | 테스트 계정의 개인 자료 한 건에서 작성자 이름이 ‘퇴사한 사용자’로 바뀌었다. 버전과 수정 시각은 유지됐다. 내부 삭제 목록에도 해당 UUID가 있었다. |
| 공개 웹과 API | Chrome에서 미로그인 직원 관리 접근 시 로그인 이동과 배포된 웹 번들의 삭제 확인 문구·필드를 확인했다. 인증 없는 삭제 요청은 401이었다. 실제 관리자 세션으로 운영 팝업을 조작하지 않았다. 팝업 취소·이메일 입력·삭제와 모바일 화면은 앞선 격리 Chrome 검사에서 확인했다. |

Document가 새 Identity보다 먼저 기동한 14:16:30 KST에 이름 동기화 실패가 한 번 기록됐다. 이후 주기 작업에서 개인 자료의 이름 변경을 확인했다. 운영 문서·댓글·결재 이력을 테스트용으로 변경하지 않았다. 해당 필드의 동기화는 격리 DB에서 검사했다.

## 종료 상태

- 테스트용 개인 자료와 계정 행을 정리했다. 정리 후 활성 5명, 비활성 4명, 삭제 예약 4명, 삭제된 기존 계정 0명이었다.
- Deployment 14개 모두 `cbe565f` 이미지로 준비됐고 Argo CD의 Identity·Document·웹이 모두 Synced/Healthy였다.
- 공개 `/health`, `/api/identity/health`, `/api/document/health`가 모두 200을 반환했다.
