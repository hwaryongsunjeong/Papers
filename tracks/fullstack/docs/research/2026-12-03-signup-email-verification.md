# 가입 이메일 인증 구현 및 검사

- 날짜: 2026-12-03, 이슈 #27, 구현 기준 이전 HEAD: da9a435
- 승인: 사용자 “승인. 작업 진행해.” — 승인된 DB/API/Nodemailer 범위만 적용.
- 설계: [가입 이메일 인증](../design/2026-12-03-signup-email-verification.md), [ADR](../adr/ADR-27-signup-email-verification.md).

## 구현

가입 화면에서 기존 이메일을 먼저 확인하고 메일함의6자리 번호로 인증한다. 다음은 서버 인증 완료와 입력·약관 동의가 모두 충족돼야 활성화된다. 이메일 편집 시 인증 상태를 해제하며 뒤늦은 요청 응답은 화면 상태에 반영하지 않는다. verify-email도 서버 상태와 같은 컴포넌트를 사용한다. 회사 단계는 서버 상태를 다시 읽으며 최종 signup은 인증 쿠키·발송 ID·이메일·만료·소비 여부를 트랜잭션 안에서 검사한다. 기존 계정 로그인과 초대 수락은 소급 차단하지 않는다.

인증번호는 HMAC으로 저장하며 번호를 API에 반환하지 않는다. 발송 중에는 DB 연결/행 잠금을 점유하지 않고 발송 ID 조건으로만 상태를 갱신한다. 오입력 횟수는 커밋 후 오류를 반환한다. 증명 소비는 회사 생성과 함께 커밋된다. 제한은 기존 로그인 버킷과 분리하고 재발송은60초 간격으로 제한한다.

Gmail SMTP 어댑터는 앱 비밀번호 또는 발송용 OAuth 설정을 런타임에서 받는다. 설정이 없으면 실패하며 로컬 메일함으로 자동 대체하지 않는다. 로컬 런처에서만 별도 메모리 메일함을 명시적으로 켠다. 연결 설정·검사 명령은 [Identity README](../../../../apps/identity/README.md)에 기록했다.

## 직접 실행한 검사

| 명령/범위 | 결과 |
| --- | --- |
| web format/lint/typecheck/test/build | 통과, 단위65 |
| identity format/lint/typecheck/test/build | 통과, 단위13 |
| document format/lint/typecheck/test/build | 통과, 단위12; 변경은 가입 fixture 스크립트 |
| `node apps/identity/scripts/check-email-verification.mjs` | 2그룹 통과: 중복·미인증·타브라우저·변조·소비·오입력 제한 |
| `node apps/identity/scripts/check-email-storage.mjs` | 4그룹 통과: 만료/재발송, 소비 롤백, 발송 실패, 늦은 발송 응답·동시 소비 |
| `node apps/papers_web/scripts/check-email-ui.mjs` (NODE_PATH 설정) | 4그룹 통과: 다음/submit 차단, 이메일 변경, 실제 상태 화면, 늦은 응답·오입력·모바일 |
| check-company-signup | 5그룹 통과; 인증 단계로 중복 차단 시점을 앞당기고 응답 유실/세션 재조회 실패 복구 유지 |
| check-api-flow | 14시나리오 통과 |
| check-product-integration | 9그룹 통과 |
| check-settings | 프로필/스페이스/보고서 설정·조회 실패 시 입력 유지 통과 |
| check-administrator-setup | 4그룹 통과 |
| check-review-followup | 기존9그룹 통과 |
| check-rate-limit | SQL3+HTTP1 통과; 임의의 테스트 키로 다중 연결 제한 확인 |

새 단위 검사는 구현 전 모듈 없음으로 실패했다. API 검사는 기존 서버에서 인증 상태 경로404로 실패한 뒤 새 구현에서 통과했다. 구현 중 TypeScript의 never 반환 제어 흐름과 기존 테스트의 필수 입력 누락, 훅 cleanup 린트 경고를 수정하고 다시 검사했다. SQL 테스트는 소유 라벨이 있는 로컬 컨테이너에 임시 DB 사용자를 만들어 실행 후 삭제한다. HTTP/브라우저 검사의 고유 계정/회사 fixture는 로컬 DB에 남는다.

캡처 `/tmp/pb-email-ui/verified-desktop.png`, `pending-1440.png`, `pending-390.png`, `pending-320.png`. 데스크톱 완료 화면과320px 오입력 화면 이미지를 직접 열어 확인했다. 자동검사로 세 폭의 가로 넘침과 인증 입력칸/버튼 경계를 확인했다. 비밀번호는 React 메모리만 사용하며 브라우저 저장소에 넣지 않는다.

## 한계

Gmail 실제 발신 주소와 자격 증명이 없으므로 외부 발송·수신함 도착·OAuth 토큰 갱신은 검사하지 않았다. 현재 번호는 개발용 메일함에서 확인하며 실제 이메일 소유권을 증명하지 않는다. 로컬 런처 재시작 시 메일함과 해시 키가 바뀌므로 미완료 번호는 다시 발급해야 한다. 운영 인스턴스는 같은 서버 키를 주입해야 한다.

Google 로그인, 초대메일 자동 발송, 비밀번호 재설정, 운영 프록시 IP, 배포/인프라와 공통 contracts 갱신은 이번 코드 변경에 포함하지 않았다. 기존 계정의 신규 회사 추가·일반 POST idempotency 등 기존 미완료도 유지한다. 독립 리뷰는 별도로 요청한다.

## 05a65af 독립 리뷰 및 후속 수정

독립 리뷰 결과 FAIL(Medium2·Low1). 리뷰어는 web/identity 검사와 SQL4/UI4그룹을 통과했지만 API 발송은429로 중단했다. 신규 지적은 모두 유효했다.

1. 서버 상태가 none일 때 화면은 초안 이메일을 표시하면서 훅은 빈 이메일을 보냈다. 훅에 fallback 인자를 전달해 표시와 발송을 일치시켰다.
2. 가입 커밋 후 응답과 세션 쿠키가 함께 유실되면 소비된 증명 재제출이410으로 막히면서 로그인 경로가 없었다. 가입 전 인증 상태를 조회하고, 소비 상태면 재POST하지 않는다. 세션으로 기존 창립자 등록을 복구할 수 없다면 SIGNUP_LOGIN_REQUIRED로 로그인 링크를 표시한다. 불확실 응답/410 뒤에도 상태를 다시 읽는다. 인증 없는 회사 복구는 허용하지 않는다.
3. 발송 실패는 이미 새 challenge를 예약한 이후일 수 있다. 이전 번호 입력을 즉시 비우고 최신 failed/resendAfter를 조회한다. 재조회 실패에도 이전 번호를 복원하지 않고 수동 상태 확인을 제공한다. 설계 문구를 DB 예약 시 무효화로 통일했다.

추가한 단위3개는 수정 전 실패하고 수정 후 통과했다. `check-email-recovery.mjs`는 모든 서비스 응답을 가로채는 브라우저 장애 주입6경로로, 이전 프로덕션에서6개 모두 실패하고 수정 빌드에서 모두 통과했다. 발송 IP 제한을 소비하지 않는다. 원래 실제 UI4그룹도 후속 빌드에서 통과했다.

`check-company-signup.mjs`에는 실제 API를 호출해 커밋한 뒤 브라우저 pb_session/pb_csrf만 제거하고 응답을 끊는 검사를 추가했다. 사전 인증 쿠키는 유지한다. 익명 응답 확인, POST1회, 로그인 안내, 기존 계정으로 실제 로그인해 회사1개 확인까지6그룹 모두 통과했다. 단순 mock 검사와 실제 서버 검사를 구분한다.

웹 format/lint/typecheck/test68/build 통과. `check-email-verification.mjs`는 첫 시도429였으며 제한을 초기화하지 않았다. 기존15분 창이 만료된 뒤 재실행해 실제 API2그룹이 통과했다. 이번 수정은 웹·검사·문서만이며 DB/API 계약·인프라·보안 파일 변경은 없다. Gmail 실제 발송은 계속 미검증이다.

## 365212f 독립 재리뷰 결과

VERDICT PASS, 신규 지적 없음. 기존 Medium2·Low1의 수정이 확인됐다. 리뷰어는 웹 format/lint/tsc --noEmit/test68, 복구 mock6경로, 실제 인증 API2그룹·UI4그룹을 각각 직접 실행해 통과했다.

추가로 재발송 실패 후 상태 조회도 실패하는 경우의 이전 번호 미복원, 실패 후 상태 조회 중 이메일 변경 시 늦은 응답 폐기, 410 뒤 상태 조회 실패 후 재시도 시 로그인 안내·POST1회 유지의 mock 경계3개도 직접 통과했다. 상세 보고는 `/tmp/pb27-review2/report.md`다.

리뷰어는 build·실제 회사 가입6그룹·다른 가입 전수·Identity/Document 검사·실제 Gmail 발송을 재실행하지 않았다. 구현자 검사와 독립 검사 결과를 구분하며 Gmail 발신 계정 설정 및 외부 발송 검증은 여전히 남아 있다. 리뷰 수신 뒤에는 문서만 갱신했다.
