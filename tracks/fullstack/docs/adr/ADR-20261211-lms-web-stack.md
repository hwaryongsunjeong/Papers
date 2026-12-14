# 미니 LMS 웹(`apps/lms_web`)을 papers_web과 같은 Next.js 스택으로 만든다

- 날짜: 2026-12-11
- 상태: 제안 (팀장 확인 필요 — SPEC의 미니 LMS 프레임워크 행이 `[설계 필요]`)
- 브랜치: `feat/fullstack/mini-lms`
- 관련: `docs/SPEC.md` 기술 스택 표의 미니 LMS 행, `apps/lms_web/README.md`, 기획서 v8 미니 LMS 절

## 배경

SPEC은 미니 LMS의 프레임워크·저장소를 정하지 않았고 "리포지토리 기존 TS 스택(pnpm, Next.js 또는 NestJS)을 따르되 새 기술 도입은 ADR + 팀장 승인"이라고 적어 두었다. 사용자 요청으로 학습자 웹의 첫 화면(강좌 목록·강좌 상세·영상·퀴즈)을 더미 데이터로 먼저 만든다.

## 결정

1. **프레임워크**: `apps/papers_web`과 같은 버전의 Next.js 16(App Router)·React 19·TypeScript를 쓴다. 패키지 이름은 `@papers/lms-web`, 개발 포트는 3001(Papers 웹 3000과 분리)이다.
2. **스타일**: Tailwind CSS v4 유틸리티와 `@theme` 토큰(`src/app/globals.css`)만 쓴다. 전역 규칙은 `@layer base`에만 둔다(교훈 2026-12-10: 레이어 없는 전역 CSS가 유틸리티를 이긴다).
3. **의존성**: papers_web에 이미 있는 것만 쓴다 — `next`, `react`, `react-dom`, `lucide-react`, `clsx`, `tailwind-merge`, 개발용 `tailwindcss`, `@tailwindcss/postcss`, `eslint-config-next`, `prettier`, `typescript`, `vitest`. 새 라이브러리는 없다.
4. **렌더링**: 강좌·수업 페이지는 `generateStaticParams`로 빌드 때 만든다(SSG). 검색어·카테고리는 클라이언트에서 읽어 목록 페이지도 정적으로 둔다. 학습 완료 표시는 백엔드 연결 전까지 브라우저 `localStorage`에 둔다.
5. **데이터**: 모든 강좌·수강평·수치는 `src/data`의 가상 데이터다. 로그인된 학습자(`learner01`, "학습자 1")를 가정한다. 강좌당 영상 2개·퀴즈 2개·객관식 5문항은 기획서 기본값을 따르고, 강좌 수는 목록 화면을 위해 기본값 3개보다 많은 6개로 둔다(`// DEFAULT:` 주석).

## 결과와 위험

- `pnpm-lock.yaml`에 `apps/lms_web` 항목이 추가된다. 다른 앱의 해석은 바꾸지 않았다(설치 중 바뀐 papers_web의 peer 해석 한 줄은 되돌리고 `--frozen-lockfile`로 확인).
- 로그인·가입, LMS API 연동, 학습 로그 이벤트 전송(`course_start`·`video_start`·`progress_update`·`quiz_submit`), 실제 영상 자산, 배포 설정은 범위 밖이다. 배포 단위와 담당은 SPEC대로 `[설계 필요]`로 남는다.
- SPEC 문구 갱신(미니 LMS 행의 `[설계 필요]` → 결정)은 팀장 확인 뒤 별도 harness PR로 한다.
