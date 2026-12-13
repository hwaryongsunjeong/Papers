# 오목이 API 명세 (v1)

- 상태: `[설계 필요]` 초안. 가드레일·전달 데이터 범위는 보안 담당, 모델 구성은 AI·인프라 담당이 정한다.
- 서비스: `apps/omoki` · 검색 인덱스 Qdrant
- 책임: 사내 문서 검색·답변(우측 챗봇 패널), 대시보드 보고서 문장 생성, Document 변경 이벤트로 색인 갱신 `기획`
- 모델: 임베딩은 OpenAI Embeddings API, 답변·문장 생성은 GPU Spot의 자체 서빙 vLLM `기획`
- 기준: [공통 규칙](../common-rules.md), [Document 내부 API](document.md)

## 한눈에 보기

| 방식 | 경로 | 하는 일 |
|---|---|---|
| POST | `/v1/chat/messages` | 질문하고 답변 받기 |
| GET | `/v1/chat/conversations/{id}` | 대화 다시 보기 |
| POST | `/internal/v1/report-text` | 보고서 요약 문장 만들기 (Document) |

사용자 확인은 Identity `/v2/auth/me`. 대표·직원·팀장 모두 쓸 수 있고, 답변 근거는 각자 볼 수 있는 문서로 한정한다. `기획`

## 질문과 답변

### POST /v1/chat/messages

- 보내는 값: `{ conversationId?: string, question: string }` (질문 1~2000자)
- 성공 `200`
  ```ts
  {
    conversationId: string;
    messageId: string;
    answer: string;
    citations: { documentId: string; title: string; snippet: string; departmentKey: string }[];
    blocked: null | { reason: 'input_policy' | 'output_policy'; message: string };
  }
  ```
- 처리 순서
  1. Identity로 질문자 확인
  2. 입력 가드레일 `[설계 필요]`
  3. Qdrant 검색. 인덱스의 `departmentKey`·`approved`로 먼저 걸러 후보를 줄인다
  4. Document `POST /internal/v2/documents/readable`로 후보를 최종 확인
  5. 확인된 문서만 모델 입력과 `citations`에 넣는다
  6. 출력 가드레일 `[설계 필요]`
- 실패: `503 DOCUMENT_UNAVAILABLE`(권한 확인 불가 → 답하지 않음), `503 MODEL_UNAVAILABLE`, `429 RATE_LIMITED`
- 답변을 글자 단위로 흘려보내는(스트리밍) 방식은 `[설계 필요]`.

> **이유**
> - **두 번 거르는 이유:** 인덱스 필터만 쓰면 Document에서 권한이 바뀐 직후 색인이 따라오기 전까지 틈이 생긴다. Document 확인만 쓰면 검색 결과 수백 건을 매번 물어야 한다. 인덱스로 후보를 줄이고 마지막에 Document로 확정하면 둘 다 피한다.
> - **권한 확인이 안 되면 답하지 않는 이유:** 기획서가 "권한 확인 실패 시 공개하지 않는다"고 확정했다. 근거 없이 일반 답변을 만들면 미승인 문서 내용이 섞였는지 보장할 수 없다.
> - **가드레일 차단을 오류가 아닌 `blocked`로 주는 이유:** 차단은 정상 동작이다. 화면이 "이 질문에는 답할 수 없어요" 같은 안내를 말풍선으로 보여 줄 수 있게 성공 응답 안에 담는다.

### GET /v1/chat/conversations/{id}

- 성공 `200`: `{ id, messages: { id, role: 'user' | 'assistant', text, citations, createdAt }[] }`
- 본인 대화만 볼 수 있다. 보관 기간은 `[설계 필요]`(보안).

## 보고서 문장 생성 (내부)

### POST /internal/v1/report-text

- 누가: Document (정형 보고서 미리보기 만들 때)
- 보내는 값
  ```ts
  {
    kind: 'lms_course' | 'lms_summary' | 'lms_parent' | 'lab_report';
    facts: object;            // 이미 계산한 숫자와 신호(보고서 스냅샷의 일부)
    reviews?: { rating: number; text: string }[];   // lms_course만, 최대 50개
  }
  ```
- 성공 `200`: `{ sections: { key: string; text: string }[], model: string }`
- 시간 제한 20초. 넘으면 Document가 템플릿 문장으로 대신한다. `제안`

> **이유**
> - 팀 결정으로 대시보드 보고서 문장 생성은 오목이가 맡는다. 숫자 계산은 Document가 끝낸 상태로 넘기고, 오목이는 문장만 만든다. 모델이 숫자를 계산하면 틀릴 수 있어서다.
> - 강의평 원문은 학습자가 쓴 글이라 외부로 나가면 안 되는 데이터일 수 있다. 문장 생성은 자체 서빙 vLLM에서 하므로 외부 API로 보내지 않는다. 그래도 넘기는 범위는 보안 담당 검토 대상이다. `[설계 필요]`
> - 시간 제한을 두는 이유는 Document 명세의 "오목이 실패 때 템플릿 문장" 규칙과 같다.

## 이 서비스가 받는 이벤트

| 이벤트 | 처리 |
|---|---|
| `document.document.changed` | Document `index-content`로 최신 본문을 받아 임베딩하고 Qdrant를 갱신. `deleted`면 인덱스에서 지운다 |

- 이미 더 높은 `version`을 색인했으면 건너뛴다.

### 다시 색인하기

- Qdrant를 새로 만들었거나 DLQ에 이벤트가 쌓였을 때 쓴다.
- Document `GET /internal/v2/documents`로 전체 목록(ID·버전·삭제 여부)을 받는다. 인덱스와 버전이 다른 문서만 `index-content`로 다시 받아 색인하고, 삭제된 문서는 인덱스에서 지운다.
- 언제 누가 실행할지(수동 명령, 배포 직후 자동 등)는 `[설계 필요]`(AI·인프라).

> **이유:** 이벤트는 "바뀌었다"는 알림이라, 놓친 알림은 이벤트로 되찾을 수 없다. 원본(Document)과 버전을 비교하는 경로가 있어야 인덱스가 원본과 어긋났을 때 복구할 수 있다.

> **이유:** 같은 문서의 변경 이벤트가 순서가 바뀌어 와도, 버전을 비교하면 오래된 본문으로 덮어쓰지 않는다(공통 규칙 10장).
