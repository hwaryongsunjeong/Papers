# 양식 썸네일

템플릿 12개와 블록 23개의 실제 BlockNote 읽기 전용 미리보기를 640×420 PNG로 캡처했다. 카드에서 본문을 별도로 다시 그리지 않는다. 이미지 경로는 `src/features/catalog/utils/thumbnail-manifest.json`에 연결하며, 파일명은 이미지 내용의 해시여서 캡처를 교체하면 Next 이미지 캐시도 갱신된다.

양식 본문을 변경한 뒤 개발 서버를 켜고 `scripts/capture-catalog-thumbnails.mjs`를 실행한다. `PLAYWRIGHT_MODULE`은 로컬 Playwright 모듈 경로, `CHROMIUM_PATH`는 브라우저 실행 파일, `BASE_URL`은 개발 서버 주소로 지정할 수 있다. 캡처 후 manifest와 이미지를 함께 커밋한다. 더 이상 manifest에서 참조하지 않는 이전 캡처는 검토 후 삭제한다.

사용자 생성·서버 양식은 캡처가 없으면 ‘선택해서 본문 확인’을 표시하고, 선택 시 실제 본문을 오른쪽에 렌더한다. 임의의 기본 양식 이미지를 다른 문서의 캡처처럼 보여주지 않는다.
