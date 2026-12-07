# 프론트엔드 기능 분리와 서버 상태 관리

- 날짜: 2026-12-02
- 관련 이슈: #103, #27
- 적용 범위: `apps/papers_web`, 이에 의존하는 Document 카탈로그 생성 경로
- 새 라이브러리·공개 API·DB 변경 없음. 기존 Next.js App Router, Tailwind/shadcn, TanStack Query를 사용한다.

## 문제와 선택

`components/workspace` 한 곳에 에디터, 양식, 계정, 보고서, API 상태와 예시 데이터가 모여 있었다. 공통 부품과 업무 기능을 구별하기 어렵고 관련 파일을 찾으려면 큰 폴더 전체를 탐색해야 했다. 계정 조회도 화면마다 별도 effect로 실행하고, API 오류와 정상적인 비로그인 상태가 섞일 수 있었다.

Next.js는 단일 폴더 설계를 강제하지 않는다. [공식 구조 가이드](https://nextjs.org/docs/app/getting-started/project-structure)의 기능별 배치와 [라우트 그룹](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups)을 사용했다. 전체를 엄격한 FSD 계층으로 재작성하거나 전역 상태 저장소를 추가하는 대신, 현재 서비스의 업무 단위에 맞춰 점진적으로 분리했다. URL·화면 구성·기존 프리뷰 데이터의 저장 키는 유지한다.

## 실제 디렉터리

```text
apps/papers_web/src/
  app/                    # URL 진입점, layout, loading, route groups
    (auth)/
    (onboarding)/
    (connected)/
    (workspace)/
    (public)/
    (internal)/
  components/
    ui/                   # shadcn 기반 버튼·대화상자·탭 등 범용 UI
    common/               # FormField·UserAvatar·이미지 선택 등 공용 부품
  features/
    account/              # 내 정보·비밀번호·스페이스 설정
    auth/                 # 계정 흐름 + api/session.ts
    spaces/               # 생성 폼·색상 선택·로컬 스페이스
    home/                 # 앱 셸·사이드바·대시보드·달력
    documents/            # 문서 작성/열람·댓글·검토
    editor/               # BlockNote·툴바·본문 직렬화
    catalog/              # 템플릿/블록·썸네일·사용자 양식
    board/                # 칸반
    members/              # 구성원·초대
    reports/              # 보고서·차트·PDF
    search/               # 프리뷰 통합 검색
    assistant/            # 오목이
    marketing/            # 공개 페이지·정책
    help/                 # 페이지별 안내
    workspace/            # 서버 연결 화면 조합·공용 워크스페이스 스타일
  lib/api/                # HTTP 전송·DTO·QueryClient 정책
  providers/              # 앱 전체 QueryClientProvider
```

각 기능의 `components/`에는 렌더링, `model/`에는 상태 훅·데이터 변환·타입·순수 함수와 해당 테스트를 둔다. 세션 조회는 `auth/api/`에 둔다. 화면 하나만 사용하는 컴포넌트는 해당 기능에 남기며, 여러 기능에서 실제로 쓰는 부품만 공통 폴더로 올린다. 모든 폴더에 빈 api/model 폴더를 미리 만들지 않는다. import는 `@/features/...`처럼 출처가 명확한 경로를 사용하고 큰 barrel export로 에디터 전체를 묶지 않는다. BlockNote는 기존 dynamic import를 유지한다.

기능 간 의존은 존재한다. 문서·카탈로그가 editor를, 계정·초대가 workspace 공통 UI를 사용한다. 현재 API DTO의 본문 타입은 editorSchema의 **type-only import**를 사용한다. 이를 런타임 import로 바꾸지 않는다. 공용 UI와 DTO를 완전히 독립된 패키지로 분리한 단계는 아니며, 다음 계약 정리 시 직렬화 DTO를 `packages/schemas`로 통합하는 것이 후속 과제다.

## 세 종류의 상태를 구분한다

| 상태 | 보관 위치 | 이유 |
| --- | --- | --- |
| 서버 계정·프로필·설정·구성원·카탈로그 조회 | TanStack Query의 메모리 캐시 | 중복 요청 합치기, 수명·취소·갱신 정책 공유 |
| 편집 중인 문서·설정·대화상자 입력 | 기능 컴포넌트의 로컬 상태 | 백그라운드 조회가 미저장 입력을 덮지 않도록 함 |
| 시안 프리뷰 데이터 | 기존 feature model/sessionStorage | 실제 서버 데이터와 구분하고 기존 시안 흐름을 보존 |

`ConnectedWorkspace`에는 문서 편집·상태 전이용 로컬 상태가 남는다. 이를 전부 조회 캐시로 바꾸면 편집 중 캐시 갱신이 초안을 덮을 수 있어, 명시적 저장과 버전 충돌 처리를 유지했다. 현재 모든 mutation을 `useMutation`으로 바꾼 것은 아니다. 중복 제출 잠금과 전송 계층의 자동 재시도 금지를 사용한다.

## 조회 정책과 근거

[Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)에 따라 키를 `['private', userId, service, fullPath]`로 구성한다. 공간·회사·필터·cursor가 URL에 포함돼 서로 다른 사용자의 응답을 공유하지 않는다. 이 방식은 요청 순서만 다른 동등한 쿼리 문자열을 별개로 취급할 수 있지만, 잘못 합치는 것보다 보수적이다.

[기본 동작](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)을 그대로 두지 않고 일반 조회는 staleTime 15초, 비활성 캐시 GC 60초로 정했다. 문서 목록·설정·구성원 조회는 staleTime 0으로 다시 확인한다. 세션은 focus 복귀 시 다시 조회한다. 이 값은 성능 측정으로 최적화한 수치가 아니라, 초기 협업 화면의 갱신성과 반복 요청 비용을 절충한 값이다.

동일 키의 동시 요청은 한 번의 HTTP 요청을 공유한다. 조회 중 네트워크 오류 또는 503은 한 번만 재시도한다. 401/403/404/409와 변경 요청은 자동 재시도하지 않는다. POST/PATCH 재시도로 댓글·초대가 중복 생성되는 일을 피하기 위해서다.

[Query Cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)의 signal을 실제 fetch에 전달한다. 명시적 세션 갱신에서는 진행 중인 개인 조회를 취소하고 캐시를 지운다. 계정 ID 변경 시 서버 워크스페이스 컴포넌트를 remount해 이전 로컬 문서 상태를 분리한다. 로그아웃·역할 변경 후 갱신도 같은 경로를 사용한다. 다른 탭의 권한 변경을 실시간 push로 통지하는 기능은 아직 없다. 권한은 캐시가 아니라 서버 요청마다 재검사한다.

## 전송·저장 실패 처리

- `api()`는 서비스 origin, 쿠키 포함, CSRF 헤더, no-store, redirect 차단을 한 곳에서 처리한다.
- 15초 제한과 caller signal을 합치고, 타이머를 항상 정리한다.
- 정상 JSON이 아닌 응답이나 null을 성공 데이터로 반환하지 않는다. HTTP 상태·오류 코드는 유지한다. DTO 전체의 런타임 스키마 검증까지 제공하는 것은 아니다.
- 시간 초과는 서버가 이미 변경을 반영했을 수 있으므로 성공으로 표시하거나 자동 재전송하지 않는다. 다시 불러온 뒤 확인하도록 안내한다.
- 설정 저장 성공 시 해당 Query 데이터와 세션 표시명을 갱신한다. 스페이스의 관련 조회는 무효화한다.
- 권한 오류를 받았다고 미저장 문서 초안을 즉시 지우지 않는다. 버전 충돌은 기존 409 안내와 재조회 흐름을 유지한다.
- 온보딩 초대에서 계정 요청 실패를 프리뷰 저장 성공으로 바꾸지 않는다. 실제 서버 스페이스는 로그인 확인이 필요하다.

## 점진적 후속 작업

1. 기존 preview 전용 홈·칸반·보고서 등을 같은 API 계층에 연결한다. 폴더 이동만으로 서버 전환이 된 것은 아니다.
2. 큰 `Account`, `Reports`, `Documents` 화면은 기능 변경 시 해당 섹션을 더 분리한다. 이번에 파일을 임의의 줄 수 기준으로 쪼개지는 않았다.
3. 서버 DTO 런타임 검증과 공개 계약 자동 생성은 공통 스키마/계약 승인 범위로 설계한다.
4. API 성능은 응답 시간·중복 요청·필터 변경 시 취소율을 실제 사용 환경에서 측정한다. 이번 결과는 중복 요청 감소의 회귀 테스트이지 부하 성능 보증이 아니다.


## 독립 리뷰 후 보완

AbortSignal.any에 의존하지 않고 수동 AbortController로 취소/timeout을 연결한다. 문서 초안은 계정별 DraftProvider의 탭 메모리에도 보관해 세션 만료에 따른 remount에서 복원하며, 다른 사용자 계정에는 표시하지 않는다. 이 메모리는 브라우저 영구 저장소가 아니며 새로고침/탭 종료 시 사라질 수 있어 종료 경고와 초안 다운로드를 제공한다.

구성원/카탈로그는 모든 cursor를 읽고 반복 cursor를 거부한다. 문서 목록은 현재 cursor를 유지한다. 공간 삭제는 invalidate가 아니라 pending 취소·캐시 제거·세션 목록 갱신으로 처리한다. 댓글은 POST 승인과 목록 갱신을 분리하고, 응답 불명 시 중복 전송을 잠근다. 이 처리는 서버 idempotency 계약을 대신하지 않는다.

### Low 후속: 초안 경고와 캐시 수명

TanStack Query의 session 데이터는 관찰자가 없으면 GC될 수 있으므로 종료 경고의 주체를 캐시 존재 여부만으로 판정하지 않는다. provider 수명 동안 마지막으로 확인한 인증 ID만 구독해 유지한다. 계정 전체/토큰을 별도로 캐시하거나 세션 쿼리를 모든 공개 페이지에서 상시 요청하는 대신, 경고에 필요한 최소 식별자만 탭 메모리에 보관한다. 계정 변경 성공 응답으로 갱신하고 세션 만료 후에도 해당 계정의 미저장 입력은 보호한다.
