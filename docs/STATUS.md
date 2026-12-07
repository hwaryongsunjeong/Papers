> **현재 기준:** [기획서 v8](product/Papers_기획서_v8.md), [SPEC](SPEC.md), [v8 전환 현황](product/v8-transition.md). 아래 v7 항목은 당시 작업 기록이다.

# STATUS

> 전체 상태와 다음 작업의 한 줄 요약이다. 상세 기록은 각 트랙 STATUS에 두며, 팀장이 이 파일을 갱신한다. [갱신 규칙](BOUNDARIES.md#4-공유-문서-충돌-방지-설계-필요)

## 현재 상태

- **기획서 v7 채택 (2026-12-07)**: [Papers 기획서 v7](product/Papers_기획서_v7.md)이 기준이다. 종이 동물 우체국 컨셉, 서비스팀·LAB팀 2부서, 직원·팀장·대표 3역할, 미니 LMS와 AI LAB 신설이 핵심이다. 현재 구현(회사·스페이스·다중 관리자 모델)과의 차이와 전환 전 결정 사항은 [v7 전환 현황](product/v7-transition.md)에 모았다. **전환 방식(기존 Identity·Document 수정 또는 대체)과 LMS 담당은 결정 대기**이며 결정 전에는 구현을 시작하지 않는다.
- **구조 정비**: 기존 웹은 `apps/papers_web`으로 변경한다. LMS는 `apps/lms_web`·`apps/lms_api`, RAG는 `apps/omoki`, 모델 비교 실험은 `apps/ailab`으로 구분한다. `apps/absa`와 `tracks/ml`은 삭제하고 팀 문서·정책은 `tracks/ai`에 둔다.
- 로컬 MSA 레이아웃과 하네스 정비. [디렉토리 명세](../setting.md)와 [서비스 경계](SPEC.md)를 갱신했다.
- 앱에는 서비스별 README가 있고 실행 가능한 스캐폴드는 준비 단계다. 공유 스키마 패키지는 유지한다.

| 트랙 | 상태와 다음 작업 | 상세 |
|---|---|---|
| fullstack | 기존 웹·Identity·Document 구현을 v7 모델로 전환할 준비 (전환 방식 결정 대기). 미니 LMS·학습 로그·AI LAB은 신규 | [STATUS](../tracks/fullstack/docs/STATUS.md) |
| infra | 인프라와 RAG 인덱싱 실행 단위 설계. LMS 웹·API 및 AI Lab 배포 단위 검토 | [STATUS](../tracks/infra/docs/STATUS.md) |
| security | RAG 검색·권한 재검증 계약 협의 | [STATUS](../tracks/security/docs/STATUS.md) |
| AI | 바둑이 후보 모델 비교 실험. 평가 데이터·지표·선정 기준 협의는 미정 | [STATUS](../tracks/ai/docs/STATUS.md) |

티켓(GitHub Issues·Projects·라벨)은 쓰지 않는다. 진행 상황의 기준은 트랙 STATUS와 `main`의 PR·커밋 이력이다. 코드 검증(검사·리뷰·독립 검증)은 `/check`, `/gpt-review`, `/verify` 스킬로만 실행한다.
