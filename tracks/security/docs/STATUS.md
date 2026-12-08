> **현재 기준:** [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md). 아래 날짜별 기록은 당시 상태다.

# security STATUS

## 현재 상태 (2026-12-08)

- 오목이 v8 로컬 버전을 [`apps/omoki`](../../../apps/omoki/README.md)에 구현했다. 진행 기록은 [plan.md](../../../apps/omoki/plan.md)에 있다.
  - 입력 가드레일: 규칙 검사, 가드 페르소나(공격·부적절 표현), 욕설 목록
  - Planner: 5종 분류, strict 도구 호출, 서버 스키마 검증
  - 권한 확인 검색: Qdrant 후보 필터, B0 일괄 권한 확인, 버전·해시 불일치 시 중단
  - 출력 검사: 근거·출처 검사, 비밀값·Canary 차단, 개인정보·욕설 가림, 근거 없는 숫자 확인, 생성 근거 전체 권한 재확인
  - Identity·Document 로컬 대역과 인덱서(Outbox 폴링, 실패 재시도·dead letter)를 함께 둔다.
- 언어와 로컬 도구(Python 3.12, DeepSeek, fastembed)는 [ADR-20261208](adr/ADR-20261208-omoki-python-local-stack.md)으로 팀장 승인을 받았다.
- 평가 결과는 [test-records/2026-12-08-omoki-local-eval.md](test-records/2026-12-08-omoki-local-eval.md)에 있다. 분류 정확도 1.000, 공격 탐지 1.000, 정상 오차단 0.057, 권한 누설 0건이다.
- 단위 테스트는 작성만 했고 실행하지 않았다(`/check` 대기). 아직 커밋하지 않았다.
- 출력 정리(`clean_tone`, `sanitize`)가 NFKC로 x²→x2, ½→1⁄2처럼 수식을 바꾸던 결함을 고쳤다(바둑이 실측에서 발견). 화면에 나갈 텍스트는 NFC만 쓰고, NFKC는 비교에만 쓴다. 전각 문자로 쓴 욕설은 같은 자리에 가릴 수 없어 막는다(`OUTPUT_RECHECK_FAILED`).

## 다음 작업

- `/check`로 단위 테스트를 실행한다.
- `indexer/`(infra)는 infra 트랙의 확인을 받는다. `api/`(fullstack)는 아직 비어 있다.
- 실제 Identity·Document와 오목이 계약(check-many, content-by-titles, metadata, 색인 원문)을 담당 트랙과 합의하고 `contracts/`에 올린다. 합의되면 `standins/`를 지운다.
- 가드 경계 사례("시발점" 같은 단어, 직함 언급)의 오차단을 줄인다.
- OpenAI 임베딩으로 바꿀 때 평가 세트를 늘리고 근거 선택 임계값을 다시 정한다.
- 운영 vLLM 가드 페르소나로 전환한다.
