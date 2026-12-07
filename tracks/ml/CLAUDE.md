# ML 트랙 규칙

> [공통 하네스](../../CLAUDE.md), [SPEC](../../docs/SPEC.md), [BOUNDARIES](../../docs/BOUNDARIES.md)를 적용한다.

## 담당 범위

- 메인 라벨 `ml`, 서브 라벨 `sub:ml`. 코드와 문서는 각각 `apps/absa/**`, `tracks/ml/**`에 둔다.
- Steam 리뷰 수집, ABSA API, 분석·집계와 주간 배치, 데이터 준비·라벨 검수, 학습·평가 코드를 맡는다. KFP·KServe 플랫폼과 배포 구성은 인프라 트랙과 연동한다.

## 협업

- 풀스택과 대시보드·주간 보고서의 입출력 예시를 검증한다. 보고서 쓰기는 Document와 합의한 계약을 사용한다.
- 새 서빙 모델은 학습·평가 결과와 버전을 기록하고 ML 승인 후 인프라와 GitOps에 반영한다.
- 작업 상태는 [STATUS](docs/STATUS.md)에, 결정과 교훈은 트랙의 `docs/adr/`, `docs/lessons/`에 기록한다.
