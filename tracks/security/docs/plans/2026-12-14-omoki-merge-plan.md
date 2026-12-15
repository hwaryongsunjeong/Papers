# 로컬 오목이를 main에 합치는 계획

작성: 2026-12-14 · 상태: H1~S3 실행(PR #88~#92), 인덱서 rag 테이블 #93 추가. 스택은 한 줄로 쌓았다(H1→I1→S1→S2→S3→I2). S4 미실행 · 메인 트랙: security

- **목표**: 로컬 오목이(`apps/omoki`)를 트랙 경계에 맞게 PR로 나눠 main에 합친다. 운영 연동(실제 Identity·Document·SQS·배포)은 이 계획 밖이며 [연동 계획](2026-12-14-omoki-production-integration.md)을 따른다.
- **범위 밖**: 운영 배포, rag 스키마 DDL, 계약(`contracts/`) 작성, 대화 저장 API.
- **관련 문서**: [스키마 v8 분석](2026-12-14-omoki-schema-v8-analysis.md), [배포 설계](2026-12-14-omoki-deployment-design.md)

## 1. 현재 상태 (2026-12-14 확인)

| 항목 | 상태 |
|---|---|
| main(`3cde2a2e`)의 `apps/omoki` | README 하나만 있다 |
| [PR #8](https://github.com/hwaryongsunjeong/Papers/pull/8) `feat/security/omoki-v8-local` | 열림, 리뷰 없음. 커밋 7개(harness 2·infra 1·security 4)가 한 PR에 섞여 있다. 충돌 없음 |
| [PR #29](https://github.com/hwaryongsunjeong/Papers/pull/29) `feat/security/omoki-guard-toggles` | 열림. #8 위에 쌓인 PR(커밋 8개) |
| 최종 권한 재확인 제거 커밋 `3b6a9e58` | 로컬에만 있고 push 안 됨 |
| 계약 타입 v8 변경 | `feat/security/omoki-v8-contract-types`에서 작업 중, 커밋 안 됨 |
| main과의 차이 | 345커밋 뒤처짐. `git merge-tree`로 확인한 결과 충돌 파일 없음 |
| 계약 초안 [PR #78](https://github.com/hwaryongsunjeong/Papers/pull/78) | 열림. `contracts/specs/omoki.md`·`document.md`·`events.md`에 오목이 API·이벤트 초안이 있다 (§5) |

## 2. 합치기 전에 정할 것

| # | 결정 | 막는 PR | 기본안 | 누가 |
|---|---|---|---|---|
| D1 | **문서 상태 값 충돌**: main의 스키마 v8은 `작성`/`검토`/`확정`/`반려`, 계약 초안 #78은 `draft`/`written`/`review_requested`/`in_review`/`approved` | S3 | 스키마(이미 main에 있음)를 따른다. 계약 초안을 고쳐 달라고 의견을 남긴다 | 팀장·풀스택 |
| D2 | **`common/` 담당**: BOUNDARIES에 경로 담당이 없다 | H1 | harness가 소유하고, 계약 타입(`contracts.py`) 변경은 security가 PR을 내고 팀장이 승인한다 | 팀장 |
| D3 | **`standins/`·`chat.py`·`check_env.py`·`eval/` 담당**: 미배정 | S1 | 로컬 전용 도구로 보고 security가 관리한다. 운영 이미지에는 넣지 않는다 | 팀장 |
| D4 | **PR #8·#29 처리** | 전체 | 트랙별 새 PR로 나누고, 두 PR은 새 PR 링크를 남겨 닫는다 | 사용자 |

D4의 대안은 #8을 그대로 머지하는 것이다. 이렇게 하면 한 PR에 harness·infra·security 변경이 섞여 BOUNDARIES §3("하네스 변경은 별도 브랜치·PR")에 어긋난다. 다행히 커밋이 이미 트랙별로 나뉘어 있어 cherry-pick만으로 분리할 수 있다.

DeepSeek 사용은 로컬 스택 ADR(ADR-20261208)로 승인을 받았다. 그래서 로컬 버전을 합치는 데는 막힘이 없다. 운영에서 DeepSeek를 쓰는 결정은 연동 계획에서 따로 받는다.

## 3. PR 단위와 순서

모든 브랜치는 최신 main에서 새로 따고, 기존 커밋을 cherry-pick한다. 한 커밋 안에 다른 트랙 파일이 섞인 경우(`1f97a917`의 README, `3b6a9e58`의 `indexer/qdrant_index.py`)는 해당 파일을 그 트랙 PR로 옮겨 커밋을 나눈다.

```mermaid
flowchart LR
    H1["H1 harness<br/>공용 루트·common·README"] --> I1["I1 infra<br/>indexer"]
    H1 --> S1["S1 security<br/>search·standins·eval·tests"]
    I1 --> S1
    S1 --> S2["S2 security<br/>가드 토글·최종 재확인 제거"]
    S2 --> S3["S3 security<br/>계약 타입 v8"]
    S3 --> S4["S4 security<br/>평가 도구 sc-test로 이동"]
    D1{{"D1 상태 값 결정"}} -.-> S3
```

| PR | 브랜치 | 내용 | 가져올 커밋 | 승인 |
|---|---|---|---|---|
| **H1** | `chore/harness/omoki-root` | `.env.example`, `.gitattributes`, `.gitignore`, `README.md`, `common/`, `compose.yaml`, `local/`, `requirements*`, `start.sh`·`start.ps1` | `bfde4799`, `fb386b29`, `1f97a917`의 README·`start.sh` | 팀장 |
| **I1** | `feat/infra/omoki-indexer` | `indexer/`. `3b6a9e58`의 `qdrant_index.py` 한 줄 변경 포함 | `98641912` + 분리분 | infra |
| **S1** | `feat/security/omoki-local-search` | `search/`, `standins/`, `tests/`, `eval/`, `chat.py`, `check_env.py`, `DESIGN.md`, `plan.md`, `api/__init__.py`, 트랙 문서(ADR·평가 기록·STATUS) | `08c8e0af`, `bed90dd6`, `c757e7f5` | security (+ 미배정 경로는 D3) |
| **S2** | `feat/security/omoki-guard-toggles` 재작성 | 평가용 가드 켜고 끄기, 최종 권한 재확인 제거 | `5b2ee13a`, `3b6a9e58`(indexer 분리분 제외) | security |
| **S3** | `feat/security/omoki-v8-contract-types` | 상태 한글 4종·`lms_course`. `common/contracts.py`는 D2에 따라 팀장 승인 | 지금 작업분 | security + 팀장 |
| **S4** | `refactor/security/omoki-eval-to-sc-test` | `eval/` 실행기·사례 → `sc-test/omoki/`, `eval/results/` → `tracks/security/docs/test-records/`, `plan.md` → `tracks/security/docs/plans/` | 새 작업 | security |

- **순서 이유**
  - search·indexer가 `common/`을 import하므로 H1이 먼저다.
  - S1의 테스트·평가가 indexer를 쓰므로 I1 다음이다.
  - S4는 파일 이동과 import 경로 변경만 하는 PR이라, 내용이 바뀌는 PR들과 섞지 않으려고 맨 뒤에 둔다.
- **같이 올려도 되는 것**: H1·I1·S1은 동시에 열고 리뷰를 병렬로 받을 수 있다. 머지만 순서대로 한다.
- **작업 트리 정리**: 지금 작업 트리에는 이 작업과 무관한 파일(`.agents/skills/codex/`, `.codex/`, `badugi/`, `tracks/ai/docs/evaluation-design.md`)이 있다. 어느 PR에도 넣지 않는다.
- **이번 계획 문서들**: `tracks/security/docs/plans/`의 계획 4개는 S1 또는 별도 `docs/security` PR로 올린다.

## 4. 각 PR에서 지킬 것

- 커밋·브랜치·PR 형식은 `docs/conventions/`를 따른다. PR 본문에 서비스 이름 `omoki`를 적는다.
- 검사(`/check`)·리뷰(`/gpt-review`)·독립 검증(`/verify`)은 사람이 입력할 때만 한다. 실행하지 않은 검사를 통과로 적지 않는다.
- 운영 이미지·배포 설정, rag 스키마는 이 PR들에 넣지 않는다.
- 머지는 사람이 한다.

## 5. 계약 초안 #78에 남길 의견 (합치기와 별개, 운영 연동 전 필요)

| 항목 | 계약 초안 | 오목이 현재 설계 | 요청 |
|---|---|---|---|
| 문서 상태 | 영문 5종 | 스키마 v8 한글 4종 | 스키마와 맞추기(D1) |
| `readable` 응답 | `{ readable: string[] }` | B0가 문서별 `version`·`content_hash`를 비교해 색인이 낡았으면 중단 | 응답에 문서별 `version`과 색인 본문 해시를 넣어 달라 |
| `readable` 입력 | `user: { id, role, departmentKey }`를 오목이가 보낸다 | 사용자 사실은 Identity에서 받는다 | 오목이가 보낸 역할·부서를 Document가 믿지 않도록, 사용자 ID만 받고 Document가 Identity로 확인하는 방식을 제안 |
| 한 번에 확인할 수 | 최대 50 | 128 | 50으로 맞춘다(오목이 쪽 수정) |
| `citations.snippet` | 본문 일부를 응답에 넣는다 | 출처 칩에 본문을 넣지 않는다(출력 검사 범위 밖 노출 방지) | snippet을 빼거나, 출력 검사를 거친 텍스트만 넣기 |
| 답변 모델 | 자체 서빙 vLLM | DeepSeek API | 운영 결정(ADR) 후 반영 |
| `/internal/v1/report-text` | 오목이가 보고서 문장 생성 | 계획에 없음(8B는 보고서 생성용으로 별도) | 담당·서빙 위치 확인. 강의평 원문이 들어가므로 보안 검토 대상 |
| `index-content` | `text`에 평문, 해시 없음 | 해시가 같으면 재임베딩 생략 | 해시를 넣거나 오목이가 계산(기본안: 오목이 계산) |
| 이벤트 `document.document.changed` | `documentId`·`version`·`change`·`departmentKey`·`kind`·`status`·`approved` | 스키마 분석과 같은 방향 | 그대로 수용 |

## 6. 수용 기준

- main에 `apps/omoki`의 search·indexer·common·standins·tests가 트랙별 PR로 들어가 있다.
- 각 PR은 BOUNDARIES 경로를 넘지 않는다. 한 PR이 넘는다면 그 이유와 승인자가 본문에 있다.
- PR #8·#29는 새 PR 링크와 함께 닫혀 있다.
- 사람이 실행한 `/check` 결과가 각 PR에 있다.
