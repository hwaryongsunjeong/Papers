# Papers 디자인 시스템

Papers와 미니 LMS에서 사용하는 실제 컴포넌트를 가상 데이터로 보여준다. 서버가 필요한 예시는 대기·권한·오류 상태가 표시될 수 있다.

저장소 루트에서 실행한다.

```sh
pnpm install --frozen-lockfile
pnpm --filter @papers/schemas build
pnpm --filter @papers/storybook dev
```

- [로컬 갤러리](http://127.0.0.1:6006/?path=/story/papers--gallery)에서 한글 이름이나 코드 이름을 검색한다.
- `pnpm --filter @papers/storybook build`로 `storybook-static/`을 만든다. 폴더 전체를 복사한 뒤 그 상위에서 `python3 -m http.server 6006 --bind 127.0.0.1 --directory storybook-static`으로 연다. 모듈과 인덱스를 읽으려면 로컬 HTTP가 필요하다.
- `scripts/storybook-catalog.mjs`는 두 앱의 TypeScript 내보내기와 JSX 호출부를 읽어 `stories/generated/`를 생성한다. 내부 컴포넌트는 부모 화면에서 검색하며 동적 호출은 누락될 수 있다.
- 공용 예시는 `stories/Examples.tsx`와 분류별 스토리, 업무 예시는 `stories/Business.tsx`, 용도와 사용 지침은 `stories/Guide.tsx`에서 관리한다. 실제 사용자 정보와 인증 토큰을 넣지 않는다.
