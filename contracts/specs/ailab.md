# AI Lab API 명세 (v1)

- 상태: `[설계 필요]` 초안. 평가 지표·CSV 형식·결과 모양은 AI 담당이 정한다.
- 서비스: `apps/ailab` · 스키마 `ailab`
- 책임: 바둑이 후보 모델 비교 실험의 조건·실행 상태·결과 `기획`
- 부르는 쪽: papers_web의 AI LAB 화면(LAB팀), Document(보고서 생성)
- 기준: [공통 규칙](../common-rules.md), [기획서 v8 AI LAB](../../docs/product/Papers_기획서_v8.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 |
|---|---|---|
| GET | `/v1/prompt-sets` | 준비된·업로드한 프롬프트 CSV 목록 |
| POST | `/v1/prompt-sets` | 프롬프트 CSV 업로드 |
| GET | `/v1/models` | 고를 수 있는 후보 모델 |
| POST | `/v1/experiments` | 실험 만들고 시작 |
| GET | `/v1/experiments` | 실험 목록 |
| GET | `/v1/experiments/{id}` | 실험 상태(모델별 진행) |
| POST | `/v1/experiments/{id}/models/{slot}/retry` | 한 모델 다시하기 |
| POST | `/v1/experiments/{id}/cancel` | 실험 중단 |
| GET | `/v1/experiments/{id}/results` | 모델별 결과 |
| GET | `/internal/v1/experiments/{id}/report-data` | 보고서용 결과 (Document) |

권한: LAB팀 직원·팀장만. 그 밖에는 `403 FORBIDDEN`. 사용자 확인은 Identity `/v2/auth/me`. `기획`

> **이유:** 기획서가 "대시보드·AI LAB은 자기 부서 것만, 대표는 쓰지 않는다(기본값)"로 정했다.

## 데이터 모양

```ts
type PromptSet = {
  id: string; name: string;
  source: 'prepared' | 'uploaded';
  rowCount: number; conversationCount: number | null;  // 대화 구분 열이 있을 때
  uploadedBy: { id; name } | null; createdAt: string;
};

type Slot = 'a' | 'b' | 'c';
type ModelRunStatus = 'waiting' | 'running' | 'done' | 'failed' | 'canceled';

type Experiment = {
  id: string;
  promptSet: { id; name };
  requestsPerSecond: number;              // 초당 N건, 세 모델 공통
  contextMode: 'keep' | 'none';           // 맥락 유지·비유지, 세 모델 공통
  status: 'waiting' | 'running' | 'done' | 'failed' | 'canceled';
  models: {
    slot: Slot; modelName: string; status: ModelRunStatus;
    progress: { done: number; total: number };
    startedAt: string | null; finishedAt: string | null;
    error: { code: string; message: string } | null;
  }[];
  createdBy: { id; name }; createdAt: string;
};
```

> **이유**
> - 초당 요청 수와 맥락 옵션을 모델별이 아니라 실험 하나에 두는 것은 기획서가 "각 모델에 동일한 옵션을 적용한다"고 확정했기 때문이다. 같은 조건이어야 비교가 된다.
> - 모델마다 `progress`를 두는 이유: 화면이 카드별로 대기·실행 중·완료·실패와 진행 정도를 보여 준다(기획).

## 프롬프트 CSV

### GET /v1/prompt-sets

- 성공 `200`: `{ items: PromptSet[] }`

### POST /v1/prompt-sets — 업로드

- `multipart/form-data`: `file`(CSV), `name`
- 성공 `201`: `PromptSet`
- 실패: `400 INVALID_CSV`(형식이 맞지 않음, `fieldErrors`에 줄 번호), `413 FILE_TOO_LARGE`
- CSV 열 구성·대화 구분 방법·최대 크기는 `[설계 필요]`(AI 담당).

> **이유:** 업로드 파일을 실험마다 다시 받지 않고 먼저 저장해 ID로 쓰면, 같은 CSV로 다시 실험하거나 보고서에 "어떤 입력을 썼는지"를 남길 수 있다.

## 모델

### GET /v1/models

- 성공 `200`: `{ items: { name: string; description: string; available: boolean }[] }`
- 목록은 AI Lab의 YAML 설정에서 읽는다. `기획`(YAML 중심)

## 실험

### POST /v1/experiments — 만들고 시작

- 헤더: `Idempotency-Key`
- 보내는 값: `{ promptSetId, models: { slot: Slot; modelName: string }[] (1~3개), requestsPerSecond, contextMode }`
- 성공 `201`: `Experiment`. 모델 A부터 순서대로 평가한다. `기획`
- 실패
  - `409 EXPERIMENT_RUNNING` — 다른 실험이 실행 중
  - `400 INVALID_INPUT` — 같은 모델 중복, 초당 요청 수 범위 밖(범위는 `[설계 필요]`)

> **이유**
> - 기획서가 "같은 GPU를 쓰는 초기 환경에서는 A 전체를 마친 뒤 B, C 순서"로 정했다. 실험 두 개가 동시에 돌면 GPU를 나눠 써서 속도 비교가 무의미해지므로 한 번에 하나만 받는다.
> - 실행 중에는 조건을 바꾸는 API를 두지 않는다. 기획서의 "실행 중에는 실행 조건을 변경하지 못한다"를 구조로 지킨다.

### GET /v1/experiments, GET /v1/experiments/{id}

- 목록: `{ items: Experiment[], nextCursor }` (최신순)
- 상세: `Experiment`. 화면은 실행 중일 때 2초 간격으로 다시 조회한다. `제안`

> **이유:** 실시간 푸시(SSE·WebSocket)는 Ingress·CloudFront 설정이 더 필요하다. 실험은 분 단위로 진행되어 2초 조회로도 충분하다. 필요해지면 같은 모양으로 푸시를 더한다.

### POST /v1/experiments/{id}/models/{slot}/retry — 다시하기

- 조건: 그 모델이 `failed` 또는 `done`이고 실험 전체가 실행 중이 아님
- 성공 `200`: `Experiment`(그 모델만 `waiting`으로)

### POST /v1/experiments/{id}/cancel — 중단

- 성공 `200`: `Experiment`. 실행 중 모델은 `canceled`, 남은 모델도 `canceled`.

### GET /v1/experiments/{id}/results — 결과

- 성공 `200`: `{ experimentId, models: { slot, modelName, metrics: Metric[], details: Metric[] }[] }`
- `Metric = { name: string; value: number; unit: string }`
- 지표 이름·개수·계산법은 `[설계 필요]`(AI 담당). 지금 화면의 6개 지표와 상세 지표는 미리보기용이다.

> **이유:** 기획서가 "점수를 모델이 직접 내거나 0~100 단일 지표라고 확정하지 않는다"고 했다. 지표를 이름·값·단위 목록으로 두면 AI 담당이 지표를 정할 때 API 모양을 바꾸지 않아도 된다.

## 내부 API

### GET /internal/v1/experiments/{id}/report-data — 보고서용 결과

- 누가: Document (보고서 미리보기 만들 때)
- 성공 `200`: `{ experiment: Experiment, results: ..., promptSet: { name, rowCount }, finishedAt }`
- 실패: `409 EXPERIMENT_NOT_FINISHED`, `404 EXPERIMENT_NOT_FOUND`

> **이유:** 기획서가 "AI Lab은 결과를 소유하고, 보고서 생성 요청 시 결과를 Document에 전달한다"고 정했다. 보고서에는 실행 시각·작성자·입력·옵션·모델별 결과가 들어가야 해서, 결과와 조건을 한 번에 준다.

## 이 서비스가 내보내는 이벤트

없음. `제안`

> **이유:** 실험 결과를 기다리는 것은 그 화면을 보고 있는 LAB팀원이고, 보고서는 사용자가 버튼을 눌러 만든다. 다른 서비스가 실험 완료를 알아야 할 일이 아직 없다. 완료 알림이 필요해지면 `ailab.experiment.finished`를 더한다.
