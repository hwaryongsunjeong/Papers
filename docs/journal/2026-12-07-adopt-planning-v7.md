# 기획서 v7 채택과 문서 정리

- 날짜: 2026-12-07
- 결정자: 팀장(요청), 작성은 Claude
- 관련 이슈: 없음 (티켓 미생성)

## 배경
`Papers_기획서_v7.md`가 종이 동물 우체국 컨셉, 서비스팀·LAB팀 2부서, 직원·팀장·대표 3역할, 미니 LMS와 AI LAB 신설을 정했다. 저장소는 회사·스페이스·다중 관리자 모델과 Steam 리뷰 분석(ABSA)을 전제로 쓰여 있었다.

## 선택지
- 기획서를 기존 문서에 일부만 반영한다.
- 기획서를 기준 문서로 들이고 현행 문서(규칙·SPEC·README·STATUS)를 맞춘다. 과거 기록은 보존한다.

## 결정과 이유
두 번째를 택했다. 기획서를 `docs/product/`에 넣고 루트 `CLAUDE.md`·`AGENTS.md`, `SPEC`, `setting`, `BOUNDARIES`, 루트·트랙 STATUS, 앱 README, 계약 README, 인프라 문서의 해당 부분을 v7 기준으로 고쳤다. 현재 구현과의 차이와 전환 순서는 `docs/product/v7-transition.md`에 모았다. 기획서가 정하지 않은 것(전환 방식, `apps/lms` 담당·스택, 학습 로그·AI LAB 소유 서비스, ABSA 처리)은 임의로 정하지 않고 `[설계 필요]`로 표시했다. ABSA는 삭제하지 않고 보류로 표시했다.

## 결과
- 문서만 바뀌었다. 소스·DB·API·Terraform 변경과 검사 실행은 없다.
- 과거 journal·ADR·lessons·design·research는 기존 규칙(기존 파일은 수정하지 않는다)에 따라 건드리지 않았다.
- `docs/product/**`는 하네스 경로로 분류했지만 `.github/CODEOWNERS`에는 아직 등록하지 않았다(md가 아니라 이번 범위 밖). 팀장이 추가해야 한다.
- 공통 하네스 파일을 고쳤으므로 PR은 `harness` 라벨과 팀장 승인이 필요하다.
