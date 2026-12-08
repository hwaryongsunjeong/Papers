# papers_web 기반 공사: Zod·Zustand·Tailwind 전용 스타일

- 날짜: 2026-12-08
- 상태: 승인 (팀장 지시서 `papers_web_refactor_plan.md`를 승인으로 본다 — 사용자 결정)
- 브랜치: `refactor/fullstack/web-foundation`
- 대체·보완: [ADR-103 Tailwind·shadcn 전환](ADR-103-tailwind-shadcn.md)을 보완한다. `docs/SPEC.md`의 SSR 웹 행(vanilla-extract, React 기본 상태)과 다르므로 SPEC 문구는 별도 harness PR로 고친다.

## 배경

`apps/papers_web`은 전역 CSS 30개(약 2만 줄), 300줄을 넘는 컴포넌트 21개, `useMutation` 없이 `await api()`와 `busy/error/notice` 상태로 처리하는 쓰기, 응답을 `as T`로 믿는 API 클라이언트, 컴포넌트·모델에서 직접 만지는 `localStorage`/`sessionStorage`를 갖고 있다. v8 새 화면을 얹기 전에 기반을 정리한다.

## 결정

1. **스타일**: 새 CSS 파일을 만들지 않고 Tailwind 유틸리티로만 쓴다. `tokens.css`(`@theme` 토큰·변수)와 `motion.css`(키프레임)만 남기고 나머지 `src/styles/*.css`는 화면을 옮기며 지운다. `pb-*` 클래스 문자열은 JSX에 쓰지 않고, 반복 스타일은 컴포넌트와 `cva`·`cn()`으로 만든다.
2. **서버 상태**: 조회는 TanStack Query `queryOptions`(`lib/api/query-options.ts`의 `privateQueryOptions`, 사용자별 키 격리 유지), 쓰기는 `useApiMutation`(CSRF 전달·`invalidateQueries`·오류 토스트)을 쓴다.
3. **런타임 검증**: 웹 앱에 `zod`를 추가한다. `api()`는 `schema` 옵션을 받아 `safeParse`로 검증하고 실패하면 `INVALID_RESPONSE`를 던진다. 새 코드는 `as T`를 쓰지 않는다. 백엔드와 공유할 스키마는 `packages/schemas`로 옮기되, 이번 공사에서는 백엔드를 고치지 않고 웹 전용 스키마로 시작한다(`@papers/schemas`는 dist 빌드가 필요하다 — 교훈 2026-11-27).
4. **전역·영속 UI 상태**: `zustand`(필요하면 `persist`)를 추가한다. 저장소 직접 접근은 스토어 한 곳으로 모은다. Context는 의존성 주입 용도만 남긴다.
5. **컴포넌트**: 한 파일 300줄 이하, 컨테이너(데이터)와 화면(props)을 나눈다.
6. **모션**(2026-12-08 팀장 결정 추가): 애니메이션은 이미 채택한 GSAP([ADR-103](ADR-103-gsap-ui-motion.md))으로 하고 공통 훅을 `src/lib/motion/`에 둔다. Radix 대화상자·메뉴의 열림·닫힘은 설치된 `tw-animate-css` 유틸리티로 한다(Radix가 닫힐 때 CSS animationend를 기다리기 때문). 그래서 지시서의 "motion.css 유지"를 바꿔 motion.css도 없애고, `src/styles`에는 `tokens.css`만 남긴다.

## 결과와 위험

- 의존성 추가: `zod@^4.6.7`(packages/schemas와 같은 메이저), `zustand@^5`.
- 기존 동작·디자인은 바꾸지 않는다. 시각 차이가 생기면 PR에 이유를 남긴다.
- 이 브랜치에서는 사용자 결정으로 단계마다 typecheck·lint·test·format을 실행하고 통과한 상태로 커밋한다(하네스의 "검증은 스킬로만" 규칙에 대한 이 공사 한정 예외).
