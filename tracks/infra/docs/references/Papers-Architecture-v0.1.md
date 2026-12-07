# Papers 인프라·백엔드 아키텍처

설계 초안 v0.1 · 2026-11-29 · 의사결정 1~32 및 CPU 노드 1대 시작 및 필요 시 확장 방침 반영

## 1. 이 문서의 상태와 적용 범위

이 문서는 대화에서 합의한 결정을 연결한 검토용 설계다. 클라우드 구축·배포·성능 시험은 아직 실행하지 않았다. 확정된 결정, 구체화 제안, 후속 협의 항목을 구분한다. 기획서 v5.2.0의 사업 요구를 참고하되 이후 대화에서 수정한 팀 구성·서비스 경계·NLB·메시징·비밀값 관리 방식이 우선한다.

인프라 및 백엔드 아키텍처 설계는 지금 수행하는 작업이다. 이를 사용자의 향후 구현 담당 목록에 다시 넣지 않는다. Terraform 코드, 서비스 코드, 실제 SQL과 배포 매니페스트는 이 설계를 검토한 뒤 작성한다.

확정 범위는 AWS, EKS, Terraform, Karpenter, Istio Ambient, KServe Standard, vLLM, 독립형 Kubeflow Pipelines(KFP), GitHub Actions·ECR·Argo CD, SNS+SQS+Outbox, RDS MySQL·Qdrant·S3, OTEL·Prometheus·Grafana·Alloy·Loki·Tempo다. Kafka와 SAGA는 초기 도입하지 않는다. Kafka로 전환할 수 있도록 이벤트 계약과 전송 구현을 분리한다.

기존 환경의 우선 리전은 도쿄(`ap-northeast-1`)다. GPU Spot은 도쿄 또는 서울(`ap-northeast-2`)에서 공급과 AZ별 가격을 보고 선택한다. GPU 인스턴스·모델은 §10의 후보를 사용하며 실제 공급·적합성과 쿼터는 미검증이다. ABSA 서빙 런타임, 임베딩 모델·차원, 각 도구 버전, 원본 문서 형식·저장 위치, 정규화 출력 형식, 외부 TLS·ACM, 서비스별 L7 기능·AuthorizationPolicy, SQL 실행 방식, 성능 수치 목표는 미확정이다.

## 2. 팀과 구현 책임

| 담당 | 구현 소유권 | 다른 담당자에게 전달하는 것 |
| --- | --- | --- |
| 풀스택 | 웹, Identity·Document API, 문서 자동 작성, RAG 검색·답변의 HTTP API 등 ML 관련을 제외한 모든 API | 연동할 기능의 입력·출력 예시를 먼저 작성해 공유한다. RAG API에서 보안 담당의 검색·프롬프트 로직을 호출한다. |
| 보안 | RAG 검색 로직, 문서 권한 필터와 재검증, 프롬프트와 가드레일 | 검색 결과와 허용된 근거를 RAG API에 돌려준다. 회수된 권한이 검색과 답변에 반영되는지 풀스택과 확인한다. |
| 인프라 | AWS·EKS·Terraform, 배포·관측·복구, RAG 인덱싱 워커, KFP·KServe 실행 환경 | 확정 문서를 파싱·청킹·임베딩해 Qdrant에 적재한다. 보안 담당이 질의할 수 있도록 저장 필드를 맞춘다. 승인 모델의 GitOps 반영을 ML과 함께 맡는다. |
| ML | Steam 수집기, ABSA API, 분석·집계·주간 배치, 데이터 준비·라벨 검수·학습·평가 | 대시보드에 분석 결과를 제공한다. 주간 배치에서 Document API로 보고서 생성을 요청한다. 모델을 승인하고 인프라와 함께 GitOps에 반영한다. |

**개발 순서.** 두 담당자가 연결되는 기능은 풀스택이 먼저 공유 입력·출력 예시를 작성한다. 양쪽 구현자는 같은 예시를 사용해 보내는 쪽과 받는 쪽을 각각 검증한다. 예시의 구체적인 필드와 값은 해당 기능을 시작할 때 정한다. ABSA 예시도 풀스택이 작성하며, ML은 모델의 라벨·전처리·출력 의미가 맞는지 확인한다.

인프라 환경 구축, ML 데이터 준비·라벨 검수, 보안 정책 정리처럼 예시가 없어도 진행할 수 있는 일은 병행한다. **권장 순서**는 먼저 문서 승인·열람과 RAG 적재·검색의 예시를 제공하고, 이어 ABSA 대시보드 조회와 주간 보고서 생성 예시를 제공하는 것이다. 첫 묶음은 인프라의 10근무일 내 테스트 문서 적재와 보안의 권한 검증에 쓰인다. 두 번째 묶음은 풀스택의 화면·문서 기능과 ML의 API·배치를 연결한다.

## 3. 서비스 경계와 배포 단위

업무 도메인은 네 개다. API·워커·모델 서버가 각각 Pod로 배포되더라도 새로운 업무 서비스가 늘어난 것은 아니다.

| 서비스 | 소유 책임 | 배포 단위 제안 | 소유 데이터 |
| --- | --- | --- | --- |
| Identity | 사용자·워크스페이스·팀·역할·멤버십·초대·인증 | identity-api | MySQL identity |
| Document | 템플릿·문서·칸반·검토/승인·문서 ACL·감사 이력·자동 작성·알림 | document-api, 필요 시 알림/스냅샷 작업 워커 | MySQL document, 문서 스냅샷 S3 |
| RAG | 인덱싱·검색·답변·출처·대화 세션 | rag-api, rag-indexer | MySQL rag, Qdrant, 입력 문서 S3 참조 |
| ABSA | 리뷰 수집·추론 요청·집계·대시보드·보고서 생성 요청 | absa-api, 수집/분석 배치 | MySQL absa, 리뷰 raw·모델/평가 결과 S3 |

SSR 웹은 별도 Deployment다. 모델 서버는 KServe가 관리하는 LLM/vLLM·ABSA InferenceService다. Outbox relay는 이벤트 생산 서비스가 관리하는 실행 단위이며 공용 업무 DB를 새로 만들지 않는다. 초기에는 필요한 API·워커만 분리하고 모든 보조 기능을 별도 마이크로서비스로 만들지 않는다.

Document가 문서의 현재 열람·수정·승인 권한을 최종 판단한다. Identity는 사용자·조직·역할 사실을 제공한다. RAG는 문서 DB를 직접 조회하지 않고 Document의 내부 API로 권한을 재검증한다. ABSA는 Document API에 보고서 생성을 요청하고 document schema에 직접 INSERT하지 않는다.

### 요청 경로

```mermaid
flowchart TD
    U[사용자] --> CF[CloudFront]
    CF --> NLB[Public NLB]
    NLB --> IG[Istio Ingress]
    IG --> WEB[SSR 웹]
    IG --> ID[Identity API]
    IG --> DOC[Document API]
    IG --> RAG[RAG API]
    IG --> ABSA[ABSA API]
    DOC --> DB[(RDS MySQL)]
    ID --> DB
    ABSA --> DB
    RAG --> DB
    RAG --> Q[(Qdrant)]
    RAG --> LLM[KServe vLLM]
```

이는 논리 경로다. 모든 서비스가 상호 호출한다는 뜻이 아니다. 각 내부 호출·L7 기능은 아래 통신 표를 기준으로 검토한다.

## 4. AWS 네트워크와 노드

EKS 관리형 컨트롤 플레인은 AWS가 관리하는 VPC에 있다. 우리 VPC의 클러스터 연결 ENI와 CPU·GPU 노드는 private subnet에 배치한다. 노드에 공인 IP를 부여하지 않는다. Public NLB와 NAT Gateway는 public subnet에 배치한다. RDS는 private DB subnet에 둔다.

EKS 관리 API는 private+public endpoint를 사용한다. 노드·VPC 연결 CodeBuild는 private endpoint로 접근하고, 로컬 kubectl은 관리자 공인 IP CIDR만 허용한 public endpoint를 사용한다. 네트워크 허용과 IAM·Kubernetes RBAC 인증/인가는 별개다. 서비스 사용자 요청 경로와 EKS 관리 API도 별개다. [S1]

네트워크는 향후 AZ 확장을 고려해 구성하되 3-AZ subnet이 존재한다고 애플리케이션 HA가 확보되는 것은 아니다. 초기 HA는 목표에서 제외했다. NAT 수·배치 AZ는 비용 견적을 보고 확정한다. 단일 NAT는 비용 검토안이며 AZ 장애와 AZ 간 전송 비용의 영향을 받는다.

초기 운영은 **CPU On-Demand 노드 한 대**를 기준으로 한다. 처음에는 같은 노드에서 업무 서비스와 공통 운영 도구를 실행한다. 용량이 부족해 Pod가 스케줄링되지 않으면 Karpenter가 일반 CPU 노드를 추가할 수 있다. GPU 노드는 별도로 관리한다.

| 노드 구성 | 구매 방식 | 용도 | 운영 원칙 |
| --- | --- | --- | --- |
| 기본 Managed Node Group | CPU On-Demand | 업무 API·SSR·RAG 워커·Qdrant·관측 도구·Karpenter와 기타 컨트롤러 | CPU 노드 한 대를 기본으로 운영한다. Karpenter 컨트롤러도 이 노드에서 실행한다. |
| 일반 CPU NodePool | Karpenter On-Demand | 추가 용량이 필요한 업무 Pod와 공통 도구 | 초기 노드 수는 0이다. 조건에 맞는 Pending Pod가 생기면 노드를 추가한다. 비용 상한과 consolidation 정책을 정한다. |
| GPU NodePool | Karpenter Spot | GPU가 필요한 모델 서빙 또는 학습 Job | 필요한 시간에 생성한다. GPU 전용 taint·label·toleration과 GPU 요청을 사용한다. |

일반 CPU NodePool은 미리 구성하되 Pod가 모두 기본 노드에 들어가면 추가 EC2는 생성되지 않는다. 스케줄러가 Pod의 requests와 배치 제약을 충족할 수 없어 Pending이 되면 Karpenter가 호환되는 NodePool·인스턴스를 찾아 노드를 생성한다. Karpenter는 실제 CPU 사용률 상승만으로 노드를 추가하지 않는다. 필요하다면 HPA 등으로 Pod 수를 조정하고, 새 Pod가 배치되지 못할 때 Karpenter가 확장한다. HPA 도입 여부와 지표는 후속 결정이다.

예산 관리를 위해 CPU NodePool의 허용 인스턴스 유형·총 CPU/메모리 limits와 consolidation 정책을 정한다. 구체적 한도와 추가 노드 허용 시간은 실측 및 견적 후 정한다. NodePool limits는 기본 MNG 노드를 포함한 전체 예산 한도가 아니며 동시 프로비저닝 중 일시적으로 초과할 수 있다. GPU NodePool에는 taint를 적용하고 필요한 Pod만 toleration을 부여해 일반 CPU Pod가 GPU 노드 생성을 유발하지 않도록 한다.

노드 한 대가 모든 구성 요소를 수용하는지는 아직 검증하지 않았다. OS·kubelet 예약량과 시스템 DaemonSet을 제외한 allocatable을 기준으로, 업무 Pod·Qdrant·관측 도구·KFP·각 컨트롤러의 CPU와 메모리 requests를 합산하고 실제 사용량도 측정한다. EBS 용량과 노드의 Pod/IP 한도도 확인한다. 노드가 추가될 가능성과 사용 시간을 비용에 반영한다. 상태 저장 Pod는 EBS의 AZ 제약과 볼륨 연결을 고려해 배치한다.

CPU 노드가 중단되면 이 노드의 업무 서비스와 관측 도구도 함께 중단된다. 이는 초기 HA를 목표로 하지 않는 운영 방침의 영향이다. GPU 노드에서 실행해야 하는 CNI·ztunnel·GPU device plugin·관측 agent 등 필수 DaemonSet의 toleration은 각각 검증한다.

GPU 수량·인스턴스 목록은 쿼터 확보 후 정한다. Spot 단가는 변동하며 쿼터와 실제 공급 가능성은 별개다. 중단 처리와 체크포인트를 준비하되 Spot 중단이 무중단 서빙을 보장하지는 않는다. CPU 부족을 해결하기 위해 GPU 노드에 일반 도구를 무분별하게 배치하지 않는다. [S2]

Qdrant·Prometheus의 EBS는 AZ에 종속된다. 기존 EBS 재연결 시 해당 AZ에 스케줄링할 수 있어야 한다. GPU taint뿐 아니라 EBS CSI·Pod Identity Agent·관측 DaemonSet 등 필요한 노드 구성요소의 toleration도 검증한다.

## 5. Istio Ambient와 통신 계약

초기 구성은 Istiod·Istio CNI·ztunnel이다. 업무 namespace를 Ambient에 편입하고 mesh 내부 mTLS를 검증한다. 비-mesh 평문 접근 거부 범위는 PeerAuthentication STRICT와 실제 접근 경로로 검증한다. mTLS만 활성화했다고 허용 서비스 목록이 완성되는 것은 아니다.

애플리케이션 OTEL로 HTTP 서버/클라이언트 메트릭·트레이스와 DB·외부 API span을 수집한다. ztunnel은 L4·mTLS 관측을 담당한다. L7 프록시 기능이 필요한 서비스에는 waypoint를 추가한다. 모든 서비스에 waypoint를 넣는 결정은 아직 하지 않았다. [S3, S4]

| 통신 | 목적 | 지금 정한 방식 | L7 재확인 항목 |
| --- | --- | --- | --- |
| Ingress → SSR/업무 API | 사용자 요청 분기 | HTTP 라우팅, 사용자별 응답 공유 캐시 제외 | JWT 검증·rate limit·접근 로그 적용 위치 |
| RAG → Document | 현재 권한·문서 버전 재검증 | 내부 REST/OpenAPI, 실패 시 내용 반환 금지 | 호출 주체 제한, 경로·메서드 제한 |
| Document → Identity | 초대·팀/역할·리뷰어 자격 판단에 필요한 사실 | 내부 API 계약 | 사용자 문맥 전달·캐시 만료 |
| ABSA → Document | 주간 보고서 생성 요청 | 멱등 REST 요청 또는 명시한 이벤트 | 전용 서비스 주체·요청 허용 범위 |
| RAG → LLM | 답변 생성·스트리밍 | KServe/vLLM API, 준비 상태 확인 | timeout·취소·스트리밍·동시 요청 제한 |
| ABSA batch → 모델 | 리뷰 배치 추론 | 런타임 확정 후 API 계약 | batch 크기·timeout·재시도 |
| 서비스 → AWS/OpenAI | 객체·메시지·임베딩 | AWS SDK·HTTPS | egress 제한·관측·비용 한도 |

서비스별 URL·경로·HTTP 메서드·요청/응답·오류·호출 timeout·멱등성·사용자 문맥·trace context를 OpenAPI와 계약 문서로 정의한다. 동기 업무 호출의 기본은 REST+JSON이다. 모델 런타임의 API까지 임의로 같은 규격으로 바꾸지 않는다.

Ambient에서 HTTP 경로·메서드·JWT 조건을 프록시가 검사하려면 waypoint가 필요하다. ingress에서 waypoint로 가는 경로는 별도로 검증해야 한다. VirtualService와 Gateway API를 같은 대상에 혼용하지 않고 선택 버전의 지원 범위를 확인한다. 기존 외부 경로 CloudFront→NLB→Istio는 유지한다. 외부 TLS 종료 위치·ACM은 후속 결정이며 내부 mTLS로 외부 HTTPS가 해결되는 것은 아니다. [S3]

## 6. 데이터 소유권과 문서 권한

RDS MySQL 인스턴스는 하나이고 업무 schema는 identity, document, rag, absa 네 개다. 계정·권한을 분리하며 다른 서비스 schema의 직접 조회·join·외래 키 참조를 금지한다. KFP/Grafana 등 플랫폼 도구의 별도 schema 필요 여부는 설치 시 호환성·부하를 확인한다. 네 업무 schema가 전체 시스템의 유일한 schema 수를 뜻하지는 않는다.

| 데이터 | 권위 있는 소유자 | 다른 영역의 사용 방식 |
| --- | --- | --- |
| 사용자·팀·직급·멤버십 | Identity | API 또는 필요한 최소 사실의 명시적 복제 |
| 문서 상태·ACL·승인·작성자·전달/회수 | Document | RAG 권한 projection + 현재 권한 API 재검증 |
| Qdrant 청크·벡터 | RAG | 검색용 파생 데이터. 원본 문서로 재구축 가능 |
| 인덱싱 상태·대화·출처 참조 | RAG | rag schema, 문서 관계와 사용자 권한 검사 |
| 리뷰 raw·분석·집계 | ABSA | raw S3, 정규화/집계 MySQL, Document에 결과 전달 |
| 학습·평가·모델 아티팩트 | ML 코드와 인프라 실행 기반 | 버전이 지정된 S3 아티팩트·평가 기록 |

편집 원본의 형식과 저장 위치는 미확정이다. 블록 에디터 JSON·HTML·MD·첨부 DOCX/PDF 등 실제 결과물을 본 뒤 정한다. RAG에 전달하는 확정 문서 버전의 스냅샷을 S3에 둔다는 경계는 확정했다. 초기 생성 SQL은 버전 관리하고 실행 방식은 후속 결정한다. 자동 마이그레이션 Job은 확정하지 않았다.

기획서의 권한 정책을 서비스 경계에서도 보존한다. 같은 팀의 칸반 카드가 보인다고 본문·요약·출처를 검색할 수 있는 것은 아니다. 관리자에게 본문 검색 권한을 부여하지 않는다. 최초 제출 이후 직급으로 발생한 열람 권한은 반려·취소 후에도 유지되는 조건을 반영한다. 작성자·참조자·검토자 변경과 책임 인계도 검색 ACL 갱신의 입력이다.

문서 상태는 작성중·작성완료·검토대기·검토중·확정이다. 확정본은 보존하고 수정은 개정본으로 취급한다. 자동 생성 ABSA 보고서의 생성자/작성자/전달 책임자, 개정본의 권한 승계, 보관 문서 검색, 비보고서 자료 ACL, 감사 이력 조회·보관 정책은 후속 사업 결정이다. 관측 보관 28일이 업무 감사 이력의 보관 기간을 결정하지 않는다.

## 7. SNS+SQS와 Outbox

이벤트 발행은 서비스 자신의 schema에 업무 변경과 outbox_events를 같은 DB 트랜잭션으로 기록한다. polling relay가 커밋된 미발행 행을 읽어 SNS로 보낸다. 서로 다른 소비자는 각자의 SQS queue와 DLQ를 사용한다. 같은 queue를 여러 도메인이 공유하면 fan-out이 아니라 작업 경쟁이 되므로 그렇게 구성하지 않는다. [S5, S6]

topic·queue 이름과 이벤트 목록은 다음 계약 초안이다. 실제 필요 이벤트만 구현한다. 문서 저장마다 모든 후속 작업을 발행하지 않는다.

| 이벤트 제안 | 생산자 | 소비자·동작 |
| --- | --- | --- |
| DocumentSnapshotReady | Document | rag-indexer가 확정 버전 S3 입력을 처리 |
| DocumentAccessChanged | Document | RAG의 ACL payload 갱신, 본문 임베딩 재생성은 불필요 |
| DocumentIndexRemovalRequested | Document | 검색 제외·삭제 projection 처리. 보관 포함 여부는 정책 협의 |
| ReviewRequested / DocumentApproved | Document | Document 내부 알림 모듈의 필요 후속 처리 |
| AbsaWeeklyMetricsReady | ABSA | 보고서 생성 요청 경로에 사용 가능. REST와 중복 생성하지 않음 |

```json
{
  "event_id": "uuid",
  "event_type": "DocumentSnapshotReady",
  "schema_version": 1,
  "occurred_at": "UTC timestamp",
  "workspace_id": "workspace-id",
  "aggregate_id": "document-id",
  "aggregate_version": 12,
  "traceparent": "W3C trace context",
  "data": {
    "document_version": 3,
    "bucket": "document-input-bucket",
    "key": "version-specific-object-key",
    "s3_version_id": "optional-but-record-when-versioned",
    "content_type": "actual MIME type",
    "content_hash": "sha256"
  }
}
```

이벤트에 문서 전문·API key·만료되는 presigned URL을 넣지 않는다. 워커는 Pod Identity와 S3 참조로 입력을 가져온다. aggregate_version은 변경 순서, document_version은 본문 버전, acl_version은 권한 버전으로 구분하는 안이다.

SNS 발행 후 DB 표시 실패, SQS 재전달, 이벤트 순서 역전을 고려한다. event_id 처리 기록, 본문·권한 버전 비교, 안정적인 chunk ID와 upsert, 동시 처리 제어를 조합한다. 처리 완료 표시와 Qdrant 갱신은 같은 DB 트랜잭션이 아니므로 다시 실행해도 일관된 결과가 나도록 구현한다. visibility timeout 연장·재시도 상한·DLQ 지표를 둔다.

S3 업로드는 DB 트랜잭션에 포함되지 않는다. Document에 스냅샷 생성 작업을 기록하고 지정 버전을 출력·해시 검증한 뒤, 준비 완료 상태와 Ready 이벤트의 Outbox 기록을 같은 DB 트랜잭션으로 확정하는 안이다. 실패는 재시도하고 미참조 객체는 후속 점검한다. S3 ObjectCreated만으로 문서 확정·권한 판단을 대체하지 않는다.

Kafka 전환 시 이벤트형·업무 handler·멱등성을 유지한다. producer/consumer adapter, consumer group·offset, key/partition 순서, retry/DLQ, 전환 시점과 이중 전달 처리는 실제 이전 작업으로 남는다. 접속 URL만 교체하는 전환은 아니다.

## 8. RAG 인덱스 생성

초기 흐름은 S3 입력 읽기 → 파싱·정규화 → 청킹 → OpenAI Embeddings → Qdrant upsert다. rag-indexer는 EKS의 독립 Deployment로 rag-api와 별도로 확장·중지·재시도한다. Lambda로 분리하지 않는다.

입력 형식이 미정이므로 파서를 교체 가능하게 한다. MD에도 제목·표·코드 구조를 고려하고 HTML·DOCX·PDF는 대응 파서로 추출한다. 가능하면 에디터의 구조 데이터를 직접 이용한다. 모든 문서의 OCR·복잡한 표 처리를 처음부터 약속하지 않고 대표 문서로 필요성을 판단한다. 특정 변환 라이브러리는 미선정이다.

S3에 원본·정규화·모든 청크를 반드시 세 벌 보관하는 구성으로 만들지 않는다. 확정 입력 스냅샷을 보관하고 필요한 변환본의 저장 여부는 입력 형식이 정해진 뒤 판단한다. 청킹 JSONL과 별도 영속 embedding cache는 초기 필수에서 제외했다. Qdrant에 벡터·청크 본문·출처 메타데이터를 저장한다. [S7, S8]

| 청크 필드 제안 | 목적 |
| --- | --- |
| workspace_id, document_id, document_version | 검색 경계·원본 문서 버전 |
| chunk_id, section_id, chunk_index | 안정 ID·순서·중복 upsert |
| text, heading, source_location | LLM의 근거·출처. 페이지 정보는 추출 가능한 경우 |
| reader_ids, team_ids, lead_author_team_ids, is_submitted, acl_version | 실제 권한 정책에 따른 검색 prefilter projection |
| content_hash, parser_version, chunker_version | 재처리 대상과 재현 조건 |
| embedding_model, dimensions, pipeline_version | 문서·질의 호환성 |

summary·keywords·key_facts도 본문과 같은 기밀성으로 보호한다. 이를 누가 어떤 LLM으로 생성할지는 보안·풀스택과 분담한다. embedding 비용에 요약 생성 비용을 혼합하지 않는다. 먼저 본문 청크의 기본 인덱스를 독립 검증한다.

문서와 질의에 같은 embedding 모델·차원·전처리 계약을 적용한다. OpenAI Embeddings의 4주 예산은 AWS와 별도로 약 $30이며 모델·차원은 미정이다. token·실패·재시도·예산 사용률을 기록하고 무한 재시도를 방지한다. 같은 이벤트의 중복 처리에서 불필요한 호출을 피하되, 별도 영속 캐시 서비스를 추가하지 않는다.

## 9. RAG 검색·생성·권한

검색 API와 답변 생성 API를 논리적으로 구분한다. 실제 URL은 OpenAPI에서 정한다. 검색은 질의 embedding·Qdrant 검색을, 답변은 허용된 근거와 LLM 생성을 담당한다.

1. 사용자 인증·입력 가드레일을 수행하고 현재 workspace·소속·역할을 확인한다.
2. 검색 전에 reader_ids·team 등 정책으로 후보 범위를 제한한다.
3. 후보 문서 ID·버전을 Document 내부 API에 모아 전달하고 현재 권한을 재검증한다.
4. 허용된 본문만 검색 응답·LLM 입력·출처에 사용한다. 권한 API가 실패하면 내용을 반환하지 않는다.
5. 허용된 근거가 없으면 생성하지 않는다. 생성할 때 출력 가드레일을 적용한다.

검색 ACL 갱신이 늦어도 회수된 사용자에게 내용이 나가지 않도록 재검증한다. 권한 부여가 projection에 늦게 반영되면 검색 누락이 생길 수 있으므로 갱신 지연을 관측한다. ACL 변경만으로는 embedding을 다시 만들지 않고 payload 갱신을 기본으로 한다.

GPU 비가동·학습 중에도 CPU Qdrant와 외부 embedding API로 검색을 제공한다. 생성은 모델 서버가 준비된 경우에 제공하며 학습과 동시 실행 여부는 GPU 쿼터·배치·비용에 따른다. SEARCH_ONLY·STARTING·TRAINING 등의 상태명과 UI 문구는 계약으로 합의한다. 장시간 채팅 대기 queue나 요청으로 GPU를 자동 기동하는 기능은 초기 필수에 추가하지 않는다.

Qdrant는 외부에 공개하지 않고 RAG API를 거친다. S3 URL을 직접 반환해 문서 권한을 우회하지 않는다. 출처를 열 때도 Document에서 인가한다. 캐시·대화 이력의 본문 재표시에도 현행 권한을 적용할 방법을 보안 담당과 확인한다.

## 10. ABSA·학습·서빙

ML 담당은 데이터 준비·라벨 기준·검수·학습/검증 분할·학습/평가 코드·평가 결과를 담당한다. Steam 추천 여부는 aspect별 감정 정답을 대체하지 않는다. 중복·게임별 편향·시간 누출을 확인하고 raw·가공 데이터·모델 버전을 연결한다.

ABSA 흐름은 raw S3 → 정규화 리뷰 MySQL → 추론 → 집계 MySQL → 주간 보고서 요청이다. 수집 cursor·중복 제거·실패 재개점을 보존한다. 게임·대상 기간·집계 버전으로 보고서 요청의 멱등 키를 만든다. 자동 보고서의 생성자·작성자·리뷰 책임자가 정해지기 전에는 제출 흐름을 완료로 처리하지 않는다.

KServe는 Standard로 운영하고 Knative를 추가하지 않는다. HTTP 요청으로 0에서 자동 복귀하는 기능을 전제하지 않는다. LLM은 vLLM, ABSA는 HF Runtime·Triton 등에서 모델과 맞춰 선택한다. CPU 토큰화·전후처리는 ABSA 서비스에서 처리하는 방향을 입력 계약으로 재확인한다. [S9]

| 워크로드 | 모델·인스턴스 후보 | 실행 요구 |
| --- | --- | --- |
| ABSA 학습 | `mDeBERTa-v3`, `g6.xlarge` Spot | 독립형 KFP에서 새벽 학습 파이프라인을 실행한다. 실제 검증 때 사용자가 원하는 시점에 수동 트리거할 수 있어야 한다. |
| ABSA 추론 API | 학습된 ABSA 모델, `g4dn.xlarge` Spot | KServe를 통한 서빙을 기준으로 런타임과 KFP 연동을 확인한다. |
| RAG LLM 서빙 | `Qwen/Qwen3.5-9B-FP8`, `g6.xlarge` Spot | KServe/vLLM으로 서빙한다. 모델 저장소 식별자, vLLM 호환성·메모리·성능은 실측한다. |

GPU Spot은 공급과 가격을 보고 도쿄 또는 서울의 가장 저렴한 AZ를 선택하는 방향이다. 기존 환경이 도쿄일 때 서울을 사용하려면 별도 리전의 실행 환경, 연결·데이터 이동 및 비용을 설계한다. 후속 작업은 선택 리전의 G/VT Spot 쿼터가 **8 vCPU 확보된 것으로 가정**해 설계한다. 두 후보 인스턴스는 각각 4 vCPU이므로 두 대까지 동시 실행할 수 있다. 세 워크로드가 각각 한 대씩 필요하면 12 vCPU이므로 일정·배치를 조정하거나 추가 쿼터를 검토한다. 이는 계획 가정이며 실제 신청·승인과 Spot 공급은 확인되지 않았다. [EC2 인스턴스 사양](https://docs.aws.amazon.com/ec2/latest/instancetypes/ac.html) · [Spot 쿼터](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-limits.html)

GPU 인스턴스 1대의 평일 8시간×20일=160시간을 견적 입력으로 삼는다. 여러 인스턴스는 기종별 시간과 단가를 각각 더한다. 학습·ABSA·LLM 서빙의 합계를 계산하고, LLM과 ABSA가 같은 GPU에서 항상 동시에 동작한다고 가정하지 않는다. 모델 동거·분리는 메모리와 측정 후 결정한다.

8 vCPU 범위에서 학습과 필요한 서빙의 동시 배치를 계획한다. 용량이나 비용이 부족해 서빙을 중지해야 하면 신규 요청을 중단하고 진행 요청을 완료시킨 뒤 GPU 요구를 해제한다. KFP 학습 Job의 체크포인트·모델·평가 결과를 S3에 저장한다. 중지한 서빙은 학습 성공·실패와 별개로 이전에 승인된 모델로 복귀를 시도하고 실패 상태를 관측한다. 새 모델 배포는 별도 사람의 승인 후 수행한다.

독립형 KFP만 도입하고 전체 Kubeflow·Notebook을 설치하지 않는다. 학습 코드 변경 CI는 image를 ECR에 올리고 digest를 참조하는 pipeline 정의를 생성·등록하는 안이다. 학습 성공 → 평가 기준 통과 → ML 리뷰·승인 → 인프라·ML 공동 GitOps 반영(모델 URI/digest) → KServe load·smoke test를 기록한다. 학습 성공만으로 서빙 모델을 바꾸지 않는다.

GPU를 확보하지 못하면 로컬 학습 후 S3 결과 등록, ABSA CPU 추론, 외부 LLM API를 이용한 제한적 통합 확인을 대안으로 비교한다. EKS GPU·KServe/vLLM 채택을 자동으로 철회하는 결정은 아니다. 대체 비용은 별도로 합의하고 실제 GPU 미검증 상태를 구분한다.

## 11. GitOps와 구성 관리

| 관리 수단 | 관리 대상 | 별도 관리 대상 |
| --- | --- | --- |
| Terraform foundation | VPC·subnet·ECR·Step Functions·그 밖의 영구 IAM | CodeBuild Terraform 실행 기반·그 실행 역할, 개별 image·업무 데이터 |
| Terraform data | RDS·데이터 S3·Backup vault/policy | 리뷰·문서·모델·로그 객체 |
| Terraform cluster | EKS·MNG·add-on·클러스터 권한 연결 | 업무 테이블 데이터 |
| CodeBuild | 검토한 Terraform 변경의 plan 생성 | 승인 plan 읽기·Terraform apply, 서비스 이미지 빌드·업무 배포 |
| GitHub Actions | 배포 단위별 테스트·이미지 빌드·ECR 게시 | Terraform apply·EKS 배포 |
| Argo CD | Git에 선언한 Deployment·Ambient/관측 설정·NodePool·KServe를 EKS와 동기화 | 영속 데이터 실체 |
| 앱·ML | S3 upload·모델·SQL·서비스 코드 | AWS 기반의 수동 변경 |

### Terraform 실행

`foundation`, `data`, `cluster` 3개 root module과 서로 다른 S3 state key를 사용한다. 인프라 담당자가 원격 state용 S3 버킷을 최초 수동 생성한다. 별도 bootstrap Terraform root와 그 state는 두지 않는다. 버킷·암호화·잠금 설정은 #46에서 확인하고 일반 삭제 대상에서 제외한다. 잠금 방식은 선택한 Terraform/provider의 지원 방식을 고정한다. CLI workspace 이름만 바꿔 수명이 다른 구성을 같은 코드로 관리하지 않는다.

평상시 인프라 변경은 `develop`의 커밋으로 CodeBuild에서 Terraform `plan`을 생성한다. plan과 진단 파일은 루트만 읽고 15일 보관 기준을 적용한다. 승인 후 같은 커밋·대상의 계획을 루트 세션에서 수동 apply한다. 다른 실행 환경에서 동일 plan을 적용하기 위한 작업 디렉터리·provider·경로 재현과 stale plan 검증은 #49에서 마련한다. 인프라 담당자가 원격 state 버킷과 CodeBuild Terraform 실행 기반 및 그 실행 역할을 수동 관리한다. 생성·변경 이력과 복구 절차는 별도로 기록한다. CodeBuild 실행 환경은 EKS와 별도로 유지한다. [S12]

영구 IAM role과 클러스터 소속 Pod Identity association·Access Entry를 분리한다. 기존 role을 재사용해도 새 EKS의 association은 다시 만든다. EKS add-on을 Terraform과 Argo CD가 중복 관리하지 않도록 자원별 소유 도구를 목록에 기록한다. [S10]

### 서비스별 CI와 GitOps 배포

GitHub Actions의 CI는 Web, Identity API, Document API, RAG API, RAG 인덱서, ABSA API 등 독립 배포 단위별로 설계한다. 담당자는 서비스 경로, 테스트·빌드 명령, Dockerfile과 빌드 컨텍스트, 공유 의존성, ECR 저장소를 확인한다. 실행 조건이 준비된 배포 단위부터 해당 워크플로우를 작성한다. RAG 검색 모듈이 RAG API와 함께 빌드되면 검색 모듈 변경도 RAG API CI의 실행 조건에 포함한다.

1. 서비스 PR에서는 해당 서비스와 공유 의존성의 변경을 확인하고 테스트·빌드를 실행한다.
2. 보호 브랜치의 검증된 커밋에서 해당 서비스의 이미지를 빌드해 ECR에 게시한다. 소스 커밋과 이미지 digest를 기록한다.
3. 검토를 거쳐 GitOps 설정에 배포할 이미지 digest를 지정한다. Argo CD가 Git 선언을 읽어 EKS에 반영하고, 배포 상태와 실제 응답을 확인한다.
4. 되돌릴 때는 이전 digest를 가리키도록 GitOps 변경을 되돌리고 Argo CD 동기화 결과를 확인한다.

모델 배포에서는 해당 Git 커밋과 이미지 digest에 모델의 S3 버전도 연결한다. ECR 정리 정책에서 현재 배포·롤백 대상·복구에 필요한 controller image를 보존한다.

Karpenter가 생성한 NodeClaim·EC2가 EKS 삭제만으로 모두 종료된다고 가정하지 않는다. Karpenter가 살아 있는 동안 동적 노드 종료를 검증하고 MNG·EKS를 삭제한다. AWS LBC가 만든 NLB·TargetGroup 등도 controller가 남아 있을 때 정리·검증한다.

## 12. 비밀값과 AWS 인증

비밀값 원본은 Parameter Store Standard SecureString으로 보관하고 EKS 삭제 대상에서 제외한다. ESO가 이를 읽어 Kubernetes Secret을 생성한다. Secrets Store CSI Driver는 채택하지 않았다. 선택 이유는 복구 절차의 단순함과 기존 Secret 참조 방식의 활용이다.

- ESO는 Pod Identity로 허용된 파라미터만 읽는다. 노드 IAM에 모든 서비스의 비밀값 조회 권한을 몰아주지 않는다.
- Git에는 SecretStore·ExternalSecret과 파라미터 경로만 기록한다. 실제 비밀값은 Git·Terraform state·로그에 넣지 않는 별도 등록 절차를 사용한다.
- 복구 시 ESO 설치 후 Store 연결·ExternalSecret Ready=True·필요한 key 존재를 확인하고 앱을 시작한다. 검증 로그에 값 자체를 출력하지 않는다. [S11]
- 환경변수로 전달한 Secret이 바뀌면 Pod를 재시작해야 한다. 초기에는 교체 시 롤링 재시작 절차를 두고 별도 자동 교체 도구를 필수 구성에 추가하지 않는다.
- Parameter Store의 값과 RDS 계정의 실제 비밀번호가 일치해야 한다. EKS 복구 때 임의의 새 비밀번호를 생성하지 않는다.

서비스별 ServiceAccount와 Pod Identity role에 필요한 AWS 권한을 나눈다. GitHub Actions의 서비스 이미지 게시에는 해당 ECR 저장소로 제한한 OIDC role을 사용한다. Terraform을 실행하는 CodeBuild와 종료·복구를 조정하는 Step Functions는 각각의 실행 role을 사용한다. 이 인증을 같은 장기 Access Key로 통합하지 않는다. Parameter Store 원본에 대한 잘못된 수정·삭제의 보호 범위는 EKS 백업과 별도로 관리한다.

## 13. 관측과 28일 보관

| 신호 | 수집 경로 | 영속 저장 | 복구 대상 |
| --- | --- | --- | --- |
| 메트릭 | Prometheus가 앱·Exporter·클러스터 지표 수집 | Prometheus TSDB EBS, 28일 | 보존 EBS 또는 AWS Backup |
| 로그 | stdout/file → Alloy → Loki | Loki S3, 28일 | S3와 아직 전송되지 않은 WAL·버퍼 |
| 트레이스 | 앱 OTEL → Alloy → Tempo | Tempo S3, 28일 | S3와 아직 전송되지 않은 WAL·버퍼 |
| 대시보드·알림 | Git provisioning | Git와 필요한 Grafana DB/PVC | 사용자·동적 설정 등 변경 상태 |

Loki·Tempo는 소규모 단일 프로세스 구성을 검토한다. Thanos·AMP·Mimir·Kafka는 관측 구성에 추가하지 않는다. 관측 전용 노드는 두지 않는다. 관측 도구도 처음에는 기본 CPU 노드에서 실행한다. CPU 용량이 부족하면 배치 제약과 EBS AZ를 충족하는 추가 노드에 배치될 수 있다. namespace와 자원 요청량으로 관리한다. 28일 보관은 확정이지만 모든 요청을 100% trace sampling한다는 결정은 아니다. 샘플링 비율은 필요한 증거와 실제 수집량을 보고 정한다.

주요 대시보드는 API 요청량·오류·p95, RAG 검색·첫 토큰·생성·큐 대기, embedding token·비용·재시도, 인덱싱 지연·DLQ, 미발행 Outbox의 대기 시간, GPU 메모리·사용률, Karpenter Pending·Spot 중단, EBS 용량, 백업·복구 단계별 결과를 포함한다.

HTTP 메트릭과 트레이스는 별도로 설정한다. 샘플링한 span만으로 전체 요청량을 계산하지 않고, 요청량·지연 histogram의 원천을 명시한다. Alloy 설치만으로 미계측 앱의 HTTP·DB span이 생기지는 않는다. 서비스·route·status처럼 제한된 label을 사용하고 request ID·사용자 ID·전체 URL을 metric label로 사용하지 않는다. [S4]

EBS·S3 용량은 기간만으로 확정하지 않는다. 메트릭 samples/s와 실제 TSDB 증가량, 로그 bytes/day, span 수·크기, 압축률, WAL·compaction 공간을 측정한다. 데이터 수집 전 임시 디스크 값은 용량 보장이 아니다. 보관 기간 내 데이터가 디스크 부족으로 먼저 사라지지 않는지도 검증한다.

## 14. 종료·재생성·복구

선호 운영안은 웹·API 상시, GPU 시간제다. 예산 초과 시 전체 컴퓨팅 시간제로 바꾸며 EKS 자체를 삭제한다. RDS·S3·백업·Parameter Store와 복구 실행 환경은 유지한다. 처음에는 사용자가 Step Functions를 수동 실행하고, 이후 단계는 자동 처리한다. 예약 실행은 초기 범위에 없다.

Step Functions가 순서·재시도·분기를 관리하고 VPC 연결 CodeBuild가 필요한 검증 스크립트를 실행하는 구성을 검토한다. Terraform apply는 루트의 수동 승인·실행 경계를 지킨다. 자동 종료·복구와 수동 apply의 연결은 후속 설계한다. 실행 환경을 삭제할 EKS에 두지 않는다. 장시간 백업 대기는 상태 머신의 대기·조회로 처리해 실행 러너를 불필요하게 점유하지 않는 구성을 검토한다. [S12]

### 14.1 계획 종료

1. 중복 실행 잠금을 획득한다. 실행 ID와 현재 Git commit·image digest·모델·설정·볼륨 목록을 외부에 기록한다.
2. 신규 문서 변경·추론·학습·인덱싱의 진입을 제한한다. 외부 생산자와 배치도 통제한다. 진행 중 작업을 완료하거나 명시적인 재시작 지점으로 영속화한다.
3. Outbox·queue·consumer의 잔여 상태를 확인한다. 가능하면 업무 queue를 비운다. 장기간 중단 후에도 미완료 작업을 재발행할 수 있는 DB 기록과 기준을 남긴다.
4. 종료 기준 시점 T0를 선언한다. 업무 쓰기를 멈추고 Qdrant·Prometheus·Loki·Tempo·Alloy의 영속화·flush를 선택 버전에 맞게 수행한다. 제어 워크플로의 자체 로그는 외부에 기록한다.
5. PVC·EBS 목록과 AWS Backup composite·child 복구 지점을 검사한다. PV·StatefulSet의 보존 정책을 확인하고 외부 RDS·S3 보호를 따로 검증한다. 필수 child가 미완료이거나 문제가 있으면 삭제로 진행하지 않는다.
6. T0 manifest와 검증 결과를 보존한다. Argo CD가 중지한 서비스를 다시 생성하지 못하도록 통제하고 AWS LBC 생성 리소스·Karpenter 노드를 정리한다. 데이터 볼륨이 삭제되지 않는지 확인한다.
7. cluster state만 destroy한다. 잔여 EC2·ENI·NLB와 영구 자원 보존 상태를 확인한 뒤 종료 결과를 보고한다.

AWS Backup은 EKS 객체와 지원 CSI/PVC의 영속 볼륨을 함께 보호할 수 있다. 하지만 ECR image·VPC·외부 RDS·SDK로 쓰는 S3 버킷이 모두 자동 포함되지는 않는다. API/API_AND_CONFIG_MAP 접근 모드, IAM, 지원 드라이버 등 사전 조건이 필요하다. 앱 간 데이터 일관성은 별도 쓰기 중지와 검증으로 확보한다. [S13]

SQS는 EKS 밖에 남지만 queue를 영구 작업 원장으로 간주하지 않는다. 메시지 보관 기간·DLQ·외부 생산자의 동작을 확인한다. queue가 비었다는 단일 지표만으로 종료를 승인하지 않고 실행 중 작업·Outbox·재시작 기록을 함께 검사한다.

### 14.2 복구

1. 영구 자원·비밀값 원본·state·T0 manifest·image·모델 존재와 버전 호환성을 확인한다.
2. 승인된 Terraform 계획을 루트 세션에서 수동 적용해 EKS·MNG·필수 add-on·Access Entry·Pod Identity association을 생성한다. 복구에 필요한 EBS CSI부터 준비한다. 자동 복구 흐름과 수동 승인 경계의 연결은 후속 설계한다.
3. 업무 Argo CD 자동 동기화는 아직 시작하지 않는다. 객체별로 Git이 만들 대상과 백업이 복원할 대상을 분류한다.
4. 정상 재기동은 보존 EBS의 PV/PVC를 올바른 AZ에 재연결한다. 볼륨 손실·손상 시 AWS Backup으로 대체 복구하고 새 volume ID와 이전 참조의 매핑을 검증한다. 두 경로를 같은 대상에 동시에 적용하지 않는다.
5. AWS Backup은 기존 객체를 덮어쓰지 않으므로 GitOps가 빈 PVC·StatefulSet을 먼저 만들지 않도록 한다. 건너뛴 객체와 실패한 child도 검사한다. [S14]
6. ESO 동기화와 필요한 Secret, Ambient·Karpenter·관측·데이터 서비스 준비를 확인한 뒤 업무 GitOps를 재개한다.
7. NLB 재생성 시 CloudFront origin이 따라갈 안정적인 DNS 기록을 갱신하는 구성을 제안한다. 매번 같은 NLB 주소가 생긴다고 가정하지 않는다. DNS·헬스체크 후 트래픽을 연다. DNS·인증서의 소유권은 영구 자원으로 분류하는 안이다.
8. 데이터·권한·모델·관측 검증 후 신규 작업을 재개한다. GPU 공급 실패 시 CPU 검색을 제공하고 생성은 미준비 상태로 표시한다.

### 14.3 동일성의 검증 기준

| 대상 | 종료 전·복구 후 비교 |
| --- | --- |
| RDS | schema·문서·리뷰·권한·대화·Outbox의 기준 ID·건수·상태 |
| S3 | 확정 문서·모델의 key·version·hash와 raw 참조 |
| Qdrant | collection 설정·point 수·대표 chunk hash·동일 질문의 권한 내 검색 결과 |
| Prometheus | T0 이전 대표 series·과거 구간 sample·기준 쿼리 결과 |
| Loki·Tempo | T0 이전 log marker·trace ID와 기준 시간 범위 조회 |
| 앱·모델 | Git·image digest·설정·승인 모델 URI와 검색·생성 smoke test |
| Secret·권한 | 값 출력 없이 DB 연결·파라미터 접근·허용/거부 시험 |

동일성은 논리적 설정과 영속 상태·조회 가능한 데이터를 대상으로 한다. 새 클러스터의 Pod UID·IP·생성 시각은 달라진다. 계획 종료의 T0 기준 데이터 무손실을 검증 목표로 두되, 갑작스러운 장애·Spot 중단의 RPO=0이나 미측정 RTO를 보장하지 않는다. 필수 flush·백업·재시작 지점이 증명되지 않으면 계획 삭제를 중단한다.

## 15. 비용 모델과 운영안 전환

4주 AWS 기본 예산은 $500이고 추가 $50+α는 협의 가능하다. OpenAI embedding 약 $30은 별도다. 자동 작성이나 RAG 대체 LLM API 비용이 이 embedding 예산에 포함됐다고 가정하지 않는다. 세금·크레딧·환율의 적용도 추가 확인한다.

견적의 초기 비교 입력은 28일=672시간, 기본 CPU On-Demand 노드 1대와 필요 시 추가 CPU 노드, GPU 인스턴스 1대 160시간, GPU Spot, 관측 세 신호 28일 보관이다. GPU 워크로드별 실제 가동시간과 동시성은 따로 산정한다. CPU 기종과 필요한 크기, GPU Spot 리전·가격은 미정이므로 총비용은 검증하지 않았다. 표준 지원 EKS 관리비 $0.10/h를 적용하면 672시간에 $67.20이다. 확장 지원은 단가가 다르므로 선택 버전의 지원 기간을 확인한다. [S15]

총비용 C는 EKS 관리비 + CPU 기종별 시간×On-Demand 단가 + GPU 기종별 시간×Spot 단가 + RDS + NAT 시간/처리량 + NLB 시간/용량 + EBS + S3/Backup + CloudFront/전송/공인 IPv4 + ECR + 메시징 + CodeBuild/Step Functions + KMS/기타를 합산한다.

| GPU를 제외한 AWS 비용 F의 가정 | GPU 평균 허용 단가: (500-F)/160 | 주의 |
| --- | --- | --- |
| $300 | $1.25/인스턴스시간 | 실제 AWS 견적이 아닌 예산 역산 |
| $350 | $0.9375/인스턴스시간 | 실제 AWS 견적이 아닌 예산 역산 |
| $400 | $0.625/인스턴스시간 | 실제 AWS 견적이 아닌 예산 역산 |

여러 GPU 인스턴스를 쓰면 대수별 시간과 다른 단가를 넣어 다시 계산한다. KFP·관측·업무 CPU가 커지면 F가 증가한다. GPU 예산을 맞추기 위해 CPU를 Spot으로 바꾸지는 않는다.

| 시나리오 | EKS·CPU | GPU | 상태 |
| --- | --- | --- | --- |
| 운영 1안 | 웹·API 상시, 672시간 | 합계 160시간 가정 | 예산 충족 시 선호 |
| 운영 2안 | EKS 삭제·복구 포함 시간제, 시간창 미정 | 합계 160시간 가정 | 1안 초과 시 대안 |
| 추가 예산안 | 동일 요구에서 부족액 산정 | 실제 공급·단가 반영 | $50+α의 구체 상한 협의 |

운영 2안에서도 RDS·S3·EBS·백업·NAT 등 유지 자원 비용은 남을 수 있다. NAT를 foundation에 두고 계속 유지하면 EKS 삭제로 NAT 시간 요금이 없어지지 않는다. 절감 대상과 유지 대상을 구분하고 반복 백업·CodeBuild 비용·재생성 시간도 비교한다.

비용 감도 예시로 EKS 표준 지원 클러스터와 `m7i.xlarge` CPU 노드 한 대를 4주 672시간 대신 160시간 과금한다고 가정하면, 두 항목의 합계 차이는 약 $184.52다. `t3.xlarge`라면 약 $162.61이며 T3의 추가 CPU 크레딧은 별도다. 이 값은 백업·복구·유지 자원을 제외한 차이이며 실제 순절감액이 아니다. 일별 가동창, 종료·복구 시간과 횟수는 미정이다. 입력과 유지·추가 비용은 [비용·쿼터 산정](../aws-cost-quotas.md)의 비교를 따른다.

## 16. 일반 작업 10근무일 계획

D1은 실제 구현 착수일이다. 설계 작성일을 자동으로 D1로 치지 않는다. D10 목표는 계약 합의·독립 배포·테스트 문서 적재·관측·계획 종료/복구 검증까지다. 실제 팀 서비스와의 통합은 후속 일정이며 Kubeflow/KFP 구축은 이 10일 목표 밖에 둔다.

| 일자 | 사용자의 구현 작업 | 산출물·완료 증거 |
| --- | --- | --- |
| D1 | state·자원 목록·권한·버킷·이벤트·입력 계약을 코드로 정리, quota 확인, state 저장소·CodeBuild 초기 실행 환경 준비 | 계약 초안·담당 합의·지원 버전 목록·Terraform 실행 경로 |
| D2 | VPC·subnet·NAT 검토안·RDS·S3·ECR | 접근 검증·비용 입력표·data 삭제 방지 |
| D3 | EKS·기본 CPU MNG·Pod Identity·EBS CSI·Karpenter | 기본 CPU 노드 1대 배치·CPU/GPU NodePool과 필요 시 증설 검증·권한 허용/거부 |
| D4 | Ambient·Ingress·NLB·CloudFront·ESO, dummy API/SSR | 외부 경로·mTLS·Secret 동기화·관리 IP 제한 |
| D5 | 검증용 배포 단위의 Actions CI·ECR 게시·GitOps 갱신·Argo CD 배포, KServe 기본 검증 | commit/digest 추적·GitOps 롤백·모델 기동 |
| D6 | SNS·SQS·DLQ, rag-indexer·파싱·embedding·Qdrant | 대표 문서 검색·중복 재처리·버전 확인 |
| D7 | OTEL·Prometheus·Grafana·Alloy·Loki·Tempo, 보관 정책 | HTTP 지표·trace·log 연결·저장 증가량 측정 |
| D8 | 기존 CodeBuild 실행 경로에 Step Functions 종료/복구 연결, Backup 구성 | destroy plan·child 검증·복구 runbook |
| D9 | 격리 시험 환경에서 EKS 삭제·재생성·EBS/Backup 복구 | T0 대비 데이터·권한·관측 검증 보고 |
| D10 | 실패 분기 수정·계약 확정·인계·미해결 조건 정리 | 독립 완료 증거·실측 복구 시간·후속 통합 티켓 |

GPU quota가 필요 일정에 확보되지 않으면 CPU 경로·계약·mock을 병행하되 실제 GPU 서빙 검증은 미완료로 표시한다. 외부 TLS가 보류된 동안 경로 검증과 인터넷 서비스 개방의 완료 조건을 구분한다. 리전 결정 지연은 VPC·EKS 실제 생성의 선행 조건이다.

10일은 밀도 높은 목표다. D4까지 부트스트랩이 막히면 계약·dummy 검증을 병행하고 통합 일정을 갱신한다. 멀티클러스터·HA·전체 Kubeflow·Kafka·모든 포맷의 OCR·별도 chunk 저장소를 이 범위에 추가하지 않는다. 새로운 설계 작업을 사용자 미래 담당으로 다시 기재하지 않았다.

## 17. 4주 팀 실행 계획

| 주차 | 제품·풀스택 | 보안 | ML | 사용자·인프라 |
| --- | --- | --- | --- | --- |
| 1주차 | 문서·템플릿·칸반 MVP, Identity API·스냅샷 예시 공유 | 인증·권한 시험, 검색 계약·입력 가드레일 | 수집·라벨 기준·데이터 검수 | 일반 작업 D1~D5, 배포 기반·GPU 준비 |
| 2주차 | 문서 실연동·RAG UI·출처·확정 버전 export | prefilter·현재 권한 확인·prompt·출력 가드레일 | 초기 학습·평가·추론 계약 | D6~D10, 적재·관측·복구 독립 검증 후 실통합 |
| 3주차 | ABSA 대시보드·주간 보고서 연결 | L7·AuthorizationPolicy 협의·AI 보안 시험 | ABSA 서빙·평가·집계 검산 | 독립 KFP·image/pipeline 등록·승인 배포 연결 |
| 4주차 | 자동 작성·템플릿 매핑·전체 흐름 | 권한 회수·출처 누출·가드레일 검증 | 모델 개선·재현 자료·최종 평가 | 영역별 성능 측정·비용·복구 재시험·데모 |

기획서의 12/4(문서·칸반), 12/11(RAG), 12/18(ABSA), 12/25(자동 작성)을 기준 일정으로 보존한다. 현재 시점부터 남은 기간과 실제 D1을 비교해 실행 일정을 확정해야 한다. ML의 데이터 준비는 KFP 완성을 기다리지 않고 1주차부터 진행한다. ML 담당이 Steam 수집기, ABSA API와 집계·주간 배치를 구현한다.

## 18. 검증과 성능 목표 분리

기능 정확성·통합 동작·성능·모델 품질을 분리한다. 유닛 테스트는 로직을 검증하고 동시 사용자·지연은 부하 시험으로 검증한다. 숫자 목표는 아직 정하지 않았으며 기종·대표 입력·초기 측정 후 영역별로 합의한다.

| 영역 | 고정할 시험 조건 | 지표 |
| --- | --- | --- |
| 웹·일반 API | 행동 비율·think time·문서/DB 크기 | 동시 사용자·RPS·p95/p99·오류율 |
| RAG 검색 | 문서·청크 수·질문 길이·권한 분포·top-k | 검색 p95·단계별 지연·권한 위반 0건 |
| RAG 생성 | 모델·양자화·GPU·입출력 token·대화 길이 | TTFT·token/s·완료 시간·큐 대기·동시 생성 |
| ABSA | 리뷰 수·길이 분포·batch·전처리 범위 | reviews/s·배치 완료 시간·실패율 |
| 인덱싱 | 문서 형식·크기·chunk 설정·API 제한 | 처리 시간·queue 해소 시간·token/비용 |
| 복구 | EBS 재연결/백업 경로·데이터량·GPU 공급 | 단계별 소요 시간·데이터 차이·성공률 |

warm 추론 성능과 GPU 노드 생성·image/model 다운로드·모델 load 시간은 분리한다. 상태 전환은 검색 전용→기동 중→생성 가능, 학습 중 검색 가능, Spot 중단 시 생성 오류·취소 전파를 시험한다.

필수 기능 시험은 중복 이벤트·오래된 버전·중간 실패·DLQ, 다른 workspace 검색 차단, 권한 회수 직후 본문·출처 비노출, 파싱 품질, 승인 전 모델 미반영, 복구 후 T0 이전 관측 조회다. 오류를 숨기는 무한 재시도나 무제한 LLM 호출을 사용하지 않는다. 실제 구현 후 필요한 의미 있는 시험을 작성하며, 여기의 항목은 통과한 시험 목록이 아니다.

## 19. 의사결정 기록 ADR

ID는 대화의 설계 질문 번호다. 세부 이름·버전·수량까지 모두 확정됐다는 뜻은 아니다.

| ADR | 결정 | 이유·결과 |
| --- | --- | --- |
| 01 | 시간제 운영 시 EKS 삭제, 외부 데이터 유지 | 관리비 포함 절감 대안, 복구 필수 |
| 02 | 4개 도메인, 알림은 Document 모듈 | 4명 팀의 구현·운영 복잡도 관리 |
| 03 | 외부 RDS 1개, 업무 schema 4개 | 운영 부담 감소·소유권 분리 |
| 04 | SNS+소비자별 SQS, Kafka 전환 경계 | fan-out·전송과 handler 분리 |
| 05 | DB polling Outbox | 업무 변경·이벤트 기록의 원자성 |
| 06 | rag-indexer EKS Deployment | 질의 API와 처리·확장 분리 |
| 07 | OpenAI Embeddings, 별도 약 $30 | embedding 서버 미운영 |
| 08 | Qdrant EBS, AWS Backup | 보존·재연결·대체 복구 |
| 09 | CloudFront→NLB→Istio | 외부 TLS·ACM 보류 |
| 10 | private 노드, NAT Gateway | 외부 API·image 접근 |
| 11 | CPU On-Demand 노드 1대 시작, 필요 시 Karpenter CPU 확장, GPU Spot | 기본 노드와 추가 용량의 비용 관리 |
| 12 | 기존 환경 우선 도쿄, GPU Spot은 도쿄·서울 후보 | GPU 공급·가격 및 리전 간 실행 경로 확인 |
| 13 | 독립 KFP | 일반 작업 10일과 분리 |
| 14 | KServe Standard | Knative 미도입·HTTP zero-wake 미가정 |
| 15 | GPU 학습·서빙 배치는 8 vCPU 계획 가정과 비용에 맞춰 조정 | 서빙을 중지한 경우 학습 후 승인된 기존 모델 복귀 |
| 16 | ML 리뷰·승인 후 배포 | 학습 성공과 승격 분리 |
| 17 | 배포 단위별 Actions CI·ECR·Argo CD | 서비스별 CI와 GitOps 배포를 연결하고 commit·digest·배포 상태 추적 |
| 18 | Prometheus EBS, Loki·Tempo S3 | flush·백업 검증 |
| 19 | Terraform plan은 CodeBuild, 승인된 apply는 루트 수동 실행 | 종료·복구 순서의 자동화와 수동 승인 경계는 후속 설계 |
| 20 | Terraform state 3개 | foundation·data·cluster 분리 |
| 21 | private+public 관리 API, 관리자 IP 제한 | private 노드·로컬 관리 경로 |
| 22 | Parameter Store+ESO | 비용·복구 단순화 |
| 23 | EKS Pod Identity | IAM 재사용·association 재생성 |
| 24 | SSR 웹 EKS Deployment | 서버 렌더링 실행 환경 |
| 25 | GPU 1대 평일 8h, 4주 160h 기준 | 학습·서빙 합산, 대수별 적산 |
| 26 | 영역별 성능 목표 분리 | 숫자는 모델·기종·실측 후 합의 |
| 27 | Ambient+mTLS | L7·AuthorizationPolicy 후속 협의 |
| 28 | 동기 REST+JSON/OpenAPI | 계약·mock·독립 검증 |
| 29 | S3 입력→파싱→청킹→임베딩→Qdrant | 형식 보류, 별도 chunk 파일 미저장 |
| 30 | GPU 비가동 시 검색 제공 | 답변 생성만 중단 |
| 31 | 초기 SQL 버전 관리 | 실행 방식 후속 결정 |
| 32 | 세 관측 신호 28일 보관 | 4주 기록·실측 용량 산정 |

## 20. 다음 구체화에서 확인할 항목

첫째, Document 스냅샷·현재 권한 재검증, RAG 검색/생성, ABSA 보고서 요청의 공유 입력·출력 예시를 풀스택이 먼저 작성한다. 승인·보관·권한 회수의 예외를 검증한다.

둘째, 실제 호출 관계로 L7을 다시 확인한다. JWT·경로/메서드 정책·프록시 retry/timeout·HTTP 관측을 앱·ingress·waypoint 중 어디서 처리할지 보안 담당과 정한다. 모든 서비스의 waypoint·AuthorizationPolicy를 미리 확정하지 않는다.

셋째, quota와 리전·기종·모델이 정해지면 상시 672시간과 전체 시간제 운영안을 실제 단가로 비교한다. KFP·관측·Qdrant를 포함한 CPU 요청량, 저장 증가량, NAT·전송·백업 비용을 넣어 $500 충족 여부를 판정한다.

넷째, 대표 문서와 권한 시나리오로 10일 독립 검증의 증거를 고정한다. 미실행 시험은 통과로 기록하지 않는다. 이 문서의 배포 단위·이벤트 이름·namespace·상태명은 상세 계약을 만들기 위한 제안이다.

### 20.1 API 계약 초안

아래 URL·필드는 검토안이다. 실제 연동에는 풀스택이 제공하는 공통 예시를 사용한다. 사용자 신원·workspace는 인증된 문맥으로 검증하며 body의 user_id를 그대로 신뢰하지 않는다. 내부 호출은 서비스 신원과 사용자 문맥을 구분한다.

| 호출 제안 | 요청의 핵심 | 응답·완료 조건 |
| --- | --- | --- |
| POST /internal/v1/documents/access-check | 인증된 사용자 문맥, 문서 ID·버전 목록, read/search 목적 | 문서별 허용 여부·현재 문서/ACL 버전. 거부된 본문은 미포함 |
| GET /internal/v1/documents/{id}/index-input | 지정된 확정 문서 버전 | S3 참조·MIME·hash·메타데이터·ACL 버전. 스냅샷 미준비 상태 구분 |
| POST /v1/rag/search | query, 제한된 검색 filter, top-k | 권한 재검증을 마친 제목·snippet·출처·문서 버전 |
| POST /v1/rag/answers | query·허용된 대화 세션 참조 | 생성 가능 상태·답변/stream·출처. GPU 미준비 상태 구분 |
| GET /internal/v1/rag/index-status/{id} | 문서 ID·버전 | queued/processing/indexed/failed와 안전한 오류 코드 |
| POST /internal/v1/reports/absa-weekly | 게임·기간·집계 버전·지표·멱등 키 | 생성 문서 ID·상태. 작성자/책임자 규칙 합의 후 제출 연결 |

반환할 표준 오류는 인증 실패, 접근 거부, 문서 버전 불일치, 입력 미준비, GPU 미준비, 외부 호출 제한, 재시도 가능한 처리 실패를 구분한다. 세부 HTTP 코드·응답 envelope·timeout 값은 OpenAPI에서 고정한다. timeout만으로 원격 변경이 취소됐다고 가정하지 않고 변경 요청에 멱등 키를 사용한다.

### 20.2 이벤트와 인덱싱의 완료 기준

스냅샷 작업 상태 제안은 REQUESTED → WRITING → READY 또는 RETRYABLE_FAILED다. READY는 객체 존재뿐 아니라 지정 문서 버전·content hash가 맞는 상태다. Ready 이벤트에 객체 참조를 포함하되 본문은 싣지 않는다.

RAG 작업 상태 제안은 QUEUED → PARSING → EMBEDDING → UPSERTING → INDEXED이며 실패 시 마지막 성공 지점과 오류 분류를 남긴다. 이는 운영 추적 상태이고 청크 파일을 별도 저장한다는 의미가 아니다. Qdrant upsert와 rag DB 상태 갱신 사이 실패에도 안정 ID로 재실행할 수 있어야 한다.

본문 인덱싱과 ACL 갱신이 경합할 수 있으므로 문서별 처리 직렬화·버전 비교·최신 ACL 재조정 중 구현 방법을 정한다. 오래된 본문 작업이 최신 권한 projection을 덮어쓰지 않도록 시험한다. 회수·삭제된 문서는 최종 권한 검사에서도 차단하고, 인덱스의 이전 본문 버전 노출 기준도 Document와 합의한다.

### 20.3 namespace·자원 소유권

네임스페이스는 쿠버네티스 리소스를 논리적으로 묶는 단위다. 네임스페이스를 나눠도 노드가 자동으로 늘어나지 않는다. CPU 노드 한 대에서 시작하고 필요하면 Karpenter가 추가 노드를 생성한다. GPU가 필요한 Pod는 GPU NodePool에 배치한다.

| 네임스페이스 | 구성 요소와 역할 |
| --- | --- |
| `kubeflow` | 독립형 Kubeflow Pipelines(KFP)와 KServe 컨트롤러를 두는 방향이다. KFP는 학습 파이프라인을 관리한다. KServe는 모델 서버를 관리한다. |
| `absa` | ABSA API, Steam 리뷰 수집·분석 배치, ABSA 모델 서버를 둔다. ABSA 학습 Job도 이곳에서 실행하는 것을 목표로 한다. |
| `chat` | LLM 모델 서버를 둔다. RAG API와 인덱싱 워커도 여기에 함께 두는 안이며 최종 배치는 아직 정하지 않았다. |
| `papers` | SSR 웹, Identity API, Document API를 둔다. |
| `observability` | Prometheus, Grafana, Loki, Tempo, Alloy 등 관측 도구를 둔다. |
| `istio-system` | Istio 제어 구성 요소와 게이트웨이를 둔다. |
| `kube-system` | EKS 및 Kubernetes 기본 구성 요소를 둔다. |

KServe 컨트롤러의 설치 네임스페이스와 모델 서버가 실행되는 네임스페이스는 구분한다. `kubeflow`의 컨트롤러가 `absa`와 `chat`의 모델 서버를 관리하는 방향이다. KServe 공식 설치 예시의 기본 네임스페이스와 다를 수 있으므로 선택할 버전의 매니페스트·RBAC·설정을 검증한다.

독립형 KFP의 제어 구성 요소는 `kubeflow`에 두고 ABSA 학습 Job은 `absa`에서 실행하는 것이 목표다. 독립형 KFP가 선택한 버전과 설치 방식에서 다른 네임스페이스 실행을 지원하는지, 필요한 권한과 ServiceAccount·스토리지 접근이 맞는지 먼저 검증한다. 지원하지 않으면 실제 실행 위치를 조정한다.

서로 다른 네임스페이스의 서비스 간 연결은 Kubernetes DNS와 Service로 구성한다. 네임스페이스별 ServiceAccount·IAM·RBAC와 Istio Ambient 편입을 확인한다. ABSA 모델 서버와 LLM 서버에는 GPU 요청·taint toleration 등을 설정한다. 네임스페이스 분리만으로 보안 격리나 HA가 보장되지는 않는다. Qdrant와 RAG API·워커의 최종 네임스페이스, Argo CD·Karpenter·External Secrets 등의 설치 위치는 후속 결정이다.

## 21. 근거 자료

사용자 결정: 이 대화의 인터뷰·설계 질문 1~32와 2026-11-29까지의 수정이 최우선이다.

제품 요구: Papers_기획서_v5.2.0.pdf, 본문 작성일 2026-11-26. 서비스·권한·RAG·ABSA·기능 마감을 참조했다. 기존 팀 구성과 ALB 등은 대화의 수정으로 대체했다.

공식 문서는 이 대화에서 2026-11-29까지 확인했다. 구현 시 선택 버전·리전의 기능 지원과 가격을 다시 확인한다.

- [S1] EKS API endpoint: https://docs.aws.amazon.com/eks/latest/userguide/cluster-endpoint.html
- [S2] Karpenter 운영: https://docs.aws.amazon.com/eks/latest/best-practices/karpenter.html
- [S3] Istio 모드: https://istio.io/latest/docs/overview/dataplane-modes/ · L7: https://istio.io/latest/docs/ambient/usage/l7-features/
- [S4] OTEL HTTP metrics: https://opentelemetry.io/docs/specs/semconv/http/http-metrics/
- [S5] Outbox: https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
- [S6] SNS→SQS: https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html
- [S7] Ingestion pipeline: https://developers.llamaindex.ai/python/framework/module_guides/loading/ingestion_pipeline/
- [S8] Qdrant payload: https://qdrant.tech/documentation/manage-data/payload/
- [S9] KServe Standard: https://kserve.github.io/website/docs/admin-guide/kubernetes-deployment
- [S10] Pod Identity: https://docs.aws.amazon.com/eks/latest/userguide/pod-identities.html
- [S11] ESO Parameter Store: https://external-secrets.io/latest/provider/aws-parameter-store/ · Ready: https://external-secrets.io/latest/api/externalsecret/
- [S12] Step Functions·CodeBuild: https://docs.aws.amazon.com/step-functions/latest/dg/connect-codebuild.html · VPC: https://docs.aws.amazon.com/codebuild/latest/userguide/vpc-support.html
- [S13] EKS backup: https://docs.aws.amazon.com/aws-backup/latest/devguide/eks-backups.html
- [S14] EKS restore: https://docs.aws.amazon.com/aws-backup/latest/devguide/restoring-eks.html
- [S15] EKS pricing: https://aws.amazon.com/eks/pricing/
