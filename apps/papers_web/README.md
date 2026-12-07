# Papers 웹

> **현재 기준:** [기획서 v8](../../docs/product/Papers_기획서_v8.md)과 [SPEC](../../docs/SPEC.md). 아래 확정 사항은 목표이며 v8 구현 완료를 뜻하지 않는다. 기존 구현 안내는 `OUTDATED`로 표시한다.

## 현재 결정 사항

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
