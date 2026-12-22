# Papers 웹

[로컬 실행 및 역할별 시연](../../README.md) · [환경 변수](../../.env.example) · [OpenAPI](../../contracts/openapi/document.v2.json)

인증 없는 `GET /health`에서 웹 프로세스 응답을 확인한다. 정상 응답은 HTTP 200과 `status`, `timestamp`다. 아래 OUTDATED 절은 이전 버전 참고용이다.

부서 문서에서 칸반·목록을 전환한다. 목록은 상태·종류·작성자·제목으로 좁히고 20건씩 탐색한다. 업로드에서 TXT 또는 Markdown을 선택하면 저장 전에 원문과 제목을 확인할 수 있다. 자동 보고서는 같은 부서 팀장의 검토가 필요하다.

## 과정별 산출물

직원으로 로그인한 뒤 [프로젝트 산출물](https://paperbird.cloud/deliverables)을 연다. 로컬에서는 http://localhost:3000/deliverables 를 사용한다. 세션 확인을 위해 서버에서 Identity의 공개 API로 연결할 수 있어야 한다. 로컬은 IDENTITY_URL(기본 http://127.0.0.1:4010), 운영은 클러스터 내부 서비스 주소를 사용한다. [빌드와 문서 입력](../../tracks/fullstack/docs/deliverables/README.md)을 참고한다.

## 공용 UI Storybook

저장소 루트에서 `pnpm install --frozen-lockfile`과 `pnpm --filter @papers/schemas build` 후 `pnpm --filter @papers/web run storybook`을 실행한다. [한눈에 보기](http://127.0.0.1:6006/?path=/story/papers--gallery)에서 공용 UI 21종을 조작하고 업무별 화면을 검색할 수 있다. Papers와 미니 LMS의 컴포넌트를 함께 읽으므로 두 앱의 소스와 의존성이 필요하다. 입력, 표시, 탐색, 오버레이별 개별 스토리는 가상 데이터만 사용하며 API나 세션 없이 실행된다.

- 새 예제는 `stories/Examples.tsx`와 해당 분류의 `*.stories.tsx`에 등록한다. 공용 갤러리에는 자동으로 추가된다.
- `pnpm --filter @papers/web run build-storybook`으로 `apps/papers_web/storybook-static/`을 만든다. 웹 이미지 빌드에도 같은 명령을 포함한다. 로컬에서 해당 명령을 실행한 후 웹을 시작하면 `/deliverables`의 디자인 시스템 링크로 `/storybook/`에 접속할 수 있다. 화면과 목록 JSON은 활성 직원 세션을 확인한다. JS·CSS·이미지는 정적 리소스이므로 실제 개인정보나 인증 정보를 예시에 넣지 않는다. 배포된 미리보기의 네트워크 요청은 Storybook 경로로 제한한다.

### 업무별 컴포넌트

- scripts/storybook-catalog.mjs가 웹 공통·업무·프로바이더 및 미니 LMS 컴포넌트의 TypeScript 내보내기를 읽는다. Storybook을 시작하거나 정적 빌드할 때 다시 생성한다. 생성 파일은 커밋하지 않는다.
- 일반 화면은 필수 입력값의 형식으로 기본 예시를 만들며, 칸반·보고서·학습 로그 등은 stories/Business.tsx의 시연 데이터를 사용한다. 입력값 표에는 컴포넌트가 선언한 속성과 타입, 필수 여부를 표시한다. JSX 사용 파일과 호출부는 TypeScript 심벌을 따라 추출하며 동적 호출은 누락될 수 있다. 비공개 내부 컴포넌트는 참조하는 부모 화면에서 찾는다. 한글 용도와 사용 지침은 `stories/Guide.tsx`에서 관리한다.
- 실제 외부 API에 연결하지 않는다. 서버가 필요한 화면은 권한·로딩·오류 상태가 나올 수 있다. 상태 변경 콜백은 시연용이며 저장과 발송을 수행하지 않는다.
- Next 라우트, 테스트, 훅, 보조 함수, 파일 내부 전용 부품은 개별 스토리 대상에서 제외한다. 메뉴와 편집기 도구는 상위 컴포넌트로 감싸서 보여 준다.

## 현재 결정 사항

### Identity v2 인증 연결 (2026-12-15)

로그인·`/change-password`·내 계정 메뉴의 로그아웃은 공유 `@papers/schemas` 계약으로 Identity v2를 호출한다. 임시 비밀번호 계정은 업무 화면 대신 비밀번호 변경으로 이동한다. 로그인한 사용자의 이름·역할·부서는 서버 값을 사용하고 프리뷰 역할 전환은 제공하지 않는다.

- `NEXT_PUBLIC_IDENTITY_API_URL`: 개발 기본 `http://localhost:4010`, 프로덕션 기본 `/api/identity`. 개발 시 웹과 API는 모두 `localhost` 또는 모두 `127.0.0.1`로 맞춘다(SameSite 쿠키).
- `NEXT_PUBLIC_IDENTITY_API_MODE=legacy`: 이전 v1 화면·인증을 별도로 실행할 때만 지정한다. 기본은 v2이다. 기존 `NEXT_PUBLIC_API_MODE=server`가 v2 인증을 v1 인증으로 바꾸지는 않는다.
- 개발 모드의 `/preview/*` 또는 `?preview=1`만 명시적 인증 없는 화면 프리뷰다. 프로덕션에서는 이 우회를 허용하지 않는다.
- 공유 스키마를 먼저 빌드하고 웹을 실행한다: `pnpm --filter @papers/schemas build`, `pnpm --filter @papers/web dev --port 3960`. Identity의 `WEB_ORIGIN`도 일치시킨다.

인증과 관리자 직원 목록·계정 생성·비밀번호 초기화는 v2에 연결되어 있다. Document·대시보드·프로필 저장의 v2 서버 연결은 아직 완료되지 않았다. 인증 후 기존 화면이 보이는 것과 해당 업무 데이터가 서버에 저장되는 것을 구별한다. 클라이언트 세션 경계는 화면 이동용이며, 업무 API·서버 데이터 조회의 권한 검사를 대신하지 않는다.

Papers 웹은 사내 문서, 학습 로그·보고서 대시보드, AI Lab 화면을 제공한다. 학부모 메일은 이 화면에서 요청하고 상태를 표시하며 예약·SES 발송·이력은 Document가 관리한다. 학생용 LMS 화면은 별도 apps/lms_web에 둔다.

## OUTDATED — 기존 구현 및 실행 안내

> 이 섹션부터 문서 끝까지는 기존 코드의 동작을 설명한다. v8 설계·권한·계약의 기준이 아니며 전환 중 참고 자료로만 사용한다.

`pnpm --filter @papers/web dev`로 웹을 시작한다. Next.js App Router, Tailwind CSS, shadcn/ui, BlockNote, TanStack Query를 사용한다.

- `/workspace`: Identity·Document 서버에 연결한 계정·스페이스·문서·양식·구성원 화면.
- `/me`, UUID 스페이스의 `/spaces/:id/settings`: 로그인 계정의 서버 설정.
- `/spaces/demo/**`, `/preview/home`: 브라우저 프리뷰 데이터로 시안을 확인하는 화면.
- `/pages`: 페이지와 시안 비교 현황판. 화면 구현 완료와 서버 연결 완료는 다르다.
- `/login/preview/invalid`, `/login/preview/loading`, `/login/preview/server`: 로그인 상태 미리보기.

서버 실행은 [Identity README](../identity/README.md), [Document README](../document/README.md)를 따른다. 인증 이메일·비밀번호 재설정은 아직 발송 서비스에 연결되지 않았다.

기능별 컴포넌트 배치·상태 소유권·API 캐시/취소 정책과 선택 이유는 [프론트엔드 구조 문서](../../tracks/fullstack/docs/design/2026-12-02-frontend-architecture.md)에 정리했다.

## OUTDATED — 화면별 원본 이미지

핸드오프 PNG와 대조해 WebP로 저장했다. 파일은 `public/images/`에 있다.

| 이미지                | 핸드오프 화면                                                       |
| --------------------- | ------------------------------------------------------------------- |
| templates-banner.webp | 02 템플릿 상단 배너                                                 |
| pricing.webp          | 25 요금제 히어로                                                    |
| signup.webp           | 08 가입, 09 이메일 인증, 10 회사 만들기, 11 첫 스페이스의 왼쪽 패널 |
| login.webp            | 07 로그인, 12 비밀번호 찾기·재설정, 13 초대 수락·만료의 왼쪽 패널   |
| not-found.webp        | 24 오류 화면 중앙                                                   |
| bird-emblem.webp      | 로그인 워드마크 옆 로고와 앱 파비콘                                 |

### 관리자 직원 관리 v2

`/admin/users`는 실제 로그인한 ADMIN에게 Identity의 직원 목록·계정 생성·비밀번호 초기화를 제공한다. 생성된 직원은 임시 비밀번호로 로그인한 뒤 비밀번호를 변경한다. 초기화는 기존 직원 세션을 모두 종료한다. 임시 비밀번호는 결과 창에서만 표시하며 창을 닫으면 다시 조회할 수 없다. 응답 유실 후 재시도 결과가 null이면 목록에서 새 초기화를 요청한다. 명시적 미리보기 모드에서는 기존 로컬 데이터와 시연용 비밀번호를 사용한다.

직원 행의 **계정 수정**에서 이름·활성 상태를 수정할 수 있다. **비활성화**는 확인 후 기존 세션을 종료하고 로그인을 차단한다. **다시 활성화** 후에는 새 로그인이 필요하다. 다른 요청이 먼저 정보를 변경한 경우 저장을 막고 목록을 새로 불러오므로, 수정 창을 다시 열어 변경 내용을 확인한다. 이메일·역할·부서는 수정 대상이 아니다.

### 연결 오류 화면

업무 화면에서 세션 API에 연결하지 못하면 오목이 안내 화면과 재연결 버튼을 표시한다. 인터넷 오프라인에서는 네트워크 확인을 안내하고 복구 시 다시 조회한다. 재연결 중에는 중복 클릭을 막으며 성공하면 원래 경로를 표시한다. 비밀번호 변경 화면의 최초 세션 조회 실패도 같은 화면을 쓴다. 웹 서버 자체가 중단되어 앱 HTML을 받지 못하는 상황까지 처리하는 서비스 워커는 포함하지 않는다.

`CONNECTION_TEST_PLAYWRIGHT_MODULE=<설치된 Playwright 모듈 경로> node apps/papers_web/scripts/check-connection-state.mjs`로 실행 중인 웹에 연결 오류를 주입해 확인할 수 있다. 기본 주소는 `http://localhost:3960`, 브라우저는 설치된 Chrome이다. `CONNECTION_TEST_WEB_ORIGIN`, `CONNECTION_TEST_BROWSER_CHANNEL`로 변경할 수 있다. 테스트 브라우저의 응답만 대체하며 실제 계정이나 서비스를 변경하지 않는다.
