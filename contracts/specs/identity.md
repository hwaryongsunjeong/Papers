# Identity API 명세 (v2)

- 상태: `[설계 필요]` 초안. 2026-12-14에 화면(로그인·비밀번호 변경, 설정 `/account/settings`, 직원 관리 `/admin/users`)을 기준으로 고쳤다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `identity`는 참고만 했다.
- 서비스: `apps/identity` · 스키마 `identity`
- 책임: Papers 직원 계정, 로그인·세션, 부서·역할, 관리자의 계정 관리, 프로필·알림 설정 `확정`
- 기준: [공통 규칙](../common-rules.md), [기획서 v8 계정·권한](../../docs/product/Papers_기획서_v8.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 | 누가 |
|---|---|---|---|
| GET | `/health` | API와 DB 상태 | 누구나 |
| POST | `/v2/auth/login` | 로그인 | 누구나 |
| POST | `/v2/auth/logout` | 로그아웃 | 로그인한 사람 |
| GET | `/v2/auth/me` | 내 정보와 CSRF 토큰 | 로그인한 사람 |
| POST | `/v2/auth/password` | 비밀번호 변경 | 로그인한 사람 |
| GET · PATCH | `/v2/me/profile` | 내 프로필(표시 이름·연락 이메일·한 줄 소개) | 로그인한 사람 |
| GET · PUT | `/v2/me/notification-preferences` | 내 알림 설정 | 로그인한 사람 |
| GET | `/v2/departments` | 부서 목록 | 로그인한 사람 |
| GET | `/v2/users` | 직원 목록 | 관리자 |
| POST | `/v2/users` | 계정 생성 | 관리자 |
| PATCH | `/v2/users/{user_id}` | 이름·활성 여부 수정 | 관리자 |
| DELETE | `/v2/users/{user_id}` | 비활성 직원·팀장 계정 삭제 | 관리자 |
| POST | `/v2/users/{user_id}/password-reset` | 비밀번호 초기화 | 관리자 |
| GET | `/internal/v2/users` | ID로 직원 이름·부서·알림 설정 조회 | 다른 서비스 |

회원가입, 이메일 인증, 초대, 비밀번호 찾기 메일은 **없다**. `기획`

> **이유:** 기획서가 "회원가입 없이 로그인만, 계정은 관리자가 만든다", "자동 메일·링크 재설정 기능은 없다"고 확정했다. v1에 있던 가입·초대·회사 관리 API는 v8에 옮기지 않는다.

## 데이터 모양

```ts
type Role = 'STAFF' | 'LEAD' | 'ADMIN';
type DepartmentKey = 'service' | 'lab';

type User = {
  id: string;                    // UUID
  login_id: string;               // 이메일 형식, 대소문자 구분 없이 유일
  name: string;                  // 1~40자(앞뒤 공백 제거)
  role: Role;
  department_key: DepartmentKey | null;  // 관리자는 null
  is_active: boolean;
  deletion_due_at?: string | null; // UTC ISO 8601 예정 시각
  must_change_password: boolean;
  created_at: string;
  version: number;
};

type Department = { key: DepartmentKey; name: string };  // 서비스팀, LAB팀

type Profile = {
  display_name: string;           // 1~40자
  contact_email: string | null;   // 로그인 ID와 별개, 254자까지
  intro: string;                 // 한 줄 소개 0~160자
  updated_at: string;
};

type NotificationPreferences = {
  comments: boolean;             // 코멘트·답글 (기본 true)
  review: boolean;               // 검토 요청·결과 (기본 true)
  summary: boolean;              // 업무 요약 (기본 false)
};
```

- 활성 관리자는 한 명뿐이다. `기획`(별도 결정 전까지 관리자 한 명)

> **이유**
> - 관리자는 어느 부서에도 속하지 않고 모든 부서의 승인 문서를 본다(기획). 그래서 `department_key`를 `null`로 둔다. 가짜 "경영" 부서를 만들면 문서 권한 계산에 예외가 생긴다.
> - 부서는 `key`(영문)로 주고받는다. 화면 표시 이름이 바뀌어도 권한 데이터가 흔들리지 않는다.

## 로그인과 세션

### POST /v2/auth/login — 로그인

- 보내는 값: `{ login_id: string, password: string }`
- 성공 `200`: `{ user: User, csrf_token: string }` + `Set-Cookie: pb_session=...; HttpOnly; Secure; SameSite=Lax`
- 실패
  - `401 INVALID_CREDENTIALS` — "아이디 또는 비밀번호가 맞지 않아요." (없는 아이디, 틀린 비밀번호, 비활성 계정 모두 같음)
  - `429 RATE_LIMITED` — 짧은 시간에 너무 많이 시도함. `Retry-After` 포함
- 세션 토큰은 해시로만 저장한다. 수명은 **최대 12시간**이고 활동해도 늘지 않는다. `확정`(2026-12-15 사용자 결정)
- `must_change_password=true`여도 로그인은 성공한다. 화면은 `user.must_change_password`를 보고 `/change-password`로 보낸다.

> **이유**
> - 어느 쪽이 틀렸는지 알려 주지 않는 것은 기획서 규칙이다. 비활성 계정도 같은 오류로 묶어, 그 아이디가 존재한다는 사실을 드러내지 않는다.
> - 로그인 응답에 `csrf_token`을 함께 주면 화면이 곧바로 `/me`를 한 번 더 부르지 않아도 된다.
> - 임시 비밀번호 사용자도 로그인은 시켜야 "비밀번호 변경" 화면을 쓸 수 있다. 다른 API는 서버가 막는다(공통 규칙 4장).

### POST /v2/auth/logout — 로그아웃

- 성공 `204`. 세션을 지우고 쿠키를 만료시킨다.

### GET /v2/auth/me — 내 정보

- 성공 `200`: `{ user: User, csrf_token: string }`
- 실패: `401 UNAUTHENTICATED`
- 다른 서비스(Document, AI Lab, 오목이)는 받은 쿠키를 그대로 실어 이 API로 사용자를 확인한다. `기존`

> **이유:** 사용자 확인을 Identity 한 곳에서 하면 권한 규칙(비활성, 임시 비밀번호)이 바뀌어도 다른 서비스를 고치지 않는다. 지금 Document도 이 방식이다.

### POST /v2/auth/password — 비밀번호 변경

- 보내는 값: `{ current_password: string, new_password: string }`
- 성공 `204`. `must_change_password`를 `false`로 바꾼다. 다른 기기의 세션은 끊고 지금 세션은 유지한다.
- 실패
  - `401 INVALID_CREDENTIALS` — 현재 비밀번호가 틀림
  - `400 PASSWORD_POLICY` — "비밀번호는 8자 이상이며 영문·숫자·특수문자를 모두 포함해야 해요." `기획`
  - `400 PASSWORD_REUSED` — 임시 비밀번호와 같음 `기획`

> **이유:** 비밀번호를 바꿨는데 예전 세션이 살아 있으면, 누군가 이미 로그인해 둔 기기를 막을 수 없다. 지금 쓰는 세션까지 끊으면 바로 다시 로그인해야 해서 불편하므로 그것만 남긴다.

## 내 프로필과 알림 설정

### GET /v2/me/profile · PATCH /v2/me/profile

- `GET` 성공 `200`: `Profile`. 저장한 적이 없으면 `display_name`은 계정 이름, 나머지는 빈 값으로 돌려준다.
- `PATCH` 보내는 값: `{ display_name?, contact_email?, intro? }` → `200 Profile`
- 실패: `400 INVALID_INPUT`(길이, 이메일 형식)

### GET /v2/me/notification-preferences · PUT /v2/me/notification-preferences

- `GET` 성공 `200`: `NotificationPreferences`. 저장한 적이 없으면 기본값(`comments=true, review=true, summary=false`). `기존`(설정 화면 기본값)
- `PUT` 보내는 값: `NotificationPreferences` 전체 → `200`

> **이유**
> - 설정 화면(`/account/settings`)에 프로필(표시 이름·연락 이메일·한 줄 소개)과 알림 세 가지가 있다. 계정 이름(`name`)은 관리자가 관리하고, 표시 이름은 본인이 바꾼다. 둘을 나눠야 관리자의 계정 관리와 본인 설정이 서로 덮어쓰지 않는다.
> - 알림 설정을 통째로 `PUT`하는 이유: 켜고 끄는 값 세 개라 부분 수정보다 전체를 보내는 편이 단순하다.
> - 알림을 실제로 만드는 곳은 Document다. Document는 받는 사람의 설정을 내부 API로 확인한다.

## 부서

### GET /v2/departments — 부서 목록

- 성공 `200`: `{ items: Department[] }`
- 부서 추가·이름 변경 API는 두지 않는다. 팀 변경 방식은 `[설계 필요]` `기획`

> **이유:** 기획서가 "서비스팀과 LAB팀으로 시작하며 팀 추가·변경 방식은 설계 필요"라고 남겨 두었다. 정해지지 않은 기능을 API로 먼저 열지 않는다.

## 직원 관리 (관리자만)

관리자가 아니면 아래 API는 모두 `403 FORBIDDEN`.

### GET /v2/users — 직원 목록

- 쿼리: `department_key`, `role`, `is_active`, `q`(이름·아이디 검색), `cursor`, `limit`
- 성공 `200`: `{ items: User[], next_cursor }`

### POST /v2/users — 계정 생성

- 헤더: `Idempotency-Key`
- 보내는 값: `{ name, login_id, role: 'STAFF' | 'LEAD', department_key }`
- 성공 `201`: `{ user: User, temporary_password: string }`
  - 임시 비밀번호는 영문·숫자·특수문자를 포함한 12자다. `기획`
  - 이 응답에서 **한 번만** 준다. 서버에는 해시만 남는다. `기획`
  - 만든 계정은 `must_change_password=true`. `기획`
- 실패
  - `409 LOGIN_ID_TAKEN` — 이미 쓰는 아이디
  - `400 INVALID_INPUT` — 역할이 `ADMIN`이거나 부서가 없음

> **이유**
> - 기획서가 "닫으면 다시 볼 수 없다, DB에는 해시만"을 확정했다. 다시 조회하는 API를 두지 않아야 이 약속이 지켜진다.
> - `ADMIN`을 만들 수 없게 막는 이유: 관리자는 한 명이라고 정해졌다.
> - 멱등 키가 필요한 이유: 응답을 못 받고 다시 보내도 계정이 두 개 생기지 않게 한다. 같은 키·같은 내용으로 다시 오면 계정을 다시 만들지 않고 `{ user, temporary_password: null }`을 돌려준다. 임시 비밀번호는 해시만 저장하므로 다시 보여 줄 수 없다. 비밀번호를 잃었으면 새 멱등 키로 비밀번호 초기화를 요청한다. `확정`(2026-12-15 사용자 결정)

### PATCH /v2/users/{user_id} — 수정

- 보내는 값: `{ name?, is_active?, version }`
- 성공 `200`: `User`
- 직원·팀장 비활성화 시 세션을 모두 끊고 30일 뒤 삭제를 예약한다. 이름 수정과 중복 비활성화로 기한이 연장되지 않는다. 기한 전 재활성화하면 예약이 취소된다. 기한이 지나면 수정은 `409 ACCOUNT_EXPIRED`로 거절한다.
- 역할·부서 변경은 받지 않는다. `[설계 필요]`
- 실패: `409 VERSION_CONFLICT`, `409 OWNER_ACCOUNT`(관리자 자신을 비활성화)

> **이유:** 부서를 옮기면 그 사람이 볼 수 있는 문서가 통째로 바뀌고, 이미 쓴 문서의 소유 부서를 어떻게 할지도 정해야 한다. 기획서가 팀 변경을 미정으로 남겨 두었으므로 열지 않는다.

### DELETE /v2/users/{user_id} — 비활성 계정 즉시 삭제

- 관리자 세션, 허용 Origin과 CSRF 토큰이 필요하다. 확인 창에 입력한 이메일과 목록에서 확인한 버전을 JSON 본문 `{ confirm_login_id, version }`으로 보낸다. 이메일 양끝 공백과 대소문자는 무시한다.
- 성공하면 `204`를 반환한다. 활성 계정은 `409 ACCOUNT_ACTIVE`, 관리자 대상은 `403 FORBIDDEN`, 버전 불일치는 `409 VERSION_CONFLICT`, 이메일 불일치는 `400 CONFIRMATION_MISMATCH`, 이미 삭제된 계정은 `404 NOT_FOUND`다.
- 자동·수동 삭제 모두 로그인 정보와 프로필, 설정, 세션을 제거하고 목록에서 제외한다. 이메일을 재사용하면 새 UUID를 발급한다. 기존 문서·감사 이력은 유지하며 삭제 시각과 수동 처리 관리자 ID만 추가로 기록한다.

### POST /v2/users/{user_id}/password-reset — 비밀번호 초기화

- 헤더: `Idempotency-Key`
- 성공 `200`: `{ temporary_password: string }`. 처음 응답에서 한 번만 준다. 같은 멱등 키로 다시 오면 초기화를 다시 하지 않고 `{ temporary_password: null }`을 돌려준다(해시만 저장해 다시 보여 줄 수 없음). `확정`(2026-12-15 사용자 결정)
- 같은 트랜잭션에서 비밀번호 해시를 바꾸고, 그 직원의 세션을 모두 끊고(`revoked_at`), `must_change_password=true`로 되돌린다. 초기화에 성공하면 같은 트랜잭션에서 `password_reset_events`에 대상·관리자 ID와 시각을 기록한다. 같은 멱등 키로 재전송하면 이력을 추가하지 않는다. 이력 저장 실패 시 초기화도 취소한다. 비밀번호나 세션 정보는 이력에 기록하지 않는다. `확정`(2026-12-18 사용자 결정)

> **이유:** 초기화는 "이 계정을 누가 쓰고 있는지 모르는 상황"에서 하는 일이다. 기존 세션을 남기면 초기화의 의미가 없다.

## 내부 API

### GET /internal/v2/retired-users

Document가 내부 리스너에서 삭제된 UUID만 오름차순으로 조회한다. 선택 쿼리 `after`는 직전 페이지의 마지막 UUID이며 잘못된 값은 400이다. 응답 `{ ids: string[], next_cursor: string | null }`은 최대 100건이다. 마지막 페이지 뒤에는 처음부터 다시 순회한다. 계정 삭제 시에는 일반적인 개명과 달리 Document에 저장된 작성자·검토자 등 표시 이름을 ‘퇴사한 사용자’로 동기화한다.

### GET /internal/v2/users?ids=a,b,c — 직원 조회

- 누가: Document, 오목이 (mTLS 신원으로 허용)
- 성공 `200`: `{ items: { id, name, role, department_key, is_active, notification_preferences: NotificationPreferences }[] }`. 없는 ID는 빠진다.
- ids는 UUID 1~100개다. ID 목록 대신 `department_key=service` 또는 `department_key=lab`과 `role=LEAD`를 함께 보내면 해당 부서의 활성 팀장을 조회한다.

> **이유**
> - 다른 서비스는 작성자·확정자 이름을 **쓸 때 한 번** 받아 자기 행에 함께 저장한다. `확정` 화면을 그릴 때마다 Identity를 부르지 않고, 이름이 나중에 바뀌어도 이미 쓴 문서·이력에는 작성 당시 이름이 남는다. 이 API는 그 "쓸 때"와 리뷰어·참조자 지정 때 쓴다.
> - 알림 설정을 함께 주는 이유: Document가 알림을 만들 때 받는 사람이 그 종류를 꺼 두었는지 확인해야 한다.

## 이 서비스가 내보내는 이벤트

없음. `확정`

> **이유:** 다른 서비스가 직원 정보를 사본으로 들고 있을 필요가 없다. 필요할 때 `/me`와 내부 조회로 최신 값을 묻는다. 직원 수가 적어서 조회 부담도 작다.
