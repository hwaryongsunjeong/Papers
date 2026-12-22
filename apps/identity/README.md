# Identity API

[로컬 실행 및 역할별 시연](../../README.md) · [환경 변수](../../.env.example) · [OpenAPI](../../contracts/openapi/identity.v2.json)

인증 없는 `GET /health`에서 API와 해당 서비스 DB 연결을 확인한다. 정상 응답은 HTTP 200과 `status`, `timestamp`다. 아래 OUTDATED 절은 이전 버전 참고용이다.

> v8 DB는 `migrations-v2/`와 `pnpm --filter @papers/identity migrate:v2`를 사용한다. `migrate`는 로컬에서만 `migrations-legacy/`를 읽는다. 운영 이미지는 v2 SQL만 포함한다. 두 이력을 섞지 않는다.

## 현재 결정 사항

### 구현된 v2 인증 (2026-12-18)

직원 관리에서 직원·팀장을 비활성화하면 세션이 끊기며 30일 후 계정이 삭제된다. 기한 전 재활성화는 예약을 취소한다. 관리자는 비활성 계정의 삭제 팝업에서 대상 이메일을 입력해 즉시 삭제할 수 있다. 삭제한 계정은 복구할 수 없다. 운영 반영 전 [마이그레이션과 보존 범위](../../tracks/fullstack/docs/adr/ADR-20261222-account-retirement.md)를 확인한다.

기본 실행은 v2 인증 모듈이다. `POST /v2/auth/login`, `GET /v2/auth/me`, `POST /v2/auth/password`, `POST /v2/auth/logout`을 제공한다. 요청·응답은 `@papers/schemas`를 공유한다. 세션은 12시간 고정 만료이며 비밀번호 변경 시 현재 세션만 유지한다. 관리자 직원 목록·생성·비밀번호 초기화와 부서 목록 API도 제공한다. `GET/PATCH /v2/me/profile`은 표시 이름·연락 이메일·소개를, `GET/PUT /v2/me/notification-preferences`는 본인의 알림 설정을 관리한다. 변경 시 계정 잠금 후 세션을 다시 확인한다. Document는 내부 `GET /internal/v2/users`에서 사용자와 알림 설정을 확인한다.

- `IDENTITY_DB_HOST`, `IDENTITY_DB_PORT`, `IDENTITY_DB_NAME`, `IDENTITY_DB_USER`, `IDENTITY_DB_PASSWORD`로 **Identity 전용** DB를 지정한다. 운영 DB의 TLS CA 설정은 기존 `IDENTITY_DB_CA`를 따른다.
- `WEB_ORIGIN`은 웹의 정확한 origin(예: `http://localhost:3960`)으로 지정한다. 로그인은 Origin을, 로그인 후 변경은 Origin과 `X-CSRF-Token`을 검증한다. `/me`는 익명 요청에 401을 반환한다.
- v2 SQL은 `migrations-v2/001_auth.sql`부터 `005_password_reset_events.sql`까지 순서대로 적용한다. 005는 신규 API 배포 전에 필요하다. 적용 대상 확인 후 `pnpm --filter @papers/schemas build`, `pnpm --filter @papers/server build`, `pnpm --filter @papers/identity build`, `pnpm --filter @papers/identity migrate:v2` 순서로 실행한다. 기존 v1 데이터를 자동 변환하거나 삭제하지 않는다.
- 최초 관리자: `IDENTITY_ADMIN_LOGIN_ID`, `IDENTITY_ADMIN_PASSWORD`를 안전하게 주입하고 `pnpm --filter @papers/identity seed:v2`를 실행한다. 비밀번호는 로그에 출력하지 않으며 첫 로그인에 변경이 필요하다. 이미 활성 관리자가 있으면 실패한다.
- 기존 구현을 별도로 실행할 때만 `IDENTITY_API_MODE=legacy`를 쓴다. v1·v2 계정을 서로 호환되는 것으로 취급하지 않는다.
- 서버 시작: `pnpm --filter @papers/identity start`(기본 포트 4010). DB 준비 전에 실행하면 인증 요청은 저장소 오류로 실패한다.

통합 검사 스크립트 `node apps/identity/scripts/check-v2-auth.mjs`는 임시 Docker MySQL을 만들고 종료 시 제거한다. 기존 DB·`.env`를 읽지 않는다. 기본 이미지는 로컬에서 검증한 `mysql:8.4`이며 `AUTH_TEST_MYSQL_IMAGE=mysql:8.0`으로 목표 버전을 지정할 수 있다. 실행 전에 공유 패키지와 Identity 빌드가 필요하다. 브라우저 검사는 설치된 Playwright 모듈의 절대 경로를 `AUTH_TEST_PLAYWRIGHT_MODULE`에 지정하며, 시스템 Chrome을 쓸 때 `AUTH_TEST_BROWSER_CHANNEL=chrome`을 추가한다. 스크립트는 임시 웹·API 포트를 사용한다.

검증 런처는 Docker 명령에 제한 시간을 두고 MySQL의 TCP SQL healthcheck가 정상인 뒤 호스트 `SELECT 1`과 HTTP 검증을 시작한다. 실패 시 컨테이너 종료/OOM, 호스트 연결, API 시작, 웹 시작 중 어느 단계인지 구분한다. 오류에 생성된 DB 자격 증명이 포함된 명령문을 출력하지 않는다. 실제 웹 런타임과 동일 폴더에서 브라우저 검증을 실행할 때는 해당 웹 프로세스를 먼저 종료해야 한다(Next dev 잠금 충돌 방지). 검증 종료 후 로컬 런처를 다시 실행하면 기존 계정을 보존한다.

설계와 계약 정합 후속은 [인증 ADR](../../tracks/fullstack/docs/adr/ADR-20261215-identity-v2-auth-contract.md)에 기록한다.

### 관리자 직원 관리

- `GET /v2/users`: 관리자 목록. department_key/role/is_active/q/cursor/limit 필터, 기본 20·최대 100. `GET /v2/departments`는 로그인 사용자에게 부서 목록을 반환한다.
- `POST /v2/users`: `{name,login_id,role:'STAFF'|'LEAD',department_key}` → 201 `{user,temporary_password}`.
- `PATCH /v2/users/:id`: `{name?,is_active?,version}` → 갱신한 User. 이름·활성 상태만 수정하며 stale version은 409, 관리자 자신의 비활성화는 409다. 비활성화와 모든 세션 폐기를 함께 처리하고 다시 활성화해도 기존 세션은 복구하지 않는다.
- `POST /v2/users/:id/password-reset`: 200 `{temporary_password}`. 비밀번호 해시·최초 변경 플래그·version을 갱신하고 기존 세션을 모두 폐기한다. 같은 트랜잭션에 `password_reset_events` 한 건을 저장하며 실패하면 초기화도 롤백한다. 동일 키 재전송과 본인 비밀번호 변경은 이력을 추가하지 않는다.
- 두 POST 모두 `Idempotency-Key` UUID와 Origin/CSRF가 필요하다. 같은 키·같은 내용의 재전송은 비밀번호 null이며, 다른 내용은 409다. 잃어버린 임시 비밀번호는 새 키의 초기화로 재발급한다.
- `IDENTITY_IDEMPOTENCY_HMAC_KEY`를 DB 밖에서 32자 이상으로 주입한다. 재시작·모든 인스턴스에서 동일한 키를 유지해야 한다. 미설정이면 변경 API는 503이다. 로컬 런처는 OS 임시 디렉토리의 `papers-identity-v2-hmac.key`(0600)를 생성·재사용한다. 운영 키 관리는 별도다.
- 멱등 기록 만료는 기본안 24시간을 기록하지만, 보존 정책 확정 전까지 자동 삭제하거나 요청을 재실행하지 않는다. [직원 관리 ADR](../../tracks/fullstack/docs/adr/ADR-20261215-identity-v2-user-administration.md).

### 기존 로컬 DB에서 v2 실행

`node apps/identity/scripts/local-v2-services.mjs`는 소유 라벨이 있는 기존 `paperbird-local-mysql`(`127.0.0.1:33071`)의 `identity` 스키마를 백업한 뒤 v2 마이그레이션을 적용한다. 기존 v1 계정·테이블과 DB 접속 계정은 보존한다. v2 전용 로컬 DB 계정을 사용하며 실행 중에는 DML 권한만 유지한다. 4010·3960 포트가 사용 중이면 변경 전에 종료한다.

활성 관리자가 없을 때만 `admin@papers.local`을 생성한다. 무작위 12자 임시 비밀번호는 OS 임시 디렉토리의 `administrator.txt`(권한 0600)에 저장하고 경로만 출력한다. DB에는 해시만 저장한다. 기존 관리자는 초기화하지 않는다. 재실행 시 v2 전용 DB 접속 암호만 교체하며 관리자 로그인 비밀번호는 유지한다. 최초 자격 증명 파일은 임시 디렉토리에 있으므로 첫 로그인에서 비밀번호를 변경한다.

웹 `http://localhost:3960/login`, Identity `http://localhost:4010`을 실행한 채 유지한다. 런처를 종료하면 두 프로세스를 종료하고 DB 데이터는 유지한다. 선택적으로 `AUTH_TEST_PLAYWRIGHT_MODULE`에 설치된 Playwright 모듈 경로를 주면 시스템 Chrome으로 첫 로그인·변경 화면·세션 유지·로그아웃을 확인한다. 이 확인은 관리자 비밀번호를 변경하지 않는다.

Identity는 직원 인증·계정·팀·역할을 소유한다. 대표와 관리자는 동일 역할이며 별도 결정 전까지 한 명이다. Papers는 회원가입 없이 로그인만 제공하고 대표가 팀장·팀원 계정을 생성한다. 서비스팀·LAB팀으로 시작한다. Document는 인증된 사용자 ID를 기준으로 Identity API에서 현재 사용자·팀·역할을 확인한다.

서비스별 MySQL 스키마와 전용 계정을 사용하고 다른 서비스 DB에 직접 접근하지 않는다. 인증 정보 전달과 서비스 간 인증·권한의 세부 방식은 인프라 아키텍처 설계에서 보완한다. Cognito는 사용하지 않는다.

## OUTDATED — 기존 구현 및 실행 안내

> 이 섹션부터 문서 끝까지는 기존 코드의 동작을 설명한다. v8 설계·권한·계약의 기준이 아니며 전환 중 참고 자료로만 사용한다.

NestJS / MySQL `identity`. 회사·팀·멤버십·초대·세션만 소유한다. Document DB에 접근하지 않는다.

## OUTDATED — 로컬 실행

저장소 루트에서:

```sh
pnpm install
pnpm --filter @papers/server build
pnpm --filter @papers/identity --filter @papers/document build
node apps/identity/scripts/local-services.mjs
```

Docker Desktop이 실행 중이어야 한다. 런처는 `papers-local-mysql` 컨테이너를 만들고 자기 소유 라벨을 확인한 뒤 재사용한다. MySQL은 `127.0.0.1:33071`, Identity는 `127.0.0.1:4010`, Document는 `127.0.0.1:4020`이다. 웹은 기존 `http://localhost:3960/workspace`를 사용한다.

DB 비밀번호는 매 실행 시 메모리에서 생성하고 서비스 프로세스에만 전달한다. 비밀번호·SQL·쿠키를 로그에 출력하지 않는다. 런처 종료 시 서비스 프로세스만 종료하며 MySQL 데이터는 컨테이너에 남는다. 재실행하면 해당 로컬 DB 사용자 비밀번호를 교체한다. 기존 서비스가 실행 중이면 포트 검사에서 종료한다. 기존 팀 DB와 배포 환경은 수정하지 않는다.

외부 DB에는 서비스별 `IDENTITY_DB_HOST`, `IDENTITY_DB_PORT`, `IDENTITY_DB_NAME`, `IDENTITY_DB_USER`, `IDENTITY_DB_PASSWORD`를 실행 환경에서 제공한다. 원격/production은 인증서 검증 TLS가 필요하며 선택적으로 공개 CA를 `IDENTITY_DB_CA`로 제공한다. 공개키 자동 조회는 비production 루프백 DB에만 허용한다. 런처는 개발용이며 production 배포 도구가 아니다.

## OUTDATED — 사용자 API

모든 응답은 `Cache-Control: no-store`. 먼저 `GET /v1/auth/me`로 CSRF 토큰을 받는다. 로그인 전에는 `{user:null,csrfToken}`, 로그인 후에는 `{user,csrfToken,companies,spaces}`를 반환한다. `spaceId` 쿼리가 있으면 해당 스페이스에 접근할 수 있을 때만 `space` 사실을 추가한다.

상태 변경 요청은 `Origin: WEB_ORIGIN`과 `X-CSRF-Token`을 요구한다. 브라우저는 `credentials: include`를 사용한다. `pb_session`·`pb_csrf` 쿠키는 HttpOnly / SameSite=Lax이며 production에서는 Secure다. 비밀번호는 scrypt, DB의 세션/초대/CSRF 값은 SHA-256 해시다. 세션은 7일 후 만료한다. 인증 제한은 Identity DB의 공유 버킷을 사용한다. 가입·로그인·초대 수락은 IP별 총 100회/15분, 로그인은 IP+이메일별 실패 10회/15분이다. 성공하면 실패 횟수만 초기화한다. 비밀번호 변경은 사용자별 실패 10회/15분이며 성공 시 초기화한다. 여러 인스턴스가 같은 DB를 사용하면 제한을 공유한다.

| 경로                                       | 메서드 | 입력 / 결과                                                                                       |
| ------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------- |
| `/v1/auth/signup/email/request`            | POST   | `{email}` → 중복 검사 후 202 인증번호 발송 정보, 기존 이메일409                                   |
| `/v1/auth/signup/email/verify`             | POST   | `{challengeId,code}` → 인증 완료·유효시각                                                         |
| `/v1/auth/signup/email/status`             | GET    | 현재 브라우저 흐름의 인증 상태, 원문 번호 비공개                                                  |
| `/v1/auth/signup`                          | POST   | `{email,password,name,companyName,emailVerificationId}` → 인증 증명 소비·창립 임원·회사·세션 생성 |
| `/v1/auth/login`                           | POST   | `{email,password}` → 세션 교체                                                                    |
| `/v1/auth/logout`                          | POST   | 세션 삭제·쿠키 만료                                                                               |
| `/v1/auth/me`                              | GET    | 사용자·활성 회사·접근 가능한 스페이스                                                             |
| `/v1/companies/:companyId/spaces`          | GET    | 접근 가능한 스페이스                                                                              |
| 동일                                       | POST   | 관리자: `{name,color?,gameId?,memberIds?}`. 게임 선택은 필수 아님                                 |
| `/v1/companies/:companyId/members`         | GET    | `cursor?,limit?,q?`로 구성원 조회                                                                 |
| `/v1/companies/:companyId/members/:userId` | GET    | 같은 회사의 역할·팀·상태·스페이스 ID 사실                                                         |
| 동일                                       | PATCH  | 관리자: `{role?,status?,teamName?,spaceIds?}`. 마지막 관리자 해제·비활성화 금지                   |
| `/v1/companies/:companyId/invites`         | POST   | 관리자: `{email,role,teamName?,spaceIds?}` → `{id,token,expiresAt,delivery:'manual'}`             |
| `/v1/invites/:token/accept`                | POST   | 기존 로그인: `{email}`. 신규: `{email,name,password}`. 지정 이메일·7일 만료·단일 사용             |

역할 값은 `admin/member/leader/executive`, 상태는 `active/disabled`. 관리자 계정은 일반 업무 역할을 겸임하지 않는다. 관리자 초대는 아래 최초 관리자 정책을 따른다. 회원가입 비밀번호는 12–128자다. 기존 계정의 초대 수락은 로그인이 필요하다. 초대 메일 자동 발송·비밀번호 재설정은 미연동이다. 신규 가입 이메일 인증 API와 Gmail SMTP 어댑터는 구현했으며 실제 외부 발송은 런타임 설정 후 확인해야 한다.

## OUTDATED — 가입 이메일 인증 (2026-12-03 승인)

`006_signup_email_verification.sql`은 인증 흐름 테이블과 `users.email_verified_at`을 추가한다. 기존 사용자·초대 수락 사용자의 인증 여부를 추정하지 않고 기존 로그인도 막지 않는다. 새 signup은 같은 브라우저 쿠키·발송 ID·이메일에 결합된 유효 증명을 필수로 요구한다. 회원가입 트랜잭션에서 행을 잠그고 계정 생성과 증명 소비를 함께 커밋한다.

- 인증번호 6자리/10분, 인증 완료 후 회사 생성은 30분, 재발송 60초. 새 번호는 이전 발송 ID를 대체한다. 실패 5회 이후 새 번호가 필요하다.
- 발송 IP20회/15분·이메일5회/15분, 확인 IP60회/15분. 기존 로그인 버킷과 분리한다. 운영 프록시 원본 IP 설정은 기존 출시 차단 항목으로 남는다.
- 번호는 HMAC-SHA256, 브라우저 흐름 쿠키는 SHA-256으로 저장한다. `EMAIL_VERIFICATION_HMAC_KEY`는 최소32자 런타임 비밀값이며 모든 Identity 인스턴스에서 같아야 한다. 일반 로그와 공개 API에 번호·메일 본문·키를 남기지 않는다.
- SMTP 통신 중 DB 잠금을 유지하지 않는다. 발송 실패는 인증 완료로 처리하지 않으며 뒤늦은 응답은 새 발송 상태를 덮지 않는다.

로컬 런처는 메모리 키와 `PB_LOCAL_MAILBOX=1`을 명시적으로 전달하고 **http://127.0.0.1:4030** 에 개발용 메일함을 연다. 최근10분·최대200건만 메모리에 보관하며 런처 종료 시 사라진다. 웹에서 인증번호를 요청하고 메일함의 번호를 입력한다. 실제 이메일로는 발송하지 않는다. `NODE_ENV=development`와 허용한 루프백 WEB_ORIGIN 이외에는 로컬 메일함을 켤 수 없다. 이 메일함은 개발 도구이며 외부 사용자 인증을 증명하지 않는다.

실제 Gmail SMTP는 로컬 메일함 플래그를 끄고 런타임에 다음을 제공한다. 저장소나 채팅으로 비밀값을 전달하지 않는다.

- `GMAIL_SENDER`: 실제 발신 Gmail 주소.
- `GMAIL_APP_PASSWORD`: 2단계 인증 및 계정 정책이 허용할 때의 앱 비밀번호. 일반 Google 계정 비밀번호가 아니다.
- 또는 `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_REFRESH_TOKEN`: Gmail 발송용 OAuth 설정. 두 방식이 모두 있으면 앱 비밀번호가 우선한다.
- `EMAIL_VERIFICATION_HMAC_KEY`: 위 인증번호 해시용 서버 키.

SMTP는 smtp.gmail.com:465/TLS, 인증서 검증, 시간 제한, debug off, 파일·URL 본문 접근 금지를 적용한다. 설정이 없거나 발송이 실패하면503이며 개발 메일함으로 자동 대체하지 않는다. 메일 공급자 수락과 실제 받은 편지함 도착은 다르다. Google 소셜 로그인은 별도 후속 기능이다.

검사: `node apps/identity/scripts/check-email-verification.mjs`, `node apps/identity/scripts/check-email-storage.mjs` (소유 라벨이 있는 로컬 DB 한정), `NODE_PATH=/tmp/pb94-browser/node_modules node apps/papers_web/scripts/check-email-ui.mjs`. API·브라우저 기존 가입 fixture도 공개 발송/확인 API와 로컬 메일함을 통해 인증한다. 프로덕션 인증 우회 플래그는 없다.

## OUTDATED — SQL 적용과 오류

`pnpm --filter @papers/identity migrate`. 파일 순서대로 실행하며 DB별 advisory lock과 적용 파일 체크섬을 사용한다. MySQL DDL은 암묵 커밋하므로 전체 롤백을 주장하지 않는다. 중간 실패 시 적용되지 않은 DDL을 확인하고 복구한 다음 재실행한다. 기존 적용 파일의 체크섬이 바뀌면 중단한다.

오류: `{code,message,fieldErrors?}`. 400 입력, 401 인증, 403 권한/CSRF, 404 범위 밖, 409 충돌, 429 인증 시도 제한, 503 저장소/의존 서비스 오류. DB 장애에 메모리 대체 저장은 없다.

초기 구현 당시에는 테스트·리뷰를 생략했으나, 2026-12-02 후속 요청으로 단위·통합·브라우저 검사를 수행했다. [검사 결과](../../tracks/fullstack/docs/research/2026-12-02-architecture-test-review.md)에서 실행 범위와 독립 리뷰 상태를 확인한다.

공개 계약: [OpenAPI v1](../../contracts/openapi/identity.v1.json).

## OUTDATED — 계정·스페이스 설정 확장 (2026-12-02 승인)

`002_account_space_settings.sql`은 users.profile_json, spaces.settings_json/deleted_at을 추가한다. 활성 이름 생성 열과 회사별 고유 인덱스로 삭제된 이름의 재사용을 허용한다. 삭제 행·문서는 보존하며 새 스페이스는 새 UUID를 가진다. Document 접근 확인에는 삭제된 공간을 반환하지 않는다.

| 경로                           | 메서드 | 입력 / 결과                                                                  |
| ------------------------------ | ------ | ---------------------------------------------------------------------------- |
| `/v1/account/profile`          | GET    | 본인 `{id,name,job,bio,focus,hours,timezone,avatar,notifications}`           |
| 동일                           | PATCH  | 위 필드 중 id를 제외한 부분 수정. 이메일·비밀번호·임의 키 거부               |
| `/v1/account/password`         | POST   | `{currentPassword,newPassword}` → `{ok:true}`. 현재 세션 유지·다른 세션 폐기 |
| `/v1/spaces/:spaceId/settings` | GET    | `{id,companyId,name,color,gameId,role,description,avatar,report}`            |
| 동일                           | PATCH  | 관리자: `{name?,color?,gameId?,description?,avatar?,report?}` → 저장된 설정  |
| `/v1/spaces/:spaceId`          | DELETE | 관리자: `{confirmName}` → `{ok:true}`. 저장된 이름과 일치해야 함             |

프로필 예시(일부 필드만 변경 가능):

```json
{
  "name": "사용자",
  "job": "서비스 기획",
  "bio": "팀 소개",
  "focus": "겨울 업데이트",
  "hours": "09:00 – 18:00",
  "timezone": "Asia/Seoul",
  "avatar": "",
  "notifications": {
    "documentStatus": true,
    "reportArrival": true,
    "comments": false
  }
}
```

이름·직무·집중 업무 120자, 소개 1000자, 업무 시간 60자. 시간대는 Asia/Seoul, Asia/Tokyo, America/Los_Angeles, Europe/London, UTC. notifications의 세 키는 부분 병합한다. 스페이스 설명 1000자, 게임 ID 100자/null, 색상 #RRGGBB. report는 `{enabled:boolean,notify:boolean,language:"all"|"ko"|"en"}`이며 부분 병합한다. 이 값은 수신 설정이며 분석 서비스 실행을 뜻하지 않는다.

avatar는 빈 문자열로 삭제하거나 PNG/JPEG/WebP base64 data URL로 설정한다. 디코딩 후 최대 256KiB, MIME·시그니처·정규 base64 확인, 외부 URL/SVG 거부. 웹은 320×320으로 자르며 서버는 전체 이미지 디코딩/리사이징을 하지 않는다. 운영 S3 업로드 계약은 별도다.

새 비밀번호 12–128자, 현재와 동일한 값 거부. 계정별 DB 공유 실패 10회/15분 제한(성공 시 초기화). 이름 확인 불일치·현재 비밀번호 불일치는 400, 비관리자 수정은 403, 삭제/범위 밖 공간은 404, 활성 이름 중복은 409다. 다른 탭의 변경을 덮어쓰지 않도록 필요한 필드만 PATCH한다.

웹: 로그인한 `/me`와 `/spaces/<UUID>/settings`. `/workspace`의 사용자 이름·스페이스 설정 링크로 진입한다. `/me?preview=1` 및 demo/local 공간은 프리뷰다. 이번 확장 계약은 팀장 승인안에 따라 이 README에 기록하며 공통 OpenAPI 파일에는 아직 추가하지 않았다.

## OUTDATED — 인증 제한 회귀 검사

로컬 런처로 `003_auth_rate_buckets.sql`을 적용한 뒤 `node apps/identity/scripts/check-rate-limit.mjs`를 실행한다. 소유 라벨이 있는 로컬 DB의 임시 최소 권한 사용자·무작위 키만으로 두 연결의 동시성·만료·키 격리를 검사한다. SQL 검사 버킷과 임시 DB 사용자는 종료 시 정리한다. HTTP 검사는 매번 별도 계정·회사를 만들며 해당 데이터는 로컬 DB에 남는다. 실제 로컬 IP의 100회 제한은 소모하지 않는 수준의 요청을 사용하므로 같은 검사를 15분 안에 반복 실행하면 다른 로컬 인증 검사와 합산될 수 있다.

제한 이전에 시작한 동시 비밀번호 검증은 완료될 수 있다. IP 총량과 실패 기록 증가는 행 잠금으로 원자적으로 처리한다. NAT/프록시 환경의 정책 튜닝과 분산 부하 검증은 별도다. 자세한 결정은 [ADR-27](../../tracks/fullstack/docs/adr/ADR-27-auth-rate-buckets.md)에 기록한다.

### 개인 설정 API (2026-12-03 승인 1번)

`004_user_preferences.sql`을 적용하면 `GET/PATCH /v1/account/preferences`를 사용할 수 있다.
PATCH는 현재 `version`(첫 저장은 0)과 변경할 `pinnedSpaces`, `favorites`, `recent`, `compact`만 받는다.
즐겨찾기·최근 사용 항목은 `{spaceId, id, kind: "templates" | "blocks"}`다. 공간 접근 권한과 최대 항목 수를 검사하고, 동시 변경은 409로 응답한다.
다른 사용자의 설정을 읽는 경로는 제공하지 않는다. 본문·비밀번호는 저장하지 않는다.
알림 읽음은 Document의 알림 행에서 관리한다. 상세 계약은 [승인 설계](../../tracks/fullstack/docs/design/2026-12-03-preview-api-completion.md)를 따른다.

### 최초 관리자 등록 (권한 정책 v1.3)

아래 단일 관리자 지정 흐름은 기존 `policy_version=1` 회사의 호환 경로다. 새 개인 가입/회사 등록 화면은 다음 절의 정책2를 사용한다.

신규 `/v1/auth/signup`은 회사 창립자를 `executive`로 생성한다. `005_initial_administrator.sql`은 기존 회사의 관리자 역할을 바꾸지 않는다.

- `GET /v1/companies/:id/administrator-setup`: 회사 활성 구성원만 조회. `{state: "required"|"invited"|"complete", canInvite: boolean, pendingEmail?, expiresAt?}`. 대기 이메일/만료는 지정 권한자만 받으며 토큰은 조회 API에 반환하지 않는다.
- 기존 `POST /v1/companies/:id/invites`: `role: "admin"` 추가. 최초 지정은 미완료 회사의 활성 창립 임원만, 이후에는 관리자만 가능하다. 관리자 초대에 팀/스페이스 지정은 받지 않는다. 자기 자신 등 이미 회사에 등록된 계정은 409이다.
- 최초 초대가 이미 있으면 409 `ADMIN_INVITE_PENDING`. 명시적인 `replacePending: true`로 기존 초대를 만료시키고 재지정할 수 있다. 일반 초대/완료된 회사에는 재지정 필드를 허용하지 않는다.
- 기존 초대 수락 API가 관리자 계정을 생성하고 최초 지정 완료를 함께 기록한다. 회사→초대 잠금 순서, CSRF/Origin, 이메일 일치, 단일 사용을 유지한다. 수락 이후 창립자는 임원으로 남으며 일반 관리 API는 사용할 수 없다.
- 이메일 서비스는 아직 연결 전이므로 링크를 직접 전달한다. 이미 가입한 이메일이면 해당 계정으로 로그인한 뒤 수락한다.

검사: `node apps/identity/scripts/check-administrator-setup.mjs` (루트에서, 로컬 4010/4020 실행 필요). 최초 등록·권한 제한·병렬 초대·재지정·병렬 수락·회사 격리를 확인한다.

### 선택적 회사 등록·대표 관리보드 (정책2)

승인: [설계](../../tracks/fullstack/docs/design/2026-12-03-owner-admin-employee-permissions.md), [ADR](../../tracks/fullstack/docs/adr/ADR-27-company-owner-administration.md). `007_company_administration.sql`을 적용한다. 기존 회사는 정책1과 기존 역할을 유지한다.

- `POST /v1/auth/register`: `{name,email,password,agreements:{terms:"2026-12-03",privacy:"2026-12-03"}}`에 `emailVerificationId` 또는 `adminInvitationToken` 중 정확히 하나를 더한다. 인증번호 증명을 소비하거나, 초대 메일의 대기 중 토큰과 이메일이 일치하면 인증 완료로 처리해 개인 계정·동의 이력·세션을 만든다. 회사는 생성하지 않고 초대도 소비하지 않는다. 사용·취소·만료·이메일 불일치는 `410 INVITE_UNAVAILABLE`.
- `POST /v1/admin-invitations/{token}/claim`: 로그인한 계정의 이메일이 대기 중 초대와 같으면 이메일을 인증 완료로 기록한다(`200 {claimed:true}`). 다른 이메일은 `403 INVITE_EMAIL_MISMATCH`.
- `GET /v1/auth/invitations`: 인증된 이메일의 대기 중 관리자 초대 전체 `{invitations:[{id,companyId,company,expiresAt}]}`. 비로그인은 `401`, 이메일 미인증 계정은 빈 목록.
- `POST /v1/auth/invitations/{id}/accept`: 본인 이메일의 대기 중 초대를 수락해 `200 {companyId}`. 다른 계정·사용·취소·만료는 `410 INVITE_UNAVAILABLE`, 이메일 미인증은 `403 EMAIL_UNVERIFIED`.
- `POST /v1/companies`: `{name,employeeRange:"1-5"|"6-10"|"11-15"|"16+",requestId}`. 생성자·이메일 생성권을 한 트랜잭션에서 기록한다. 같은 requestId와 본문은 같은 회사, 다른 본문은409. 이미 생성권을 썼다면 새 요청은409. 회사 삭제/이메일 변경을 생성권 초기화로 사용하지 않는다.
- 대표 전용 관리자/초대/권한 API와 관리자 전용 직원/이동 API는 위 설계 표를 따른다. `GET /companies/:id/employee-management`는 일반 사원과 팀·공간 배정을 페이지로 반환한다. `GET administrators`는 관리자 `cursor`와 대기 초대 `inviteCursor`를 별도 처리하며 `nextCursor`/`invitesNextCursor`를 반환한다. UI는 둘 다 이어 읽는다.
- 신규 관리자는 관리 ON·사원 OFF. ON에서도 배정된 공간의 업무 역할만 반환하고, 미배정 공간은 관리 전용이다. Document가 매 요청 Identity를 조회하고 업무 OFF를 작성자/참조자 일치보다 먼저 거부한다. 기존 `members` 수정으로 새 정책을 우회하지 못한다. 정책1 역할 변경은 새 관리/업무 필드도 함께 갱신한다.
- 관리자 초대는 이메일별 개별 발송, 최대50명/배치, 중복 주소 제거, 동일 requestId 재시도 시 같은 항목 결과를 반환한다. 기존 계정은 로그인 수락만 가능하며 비밀번호를 바꾸지 않는다. 신규 수신자는 비밀번호/확인·필수 동의로 자동 로그인한다. 초대 GET은 쓰기를 하지 않는다.
- 발송기는 최대3개 작업에 DB lease를 잡고 잠금 밖에서 발송한다. 1분 간격, 최대3회; 프로세스 중단 작업은2분 lease 만료 후 다시 처리한다. 실패는 해당 행만 재시도하고 명시적 재발송은 이전 링크를 폐기한다. SMTP 수락은 실제 받은 편지함 도착 확인과 다르다.
- 토큰은 AES-256-GCM으로 발송 전까지만 보관한다. 런타임의 `ADMIN_INVITE_ENCRYPTION_KEY` 또는 기존 `EMAIL_VERIFICATION_HMAC_KEY`(최소32자)를 용도 분리해 사용한다. 키를 파일/로그/응답에 노출하지 않는다. 운영에서는 키를 재시작 간 유지해야 한다. 현재 로컬 실행기는 매 실행 임시 키를 만들므로 재시작 전 미발송 초대는 재발송해야 한다. 전용 키의 운영 주입은 별도 배포 담당 범위다.
- 실제 Gmail 어댑터는 기존 SMTP 설정을 사용하며, 이번 검증은 loopback 개발 메일함으로 했다. Gmail 자격 증명/발신 주소/수신함 도착은 미검증이다. 보안·인프라·환경 파일은 수정하지 않는다.

실제 API 검사: `node apps/identity/scripts/check-company-administration.mjs`. 브라우저 검사: `NODE_PATH=/tmp/pb94-browser/node_modules node apps/papers_web/scripts/check-company-administration-ui.mjs`. API 검사가 생성한 합성 계정의 임시 세션 fixture를 브라우저 검사에 사용한다. 테스트 계정은 로컬 DB에 남으며, 검사 반복은 인증 한도에 합산된다.

정책2 관리 경로 보완:

- 스페이스 생성의 `memberIds`는 일반 활성 사원(팀장/팀원)만 받는다. 대표·관리자 배정은 거부하며 공간 생성도 롤백한다. 관리자 업무 배정은 대표의 `employee-access`에서만 한다.
- `PATCH /companies/:id/employees/:userId`: `{version,role?,teamId?,teamName?,status?}`. role은 leader/member, status는 active/disabled다. role 또는 status가 필요하며 비활성 사원의 역할 변경은 먼저 활성화해야 한다. 대표·관리자는 대상이 될 수 없다. 상태 변경은 기존 팀·공간 배정을 보존하고 모든 회사/문서 접근은 활성 상태를 재검증한다.
- `employee-access`와 위 직원 역할 변경은 기존 `teamId` 또는 새 `teamName`을 받는다(동시 지정 불가). 팀 생성/역할 변경/버전 증가/감사 기록을 회사 행 잠금 안의 한 트랜잭션으로 처리한다. 같은 이름의 기존 팀은 재사용한다.
- 초대 발행/재발송은 대표별·회사별 각각100명/15분, 수신자별5회/15분, 수신자별1회/60초로 제한한다. 배치는 실제 신규 발송 대상 수로 예약하며 한도 초과는429 `INVITE_RATE_LIMIT`과 전체 롤백이다. 기존 동일 requestId 재시도는 추가 발송/차감이 없다. 자동 SMTP 재시도는 기존 예약 작업의 최대3회 재시도이며 새로운 사용자 발행이 아니다. 기존 `auth_rate_buckets`를 재사용하므로 추가 마이그레이션은 없다.
- 새 회사 이름에는 URL(`http://`, `https://`, `www.`)·줄바꿈·제어 문자를 받지 않는다.

관리 팝업 오류 검사: `NODE_PATH=/tmp/pb94-browser/node_modules node apps/papers_web/scripts/check-company-management-recovery.mjs`. 실제 API fixture를 읽되 변경 요청/조회 실패는 가로채며, 선택 보존·전송 차단·복구·409 후 최신 버전을 검사한다. 실제 API/UI 검사와 같은 fixture를 변경하므로 순서대로 실행한다. `PB_PROBE_DEFECT=1`은 선택지를 강제로 제거하는 음성 대조군이며 반드시 실패해야 한다.
