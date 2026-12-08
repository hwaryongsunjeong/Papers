# 웹 기반 공사 완료 목록

기준: Desktop의 papers_web_refactor_plan.md 및 이후 사용자 결정. 대상은 기존 papers_web 프론트 기반 리팩터링이다. 기획서 v8의 신규 서비스·권한·백엔드 계약 구현과 구분한다. 작업 브랜치는 `refactor/fullstack/web-foundation`이며 push/PR/merge는 하지 않았다.

## 구현 완료

- [x] Zustand: 영속 프리뷰 상태를 `src/store/preview-store.ts`의 persist 어댑터로 통합. 기존 sessionStorage 키와 실패 시 롤백을 유지한다. 공유 토스트와 가입 초안도 스토어로 관리한다.
- [x] TanStack Query: 이메일 인증·관리자 등록·계정 흐름·부서 생성·가입 복구·일괄 초대·선호 저장 큐의 요청 상태를 query/mutation으로 관리한다. 연결형 workspace의 조회 결과 복사 상태를 제거하고 사용자·부서·권한·버전별 집계 쿼리로 제공한다. 부서 변경/삭제 시 집계 캐시도 갱신/제거한다.
- [x] Zod: 인증/계정 폼, 회사·문서·카탈로그·설정·세션·알림 등 소비하는 응답과 요청의 스키마를 도메인에 배치한다. 초대 생성과 수락의 요청 스키마를 구분하고 전송 필드 회귀 테스트를 추가했다.
- [x] 구조: 도메인 model 폴더를 hooks/api/schemas/store/utils 및 fixtures로 분리. 라우트의 온보딩 화면 로직을 feature로 이동. CompanyBoard, Board, documents, home 및 나머지 도메인의 화면 부품을 분리했다. 모든 컴포넌트 TSX는 300줄 이하다. `useLibraryState`는 JSX 없는 훅이므로 `.ts`이며 탐색/포커스는 별도 훅이다.
- [x] 스타일: 프로젝트 CSS는 `tokens.css` 하나만 유지한다. 도메인 CSS/import와 JSX의 기존 pb-* 마커를 제거했다. 공용 부품/정적 Tailwind 레시피로 스타일을 공유하며 ui import는 index.ts로 통일한다. GSAP 공통 모션과 Radix용 tw-animate를 사용한다.
- [x] 회귀 수정: 반응형 선언 누락, 숫자처럼 잘못 변환된 폰트 토큰, 선택자 우선순위, 모바일 로그인 폭, 셸·제목·보드 반려 사유 간격을 수정했다.
- [x] 로컬 최종 검사: typecheck, lint(--max-warnings=0), test, format, production build를 실행하고 발견한 오류를 수정했다. 결과와 범위는 아래에 기록한다.
- [x] 작업별 커밋과 완료 보고 기록.

## 유지한 상태와 예외

- tokens.css의 토큰·전역 베이스 및 BlockNote/driver.js가 생성하는 외부 DOM 연동 규칙은 필요하다. CSS 파일 수만 줄이려고 이 규칙을 없애지 않았다. `--pb-*` CSS 변수는 삭제 대상인 JSX 클래스와 다르다.
- 로컬 입력·열림/닫힘·폼 오류·부분 성공·가입 복구·초안 저장 안내는 상태로 남긴다. 단순 서버 요청 pending/error는 mutation에서 얻는다. useState 0개가 목표는 아니다.
- DraftProvider/ProductProvider/FrameContext는 의존성 주입·실행 모드 전달 용도로 유지한다. 가입 비밀번호 초안은 메모리 전용이며 persist하지 않는다.
- 기존 useSyncExternalStore 소비자는 Zustand 저장소의 subscribe/read 어댑터를 사용한다. 브라우저 미디어쿼리·에디터 선택 영역·SSR 준비 상태의 외부 구독도 유지한다. 별도의 localStorage/sessionStorage 저장 주체는 없다.
- 기존 api<T>의 스키마 없는 호출 호환 경로와 204 응답 처리의 단언, 저장소 JSON 읽기 단언은 유지한다. 새로 소비하는 서버 응답은 스키마로 검증하며 응답 본문을 사용하지 않는 명령은 별도 응답 스키마를 요구하지 않는다.
- BlockNote 문서 블록은 외곽 구조를 검증하고 내부 상세 값은 에디터에 맡긴다. 웹 스키마는 현재 서버 계약을 소비하는 어댑터이며 백엔드나 contracts를 수정하지 않았다.
- SPEC의 vanilla-extract/React 기본 상태 표는 이번 사용자 승인(기존 기반 공사 ADR)의 Tailwind/Zustand 결정과 다르다. 공통 하네스 문서 수정은 이 코드 작업에 포함하지 않았다.

## 전후 측정

`node apps/papers_web/scripts/refactor-metrics.mjs` 기준. 이전 수치는 공사 지시서의 기준선이다.

| 항목                       | 이전                 | 최종                   |
| -------------------------- | -------------------- | ---------------------- |
| CSS                        | 30개 / 약 20,096줄   | 1개 / 810줄            |
| 300줄 초과 컴포넌트        | CompanyBoard 등 다수 | 0개                    |
| JSX 기존 pb-* 마커         | 사용                 | 0개                    |
| useState                   | 367회                | 253회                  |
| useMutation/useApiMutation | 0회                  | 33회                   |
| 저장소 직접 접근           | 여러 도메인          | preview-store.ts 한 곳 |

측정에서 Tailwind의 `pb-2`·`pb-px`(padding-bottom)와 CSS 변수는 기존 커스텀 클래스에 포함하지 않는다. query 호출 횟수 감소는 조회의 공통화 결과이며 요청 수·성능 개선을 의미하지 않는다.

## 검증 결과와 범위

- Node 26.13.1로 앱의 TypeScript, ESLint, Vitest, Prettier, Next production build 실행. typecheck/lint/format/build 통과, 테스트 **37개 파일 152개 통과**.
- 로컬 기본 Node 20의 ESM/Tailwind 오류 및 이전 Turbopack 캐시 오류는 Node 26과 캐시 재생성으로 해소했다. 의존성을 바꾸지 않았다.
- production 서버에서 27개 경로 × 1300/600px = 54회 로딩: HTTP 오류·pageerror·가로 넘침 없음. 서버 응답은 비교용 mock을 사용했다.
- 로그인과 Board는 기준 워크트리와 1300/600px에서 계산 스타일·요소 위치를 비교하여 발견한 회귀를 수정했다. 개발/production CSS 직렬화(`0%`/`0px`), 서버 포트에 따른 이미지 URL, 숨겨진 Radix 보조 input 차이는 화면 동일성 증거와 구분한다.
- 실제 백엔드 통합 E2E, 모든 화면의 모든 대화상자/반응형 경계/포털/키보드 흐름의 전수 시각 비교는 실행하지 않았다. 54회 로딩 확인을 전체 기능·픽셀 동일성 보장으로 해석하지 않는다.
- 별도 에이전트의 독립 리뷰/검증은 실행하지 않았다.

## 보존한 프리뷰·샘플

제품 전환과 별개이므로 임의 삭제하지 않았다. 주요 위치는 다음과 같다.

- reports/**fixtures**/reportData, documents/**fixtures** 및 PreviewDocument*, board/**fixtures**/boardReference 및 PreviewMoveDialog
- home/__fixtures__의 sample/calendarSeed/previewFolders, workspace/**fixtures**/fixtures
- members/**fixtures**/members, search/**fixtures**/discovery와 PreviewNotifications
- auth/utils/authPreview, spaces/utils/spacePreview, assistant/hooks/usePreviewOmokState
- 로그인 preview 라우트, workspace preview/home 라우트, 각 도메인의 usePreview* 훅

## 이번 마무리 주요 커밋

- `43386c5`: Zustand persist와 기존 저장 키 호환
- `18a019c`, `f6a296f`: 남은 요청 상태·온보딩 책임 분리·인증 Zod
- `6152422`, `9e49fe7`: 경로/타입/참조 오류 및 계정 폼 정리
- `3aafcbe`, `7f85da7`, `72c6780`, `ba63fff`: Tailwind 변환 회귀 수정
- `3df3fa3`, `fbd0864`: 설정/초대 스키마 및 workspace 캐시 경계
- `3fcb20c`: 초대 요청 필드 보존과 테스트
- `720286f`, `dfa99ea`, `acf210b`: 잔여 마커/inline style/요청 오류 중복 상태 및 간격 정리
