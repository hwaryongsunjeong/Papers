# 오목이 API 명세 (v1)

- 상태: `[설계 필요]` 초안. 2026-12-14에 오목이 패널 화면(부서마다 대화 하나를 이어 씀)을 기준으로 고쳤다. [DB 스키마 초안](../../docs/product/db-schema-v8.md) `rag`는 참고만 했다. 가드레일·전달 데이터 범위는 보안 담당, 모델 구성은 AI·인프라 담당이 정한다.
- 서비스: `apps/omoki` · 스키마 `rag` · 검색 인덱스 Qdrant
- 책임: 사내 문서 검색·답변(우측 챗봇 패널), 대화 이력과 답변 근거 저장, Document 변경 이벤트로 색인 갱신 `확정`
- 모델: 임베딩은 OpenAI Embeddings API, 답변은 GPU Spot 자체 서빙 vLLM. 오목이 모델의 추가 페르소나를 LLM 가드레일로 쓴다. `확정`
- 기준: [공통 규칙](../common-rules.md), [Document 내부 API](document.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 | 화면 |
|---|---|---|---|
| POST | `/v1/chat/messages` | 질문하고 답변 받기 | 오목이 패널 입력 |
| GET | `/v1/chat/sessions` | 내 대화 목록(부서별 최근 순) | 패널을 열 때 이어 쓸 대화 찾기 |
| GET | `/v1/chat/sessions/{sessionId}` | 대화 다시 보기 | 패널을 열 때 이전 말풍선 |

사용자 확인은 Identity `/v2/auth/me`. 대표·직원·팀장 모두 쓸 수 있고, 답변 근거는 각자 볼 수 있는 문서로 한정한다. `확정`

> 이전 초안의 `POST /internal/v1/report-text`(보고서 문장 생성)는 지웠다. `lms_course` 보고서 문장은 Document가 LLM 게이트웨이의 `papers-report-generator`로 만든다(SPEC `[확정]`).

## 질문과 답변

### POST /v1/chat/messages

- 보내는 값: `{ sessionId?: string, departmentKey: 'service' | 'lab' | null, question: string }` (질문 1~2000자). `sessionId`가 없으면 새 대화를 만든다. `departmentKey`는 질문을 연 화면의 부서(대표 홈은 `null`)
- 성공 `200`
  ```ts
  {
    sessionId: string;
    message: {
      messageId: string; seq: number;
      answer: string;
      guardrailResult: 'passed' | 'blocked';
      blocked: null | { reason: 'input_policy' | 'output_policy'; message: string };
      citations: { documentId: string; documentVersion: number; title: string; snippet: string; departmentKey: string }[];
      createdAt: string;
    };
  }
  ```
- 처리 순서
  1. Identity로 질문자 확인
  2. 입력 가드레일 `[설계 필요]`(보안)
  3. Qdrant 검색. 인덱스에 함께 저장한 부서·상태 값으로 먼저 걸러 후보를 줄인다
  4. Document `POST /internal/v2/documents/readable`로 후보를 최종 확인
  5. 확인된 문서만 모델 입력과 `citations`에 넣는다
  6. 출력 가드레일 `[설계 필요]`(보안)
  7. 질문·답변과 근거(문서 ID·버전·순서)를 저장한다. 차단된 답변은 근거를 저장하지 않는다
- 실패: `503 DOCUMENT_UNAVAILABLE`(권한 확인 불가 → 답하지 않음), `503 MODEL_UNAVAILABLE`, `429 RATE_LIMITED`
- 답변을 글자 단위로 흘려보내는 방식(스트리밍)은 `[설계 필요]`.

> **이유**
> - **두 번 거르는 이유:** 인덱스 필터만 쓰면 Document에서 권한이 바뀐 직후 색인이 따라오기 전까지 틈이 생긴다. Document 확인만 쓰면 검색 결과 수백 건을 매번 물어야 한다. 인덱스로 후보를 줄이고 마지막에 Document로 확정하면 둘 다 피한다.
> - **권한 확인이 안 되면 답하지 않는다:** 기획서가 "권한 확인 실패 시 공개하지 않는다"고 확정했다.
> - **가드레일 차단을 오류가 아닌 `blocked`로 주는 이유:** 차단은 정상 동작이다. 화면이 "이 질문에는 답할 수 없어요"를 말풍선으로 보여 줄 수 있게 성공 응답 안에 담는다. 결과는 메시지마다 `guardrailResult`로 남긴다.
> - **근거에 문서 버전을 남기는 이유:** 답변 뒤에 문서가 바뀌면 "그때 어느 내용을 근거로 했는지"를 알 수 있어야 한다.

### GET /v1/chat/sessions — 내 대화 목록

- 쿼리: `departmentKey`(`service`·`lab`·`none`=대표 홈), `cursor`, `limit`
- 성공 `200`: `{ items: { sessionId, title: string | null, departmentKey, lastMessageAt, createdAt }[], nextCursor }` (최근 대화 먼저)
- 본인 대화만 준다. 제목은 첫 질문 앞부분으로 서버가 정한다. `제안`
- 지금 화면은 부서마다 대화 하나를 이어 쓴다. 패널을 열면 그 부서의 첫 항목을 열고, 질문할 때 그 `sessionId`를 보낸다. 대화 목록을 보여 주는 화면은 아직 없다. `기존`

### GET /v1/chat/sessions/{sessionId} — 대화 다시 보기

- 성공 `200`: `{ sessionId, title, messages: { messageId, seq, role: 'user' | 'assistant', text, guardrailResult, citations, createdAt }[] }`
- 근거는 열 때 Document `readable`로 다시 확인한다. 지금 볼 수 없는 문서는 `citations`에서 빼고 `hiddenCitations: number`로 개수만 알린다. `제안`
- 본인 대화가 아니면 `404 SESSION_NOT_FOUND`.

> **이유:** 대화를 저장한 뒤 문서 권한이 바뀔 수 있다(반려·삭제, 부서 이동). 저장된 근거를 그대로 보여 주면 이제 볼 수 없는 문서의 제목이 노출된다.

- 대화 지우기 API는 두지 않는다. 화면에 지우기가 없다. 보관 기간과 삭제 정책은 `[설계 필요]`(보안).

## 이 서비스가 받는 이벤트

| 이벤트 | 처리 |
|---|---|
| `document.document.changed` | 문서마다 마지막으로 받은 `version` 이하면 무시. 아니면 Document `index-content`로 최신 본문을 받아 임베딩하고 Qdrant를 갱신한다. `deleted`면 인덱스에서 지우고 색인 상태를 `removed`로 둔다 |

- Inbox 소비자 이름은 `Omoki_Service`. `확정`(인프라 아키텍처: Inbox로 중복 제거)

### 다시 색인하기

- Qdrant를 새로 만들었거나 DLQ에 이벤트가 쌓였을 때 쓴다.
- Document `GET /internal/v2/documents`로 전체 목록(ID·버전·삭제 여부)을 받는다. 일반적인 누락 복구에서는 색인 상태와 버전이 다른 문서를 다시 받는다. **Qdrant를 새로 만들었거나 이전 시점으로 복원했다면**, 별도 DB의 색인 버전만 믿고 건너뛰지 않는다. Qdrant에 해당 문서·버전이 실제 존재하는지 확인하거나 전체 재색인해 복구한다. 삭제된 문서는 인덱스에서 지운다. 복구 방식의 구현은 `제안`.
- 언제 누가 실행할지(수동 명령, 복구 직후 자동 등)는 `[설계 필요]`(AI·인프라). 인프라 복구 설계가 "Qdrant 복원 지점 이후의 변경을 Document 원본으로 재처리"를 요구한다.

> **이유:** 이벤트는 "바뀌었다"는 알림이라 놓친 알림은 이벤트로 되찾을 수 없다. 원본과 버전을 비교하는 경로가 있어야 인덱스가 어긋났을 때 복구할 수 있다.
