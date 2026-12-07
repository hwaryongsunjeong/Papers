# ML 트랙 규칙

> [공통 하네스](../../CLAUDE.md), [SPEC](../../docs/SPEC.md), [BOUNDARIES](../../docs/BOUNDARIES.md)를 적용한다.

## 담당 범위

- 트랙 `ml`. 코드와 문서는 각각 `apps/absa/**`, `tracks/ml/**`에 둔다.
- Steam 리뷰 수집, ABSA API, 분석·집계와 주간 배치, 데이터 준비·라벨 검수, 학습·평가 코드를 맡는다. KFP·KServe 플랫폼과 배포 구성은 인프라 트랙과 연동한다.

## 기획서 v7 영향

- [기획서 v7](../../docs/product/Papers_기획서_v7.md)에는 Steam 리뷰 분석(ABSA)이 없다. 이 트랙의 담당 범위는 폐기가 아니라 **보류**이며, 결정 전에는 새 작업을 시작하지 않는다 `[설계 필요]`.
- v7의 AI LAB(같은 CSV를 A·B·C 모델이 분석해 점수 산출)에서 후보 모델·점수 기준은 미정이다. 이 영역을 ML 트랙이 맡을지는 팀장이 정한다 `[설계 필요]`.

## 협업

- 풀스택과 대시보드·주간 보고서의 입출력 예시를 검증한다. 보고서 쓰기는 Document와 합의한 계약을 사용한다.
- 새 서빙 모델은 학습·평가 결과와 버전을 기록하고 ML 승인 후 인프라와 GitOps에 반영한다.
- 작업 상태는 [STATUS](docs/STATUS.md)에, 결정과 교훈은 트랙의 `docs/adr/`, `docs/lessons/`에 기록한다.
