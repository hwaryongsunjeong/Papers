# Papers 웹 차트에 shadcn chart(Recharts)를 도입한다

- 날짜: 2026-12-12
- 상태: 승인 (2026-12-12, 사용자 승인. SPEC 기술 스택 표 갱신은 별도 harness PR)
- 범위: `apps/papers_web`
- 관련: `docs/SPEC.md` 기술 스택 표(SSR 웹 행), [과목 분석 대시보드 설계 메모](../design/2026-12-11-course-analysis-dashboard.md), `src/components/common/DataChart.tsx`

## 배경

- 지금 Papers 웹의 차트는 모두 SVG를 직접 그린다.
  - 공용: `DataChart`(막대·선·도넛)
  - 화면별: AI LAB 대시보드, 관리자 홈 보고 차트, 강좌 로그의 단계별 막대·시청 곡선·매트릭스
- 대시보드가 늘고 있다(강좌 로그, 학생 로그, AI LAB, 관리자 홈). 화면마다 축·눈금·툴팁·범례를 새로 만들다 보니 아래 문제가 생긴다.
  - 모양이 조금씩 다르다.
  - 마우스를 올렸을 때 값 보기, 키보드 접근, 애니메이션 같은 기본 동작이 빠져 있다.
- 서비스팀의 과목 분석 리포트와 AI LAB 결과 보고서는 차트가 들어간 수정 불가 문서다. 대시보드와 문서가 같은 차트 부품을 쓰면 두 곳의 그림이 어긋나지 않는다.
- shadcn/ui는 이미 쓰고 있다(`components.json`, `src/components/ui`). shadcn의 차트 컴포넌트(`chart.tsx`)는 Recharts 위에서 동작하며, 색과 범례를 CSS 변수로 맞추는 얇은 층이다.

## 선택지

| 안 | 내용 | 장점 | 단점 |
|---|---|---|---|
| A. 직접 SVG 유지 | 지금처럼 화면마다 그린다 | 의존성 없음, 크기 최소 | 툴팁·접근성·애니메이션을 매번 직접 구현. 모양이 흩어진다 |
| **B. shadcn chart + Recharts** | `npx shadcn add chart`로 `chart.tsx`를 받고 Recharts를 쓴다 | 이미 쓰는 shadcn과 같은 방식, 토큰으로 색 통일, 툴팁·범례·접근성 레이어 기본 제공 | 번들 증가, 클라이언트 컴포넌트에서만 동작 |
| C. 다른 라이브러리(visx, ECharts 등) | | 표현력이 크다 | shadcn과 따로 놀고, 배울 것과 크기가 더 크다 |

## 결정 (제안)

**B안.** 정확한 버전으로 고정하고 `papers_web`에만 들인다.

1. **의존성**
   - `recharts` 3.11.3을 정확 버전으로 고정한다(2026-11-29 배포, React 19 지원).
   - 피어 의존성 `react-is`는 React와 같은 19.3.0으로 맞춘다.
   - 설치 뒤 lockfile에 `papers_web` 이외 앱의 해석이 바뀌지 않았는지 확인한다.
2. **부품:** `src/components/ui/chart.tsx`(shadcn 생성물)를 두고 `src/components/ui/index.ts`에 내보낸다. 화면 코드는 Recharts를 직접 꾸미지 않고 이 부품과 공용 래퍼를 거친다.
3. **색:** `tokens.css`에 `--chart-1`~`--chart-5`를 Papers 팔레트(와인·청록·주황 등)로 정의한다. 다크 모드 값도 함께 둔다. 긍정·부정·주의 의미 색은 강좌 로그의 `tone`과 같은 값을 쓴다.
4. **렌더링:** 차트 컴포넌트는 `'use client'`로 둔다. 무거운 화면은 필요하면 `next/dynamic`으로 나눈다. 서버 컴포넌트에서는 숫자만 만들고 그림은 클라이언트가 그린다.
5. **문서:** 수정 불가 문서(과목 분석 리포트, AI LAB 결과 보고서)는 생성 시점의 숫자 스냅샷을 저장하고, 대시보드와 같은 차트 부품으로 읽기 전용 렌더링한다. 문서 저장 방식 자체는 이 ADR의 범위 밖이다.
6. **전환 순서**
   1. 강좌 로그 대시보드의 막대·영역·산점도
   2. `DataChart`를 같은 부품으로 바꾸기(블록 에디터 차트 블록 포함)
   3. AI LAB·관리자 홈
   - 단계마다 화면 캡처로 전후를 비교한다.

## 결과와 위험

- **번들 크기:** Recharts는 상태 관리 라이브러리 등 하위 의존성을 함께 가져온다. 도입 PR에서 `next build` 결과의 해당 화면 JS 크기를 전후 비교해 기록한다. 늘어난 크기가 크면 차트 화면만 지연 로드한다.
- **맞춤 차트:** 영상 시청 곡선의 구간 강조처럼 Recharts 기본형에 없는 표현은 `ReferenceArea`·사용자 정의 모양으로 만든다. 그래도 어려우면 그 차트만 SVG로 남긴다.
- **접근성:** Recharts의 `accessibilityLayer`를 켜고, 차트마다 요약 문장(`aria-label` 또는 숨김 표)을 둔다.
- **되돌리기:** 의존성 하나와 `chart.tsx`를 지우고 SVG 차트로 돌아가면 된다. 데이터·API·DB에는 영향이 없다.
- **SPEC 갱신:** 승인되면 SPEC 기술 스택 표(SSR 웹 행)에 "차트: shadcn chart(Recharts)"를 추가한다. 이 수정은 별도 harness PR로 한다.

## 확인 항목 (도입 PR)

- 강좌 로그 상세 화면이 1440·390px에서 지금과 같은 정보를 보여 준다(캡처 비교).
- lockfile 변경이 `papers_web`과 Recharts 하위 의존성에 한정된다.
- `/check`의 format·lint·typecheck·test·build가 통과한다.
