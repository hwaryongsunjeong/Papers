# Papers 산출물

[공개 사이트](https://deliverables.paperbird.cloud)에서 풀스택·보안·인프라 문서와 API를 검색한다. 별도 로그인이나 데이터베이스가 필요 없다.

저장소 루트에서 의존성을 설치한 뒤 실행한다.

```sh
pnpm install --frozen-lockfile
pnpm --filter @papers/deliverables dev
```

- 로컬 주소는 http://127.0.0.1:6007 이다. 입력을 수정하면 다시 실행한다.
- `pnpm --filter @papers/deliverables build`는 오프라인에서도 열 수 있는 `dist/index.html`을 생성한다.
- `src/`는 화면과 스타일, `scripts/build.mjs`는 [문서 입력](../../tracks/fullstack/docs/deliverables/README.md)과 공용 설계서, OpenAPI, 이미지 조립을 담당한다. 비공개 자료나 비밀값을 넣지 않는다.
- 운영에서는 웹 이미지에 정적 결과를 복사한다. 전용 도메인의 루트만 이 HTML을 반환한다.
