# 오목이 인덱서: 인프라 확인 요청

오목이 인덱서(`apps/omoki/indexer/`)를 main의 DB 스키마(`rag`)와 계약(`document.document.changed`)에 맞추려고 한다. 바꾸기 전에 아래를 확인받고 싶다. 제안에 동의하면 ✅, 다르면 한 줄로 적어 주면 된다.

답변: 2026-12-14 인프라 담당.

| # | 질문 | 제안 | 답 | 결정 |
|---|---|---|---|---|
| 1 | 이벤트를 SQS로 받아도 되나? | `papers-omoki-document-events`를 롱폴링으로 받는다. boto3 추가(ADR 필요) | ✅ 롱폴링 | 롱폴링으로 간다. boto3 ADR은 security가 쓴다 |
| 2 | 재시도를 SQS에 맡겨도 되나? | 자체 재시도·실패 테이블을 지우고 SQS 5회 실패 → DLQ | ✅ DLQ 재처리는 각 서비스가 | 오목이 DLQ 재처리는 오목이가 맡는다(재처리 명령) |
| 3 | Document·Qdrant·OpenAI가 오래 멈추면? | 일시 오류는 소비를 멈추고 기다린다 | 추천대로. 너무 길면 타임아웃 후 500 | 일시 오류는 메시지를 지우지 않고 소비를 멈춘 채 백오프한다. 호출마다 타임아웃을 둔다 |
| 4 | 임베딩 모델을 바꿀 때는? | 검색을 멈추고 전체 재색인 | 바뀔 일 없음(항상 API) | 스키마 변경 없이 `index_state` 그대로 쓴다. 컬렉션 구분 없음 |
| 5 | 처리 순서 | inbox → 원문 조회 → Qdrant → DB 커밋 → SQS 삭제 | ✅ | 그대로 |
| 6 | rag 테이블과 DB 계정 | `migrate` 명령으로 테이블, 계정은 인프라 | 테이블은 알아서, 계정은 대기 | 테이블은 오목이 `migrate`로 만든다. **DB 계정 대기** |
| 7 | 상태만 바뀐 문서 | 해시가 같으면 페이로드만 고친다 | ✅ | 그대로 |
| 8 | 청크 크기 | OpenAI에 맞춰 800/100 | OpenAI 기준 또는 마크다운 청커, 취향껏 | 보안 쪽에서 정한다(아래) |
| 9 | 학생 이름이 든 문서 | 전송 범위 결정 전까지 색인 안 함 | 미정("진짜 어떻게 하지?") | 보안 제안(아래)을 팀장 결정으로 올린다. 그때까지 색인 안 함 |
| 10 | Pod 권한·비밀값 | Pod Identity, ExternalSecret | 없으면 직접 만들기. 비밀값은 Secrets Manager, 권한은 없을 것 | **오목이 Pod Identity는 없다.** 만드는 위치는 아래 |
| 11 | 재색인 | 수동 명령 | ✅ 수동 | 그대로 |

## 답을 받은 뒤 정리

### 8. 청크 (security 결정)
- 마크다운 제목(`#`)을 기준으로 먼저 나누고, 긴 구획은 800자·겹침 100자로 다시 나눈다.
- 새 라이브러리는 쓰지 않는다. 지금 `common/chunking.py`를 고친다.

### 9. 학생 이름이 든 문서 (팀장 결정 요청)
- **선택지**
  - ① 색인하지 않는다: 이 두 종류는 오목이에서 검색되지 않는다.
  - ② 이름을 가린 뒤 색인한다: 학습자 이름을 `학습자1`처럼 바꾼다. 점수·진도는 그대로 둔다.
  - ③ 그대로 색인한다: OpenAI·DeepSeek로 이름과 성적이 나간다.
- **보안 제안**: 첫 배포는 ①이고, 필요해지면 ②로 간다.

### 10. Pod Identity 만드는 위치 (인프라 확인 필요)
main의 document를 보면 Pod Identity는 세 곳에 나뉘어 있다. ArgoCD만으로는 만들 수 없다.

| 무엇 | 위치 | 비고 |
|---|---|---|
| IAM 역할 + 역할 ARN SSM 파라미터 | `infra/terraform/foundation/` (document는 `document-workloads.tf`) | document는 `/papers/workloads/document-role-arn` |
| Pod Identity 연결 | `infra/terraform/cluster/workloads.tf` | document·doc-export와 같은 방식 |
| ServiceAccount·ExternalSecret | `infra/argocd/applications/omoki/` | ArgoCD로 배포 |

- Terraform 적용은 담당자 승인이 필요한 경로다. 그래서 security는 PR까지만 만들고 적용은 인프라에 맡긴다.
- Secrets Manager 읽기 권한(OpenAI 키, DB 비밀번호)도 이 IAM 역할에 들어간다.

### 추가 답 (2026-12-14)
- **Pod Identity**: security가 PR을 올리면 인프라가 리뷰한다.
- **계정 구분**
  - 인프라가 "대기"라고 한 것은 MySQL `rag` 스키마 계정이었다.
  - Qdrant 인증은 오목이가 알아서 한다.
  - 지금 main의 Qdrant values에는 API 키 설정이 없다.
  - 할 일: API 키를 Secrets Manager에 두고, ExternalSecret으로 Qdrant와 오목이에 같이 넣는다.
  - 읽기 전용 키는 검색용이다. 쓰기 키는 인덱서만 쓴다.

## 남은 대기
- MySQL `rag` 계정 (인프라)
- 9번 결정 (팀장)
- Pod Identity PR 리뷰·Terraform 적용 (인프라)

로컬에서 하는 인덱서 코드 작업은 위 대기와 관계없이 시작할 수 있다.
