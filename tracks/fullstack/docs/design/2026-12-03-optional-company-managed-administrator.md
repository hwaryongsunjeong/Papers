# 플랫폼 가입·선택적 회사 등록·회사 전용 관리자 계정

- **대체됨:** 최신 사용자 회의 결과와 이메일 로그인 선택에 따른 [회사 생성자·다중 관리자 초대·사원 권한 분리](2026-12-03-owner-admin-employee-permissions.md)를 현재 설계안으로 사용한다. 아래는 이전 제안 기록이며 구현 기준이 아니다.
- 상태: **방향은 사용자 제안 반영, 아래 DB/API·권한 변경안은 승인 대기. 구현 전.**
- 관련 이슈: #27 / 2026-12-03. 이전의 일반 플랫폼 사용자 연결형 관리자 활성화 제안은 이 문서로 교체한다.
- 인프라·보안 폴더·환경 파일은 수정하지 않는다. 기존 계정·회사는 임의로 전환하지 않는다.

## 1. 가입과 초기 설정 흐름

1. 개인 회원가입: 이름, 이메일(기존 인증 유지), 비밀번호/확인, 약관 동의. 여기서 플랫폼 계정과 로그인 세션을 생성한다.
2. 회사 등록(선택): 회사 이름 + 규모 `1~5명 / 6~10명 / 11~15명 / 16명 이상`. 체크 카드 형태의 **단일 선택 라디오 그룹**으로 받는다. `회사 등록` / `건너뛰기`. 건너뛰면 개인 계정·로그인은 유지되고 회사 0개인 홈으로 이동한다. 나중에 회사 등록 가능.
3. 창립 임원: 회사 전용 관리자 이메일을 등록하고 초대장을 발송한다. 관리자 이름은 선택 입력으로 두며 미입력 시 회사 관리자라는 표시명을 사용한다.
4. 초대 생성 후 `스페이스 생성하기` 제공. 창립자가 활성화를 기다리지 않고 첫 스페이스를 준비하려면 §5의 1회 예외를 승인해야 한다.

회사 정보는 이름·규모 외 필수 항목을 늘리지 않는 것을 권한다. 업종은 향후 추천 기능에서 사용할 때 선택 항목으로 고려한다. 사업자번호·주소·전화번호는 이번 초기 설정에서 수집하지 않는다.

## 2. 사용자 제안: 회사 전용 관리자 인증

`관리자 초대장 → 링크 열기 → 해당 이메일 인증 → 비밀번호/확인 → 관리자 계정 활성화 및 자동 로그인`

- 관리자 계정은 개인 플랫폼 users 계정이 아니다. 회사가 생성·비활성화·관리하는 별도 인증 주체다.
- 회사·이메일은 초대에 이미 연결되어 있으며 수신자가 다른 회사/이메일로 바꿀 수 없다. 플랫폼 회원가입 화면을 거치지 않는다.
- 같은 이메일의 개인 플랫폼 계정이 있어도 연결·병합하거나 그 비밀번호를 바꾸지 않는다. A회사 관리자와 B회사 관리자는 별도 계정·비밀번호다.
- 계정 고유키는 `(company_id, normalized_email)`. 이메일만으로 어떤 회사의 관리자인지 추측하지 않는다.
- 관리자 로그인은 `/companies/:companyId/admin/login`으로 회사가 명시된 링크를 사용한다. 일반 로그인에는 `회사 관리자 로그인` 진입점을 두고 회사 로그인 링크/회사 식별자를 통해 해당 화면으로 들어간다. 이메일만으로 소속 회사 목록을 공개하지 않는다.
- 관리자 화면은 회사명을 계속 표시하며 회사 전용 관리자 계정으로 로그인했다는 상태를 명확히 보여준다. 개인 마이페이지 대신 해당 관리자 계정의 이름·비밀번호 설정을 제공한다.
- 관리자도 개인 문서 업무를 하려면 별도의 개인 플랫폼 계정을 사용한다. 문서 생성·본문 권한은 기존 v1.3 관리자 제한을 유지한다. 역할 겸임을 암묵적으로 허용하지 않는다.

### 이메일 인증과 자동 로그인

- 가입용 이메일 인증과 UI는 재사용하되 서버의 인증 목적/저장소는 분리한다. 개인 users에 이미 있는 이메일이라는 이유로 회사 관리자 인증을 거부하면 안 된다.
- 초대 토큰만으로 활성화하지 않는다. 6자리 OTP를 **초대에 고정된 이메일**로 발송하고 확인한다. 초대 ID·회사·관리자 계정·이메일·브라우저 인증 흐름을 함께 묶는다.
- OTP는 10분 유효, 오답5회 제한, 재발송60초 대기, 인증 완료 증명30분 유효의 기존 가입 기준을 적용한다. 발송·로그인 제한 키는 인증 목적과 회사 ID를 포함해 다른 회사/개인 인증과 충돌하지 않게 한다.
- OTP와 초대가 유효할 때 비밀번호/확인을 입력한다. 필요한 서비스 동의는 회사 관리자 활성화 화면에서 받으며 창립자가 대신 동의했다고 기록하지 않는다.
- 활성화·인증 증명 소비·초대 소비·회사 최초 관리자 완료·새 관리자 세션 생성은 원자적으로 처리한다. DB commit 이후 새 HttpOnly 세션 쿠키와 CSRF 값을 설정하고 해당 회사 관리자 홈으로 이동한다.
- 자동 로그인은 기존 개인 세션을 관리자 권한으로 승격하는 동작이 아니다. 새 회사 관리자 세션으로 교체한다. 다른 탭은 계정 종류 변경을 감지해 기존 권한 캐시를 비우고 보관 초안을 주체별로 분리한다.
- 응답/쿠키 유실 시 관리자 세션을 확인하고, 없다면 회사 관리자 로그인으로 복구한다. 비밀번호 설정을 자동 반복하거나 사용된 초대를 다시 활성화하지 않는다.

토큰·코드는 난수 생성, 안전한 해시/HMAC 저장, 유효기간·1회 사용 원칙을 적용한다. 비밀번호는 메일로 보내지 않는다. [OWASP 토큰/비밀번호 취급 지침](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)을 참고한 것으로, 이 지침이 위 회사 전용 계정/자동 로그인 UX 자체를 규정하는 것은 아니다.

## 3. 제안하는 DB 변경

### Identity

- `companies`: employee_range(기존 NULL), version(default1), onboarding_version(기존1/신규2), creation_key/request_hash, initial_space_id/initial_space_request_key. 창립자+creation_key unique. 최초 공간 이력은 공간을 삭제해도 지우지 않는다.
- `company_admin_accounts`: id UUID, company_id FK, email, display_name, password_hash(nullable: 초대 대기일 때), status(invited/active/disabled), email_verified_at, created_by_kind/id, created_at, activated_at, profile/preferences JSON. company_id+email unique. 개인 users/memberships/space_memberships 행을 만들지 않는다.
- `company_admin_invites`: id, company_admin_id FK, token_hash(unique), expires_at, accepted_at, revoked_at, revoked_by_kind/id, delivery_status, request_id/request_hash, created_at. 7일 유효, 새 링크 발급 시 이전 초대와 인증 흐름 폐기. 회사별 최초 활성화 대기는 한 계정만 허용한다.
- `company_admin_email_verifications`: flow_hash, challenge_id, invite_id, admin_account_id, company_id, email, code_hash, attempts, status, expires_at, resend_after, verified_until, consumed_at. 가입용 signup_email_verifications와 격리한다.
- 기존 `sessions`: user_id를 nullable로 변경하고 company_admin_id nullable FK와 principal_kind(user/company_admin) 추가. 두 FK 중 하나만 있어야 한다. 기존 세션은 user로 유지한다. 개인/관리자 모두 새 세션 생성 시 기존 브라우저 세션을 교체한다.
- `user_agreements`와 `company_admin_agreements`: 주체별 필수 동의 버전·일시·선택 동의 여부. 기존 사용자의 동의를 추정해 소급 입력하지 않는다.
- 관리자 등록/폐기/비활성화 감사 기록에는 actor_kind/id를 저장한다. 기존 개인계정 관리자를 새 관리자로 자동 변환하거나 비밀번호 해시를 복사하지 않는다.

### Document와 공유 인증 타입

- 인증 결과를 명시적 union으로 구분한다. 개인은 `{kind:'user', user,...}`, 관리자는 `{kind:'company_admin', administrator,company,...}`, 비로그인은 anonymous. 관리자용 가짜 user 객체를 만들지 않는다.
- Identity의 회사·스페이스 접근 검사는 관리자 계정이 소속된 **단일 회사**만 허용한다. 클라이언트가 보낸 회사 ID만 믿지 않는다.
- `packages/server`의 Principal과 웹 Account/세션/캐시 키, Document IdentityGateway를 함께 변경한다. 웹 캐시·초안 키는 kind+id(+company)를 포함한다.
- Document의 관리자가 작성 가능한 회사 양식·일정 및 감사 기록은 author_kind/actor_kind를 추가한다(기존 행은 user). 회사 관리자 ID를 개인 작성자·검토자·참조자로 사용할 수 없게 유지한다. 문서/댓글/승인에는 개인 사용자만 참여한다.
- 관리자 목록은 업무 구성원 목록과 구분한다. 개인용 프로필·즐겨찾기 API에 관리자 ID를 끼워 넣지 않고 관리자 계정 전용 설정/선호 API를 사용한다.
- RAG/보안 폴더를 고치지 않는다. 관리자는 문서 본문/문서 답변 권한을 얻지 않는다. 기존 미구현 메타데이터 ACL을 이번 계정 분리만으로 완료했다고 보지 않는다.

## 4. 제안하는 API

| 경로 | 계약 |
|---|---|
| `POST /v1/auth/register` | 이름·이메일·비밀번호·emailVerificationId·동의 버전 → 개인 계정/세션만 생성. 회사 없음. 새 UI에서 기존 `/auth/signup` 사용 중단; 구 계약은 전환 기간 호환 유지. |
| `POST /v1/companies` | 개인 로그인+CSRF, `{name,employeeRange,requestId}` → 회사와 창립 임원 membership 생성. 동일 요청키/본문은 동일 회사, 본문 충돌409. |
| `PATCH /v1/companies/:id/profile` | 해당 회사 관리자만 회사 이름/규모 변경, version 충돌 검사. |
| `POST /v1/companies/:id/admin-invitations` | 최초 창립 임원 또는 활성 회사 관리자, `{email,displayName?,replacePending,requestId}` → 전용 관리자 대기 계정+초대. token/delivery 상태 반환. 메일 자동 발송은 기존 SMTP 어댑터, 실패는 별도 표시. |
| `GET /v1/companies/:id/administrator-setup?version=2` | required/invited/complete, 등록/전송 상태, 만료, canCreateInitialSpace. 토큰/OTP/비밀번호 미노출. 수신자는 권한자에게만 표시. version 생략은 기존 계약. |
| `GET /v1/admin-invitations/:token` | 유효 초대의 회사명·고정 이메일·상태. 기존 사용 여부에 따라 비밀번호를 재설정하지 않음. |
| `POST /v1/admin-invitations/:token/email/request` | 고정 이메일로 OTP 발송. 임의 이메일 입력 금지, 인증 흐름 쿠키 발급. |
| `POST /v1/admin-invitations/:token/email/verify` | challengeId/code 확인, 브라우저 흐름에 연결된 인증 상태 반환. |
| `POST /v1/admin-invitations/:token/activate` | challengeId, password, passwordConfirmation, 동의 → 관리자 활성화+새 관리자 세션. 초대/OTP 동시 재사용은 하나만 성공. |
| `POST /v1/companies/:id/admin/login` | email/password → 해당 회사 관리자 세션. 개인 로그인과 분리. |
| `GET /v1/auth/me` 확장 | kind로 구분한 인증 주체. 관리자 결과에 타 회사 공간/개인 프로필 미포함. 개인의 기존 fields는 유지. |
| `GET/PATCH /v1/admin/account/profile`, `GET/PATCH /v1/admin/account/preferences` | 활성 관리자 자신만. 개인 계정 설정과 저장소 격리. |
| `POST /v1/admin/account/password` | 현재 관리자 비밀번호 확인 후 변경, 세션 회전. 개인 비밀번호와 독립. |
| 회사 관리자 비밀번호 복구 | 회사 ID+이메일 기반 별도 request/verify/reset API. 초대 활성화와 목적 분리. OTP 소유 확인 후 관리자 비밀번호만 변경·기존 관리자 세션 폐기, 일반 관리자 로그인으로 안내. |
| `POST /v1/companies/:id/onboarding/space` | §5의 초기 스페이스 생성 전용. 일반 공간 API의 관리자 제한 유지. |

일반 로그인/이메일 중복 검사에서는 회사 관리자 계정 유무로 개인 가입을 차단하지 않는다. 개인과 회사 관리자 로그인 각각에 rate-limit·CSRF·Origin 검사를 적용한다. 메일 발송은 DB 잠금 밖에서 수행하고 발송 실패/재발송 상태를 구분한다. 활성화·재발급은 회사→관리자 계정→초대→인증 흐름 순으로 잠금을 통일한다.

실제 Gmail 자격 증명이 제공되지 않은 개발 환경에서는 개발 메일함만 사용하며 실발송 완료로 안내하지 않는다. 초대 링크를 복사해 전달하더라도 별도 OTP를 실제 수신 이메일로 보내야 활성화할 수 있다.

## 5. 첫 스페이스 생성 예외 — 승인 대상

현재 임원은 스페이스를 생성할 수 없다. 초대 후 바로 이어가기 위해 다음 예외를 제안한다.

- 신규 v2 회사의 활성 창립 임원, 유효한 최초 관리자 초대/활성 계정 존재, 회사에 스페이스 생성 이력 없음일 때만 1개 생성한다.
- 임원은 admin으로 승격되지 않으며 자신이 만든 스페이스에 임원으로 참여한다. 이후 일반 추가·삭제·권한 관리는 관리자에게 맡긴다.
- 회사 행 잠금+initial_space_id로 직렬화한다. 일반 관리자 공간 생성도 같은 회사 잠금에 참여한다. 관리자가 먼저 생성했으면 창립자의 예외는 종료한다.
- 동일 requestId 재시도는 같은 결과, 다른 요청/이미 생성됨은409. 공간 삭제로 예외를 다시 얻지 않는다.

## 6. 기존 데이터와 검사

- 기존 개인 사용자 기반 관리자·초대는 구 흐름으로 유지한다. 기존 회사를 새 회사 전용 계정으로 옮기는 작업은 별도 명시적 이전 절차로 다룬다. 사용자·비밀번호·역할을 임의 복제/강등하지 않는다.
- 신규 v2 회사에서는 관리자 초대가 반드시 새 전용 계정 흐름을 사용하도록 서버에서 강제한다. 구 API로 user 기반 admin membership을 우회 생성할 수 없어야 한다.
- 개인 회사 건너뛰기·나중에 등록, 회사 규모·생성 재시도, 동일 이메일의 개인/A회사/B회사 격리, 초대/OTP 만료·재발급·재사용·오답/발송 제한, 활성화 자동 로그인·응답 유실, 비활성 관리자 세션 거부, 타 회사 API 접근 차단, 계정 전환 캐시·초안, 첫 공간1회/동시 생성, 관리자 문서 본문 차단을 검사한다.
- 이 문서는 설계안이다. DB/API/공유 인증 결과/초기 공간 권한 예외의 구체 승인을 받은 뒤 ADR·마이그레이션·구현한다. 독립적으로 반영한 단계 음파 효과와 포커스 보완을 새 가입/관리자 인증 구현 완료로 보고하지 않는다.
