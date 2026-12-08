# 전역 CSS 한 파일을 Tailwind로 옮기는 표준 절차

> 웹 기반 공사([ADR](../adr/ADR-20261208-web-foundation.md)) 3단계에서 작은 파일들(report-announcement·account-settings·space-appearance, 공통 컴포넌트 OptionSelect·TextLink·Checkbox)을 옮기며 정했다. 4단계 화면 작업은 이 절차를 따른다. 목표는 **화면이 한 픽셀도 바뀌지 않는 것**이다.

## 왜 단순 치환이 안 되는가 — 캐스케이드 세 가지

1. **레이어 순서**: 레이어 없는 CSS > `@layer utilities` > `@layer components` > `@layer base`. 순서가 명시도보다 먼저다. editor.css·doc-view.css·library.css 등 레이어 없는 파일이 잡고 있는 요소는 Tailwind 유틸리티를 붙여도 바뀌지 않는다. 그 요소는 그 파일을 옮길 때 함께 옮긴다.
2. **전역 요소 선택자**: `.pb-home-styles-shell button {color: inherit}`, `.pb-workspace-styles-surface button {…}`처럼 셸 안의 모든 요소를 건드리는 components 레이어 규칙이 있다. 예전에는 이 규칙들이 컴포넌트 클래스(0,1,0)를 이겼지만, 유틸리티로 바꾸면 유틸리티가 이긴다. 그래서 놓이는 화면마다 모양이 달라진다. 예전 결과를 cva 변형(예: `OptionSelect`의 `surface`)이나 호출하는 곳의 `className`으로 드러낸다.
3. **다른 파일의 덮어쓰기**: 한 컴포넌트의 클래스를 다른 화면의 CSS가 후손 선택자로 덮어쓰는 경우가 많다(account-settings → SpaceAvatarPicker, auth.css → 가입 약관 링크). 옮기는 컴포넌트의 클래스 이름을 `src/styles` 전체에서 검색해 모두 찾는다.

4. **전역 전환 규칙**(tokens.css, 레이어 없음): 전역 버튼 전환(`:where(button…)`, `button {transition}`)은 어떤 유틸리티도 이긴다. 예전 CSS(레이어 없음, 명시도 높음)가 덮던 전환은 `!`(important)로 옮긴다(예: `CompanyUi`의 `buttonTransition`).

또 `import`한 전역 CSS는 그 라우트에서 항상 로드된다. 예를 들어 Documents 라우트는 ServerDocumentEditor를 통해 server-document.css를 로드하므로, 이 파일의 규칙이 프리뷰 화면 DocumentView에도 적용된다.

## 절차

1. **범위 확인**: 옮길 CSS 파일의 선택자마다 대상 요소를 찾는다. 그 클래스 이름을 다른 CSS가 쓰는지 `grep`으로 확인하고, 그 파일이 어느 레이어에 있는지 확인한다.
2. **매칭 규칙 덤프**: 기준 서버에서 대상 요소에 실제로 매칭되는 규칙을 레이어와 함께 뽑는다. 이때 Chrome DevTools Protocol의 `CSS.getMatchedStylesForNode`를 쓴다. 옮길 파일 밖의 규칙이 이기고 있는 속성은 결과로 함께 옮긴다.
3. **옮기기**
   - 반복되는 값은 `tokens.css`의 `@theme` 토큰을 쓴다. 없으면 추가한다(`text-caption`, `brand-*`, 브레이크포인트 `compact`·`narrow`).
   - **미디어쿼리 경계**: 기존 `max-width: 700px`는 700px을 포함하지만 Tailwind `max-*`는 `width < N`이다. 그래서 브레이크포인트는 +1px로 두고(`--breakpoint-narrow: 701px` → `max-narrow:`), 임의 폭도 `max-[681px]:`처럼 +1px로 쓴다. `[@media(max-width:…)]:` 같은 임의 미디어 variant는 Tailwind가 폭 순서로 정렬하지 못하므로 쓰지 않는다.
   - 한 선택자가 여러 요소에 걸리는지 본다(예: `.companyBoardHeader > div`는 제목 묶음과 버튼 묶음 둘 다).
   - 원래 hex 색은 비슷한 Tailwind 팔레트 색으로 바꾸지 않는다(예: `#c2410c` ≠ `orange-700`).
   - 한 번만 쓰는 값만 임의값(`[…]`)으로 쓴다.
   - 변형은 cva로 만들고, 상태는 `data-*`·`aria-*` variant를 쓴다.
   - `font-size`만 바꾸던 규칙은 `text-sm` 대신 `text-[14px]`처럼 쓴다. `text-sm`은 line-height도 함께 바꾼다.
   - 셸 `main`처럼 아직 옮기지 않은 부모에 걸린 예외 규칙은 해당 CSS로 옮긴다. 이때 컴포넌트 클래스 대신 `data-page`/`data-view`로 찾게 하고, 그 화면을 옮길 때 정리한다.
   - 다른 CSS나 페이지 안내(usePageGuide)가 찾는 클래스 이름은 남기고, 그 이유를 주석으로 적는다.
4. **화면 비교**: 기준 서버(`main` 워크트리)와 현재 서버를 같은 경로·폭으로 띄워, **페이지의 모든 요소의 계산 스타일**을 DOM 순서대로 비교한다. 픽셀 비교만으로는 부족하다. 실제로 1600px에서 4픽셀 차이를 안티앨리어싱으로 잘못 보고 넘긴 적이 있는데, 실제로는 글자 크기·색 차이였다.
   - 보이지 않는 차이는 정규화해서 무시한다: 두께 0인 테두리의 색·스타일, 50%와 rounded-full, 투명 0 그림자 레이어, 개발 서버의 `<script>`.
   - 폭은 1600·1300·600과, 해당 파일의 미디어쿼리 경계값과 경계값+1을 함께 쓴다(예: 700·701).
   - 열림 상태(Select·메뉴)는 직접 열어서 캡처한다.
   - 서버 응답이 필요한 화면은 Playwright `route`로 같은 가짜 응답을 기준·현재 양쪽에 넣는다.
   - 차이가 있으면 계산 스타일을 기준·현재로 비교해 원인 속성을 찾는다.
   - 대화상자·빈 목록·오류 상태처럼 처음 화면에 없는 상태도 직접 열어 비교한다.
5. **검사와 커밋**: typecheck·lint·test·format을 실행하고(이 공사 한정 예외), 통과하면 CSS 삭제와 함께 커밋한다.

## 모션

- 등장·연출 애니메이션은 GSAP로 하고 `src/lib/motion/`의 공통 훅(`useEnter`)을 쓴다. 움직임 줄이기 설정은 훅이 `gsap.matchMedia`로 처리한다. 클라이언트에서 마운트되는 요소에만 쓴다.
- Radix 대화상자·메뉴의 열림·닫힘은 tw-animate 유틸리티(`data-[state=open]:zoom-in-94` 등)로 한다. 클래스를 넣을 수 없는 외부 라이브러리(BlockNote 팝오버)만 tokens.css에 전역 규칙으로 둔다.
- 새 `@keyframes`나 CSS 파일을 만들지 않는다. 곡선은 `ease-spring`(Tailwind)과 `springEase`(GSAP)를 쓴다.

## 주의

- `cn()`은 tailwind-merge를 쓴다. 새 `@theme` 글자 크기 토큰을 추가하면 `src/lib/utils.ts`의 `extendTailwindMerge`에도 추가한다. 추가하지 않으면 색상 클래스로 오인되어 지워진다.
- Tailwind는 소스의 클래스 문자열을 그대로 찾는다. 템플릿 문자열로 조합한 클래스(`${prefix}:h-auto`)는 생성되지 않는다.
- 화면 비교 스크립트(Playwright)는 프로젝트 의존성이 아니다. 로컬 도구로만 쓰고, 저장소에 넣으려면 ADR이 필요하다.

## 미룬 것

| 대상                                     | 이유                                                                                                                               | 옮길 단계       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| server-document.css                      | 레이어 없는 editor.css·doc-view.css의 클래스를 덮어쓰는 규칙 묶음이다. Documents 라우트에서 항상 로드되어 프리뷰 화면에도 적용된다 | 4단계 documents |
| AuthLayout·FormField (`pb-components-*`) | auth.css의 미디어쿼리·후손 규칙과 administrator-setup.css의 `:has()` 규칙이 얽혀 있다                                              | 4단계 auth      |
