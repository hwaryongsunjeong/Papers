# 오목이 완성까지 남은 6단계

작성: 2026-12-14 · 완성 기준: EKS에 올라가 직원이 웹에서 실제로 쓰는 상태

| # | 단계 | 누가 | 상태 | 끝난 기준 |
|---|---|---|---|---|
| 1 | PR 머지 (#88→#93) | 팀장 머지, 인프라 리뷰 | 리뷰 대기 | 6개 모두 main에 들어감 |
| 2 | 인덱서 마무리 | security(+infra 리뷰) | 진행 중 | [인덱서 v8 계획](2026-12-14-omoki-indexer-v8-plan.md) 5~9단계 완료, 로컬 MySQL·Qdrant로 실제 확인 |
| 3 | Document v8 (`index-content`, `readable`, 이벤트 발행) | fullstack | 시작 전 | main의 Document가 계약 API·이벤트 제공 |
| 4 | 배포 준비 (Dockerfile·CI, ArgoCD, Pod Identity, MySQL `rag` 계정, 비밀값, 4B GPU) | security + infra | 시작 전 | ArgoCD에 오목이 앱이 뜸 |
| 5 | 실제 서비스 연결 (대역 제거, 진짜 Identity·Document로 검증) | security | 3·4 뒤 | 운영 환경에서 권한 누설 평가 통과 |
| 6 | 질문 API·웹 연결 | fullstack | 3 뒤 | 웹 오목이 화면이 실제 API를 씀 |

## 2단계 세부

| 할 일 | 상태 |
|---|---|
| 5단계 나머지: point ID에서 version 빼기, 해시가 같으면 페이로드만 갱신, `IndexSource` 변환 없애기 | 구현 완료, 단위 테스트 통과 (브랜치 `feat/infra/omoki-indexer-payload-update`) |
| 학생 이름 문서(`lms_summary`·`lms_parent`) 제외 | 팀장 결정 대기 |
| 6단계: SQS로 받기 | boto3 ADR 필요 |
| 7·8단계: 실행 명령 정리, 마크다운 청커(800/100) | 대기 |
| 로컬 실제 확인(MySQL 경로) | 완료(2026-12-14). 실패 목록 경로는 미확인. 시드·재색인 문제 2개 수정 |

## 막힌 것

- 팀장: 학생 이름 문서 색인 여부, `common/` 담당, 미배정 경로, boto3·DeepSeek 운영 ADR
- 인프라: MySQL `rag` 계정, Pod Identity 리뷰·적용
- 풀스택: 3단계 일정
