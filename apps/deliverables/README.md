# Papers 산출물

정적 파일 `dist/index.html`을 브라우저로 열면 풀스택·보안·인프라 문서와 API를 검색할 수 있다. 로그인이나 서버 없이 열리므로 파일을 전달할 때 공유 범위를 확인한다.

저장소 루트에서 의존성을 설치한 뒤 실행한다.

```sh
pnpm install --frozen-lockfile
pnpm --filter @papers/deliverables dev
```

- 로컬 주소는 http://127.0.0.1:6007 이다. 입력을 수정하면 다시 실행한다.
- `pnpm --filter @papers/deliverables build`는 오프라인에서도 열 수 있는 `dist/index.html`을 생성한다.
- `src/`는 화면과 스타일, `scripts/build.mjs`는 [문서 입력](../../tracks/fullstack/docs/deliverables/README.md)과 공용 설계서, OpenAPI, 이미지 조립을 담당한다. 비공개 자료나 비밀값을 넣지 않는다.
- 디자인 시스템 링크는 파일을 직접 열면 로컬 Storybook(6006)으로, 직원용 웹에서는 인증이 필요한 `/storybook/`으로 연결된다.
