# papers_web 폴더 구조 규칙

> 웹 기반 공사([ADR](../adr/ADR-20261208-web-foundation.md))의 목표 구조다. 기준은 팀장 지시서 `papers_web_refactor_plan.md` §3이다. 지시서가 정하지 않은 두 항목(순수 로직, 공유 스토어)은 2026-12-08 팀장 결정으로 보탰다.

## 구조

```
src/
  app/                  라우트·레이아웃만. 로직 없음
  components/
    ui/                 shadcn 원자 컴포넌트 (Button, Input, Dialog …)
    common/             앱 공용 조합 컴포넌트 (PageHeader, EmptyState, ConfirmDialog, Toaster …)
  features/<domain>/
    components/         화면·프레젠테이션 컴포넌트
    hooks/              useXxxQuery, useXxxMutation, 화면 로직 훅
    api/                api 함수 + queryOptions + 쿼리 키
    schemas/            Zod 스키마 (폼·응답). 백엔드와 공유할 것은 packages/schemas
    store/              이 도메인만 쓰는 Zustand 스토어
    utils/              순수 함수·상수·타입 (React 없음)   ← 팀장 결정
    __fixtures__/       프리뷰·샘플 데이터
  store/                여러 도메인이 같이 쓰는 Zustand 스토어   ← 팀장 결정
  lib/
    api/                전송 계층(client.ts), query-client.ts, 공용 query·mutation 헬퍼
    motion/             GSAP 공통 애니메이션 훅 (useEnter 등)   ← 팀장 결정
    utils.ts            cn() 등
  providers/            QueryProvider 등
  styles/               tokens.css만 (애니메이션은 lib/motion의 GSAP 훅과 tw-animate 유틸리티)
```

## 무엇을 어디에 두는가

| 이런 코드                                           | 위치                                                          |
| --------------------------------------------------- | ------------------------------------------------------------- |
| 서버 호출(`api()`), `queryOptions`, 쿼리 키         | `features/<domain>/api/`                                      |
| `useQuery`·`useMutation`을 감싼 훅, 화면 로직 훅    | `features/<domain>/hooks/`                                    |
| 폼·응답 Zod 스키마와 `z.infer` 타입                 | `features/<domain>/schemas/`                                  |
| 권한 판정, 변환·정렬·검색 같은 순수 함수와 상수     | `features/<domain>/utils/`                                    |
| 도메인 전용 Zustand 스토어                          | `features/<domain>/store/`                                    |
| 두 도메인 이상이 쓰는 스토어(프리뷰 저장소, 토스트) | `src/store/`                                                  |
| 미리보기·샘플 데이터                                | `features/<domain>/__fixtures__/` (지우지 않고 목록으로 보고) |

## 규칙

- 컴포넌트는 `api()`를 직접 부르지 않는다. 서버 호출은 `api/`에, 상태 연결은 `hooks/`에 둔다.
- shadcn 원자 컴포넌트는 `@/components/ui`(묶음 `index.ts`)에서만 import한다(`import { Button, Dialog } from '@/components/ui'`). `components/ui` 안에서 서로 쓸 때는 상대 경로(`./button`)로 쓴다. 새 컴포넌트를 추가하면(shadcn CLI 포함) `index.ts`에 export를 한 줄 더한다. 클라이언트 전용 모듈에는 `'use client'`를 붙인다. 서버 컴포넌트도 이 묶음을 import하기 때문이다.
- `utils/`는 React를 import하지 않는다. 훅이 필요하면 `hooks/`로 옮긴다.
- 두 도메인 이상이 쓰게 된 컴포넌트·스토어는 `components/common`, `src/store`로 올린다.
- 파일 이름 규칙은 아직 정하지 않았다. 옮길 때는 기존 이름을 그대로 쓴다.

## 전환 방법

- 4단계에서 도메인을 열 때 그 도메인의 `model/`을 위 표대로 나눈다. 파일을 한 번만 건드리도록 화면 분해, CSS 제거와 같은 커밋에서 한다. 첫 사례는 company(CompanyBoard)다.
- 모든 도메인을 옮기면 `model/` 폴더는 남지 않는다.
- 이미 옮긴 것: `src/store/preview-store.ts`, `src/store/toast-store.ts`, `features/auth/store/signup-draft-store.ts`, `features/home/hooks/use-media-query.ts`

## 재사용 범위가 넓어지는 부품

같은 도메인의 반복 부품은 해당 `features/<domain>/components`에 둔다. 이후 다른 도메인에서도 같은 책임과 동작으로 사용하면 `components/common`으로 승격하고 기존 사용처도 함께 연결한다. 현재 위치가 도메인 내부라는 이유로 공용화 대상에서 제외하지 않는다. 색이나 간격만 비슷한 서로 다른 기능을 하나의 컴포넌트로 합치지는 않는다. Tailwind 스타일 레시피 공유와 실제 기능 컴포넌트 공유는 구분한다.
