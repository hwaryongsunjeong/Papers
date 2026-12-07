# Papers 웹

> **기획서 v7 전환 예정**: v7은 우체국 모자 로고, 부서 카드 홈, 읽기 전용 뷰어와 수정 모드, `/dashboard/learning`·`/ai-lab`·`/admin/users` 화면 신설, `/signup` 제거로 바꾼다. `/workspace`와 스페이스 중심 라우트는 대체 대상이다. 아래 설명은 현재 구현 기준이며, 전환 전까지의 동작이다. 기준은 [기획서 v7](../../docs/product/Papers_기획서_v7.md), 차이는 [v7 전환 현황](../../docs/product/v7-transition.md).

`pnpm --filter @papers/web dev`로 웹을 시작한다. Next.js App Router, Tailwind CSS, shadcn/ui, BlockNote, TanStack Query를 사용한다.

- `/workspace`: Identity·Document 서버에 연결한 계정·스페이스·문서·양식·구성원 화면.
- `/me`, UUID 스페이스의 `/spaces/:id/settings`: 로그인 계정의 서버 설정.
- `/spaces/demo/**`, `/preview/home`: 브라우저 프리뷰 데이터로 시안을 확인하는 화면.
- `/pages`: 페이지와 시안 비교 현황판. 화면 구현 완료와 서버 연결 완료는 다르다.
- `/login/preview/invalid`, `/login/preview/loading`, `/login/preview/server`: 로그인 상태 미리보기.

서버 실행은 [Identity README](../identity/README.md), [Document README](../document/README.md)를 따른다. 인증 이메일·비밀번호 재설정은 아직 발송 서비스에 연결되지 않았다.

기능별 컴포넌트 배치·상태 소유권·API 캐시/취소 정책과 선택 이유는 [프론트엔드 구조 문서](../../tracks/fullstack/docs/design/2026-12-02-frontend-architecture.md)에 정리했다.

## 화면별 원본 이미지

핸드오프 PNG와 대조해 WebP로 저장했다. 파일은 `public/images/`에 있다.

| 이미지                | 핸드오프 화면                                                       |
| --------------------- | ------------------------------------------------------------------- |
| templates-banner.webp | 02 템플릿 상단 배너                                                 |
| pricing.webp          | 25 요금제 히어로                                                    |
| signup.webp           | 08 가입, 09 이메일 인증, 10 회사 만들기, 11 첫 스페이스의 왼쪽 패널 |
| login.webp            | 07 로그인, 12 비밀번호 찾기·재설정, 13 초대 수락·만료의 왼쪽 패널   |
| not-found.webp        | 24 오류 화면 중앙                                                   |
| bird-emblem.webp      | 로그인 워드마크 옆 로고와 앱 파비콘                                 |
