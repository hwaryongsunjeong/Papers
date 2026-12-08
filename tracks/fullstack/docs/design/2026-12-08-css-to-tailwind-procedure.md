# 전역 CSS 한 파일을 Tailwind로 옮기는 표준 절차

> 웹 기반 공사([ADR](../adr/ADR-20261208-web-foundation.md)) 3단계에서 작은 파일들(report-announcement·account-settings·space-appearance, 공통 컴포넌트 OptionSelect·TextLink·Checkbox)을 옮기며 정했다. 4단계 화면 작업은 이 절차를 따른다. 목표는 **화면이 한 픽셀도 바뀌지 않는 것**이다.

## 왜 단순 치환이 안 되는가 — 캐스케이드 세 가지

1. **레이어 순서**: 레이어 없는 CSS > `@layer utilities` > `@layer components` > `@layer base`. 순서가 명시도보다 먼저다. editor.css·doc-view.css·library.css 등 레이어 없는 파일이 잡고 있는 요소는 Tailwind 유틸리티를 붙여도 바뀌지 않는다. 그 요소는 그 파일을 옮길 때 함께 옮긴다.
2. **전역 요소 선택자**: `.pb-home-styles-shell button {color: inherit}`, `.pb-workspace-styles-surface button {…}`처럼 셸 안의 모든 요소를 건드리는 components 레이어 규칙이 있다. 예전에는 이 규칙들이 컴포넌트 클래스(0,1,0)를 이겼지만, 유틸리티로 바꾸면 유틸리티가 이긴다. 그래서 놓이는 화면마다 모양이 달라진다. 예전 결과를 cva 변형(예: `OptionSelect`의 `surface`)이나 호출하는 곳의 `className`으로 드러낸다.
3. **다른 파일의 덮어쓰기**: 한 컴포넌트의 클래스를 다른 화면의 CSS가 후손 선택자로 덮어쓰는 경우가 많다(account-settings → SpaceAvatarPicker, auth.css → 가입 약관 링크). 옮기는 컴포넌트의 클래스 이름을 `src/styles` 전체에서 검색해 모두 찾는다.

또 `import`한 전역 CSS는 그 라우트에서 항상 로드된다. 예를 들어 Documents 라우트는 ServerDocumentEditor를 통해 server-document.css를 로드하므로, 이 파일의 규칙이 프리뷰 화면 DocumentView에도 적용된다.

## 절차

1. **범위 확인**: 옮길 CSS 파일의 선택자마다 대상 요소를 찾는다. 그 클래스 이름을 다른 CSS가 쓰는지 `grep`으로 확인하고, 그 파일이 어느 레이어에 있는지 확인한다.
2. **매칭 규칙 덤프**: 기준 서버에서 대상 요소에 실제로 매칭되는 규칙을 레이어와 함께 뽑는다. 이때 Chrome DevTools Protocol의 `CSS.getMatchedStylesForNode`를 쓴다. 옮길 파일 밖의 규칙이 이기고 있는 속성은 결과로 함께 옮긴다.
3. **옮기기**
   - 반복되는 값은 `tokens.css`의 `@theme` 토큰을 쓴다. 없으면 추가한다(`text-caption`, `brand-*`, 브레이크포인트 `compact`·`narrow`).
   - 한 번만 쓰는 값만 임의값(`[…]`)으로 쓴다.
   - 변형은 cva로 만들고, 상태는 `data-*`·`aria-*` variant를 쓴다.
   - `font-size`만 바꾸던 규칙은 `text-sm` 대신 `text-[14px]`처럼 쓴다. `text-sm`은 line-height도 함께 바꾼다.
   - 셸 `main`처럼 아직 옮기지 않은 부모에 걸린 예외 규칙은 해당 CSS로 옮긴다. 이때 컴포넌트 클래스 대신 `data-page`/`data-view`로 찾게 하고, 그 화면을 옮길 때 정리한다.
   - 다른 CSS나 페이지 안내(usePageGuide)가 찾는 클래스 이름은 남기고, 그 이유를 주석으로 적는다.
4. **화면 비교**: 기준 서버(`main` 워크트리)와 현재 서버를 같은 경로·폭으로 캡처해 픽셀 차이를 낸다.
   - 폭은 1600·1300·600과, 해당 파일의 미디어쿼리 경계 바로 아래를 함께 쓴다.
   - 열림 상태(Select·메뉴)는 직접 열어서 캡처한다.
   - 서버 응답이 필요한 화면은 Playwright `route`로 같은 가짜 응답을 기준·현재 양쪽에 넣는다.
   - 차이가 있으면 계산 스타일을 기준·현재로 비교해 원인 속성을 찾는다.
   - 글자 가장자리의 몇 픽셀 차이는 다시 캡처해 재현되는지 확인한다. 재현되지 않으면 안티앨리어싱으로 본다.
5. **검사와 커밋**: typecheck·lint·test·format을 실행하고(이 공사 한정 예외), 통과하면 CSS 삭제와 함께 커밋한다.

## 주의

- `cn()`은 tailwind-merge를 쓴다. 새 `@theme` 글자 크기 토큰을 추가하면 `src/lib/utils.ts`의 `extendTailwindMerge`에도 추가한다. 추가하지 않으면 색상 클래스로 오인되어 지워진다.
- Tailwind는 소스의 클래스 문자열을 그대로 찾는다. 템플릿 문자열로 조합한 클래스(`${prefix}:h-auto`)는 생성되지 않는다.
- 화면 비교 스크립트(Playwright)는 프로젝트 의존성이 아니다. 로컬 도구로만 쓰고, 저장소에 넣으려면 ADR이 필요하다.

## 미룬 것

| 대상                                     | 이유                                                                                                                               | 옮길 단계       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| server-document.css                      | 레이어 없는 editor.css·doc-view.css의 클래스를 덮어쓰는 규칙 묶음이다. Documents 라우트에서 항상 로드되어 프리뷰 화면에도 적용된다 | 4단계 documents |
| AuthLayout·FormField (`pb-components-*`) | auth.css의 미디어쿼리·후손 규칙과 administrator-setup.css의 `:has()` 규칙이 얽혀 있다                                              | 4단계 auth      |
