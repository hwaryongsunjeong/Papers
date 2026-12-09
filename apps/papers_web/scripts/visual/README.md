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
