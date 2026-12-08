# papers_web 기반 공사 인계 문서

> 이 문서만 읽고 다른 에이전트(Codex/GPT 포함)가 공사를 이어받을 수 있도록 쓴다. Claude 세션의 토큰이 떨어지면 팀장 지시에 따라 `/codex`(Orca Codex 워커)로 넘긴다. 마지막 갱신은 문서 끝의 "현재 위치"를 본다.

## 1. 먼저 읽을 것

1. 팀장 지시서: `~/Desktop/papers_web_refactor_plan.md`. 이 공사의 기준이다(단계 0~5, 원칙, 완료 기준).
2. ADR: [`tracks/fullstack/docs/adr/ADR-20261208-web-foundation.md`](../adr/ADR-20261208-web-foundation.md). 결정 1~6을 담고 있다(Tailwind 전용, Query·useApiMutation, Zod, Zustand, 300줄, 모션=GSAP).
3. [폴더 구조 규칙](2026-12-08-web-folder-structure.md)
4. [CSS → Tailwind 표준 절차](2026-12-08-css-to-tailwind-procedure.md). 반드시 읽는다. 캐스케이드 함정과 검증 방법이 들어 있다.
5. 루트 `CLAUDE.md`, `tracks/fullstack/CLAUDE.md`, `docs/BOUNDARIES.md`
6. 진행 기록: [`tracks/fullstack/docs/STATUS.md`](../STATUS.md) 맨 위의 2026-12-08 항목

## 2. 이 공사에만 적용되는 예외 (팀장 결정)

- **검사**: 하네스 규칙은 "검증은 스킬로만"이지만, 이 브랜치에서는 단계(커밋)마다 `pnpm --filter @papers/web typecheck`, `lint`, `test`, `format`을 실행하고 통과한 상태로 커밋한다. `format`은 기존 `apps/papers_web/README.md` 1건만 실패하는 것이 정상이다.
- **승인**: 팀장 지시서를 승인으로 본다(Zod·Zustand·Tailwind 전용 도입). `docs/SPEC.md` 문구 수정은 나중에 별도 harness PR로 한다.
- **push 금지**: 아직 push·PR을 하지 않았다. 팀장이 요청할 때까지 로컬 커밋만 한다.
- **모션**: 애니메이션은 GSAP(`src/lib/motion/use-enter.ts`)로 한다. Radix 열림·닫힘은 tw-animate 유틸리티로 한다. CSS `@keyframes`·새 CSS 파일은 만들지 않는다.
- **import**: shadcn 컴포넌트는 `@/components/ui`(index.ts)에서만 import한다.
- **폴더**: 순수 로직은 `features/<domain>/utils/`, 여러 도메인이 쓰는 스토어는 `src/store/`, 모션 훅은 `src/lib/motion/`에 둔다. 도메인을 손볼 때 그 도메인의 `model/`을 나눈다.

## 3. 절대 하지 않을 것

- 기능·문구·디자인 변경. 화면은 기준과 계산 스타일까지 같아야 한다.
- 백엔드(`apps/identity`, `apps/document` 등)·`contracts/`·`infra/` 수정(읽기는 된다).
- 미리보기·mock·샘플 코드 삭제(목록으로만 보고).
- `.env`·시크릿 읽기, force push, `git reset --hard`, `rm -rf`, 머지, `main` 직접 push.
- 실행하지 않은 검사를 통과했다고 보고하기.

## 4. 환경

- 저장소: `/Users/iseung-yeol/project/Papers/Papers`, 브랜치 `refactor/fullstack/web-foundation`(로컬 전용)
- 기준 화면: 워크트리 `../pb-base-v8`(main `05f37e8`)을 **3100** 포트로 띄운다. 현재 화면은 `apps/papers_web`을 **3000** 포트로 띄운다. 서버가 꺼져 있으면 다음 명령으로 띄운다.
  - `cd ../pb-base-v8/apps/papers_web && npx next dev -p 3100`
  - `cd apps/papers_web && npx next dev -p 3000`
- 비교 도구: `/Users/iseung-yeol/project/Papers/pb-visual-tools/`(저장소 밖. 저장소에 넣으려면 Playwright 의존성 ADR이 필요해서 밖에 둔다)
  - `snap.mjs <폴더> <이름> <경로> [동작.mjs]`: 기준·현재의 페이지 모든 요소 계산 스타일과 스크린샷을 저장한다. 폭은 `WIDTHS=1300,700`, 가짜 응답 종류는 `VARIANT=empty|nocompany|anon|newuser`로 정한다.
  - `stylediff.py <폴더>`: 요소 순서대로 비교한다. 보이지 않는 차이는 정규화한다. **"합계 0"이 목표다.**
  - `mock-company.mjs`: identity 가짜 응답(회사 관리·프로필·부서 설정·초대)을 넣는다. 서버 화면은 이것으로 비교한다.
  - `run-company.sh <폴더>`: 회사 화면 전체. `run-pages.sh <폴더>`: 주요 29개 경로.
  - `matched2.mjs <경로> <selector…>`: 기준 요소에 매칭된 CSS 규칙을 레이어와 함께 출력한다.
  - `prune.mjs <papers_web> [--write]`: 소스에 없는 클래스의 CSS 규칙을 찾거나 지운다.
  - `act-*.mjs`: 대화상자를 여는 동작 예시. 새 화면의 상태는 같은 형식으로 만든다.
- 측정: `node apps/papers_web/scripts/refactor-metrics.mjs [--css-imports]`

## 5. 한 화면을 옮기는 순서 (4단계)

1. 화면 파일과 그 CSS를 읽는다. 그 CSS 클래스를 다른 CSS가 쓰는지 `grep`으로 찾는다.
2. `matched2.mjs`로 바깥 규칙(셸의 `button`·`h1` 요소 규칙 등)이 이기는 속성을 확인한다.
3. 데이터 계층을 만든다.
   - `features/<domain>/schemas`: Zod. 백엔드 응답 형태는 백엔드 코드를 읽고 맞춘다. MySQL 불리언은 0·1 숫자로, 날짜는 Z 없는 문자열로 온다.
   - `api`: queryOptions·요청 함수.
   - `hooks`: `useQuery`·`useApiMutation`.
   - `utils`: 순수 함수와 테스트.
4. 컴포넌트를 300줄 이하로 나눈다(컨테이너 1개 + props만 받는 화면 컴포넌트). `busy/error/notice` useState 대신 mutation의 `isPending`·`error`와 토스트를 쓴다.
5. CSS를 Tailwind로 옮긴다. 표준 절차의 규칙을 따른다: 경계 폭 +1px, 원래 hex 유지, motion.css 대신 GSAP, `text-sm`(13px+줄 높이) 주의.
6. 기준과 비교한다. 목록·빈 상태·대화상자·오류 상태를 경계 폭을 포함해 `stylediff.py`로 비교하고, "합계 0"이 될 때까지 고친다.
7. CSS 파일과 import를 지우고, typecheck·lint·test·format을 실행한 뒤 커밋한다. 커밋 메시지 끝에는 `Co-Authored-By` 줄을 단다(기존 커밋 참고).
8. `tracks/fullstack/docs/STATUS.md`의 2026-12-08 항목을 갱신한다.

**표준 사례**: company 도메인(커밋 `30011b9`). 파일 구성·스키마·훅·검증 방식이 모두 여기에 있다.

## 6. 남은 작업 (순서대로)

1. 4단계 2번 **Board 완료**: Board 106줄, 화면 파일 모두 300줄 이하. board.css 삭제, 순수 로직·훅·API·스키마·fixture 분리, GSAP 카드 모션 적용. 서버 문서 목록은 기존 ProductProvider가 계속 제공한다. 상세 검증은 STATUS의 4단계 Board 항목을 본다.
2. 3번 **documents** (`DocumentView`, `ServerDocumentEditor`, `Documents` / `doc-view.css`, `server-document.css`). server-document.css는 레이어 없는 editor.css·doc-view.css를 덮어쓰는 규칙이라 세 파일을 함께 옮긴다.
3. 4번 **home** (`Dashboard`, `AppFrame`, `CalendarPage` / `home.css`, `home-v3.css`, `calendar.css`). `styles.tsx` 래퍼(`pb-home-styles-*`)를 해체하고, home.css 끝으로 옮겨 둔 계정 설정 예외 규칙(`data-page='account-settings'`)도 정리한다.
4. 5번 reports, members, account, search, catalog, auth(AuthLayout·FormField `pb-components-*` 포함), marketing, company의 InvitationInbox·InvitationLetter(invitation.css)
5. 6번 workspace.css, management.css, library.css, editor.css, public.css, directory.css, auth.css
6. 5단계 마무리
   - 전후 측정표를 만든다.
   - 죽은 코드 목록을 만든다. 쓰이지 않는 컴포넌트는 CompanyNavigation·DocumentBody·PolicyHeader, 테스트에서만 쓰이는 것은 assistantName·companySignup이다.
   - 미리보기·mock 목록을 만든다.
   - 기존 GSAP 4곳(OmokThinking·OmokProfileSheet·MarketingShell·InvitationLetter)이 CSS 클래스로 대상을 찾는 것을 ref로 바꾼다.
   - 단계별 PR(설명에 지시서 단계 번호, CSS import 표, 기준 검사 결과, 동작 차이 목록)은 팀장 요청 후에 만든다.

## 7. 알려진 함정 (실제로 겪은 것)

- Tailwind `max-*`는 `width < N`이다. 기존 `max-width: N`과 맞추려면 +1px(`max-narrow:`=701, `max-[681px]:`)로 쓴다. 임의 미디어 variant(`[@media…]:`)는 정렬되지 않으니 쓰지 않는다.
- 픽셀 비교만 믿지 않는다. 4픽셀 차이를 안티앨리어싱으로 잘못 넘겼는데, 실제로는 글자 크기·색 차이였다.
- 이 프로젝트의 `text-sm`은 13px이고 줄 높이도 바꾼다. 글자 크기만 바꾸던 규칙은 `text-[13px]`로 쓴다.
- `cn()`은 tailwind-merge다. 새 글자 크기 토큰은 `src/lib/utils.ts`의 `extendTailwindMerge`에 등록한다.
- 셸 전역 요소 규칙(`.pb-home-styles-shell button`, `.pb-workspace-styles-surface button`)이 컴포넌트를 덮어쓰던 결과는 cva 변형이나 호출하는 곳의 className으로 드러낸다(예: `OptionSelect surface`).
- 한 선택자가 여러 요소에 걸리는지 본다(예: `.companyBoardHeader > div`).
- 레이어 없는 tokens.css의 전역 버튼 전환을 이겨야 하면 `!`를 쓴다(`CompanyUi.buttonTransition`).
- `useMutation`의 mutate 콜백에서 포커스를 옮기면, 입력칸이 아직 비활성일 수 있다. 렌더 뒤 effect에서 옮긴다.
- zsh 스크립트에서 변수 이름으로 `path`를 쓰지 않는다(PATH가 바뀐다).
- `prettier --write`는 바꾼 파일에만 돌린다. 폴더 전체에 돌리면 관계없는 문서까지 바뀐다.

## 8. Codex 워커로 넘길 때 (`/codex`)

Orca가 실행 중이고 Codex 기본 계정이 있다(2026-12-08 확인). 브리프 예시는 다음과 같다. `<…>`만 채운다.

```text
Papers 웹 기반 공사 이어받기. 먼저 tracks/fullstack/docs/design/2026-12-08-web-foundation-handoff.md를 끝까지 읽고 그대로 따르라.
- 작업: 인계 문서 §6의 <다음 항목, 예: Board>
- 범위: apps/papers_web/** 와 tracks/fullstack/docs/** 만. 그 밖은 수정하지 말고 질문하라.
- 수용 기준: 해당 CSS 파일 삭제, 컴포넌트 300줄 이하, 조회는 Zod+queryOptions, 쓰기는 useApiMutation,
  pb-visual-tools의 stylediff 합계 0(목록·빈 상태·대화상자·경계 폭), typecheck·lint·test 통과(format은 README 1건만 허용)
- 브랜치: 로컬 refactor/fullstack/web-foundation(<현재 SHA>)에서 이어서 커밋한다. push·PR·머지 금지.
- 동작·보안·데이터 결정과 화면 차이가 0이 안 되는 경우는 직접 정하지 말고 질문하라.
- 끝: worker_done으로 브랜치·최종 SHA·실행한 검사와 결과·남은 질문을 보고하라.
```

## 9. 현재 위치

- 마지막 단계: 이 문서와 같은 커밋의 Board 전환(`git log --oneline -1`로 확인)
- 끝난 것: 0~3단계, 4단계 company·Board, motion.css 해체, ui index.ts, 쓰이지 않는 CSS 정리
- CSS는 22개 16,250줄이 남았다(기준 30개 20,096줄).
- 미사용 CSS 정리 직전 커밋 `8db78eb`은 25개 18,998줄이다. 이전 대화의 19,051줄은 재측정 결과와 달라 정정한다.
- 인계 후 typecheck·lint 및 test(32개 파일 133개)를 다시 실행해 통과했다. format은 기존 README.md만 실패했다. 기존 화면 비교 자료 재분석 결과는 STATUS에 기록했다.
- 인계 당시부터 있던 미추적 `apps/papers_web/AGENTS.md`, `apps/web/AGENTS.md`, `apps/web/next-env.d.ts`는 CSS 정리 커밋에 포함하지 않았다.
- Board 검사: typecheck·lint 통과, test 34개 파일 145개 통과. format은 기존 README.md만 실패했다. 기본 화면 11개 폭의 계산 스타일 및 요소 위치·크기 차이 0, 프리뷰 브라우저 동작 검사 통과. 서버 변경 요청은 단위 테스트로 검증했고 실제 백엔드 통합 검사는 하지 않았다.
- 상태별 비교: 접기·열/카드 메뉴·빈 검색·필터·검토 요청·반려 7개 상태 × 1300·600px도 차이 0이다. 비교 도구의 `BOX=1` 옵션으로 위치·크기도 확인했다.
- 작업 서버는 Orca 터미널 `Papers Board 검증 서버`에서 3000 포트로 다시 띄웠다. 기준 서버는 3100 그대로다.
- Board 작업 중 다른 변경으로 나타난 루트 `claude_message.md` 삭제는 Board 커밋에 포함하지 않는다.
- 다음: §6의 2번 documents
