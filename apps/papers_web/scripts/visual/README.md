# 화면 보존 검증

실행 중인 개발 서버와 별도로 설치된 `playwright-core`/Chromium을 사용한다.
앱 의존성이나 실제 계정·API 데이터는 변경하지 않는다.

```sh
export PAPERS_PLAYWRIGHT=/absolute/path/to/playwright-core
export PAPERS_CHROMIUM=/absolute/path/to/chromium
export PAPERS_VISUAL_URL=http://localhost:3000
export PAPERS_VISUAL_OUT=/absolute/path/to/artifacts
node apps/papers_web/scripts/visual/capture.mjs before
node apps/papers_web/scripts/visual/flows.mjs before
# 구현 변경 후, 같은 환경과 동일한 cases.json을 사용한다.
node apps/papers_web/scripts/visual/capture.mjs after
node apps/papers_web/scripts/visual/flows.mjs after
node apps/papers_web/scripts/visual/compare.mjs
```

- 경로 파일과 화면 현황판에서 경로를 수집해 첫 실행의 `cases.json`을 고정한다.
- 1366×768, 1920×1080, 390×844 화면과 직원·팀장·대표 상태를 기록한다.
- 경로별 상단·하단, 데스크톱의 호버·탭·셀렉트 상태를 PNG와 요소 메타데이터로 저장한다.
- `flows.mjs`는 일정 생성/반복/수정, 템플릿·블록 미리보기, 작성·저장, 반려·승인, 프로필, 직원 관리, AI 비교/상세/보고서, 사이드바·챗봇·모바일 모달을 기록한다.
- 날짜, 난수, 화면 배율, 테마, 모션 설정, 프리뷰 저장소를 고정한다. 개발 도구 배지와 커서만 숨긴다.
- 글꼴 응답을 캐시하고 글꼴·화면 초기화·지연 에디터·이미지가 준비된 뒤 촬영한다. 준비되지 않은 화면을 완성 화면과 비교하지 않는다.
- 외부 API(4010/4020)는 차단된 연결 상태로 기록하며 실제 메일·계정 변경을 전송하지 않는다. 실제 서버 인증/데이터 상태에 대한 검증은 별도 통합 검사가 필요하다.
- `comparison-after.html`에서 전·후·차이 이미지를 나란히 확인한다. JSON은 원본 픽셀 차이와 안티앨리어싱을 구분한 차이를 모두 남긴다. 위치·크기·색상·상태 메타데이터도 비교한다.
- 삭제한 네 공개 페이지와 해당 링크를 제거한 공통 헤더·푸터·현황판은 명시적 변경이다. 이 경로의 차이도 보고서에 남기며 직접 확인해야 한다.
- 선택 재실행: `PAPERS_VISUAL_CASES=route-002`, `PAPERS_VISUAL_WIDTHS=1366`, `PAPERS_VISUAL_FLOWS=calendar`, `PAPERS_VISUAL_WORKERS=1`.
- 특정 기록만 재실행하려면 `PAPERS_VISUAL_KEYS=route-002-1366-initial`을 사용한다. 원본 스냅샷을 별도 서버에서 다시 촬영한 경우 `PAPERS_VISUAL_BASELINE=stable-before node apps/papers_web/scripts/visual/compare.mjs stable-after`로 추가 기록끼리 비교한다.
- 전체 보고서에 추가 대조를 반영하려면 `PAPERS_VISUAL_REPLAYS=stable-before:stable-after,omok-before:omok-after`를 설정한다. 양쪽에 기록이 있는 상태만 해당 쌍으로 대조하며 JSON과 HTML에 실제 비교한 기록 폴더를 남긴다. 원본 기록은 수정하지 않는다.

기준 화면은 구현 변경 후 다시 생성하지 않는다. 추가 기록이 필요하면 변경 전 소스 스냅샷을 별도 서버에서 실행한다.
비교기는 픽셀·요소 차이가 남으면 실패 상태를 반환한다. 삭제 요청에 따른 변화와 동일 코드에서도 반복되는 래스터 경계 차이는 원본 기록을 유지한 채 별도 검토 기록에서 설명한다.

## 1920·1500·태블릿 및 UI 세부 검증

`responsive.mjs`는 1920×1080 / 1500×900 / 1024×768 / 768×1024의 상단·하단·사이드바 전환을 기록한다. `PAPERS_VISUAL_MANIFEST=responsive-manifest.json`으로 비교한다. 실패한 촬영 자체는 기준에서 제외하고, 성공한 변경 전 재촬영은 `PAPERS_VISUAL_REPLAYS=before-retry:after`로 출처를 유지해 추가한다.

아래 스크립트는 `apps/papers_web`에서 실행한다. 위 환경변수가 필요하며 프로덕션 서버도 `PAPERS_VISUAL_URL`로 지정할 수 있다.

```sh
node scripts/visual/responsive.mjs before
# 수정 후
node scripts/visual/responsive.mjs after
PAPERS_VISUAL_MANIFEST=responsive-manifest.json node scripts/visual/compare.mjs after
node scripts/visual/ui-details.mjs
node scripts/visual/catalog-editor.mjs
# 문서 용지: 기존/짧은/80문단/하단/저장 후 재편집/다시 짧게
node scripts/visual/editor-paper.mjs before
# 수정 후 같은 환경에서 실행. 프로덕션은 PAPERS_VISUAL_URL로 지정한다.
node scripts/visual/editor-paper.mjs after
# 개발 서버에서만 실행. 임시 fixture 라우트는 종료 시 제거한다.
node scripts/visual/skeletons.mjs
```

- `ui-details.mjs`: 실제 모션 설정에서 AI 결과/실행 카드 높이, 점수 중심·투명도, 상세 닫힘 모션, 단일 모델 보고서/재로딩, 300px 일정 패널과 중첩 생성, 색상 입력 검증, 홈 여백·칸반 너비 확인.
- `catalog-editor.mjs`: 차트 3종과 4개 양식 차트 제거, 문구/간격, 표 세로선의 편집·저장·읽기 상태 확인.
- `editor-paper.mjs`: 네 화면 크기의 용지 최소 높이·본문에 따른 증가/축소·본문 포함 경계·툴바 배경 일치·데스크톱 sticky 유지·가로 넘침을 확인한다. BlockNote 전체 선택 후 붙여넣은 문단 개수도 검사해 테스트 입력이 실제로 교체됐는지 확인한다.
- `skeletons.mjs`: 21개 로딩 유형을 네 화면 크기로 기록하고 본문 가로 넘침 검사. `PAPERS_SKELETON_VARIANTS`로 선택 재검증하며 이전 성공 기록을 유지한다. 실제 화면의 레이아웃과 이미지도 별도로 대조한다.
- `settle()`은 데스크톱 SSR 상태가 실제 연결된 버튼으로 오인되지 않도록 React 이벤트 연결을 기다리고, 페이지/문서 에디터 로딩 종료를 확인한다.
- 일반 로그인/토큰이 있는 비밀번호 재설정은 입력 활성화까지 기다린다. 토큰이 없는 재설정의 비활성 오류 상태는 그대로 기록한다. `omok?state=loading`의 반응형 비교는 자동 진행 완료 후 상태를 기록한다. 진행 중 화면은 최초 기록과 별도 로딩 화면 검증에 남기며 완료 화면과 혼합하지 않는다.
- 캘린더 아이콘의 링크→패널 버튼 변경, 요청된 차트 제거·전체 너비·홈 여백 등은 차이 보고서에서 근거와 함께 검토한다. 이를 전후 픽셀 완전 일치로 표현하지 않는다.
