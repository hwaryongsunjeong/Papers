# AI Lab API 명세 (v1)

- 상태: `[설계 필요]` 초안. 2026-12-14에 AI LAB 화면(모델 A·B·C 선택, CSV 첨부, 가드레일·전송 횟수 PR #82, 결과 대시보드, 보고서 작성)을 기준으로 다시 썼다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `ailab`은 참고만 했다. 평가 지표·CSV 형식은 AI 담당이 정한다.
- 서비스: `apps/ailab` · 스키마 `ailab`
- 책임: 바둑이 후보 모델 비교 실행(사용자별 최근 1건), 슬롯별 실행 기록·LLM 응답·지표, 보고서 요청 `확정`
- 부르는 쪽: papers_web AI LAB 화면(LAB팀)
- 기준: [공통 규칙](../common-rules.md), [이벤트 명세](events.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 | 화면 |
|---|---|---|---|
| GET | `/v1/models` | 고를 수 있는 후보 모델 | MODEL A·B·C 선택 |
| GET | `/v1/datasets` | 준비된 프롬프트 CSV 목록 | 파일 선택 `[설계 필요]` |
| POST | `/v1/datasets` | 프롬프트 CSV 업로드 | 평가 질문 파일 첨부 |
| POST | `/v1/runs` | 실행 만들고 시작(이전 실행은 지움) | 비교하기 |
| GET | `/v1/runs/current` | 내 최근 실행 | 화면 진입, 진행 표시 |
| GET | `/v1/runs/{run_id}/results` | 슬롯별 지표 | 모델 카드, 결과 대시보드 |
| GET | `/v1/runs/{run_id}/slots/{slot}/responses` | 슬롯의 LLM 응답 상세 | 자세히 보기 |
| POST | `/v1/runs/{run_id}/reports` | 보고서 작성 요청 | 보고서 작성하기 |
| GET | `/v1/runs/{run_id}/reports` | 이 실행의 보고서 요청 목록 | 보고서 버튼 상태 |
| POST | `/v1/runs/{run_id}/reports/{request_id}/retry` | 실패한 보고서 다시 만들기 | 보고서 "다시 시도" |

권한: LAB팀 직원·팀장만. 그 밖에는 `403 FORBIDDEN`. 사용자 확인은 Identity `/v2/auth/me`. `기획`

- 실행·응답·보고서 요청은 본인 소유 실행에만 접근한다. 다른 사용자의 `run_id`는 `404 RUN_NOT_FOUND`로 처리한다. 업로드 CSV도 본인 소유만 사용할 수 있고, 준비된 CSV는 허용된 공용 목록에서 고른다. `확정`

> **이유:** 기획서가 "AI LAB은 LAB팀 것, 관리자는 쓰지 않는다(기본값)"로 정했다.

## 데이터 모양

```ts
type Slot = 0 | 1 | 2;                 // A·B·C
type RunStatus = 'running' | 'done' | 'failed';   // 만들면 바로 시작한다
type SlotStatus = 'waiting' | 'running' | 'interrupted' | 'done' | 'failed';

type Run = {
  run_id: string;
  dataset: { dataset_id: string; file_name: string; source: 'prepared' | 'uploaded'; prompt_count: number };
  guardrail: boolean;
  requests_per_second: number;           // 1~100, 세 모델 공통
  context_mode: 'keep' | 'none';        // 맥락 유지·비유지, 세 모델 공통
  simulation: boolean;                 // 모의 평가
  status: RunStatus;
  slots: {
    slot: Slot;
    model: { candidate_model_id: string; display_name: string };
    status: SlotStatus;
    progress: { done: number; total: number };
    started_at: string | null; finished_at: string | null;
    error: { code: string; message: string } | null;
  }[];
  started_at: string | null; finished_at: string | null;
  created_by: { id: string; name: string };
};

type Metric = {
  name: string; group: 'core' | 'detail';
  value: number; unit: string;         // '%', '%p', '초' 등
  direction: 'higher_better' | 'lower_better' | null;   // core는 필수
};
```

- 같은 모델을 두 슬롯에 넣을 수 있다. `기존`(화면이 막지 않는다)
- 슬롯마다 실제로 쓴 모델 ID·revision·런타임 이미지·추론 옵션과 모델 로딩·워밍업 시간을 기록한다. 화면에는 결과 API로 보여 준다. `확정`

> **이유**
> - 초당 요청 수와 맥락 옵션을 실행 하나에 두는 것은 기획서가 "각 모델에 동일한 옵션을 적용한다"고 확정했기 때문이다. 같은 조건이어야 비교가 된다.
> - `interrupted`는 GPU Spot 중단 상태다. 저장된 응답 위치부터 이어서 실행한다(인프라 아키텍처 `[확정]`). 화면은 "중단됨 · 이어서 실행 중"으로 보여 준다.

## 모델과 데이터셋

### GET /v1/models

- 성공 `200`: `{ items: { candidate_model_id, display_name, available: boolean }[] }` (`is_active` 모델만)

### GET /v1/datasets

- 성공 `200`: `{ items: { dataset_id, file_name, source, prompt_count, created_at }[] }` (준비된 CSV + 내가 올린 CSV)

### POST /v1/datasets — 업로드

- `multipart/form-data`: `file`(`.csv`, 0바이트 초과)
- 성공 `201`: `{ dataset_id, file_name, source: 'uploaded', prompt_count, created_at }`
- 실패: `400 INVALID_CSV`(형식 오류, `field_errors`에 줄 번호), `413 FILE_TOO_LARGE`
- CSV 열 구성·대화 구분 방법·최대 크기는 `[설계 필요]`(AI 담당).

## 실행

### POST /v1/runs — 만들고 시작

- 헤더: `Idempotency-Key`
- 보내는 값
  ```ts
  {
    dataset_id: string;
    slots: [string, string, string];   // 슬롯 A·B·C의 candidate_model_id
    guardrail: boolean;
    requests_per_second: number;         // 1~100 정수
    context_mode: 'keep' | 'none';
  }
  ```
- 성공 `201`: `Run`(`status: 'running'`). 모델 A → B → C 순서로 하나씩 평가한다. `확정`
- **같은 트랜잭션에서 그 사용자의 이전 실행·슬롯·로딩 기록·응답·지표·보고서 요청을 지운다.** 이미 만든 `lab_report` 문서는 Document에 남는다. `확정`
- 실패
  - `409 RUN_IN_PROGRESS` — 내 이전 실행이 아직 `running`
  - `409 REPORT_IN_PROGRESS` — 이전 실행의 보고서 요청 중 Document에서 `pending`·`processing`·`failed`인 것이 있음. 완료되거나 취소된 뒤에 시작할 수 있다. `확정`(2026-12-15 사용자 결정)
  - `503 DOCUMENT_UNAVAILABLE` — 보고서 상태를 확인하지 못함. 확인이 안 되면 새 실행을 허락하지 않는다
- 보고서 상태 확인은 Document `POST /internal/v2/lab-reports/status`로 한다. 같은 사용자의 실행 시작·보고서 요청은 사용자별 잠금으로 한 줄로 처리한다.
  - `400 INVALID_INPUT` — 초당 요청 수 범위 밖, 모델이 비활성
- `simulation`은 서버가 정한다. GPU 평가 경로가 열리기 전까지 `true`. `확정`

> **이유**
> - 실행 기록은 사용자별 최근 1건만 남긴다(인프라 아키텍처 `[확정]`). 새로 시작할 때 지우면 따로 정리 작업 없이 "최근 1건"이 지켜진다.
> - 초당 요청 수 범위 1~100은 화면 슬라이더(PR #82)와 같다. `기존`
> - 실행 중에는 조건을 바꾸는 API를 두지 않는다. 기획서의 "실행 중에는 실행 조건을 변경하지 못한다"를 구조로 지킨다. 이전 초안의 다시하기·중단 API는 DB·화면에 없어 지웠다.

### GET /v1/runs/current — 내 최근 실행

- 성공 `200`: `Run`. 실행이 없으면 `404 RUN_NOT_FOUND`.
- 화면은 실행 중일 때 2초 간격으로 다시 조회한다. `확정`

> **이유:** 실시간 푸시는 Ingress·CloudFront 설정이 더 필요하다. 실험은 분 단위로 진행되어 2초 조회로 충분하다.

### GET /v1/runs/{run_id}/results — 슬롯별 지표

- 성공 `200`
  ```ts
  { run_id: string;
    slots: { slot: Slot; status: SlotStatus;
             executed: { model_id: string; model_revision: string; runtime_image_digest: string } | null;
             loading: { model_loading_sec: number; warmup_sec: number } | null;   // 마지막 로딩
             metrics: Metric[] }[] }
  ```
- 지표 이름·개수·계산법은 `[설계 필요]`(AI 담당). 지금 화면의 지표는 미리보기다.

> **이유:** 기획서가 "점수를 0~100 단일 지표로 확정하지 않는다"고 했다. 지표를 이름·값·단위·방향 목록으로 두면 AI 담당이 지표를 정해도 API 모양을 바꾸지 않는다. `direction`은 화면이 "어느 쪽이 좋은지"(초·%p는 낮을수록 좋음)를 표시하는 데 쓴다.

### GET /v1/runs/{run_id}/slots/{slot}/responses — 응답 상세

- 쿼리: `guardrail_result`(`passed`·`blocked`), `has_error`, `cursor`, `limit`
- 성공 `200`: `{ items: { prompt_no, conversation_id, turn_no, prompt, response, response_ms, input_tokens, output_tokens, guardrail_result: 'passed' | 'blocked' | null, error_code: string | null, score: number | null }[], next_cursor }` (`score`는 정의된 점수가 없으면 `null`, 의미·범위는 AI 담당)

## 보고서

### POST /v1/runs/{run_id}/reports — 보고서 작성 요청

- 보내는 값: `{ scope: ReportScope }`
  ```ts
  type ReportScope = 'all' | '0' | '1' | '2';   // 'all' = 세 모델 비교, '0'·'1'·'2' = 모델 A·B·C 하나만 평가 (화면 코드 값 그대로)
  ```
- 성공 `202`: `{ request_id, scope, created_at }`. 같은 범위로 이미 요청했으면 그 요청을 `200`으로 돌려준다.
- 같은 트랜잭션에서 `report_request`와 Outbox `ailab.report.requested`(보고서 데이터 포함)를 기록한다. `확정`
- 실패: `409 RUN_NOT_FINISHED`(최근 완료된 실행이 아님), `404 RUN_NOT_FOUND`
- 화면은 `request_id`로 Document에서 문서가 생겼는지 확인한다([Document 명세](document.md) "AI Lab 보고서 생성 확인"). AI Lab은 만들어진 문서 ID를 저장하지 않는다. `확정`

> **이유**
> - 보고서는 최근 완료된 실행으로만, 범위별 1건씩 최대 4건 만든다(인프라 아키텍처 `[확정]`). 같은 범위를 다시 누르면 새로 만들지 않고 처음 요청을 돌려준다.
> - 보고서 데이터는 이벤트로 Document에 간다. AI Lab은 문서를 만들지 않는다.

### GET /v1/runs/{run_id}/reports

- 성공 `200`: `{ items: { request_id, scope, created_at }[] }`
- 생성 상태는 AI Lab이 갖지 않는다. 화면은 요청마다 Document `GET /v2/lab-reports/{request_id}`로 본다.

### POST /v1/runs/{run_id}/reports/{request_id}/retry — 다시 만들기

- 요청자 본인만. Document 상태가 `failed`일 때만. 성공 `202`: `{ request_id }`
- 같은 `request_id`로 `ailab.report.requested`를 다시 보낸다(보고서 데이터는 실행 원본으로 다시 만든다). 이전 실행이 이미 지워졌으면 `409 RUN_NOT_FOUND`
- 실패: `409 REPORT_NOT_FAILED`(완료·처리 중·취소) `확정`(2026-12-15 사용자 결정)

## 내부 API

AI Lab이 내주는 내부 API는 없다. 이전 초안의 `GET /internal/v1/experiments/{id}/report-data`는 이벤트로 바꾸면서 지웠다.

AI Lab이 부르는 내부 API: Document `POST /internal/v2/lab-reports/status`(새 실행 전 보고서 생성 상태 확인, 시간 제한 5초).

## 이 서비스가 내보내는 이벤트

| 이벤트 | 언제 |
|---|---|
| `ailab.report.requested` | 보고서 작성 요청 |

## 정할 것

1. **준비된 CSV 고르기 화면.** 기획서는 "준비한 CSV 선택 또는 업로드"인데 지금 화면은 업로드만 있다. (풀스택·AI)
2. **맥락 유지 옵션 화면.** API에는 있지만 화면에 아직 없다. 기본값 `none`. (풀스택·AI)
