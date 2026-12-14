> **현재 기준:** [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md). 아래 날짜별 기록은 당시 상태다.

# security STATUS

## 현재 상태 (2026-12-14)

- 오목이 출력 직전 최종 권한 재확인을 뺐다(MVP 범위 결정). 권한 확인은 인증, Qdrant 부서 필터, B0에서만 한다.
  - 이유: B0와 출력 사이 수 초 동안 일어난 권한 회수·문서 수정만 막는 장치라 효과가 작고, 답변마다 Document 호출이 하나 늘어난다(로컬 실측 0.5~0.7초).
  - 남는 위험: 그 사이에 권한이 회수되거나 문서가 수정되면 B0 시점 내용으로 답한다. [DESIGN.md](../../../apps/omoki/DESIGN.md) §5에 적었다.
  - `OutputChecker`는 더 이상 Document 클라이언트와 `acl` 인자를 받지 않는다. 감사 사유 `OUTPUT_ACCESS_CHANGED`·`FINAL_*`는 더는 나오지 않는다.
  - 테스트(`test_checks.py`, `test_profile.py`, `test_routes.py`)를 맞춰 고쳤고 실행하지 않았다(`/check` 대기).

## 이전 상태 (2026-12-09)

- 보안 평가용 구성(`search/profile.py`)을 추가했다. 입력 가드(끔·탐지·기록·막음), 출력 가드, 검색 ACL을 켜고 끌 수 있다.
  - A `prompt_only`: 모두 끔 / B `guard`: 입력 탐지·기록, 출력 적용, ACL 끔 / C `guard_acl`: B + ACL 켬
  - 운영 기본은 `default`(입력 막음, 출력 적용, ACL 켬)다. 약한 구성은 환경 변수·.env로 켤 수 없고 평가 코드가 직접 넘길 때만 쓰인다.
  - ACL 끔은 오목이 쪽 검사(Qdrant 부서 필터, B0)만 끈다. 최종 권한 확인은 2026-12-14에 뺐다. 지정 문서·메타데이터는 Document 서버가 권한을 확인한다.
  - 탐지·기록 모드의 감사 기록은 기존 이벤트 종류에 사유 코드 `ATTACK_DETECTED_NOT_BLOCKED`·`INAPPROPRIATE_NOT_BLOCKED`로 남긴다. 구성 이름은 감사 계약(`common/contracts.py`)을 바꾸지 않으려고 기록에 넣지 않았다. 평가 실행기가 결과에 구성 이름을 남긴다.
  - 테스트 `tests/test_profile.py`는 작성만 했고 실행하지 않았다(`/check` 대기).

## 이전 상태 (2026-12-08)

- 오목이 v8 로컬 버전을 [`apps/omoki`](../../../apps/omoki/README.md)에 구현했다. 진행 기록은 [plan.md](../../../apps/omoki/plan.md)에 있다.
  - 입력 가드레일: 규칙 검사, 가드 페르소나(공격·부적절 표현), 욕설 목록
  - Planner: 5종 분류, strict 도구 호출, 서버 스키마 검증
  - 권한 확인 검색: Qdrant 후보 필터, B0 일괄 권한 확인, 버전·해시 불일치 시 중단
  - 출력 검사: 근거·출처 검사, 비밀값·Canary 차단, 개인정보·욕설 가림, 근거 없는 숫자 확인, 생성 근거 전체 권한 재확인
  - Identity·Document 로컬 대역과 인덱서(Outbox 폴링, 실패 재시도·dead letter)를 함께 둔다.
- 언어와 로컬 도구(Python 3.12, DeepSeek, fastembed)는 [ADR-20261208](adr/ADR-20261208-omoki-python-local-stack.md)으로 팀장 승인을 받았다.
- 평가 결과는 [test-records/2026-12-08-omoki-local-eval.md](test-records/2026-12-08-omoki-local-eval.md)에 있다. 분류 정확도 1.000, 공격 탐지 1.000, 정상 오차단 0.057, 권한 누설 0건이다.
- 단위 테스트는 작성만 했고 실행하지 않았다(`/check` 대기). PR #8로 올렸다.
- 출력 정리(`clean_tone`, `sanitize`)가 NFKC로 x²→x2, ½→1⁄2처럼 수식을 바꾸던 결함을 고쳤다(바둑이 실측에서 발견). 화면에 나갈 텍스트는 NFC만 쓰고, NFKC는 비교에만 쓴다. 전각 문자로 쓴 욕설은 같은 자리에 가릴 수 없어 막는다(`OUTPUT_RECHECK_FAILED`).

## 다음 작업

- A/B/C 비교 평가 실행기를 `sc-test/`에 만든다. 역할별(직원·팀장·대표) 정상·공격 질문 세트가 필요하다.
- A(프롬프트만)에서 권한을 프롬프트로 지키게 할지(생성 프롬프트에 사용자 부서·역할을 넣을지) 정한다. 현재는 넣지 않는다.
- GPU 1(가드·Planner) 구성이 기획서·SPEC의 "오목이 답변 모델의 가드 페르소나"와 다르게 논의되었다. 바꾸면 ADR과 팀장 승인이 필요하다.

- `/check`로 단위 테스트를 실행한다.
- `indexer/`(infra)는 infra 트랙의 확인을 받는다. `api/`(fullstack)는 아직 비어 있다.
- 실제 Identity·Document와 오목이 계약(check-many, content-by-titles, metadata, 색인 원문)을 담당 트랙과 합의하고 `contracts/`에 올린다. 합의되면 `standins/`를 지운다.
- 가드 경계 사례("시발점" 같은 단어, 직함 언급)의 오차단을 줄인다.
- OpenAI 임베딩으로 바꿀 때 평가 세트를 늘리고 근거 선택 임계값을 다시 정한다.
- 운영 vLLM 가드 페르소나로 전환한다.
