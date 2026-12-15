# 프론트엔드 명세 — 폴더 구조·상태 관리·zod

- 날짜: 2026-12-15
- 상태: `[설계 필요]` 초안. 이미 승인된 기준(SPEC, [ADR-20261208 웹 기반 공사](../adr/ADR-20261208-web-foundation.md), [폴더 구조 규칙](2026-12-08-web-folder-structure.md))을 한곳에 모으고, 백엔드 연결 때 필요한 규칙을 더했다.
- 범위: `apps/papers_web`. `apps/lms_web`은 같은 규칙을 따르되 지금은 React 상태만 쓴다.
- 기준: [SPEC](../../../../docs/SPEC.md) 기술 스택 "SSR 웹"·"웹 상태·검증" 행, [계약 공통 규칙](../../../../contracts/common-rules.md)

## 1. 한눈에 보기

| 무엇 | 어디에 | 도구 |
|---|---|---|
| 서버에서 받는 데이터(문서, 일정, 대시보드 숫자…) | `features/<domain>/api/` + `hooks/` | TanStack Query |
| 한 화면 안에서만 쓰는 상태(입력값, 열림·닫힘, 선택한 탭) | 그 컴포넌트 | `useState`·`useReducer` |
| 여러 화면이 함께 쓰는 UI 상태(토스트, 미리보기 저장소) | `src/store/` 또는 `features/<domain>/store/` | Zustand |
| 아래 컴포넌트에 값을 넘겨 주기(도구 패널, 프레임 여부) | `providers/`, 해당 기능 | React Context |
| API 응답·폼 입력의 모양 검사 | `features/<domain>/schemas/`, 공유는 `packages/schemas` | zod |
| 계산으로 나오는 값(필터한 목록, 합계) | 렌더 중 계산 | 그냥 계산. 무거울 때만 `useMemo` |

> **이유:** 상태를 "누가 원본을 갖고 있나"로 나눈다. 원본이 서버면 TanStack Query가 캐시·재요청·무효화를 맡고, 원본이 화면이면 React가 맡는다. Zustand는 둘 다 아닌 "여러 화면이 함께 보는 UI 상태"에만 쓴다. 같은 데이터를 두 곳에 두면 어느 쪽이 맞는지 알 수 없게 된다.

## 2. 폴더 구조

```text
src/
  app/                  라우트·레이아웃만. 로직 없음
  components/
    ui/                 shadcn 원자 컴포넌트. '@/components/ui'(index.ts)에서만 import
    common/             두 도메인 이상이 쓰는 조합 컴포넌트
  features/<domain>/
    components/         화면·표시 컴포넌트. api()를 직접 부르지 않음
    hooks/              useQuery·useMutation을 감싼 훅, 화면 로직 훅
    api/                api() 호출, queryOptions, 쿼리 키
    schemas/            zod 스키마와 z.infer 타입
    store/              이 도메인만 쓰는 Zustand 스토어
    utils/              순수 함수·상수·타입. React import 금지
    __fixtures__/       미리보기·샘플 데이터
  store/                여러 도메인이 같이 쓰는 Zustand 스토어
  lib/
    api/                전송 계층(client.ts), query-client.ts, query-options.ts, use-api-mutation.ts
    motion/             GSAP 공통 훅
    utils.ts            cn(), formatDay() 등
  providers/            QueryProvider, ProductProvider 등
  styles/               tokens.css만
```

| 이런 코드 | 위치 |
|---|---|
| `api()` 호출, `queryOptions`, 쿼리 키 | `features/<domain>/api/` |
| `useQuery`·`useApiMutation`을 감싼 훅, 화면 로직 훅 | `features/<domain>/hooks/` |
| 응답·폼 zod 스키마와 `z.infer` 타입 | `features/<domain>/schemas/` |
| 권한 판정, 변환·정렬·검색 순수 함수 | `features/<domain>/utils/` |
| 도메인 전용 Zustand 스토어 | `features/<domain>/store/` |
| 두 도메인 이상이 쓰는 스토어·컴포넌트 | `src/store/`, `components/common/` |

- 컴포넌트는 `api()`를 부르지 않는다. 서버 호출은 `api/`에, 상태 연결은 `hooks/`에 둔다.
- `utils/`는 React를 import하지 않는다. 테스트하기 쉬운 순수 로직만 둔다.
- 파일 이름 규칙은 아직 없다. 옮길 때 기존 이름을 쓴다.
- 옛 `model/` 폴더는 그 도메인을 손볼 때 위 구조로 나눈다.

## 3. 서버 데이터 — TanStack Query

### 쿼리 키

- 로그인 사용자 데이터의 키는 `['private', user_id, service, path]`(`lib/api/query-client.ts`의 `apiKey`). 경로에 필터·커서까지 넣어 다른 사용자·다른 필터 결과가 섞이지 않게 한다.
- 로그아웃하면 `['private']` 아래를 모두 지운다(`clearPrivateQueries`).
- 로그인 전 데이터(세션 확인)는 `['session']`.

### 읽기

```ts
// features/documents/api/documents.ts
export const documentListOptions = (userId: string, query: string) =>
  privateQueryOptions({
    userId, service: 'document', path: `/v2/documents?${query}`,
    schema: documentListSchema,          // 응답은 반드시 zod로 검사
  });

// features/documents/hooks/useDocumentList.ts
export function useDocumentList(query: string) {
  const user = useSessionUser();
  return useQuery(documentListOptions(user.id, query));
}
```

- 조회 옵션은 `api/`의 `queryOptions` 팩토리로 만들고, 화면은 `hooks/`의 훅만 쓴다.
- 기본값(`createQueryClient`): `staleTime` 15초, `gcTime` 60초, 창 포커스 때 다시 부르지 않음, 네트워크 오류·`503`일 때만 한 번 재시도.
- 목록은 커서 방식(`next_cursor`)이다. 더 보기 목록은 `useInfiniteQuery`, 표는 `lib/api/pagination.ts` 도우미를 쓴다.
- 실행 중 상태를 주기적으로 보는 화면(AI Lab 실행, 보고서 생성 확인, 내보내기)은 `refetchInterval`로 하고, 끝난 상태가 되면 멈춘다.
- `useEffect` 안에서 `fetch`를 부르거나 `refetch()`를 손으로 부르지 않는다.

### 쓰기

```ts
const mutation = useApiMutation({
  mutationFn: (input: NewDocument, csrf) => createDocument(input, csrf),
  invalidate: () => [['private', user.id, 'document']],   // 성공 후 다시 받을 키
  successToast: '문서를 만들었어요',
});
```

- 쓰기는 `useApiMutation` 하나로 한다. CSRF 토큰 전달, 성공 후 캐시 무효화, 실패 토스트를 여기서 처리한다.
- `useMutation`을 직접 쓰지 않는다. 지금 12곳이 직접 쓰는데, 로그인 전 흐름(로그인 등 CSRF가 없는 요청)만 예외로 둔다.
- 두 번 실행되면 안 되는 요청(보고서 생성, 메일, 내보내기, 계정 생성, 비밀번호 초기화, AI Lab 실행)은 `Idempotency-Key`를 붙인다. 키는 화면이 버튼을 누를 때 한 번 만들어 재시도에도 같은 값을 쓴다.
- 동시 수정 충돌(`409 VERSION_CONFLICT`)은 오류 토스트 대신 "다른 사람이 먼저 고쳤어요. 새로 불러올까요?" 화면 처리를 한다(`errorToast: false`).

## 4. 화면 상태 — React

- 입력값, 열림·닫힘, 선택한 행처럼 그 화면을 벗어나지 않는 값은 `useState`. 상태 전이가 여러 개면 `useReducer`(예: 도구 패널 `toolPanelReducer`).
- 목록의 필터·탭·검색어처럼 **주소로 공유하거나 뒤로 가기로 돌아와야 하는 값**은 URL 쿼리(`searchParams`)에 둔다. `[설계 필요]` 지금은 화면마다 섞여 있어 화면을 손볼 때 맞춘다.
- 계산으로 나오는 값은 상태로 두지 않는다. `useMemo`는 계산이 무거울 때만 쓴다(`useMemo`는 상태가 아니라 계산 결과 기억).
- Context는 값 주입에만 쓴다(`ToolPanelContext`, `FrameContext`, `ProductContext`). 자주 바뀌는 값을 Context에 넣으면 그 아래가 모두 다시 그려지므로 그런 값은 Zustand로 옮긴다.

## 5. 공유 UI 상태 — Zustand

| 스토어 | 위치 | 하는 일 |
|---|---|---|
| `toast-store` | `src/store/` | 앱 전역 토스트. `toast.success('…')` |
| `preview-store` | `src/store/` | 서버 없이 쓰는 미리보기 데이터를 sessionStorage에 저장. 브라우저 저장소 접근은 여기 한 곳 |
| `signup-draft-store` | `features/auth/store/` | v7 회원가입 두 단계 초안. v8에는 가입이 없어 v7 화면을 정리할 때 지운다 |

- **서버 데이터를 Zustand에 넣지 않는다.** 서버 데이터는 TanStack Query 캐시가 원본이다.
- 컴포넌트는 필요한 값만 골라 구독한다: `useToastStore((s) => s.toasts)`. 스토어 전체를 구독하지 않는다.
- `localStorage`·`sessionStorage`를 직접 쓰지 않는다. 저장이 필요하면 스토어를 거친다.
- 비밀번호·토큰은 저장하지 않는다(메모리에만).
- **백엔드 연결 후:** 미리보기 저장소(`useStored`)로 흉내 낸 업무 데이터(36개 파일)는 TanStack Query로 옮기고, 미리보기 저장소에는 화면 설정 정도만 남긴다.

## 6. 런타임 검사 — zod

### 어디에 두나

| 스키마 | 위치 |
|---|---|
| 서버와 함께 쓰는 요청·응답·이벤트 모양 | `packages/schemas`(`@papers/schemas`) |
| 이 화면만 쓰는 폼 입력, 화면 전용 변환 | `features/<domain>/schemas/` |

- 이름: `xxxSchema`, 타입은 `export type Xxx = z.infer<typeof xxxSchema>`.
- `packages/schemas`는 빌드(dist)가 필요하다. 웹은 빌드된 결과를 쓴다.

### 응답 검사

- 모든 새 API 호출은 `api(service, path, { schema })`로 응답을 검사한다. 맞지 않으면 `INVALID_RESPONSE` 오류가 난다. `as T` 단언을 쓰지 않는다.
- 응답이 없는 호출(`204`)만 스키마를 생략한다.
- **모르는 필드는 무시한다**(계약 공통 규칙 3장). zod 객체는 기본 동작(모르는 키 제거)을 쓰고 `.strict()`를 쓰지 않는다.
- **모르는 enum 값도 오류로 보지 않는다.** 서버가 값을 더해도 화면이 깨지지 않게 응답 enum은 `z.enum([...]).catch('unknown')`처럼 받고, 화면은 `unknown`을 "알 수 없음"으로 보여 준다.

### 이름 변환 (snake_case ↔ camelCase)

- API·이벤트 JSON은 `snake_case`다(계약 확정). 화면 코드는 camelCase다.
- 변환은 **스키마 한 곳에서만** 한다. 응답 스키마는 `snake_case`로 정의하고 `.transform()`으로 화면 타입(camelCase)을 만든다. 요청은 보내기 직전에 `snake_case`로 바꾼다.
- 화면 컴포넌트·훅에서 `user_id`·`userId`를 섞어 쓰지 않는다. `api/` 아래에서만 `snake_case`를 본다. `[설계 필요]` 변환 도우미를 공용으로 둘지는 첫 연결 때 정한다.

### 폼 입력

- 입력 검사도 zod로 한다. 서버의 `field_errors`(`{ 필드: [메시지] }`)를 같은 필드 아래에 보여 준다.
- 메시지는 한국어로, 무엇이 틀렸고 어떻게 고치는지 쓴다(예: "제목을 입력해 주세요").

## 7. 지금 상태 (2026-12-15 점검)

| 항목 | 상태 |
|---|---|
| Zustand | 스토어 3개. 저장소 접근이 한 곳에 모여 있음. 미리보기 저장소의 `persist`는 실제로 쓰이지 않아 정리 대상 |
| TanStack Query | 기본 설정·사용자별 키·`queryOptions` 12곳·`useApiMutation` 17곳. 직접 `useMutation` 12곳. v8 화면(칸반, 강좌 로그, AI LAB, 업무 노트)은 아직 미리보기 데이터만 씀 |
| zod | API 호출 46곳 중 32곳이 스키마 검사. `@papers/schemas` 사용 0곳. 저장값 `as T` 단언 5곳 |
| API 주소 | v7 경로(`/spaces`, `/companies`). 백엔드 연결 때 v8 계약 경로(`/v2/…`)로 바꿈 |

## 8. 백엔드 연결 순서

1. `@papers/schemas`에 계약대로 응답·요청 스키마를 만든다(`snake_case`).
2. 도메인별 `api/`를 v8 경로로 다시 쓰고, 스키마에서 camelCase로 바꾼다.
3. `hooks/`가 미리보기 저장소 대신 Query·`useApiMutation`을 쓰게 한다. 화면 컴포넌트는 바꾸지 않는 것이 목표다.
4. 그 도메인의 미리보기 데이터(`__fixtures__`, `useStored` 키)를 정리한다.
5. 직접 `useMutation`을 `useApiMutation`으로 옮긴다.
