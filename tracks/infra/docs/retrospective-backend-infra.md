# Papers 백엔드·인프라 아키텍처 설계 및 의사결정 회고록

- **작성 기준일**: 2026년 12월 26일 (저장소 `main` 코드 및 실제 운영·실험 실측 근거 기반)
- **프로젝트**: 구름 AI Campus Prism 1기 3차 최종 프로젝트 — **Papers**
- **나의 역할**: **백엔드 전체 MSA·데이터 경계 아키텍처 설계 + AWS 클라우드·EKS·GitOps·관측성·AI 추론 인프라 총괄 설계 및 구축·검증**
- **문서 목적**: 프로젝트의 핵심 아키텍처 설계, 구축 과정에서 마주한 기술적·비용적·운영적 트레이드오프와 갈등, 최종 의사결정 근거 및 정량 검증 결과를 회고·경험 정리용으로 기록한다.

---

## 1. 프로젝트 기본 소개 및 핵심 성과

### 1.1 Papers는 어떤 서비스인가
**Papers**는 교육 회사를 위한 **사내 문서·협업 + LMS 학습 데이터 분석 + 권한 기반 RAG 검색(오목이) + 자체 GPU 기반 AI 모델 평가(AI Lab)** 통합 플랫폼이다.
- **업무 성격이 극단적으로 다른 워크로드가 한 시스템에 공존한다**:
  - 짧은 지연이 중요한 문서 CRUD·승인 워크플로(`papers-web`, `identity`, `document`)
  - 대량 학습 로그 수집·사전 집계·PDF 내보내기·학부모 메일 발송(`lms-web`, `lms-api`, 비동기 워커 7종)
  - 사용자 문서 권한을 실시간 검증해야 하는 RAG 검색·답변(`omoki-api`, `omoki-indexer`, `qdrant`)
  - 15GB급 LLM 가중치 로딩과 고비용 GPU 추론이 필요한 모델 평가 및 튜터 챗봇(`ailab-api`, `llm-gateway`, `vllm-*`)

### 1.2 핵심 정량 성과 한눈에 보기

| 영역 | 핵심 성과 (모두 실운영·실측 기반) |
|---|---|
| **클라우드 비용 (FinOps)** | 4주 예산 `$500` 대비 12월 1~23일 실제 사용액 **`$129.26`** (월말 환산 ~65% 여유). EKS 컨트롤 플레인 **`-70.1%`**, 기본 CPU ARM+시간제 **`-75.8%`**, GPU 상시 대비 **`-94.8%`**, CloudWatch **`$0.03`**, 주말 종료일 고정비 **`$0.72/일`** |
| **재해 복구 (DR RTO/RPO)** | 매일 클러스터 완전 삭제 후 재구축(`EKS Stop → Start`) 운영. `prepare-vpc-origin` 병렬화로 클러스터 레벨 RTO **`39분 33초 → 33분 15초 (-15.9%)`** 단축 (병렬 구간 `-29.9%`, 최종 트래픽 전환 `9초`). 계획 중단 `RPO = 0` |
| **서비스 메시 & 보안** | Istio Ambient Mesh(`1.32.1`) 데이터플레인 **`49m CPU / 131Mi RAM`** (26개 앱 파드 Sidecar 추정 대비 **메모리 ~90~93.7% 절감**), hop당 지연 **`1.02 ~ 1.34ms`**. L7 `AuthorizationPolicy` 4종 비인가 `403` 차단 실증 |
| **가용성 & 장애 격리** | 롤링 배포 중 `5xx` **`5건(0.20%) → 0건(0.00%)`** (`preStop 5초` 튜닝). `identity` 503 장애 시 3배 Retry Storm(`150건`)을 Circuit Breaker(`cb-identity`)로 **`5건(-96.7%)`** 차단 및 Fail-Fast **`-80.7%`**. Spot 노드 강제 드레인 시 `PDB(maxUnavailable: 1)` 동시 축출 5회 차단 실증 |
| **부하 & 오토스케일링** | 외부 웹·API `133.52 RPS` (26,722건, 에러 0%, P95 `376.95ms`) + `document` HPA `1→3→1`. 내부 `lms-api` `402.84 RPS` (36,264건, 에러 0%, P95 `153.06ms`) + Karpenter `cpu-spot` **`34.9초` Ready / `6분 20초` 자동 회수** |
| **AI/LLM 추론 튜닝** | GPU 2장 물리 분리(`vllm-shared` 가드레일 + `vllm-ailab-qwen14b` 본 답변) 바둑이 A/B 실측에서 KV 캐시 여유(`25.9%`) 발견 → `--max-num-seqs 16 → 32` 튜닝으로 **GPU 추가 비용 `$0`으로 동시성 24 TTFT P95 `-67.6%` (`12.17s → 3.94s`), 최대 처리량 `+46.2%` (`45.2 → 66.1 Turns/min`)** 달성 |

---

## 2. 전체 백엔드·인프라 아키텍처 설계

```mermaid
flowchart LR
    U[사용자] --> DNS[Route 53] --> CF[CloudFront]
    CF -->|VPC Origin| NLB[단일 사설 NLB] --> IG[Istio Ingress Gateway]
    CF -->|OAC| S3PUB[S3 · 점검페이지/영상/정적 산출물]
    IG --> WEB[Papers Web · LMS Web · Argo CD · Grafana]
    IG --> API[Identity · Document · LMS API · Omoki · AI Lab]
    API --> DB[(RDS MySQL 8.4 LTS\n서비스별 스키마 5개 분리)]
    API --> EDA[Outbox → SNS → SQS → DLQ 6종]
    EDA --> WRK[Omoki Indexer · Document Receivers · Mail/Export Workers]
    WRK --> Q[(Qdrant PVC)]
    API --> LGW[llm-gateway · CPU LiteLLM]
    API --> AGW[lms-absa-gateway · LMS 격리 프록시]
    LGW --> V1[GPU 1번: vllm-shared\nQwen3-14B-FP8 · max-num-seqs 32]
    AGW --> V1
    LGW --> V2[GPU 2번: vllm-ailab-* 4종 스왑]
    API --> EXT[DeepSeek API · OpenAI Embeddings]
```

내가 전체 백엔드·인프라를 설계할 때 관통한 4가지 원칙은 다음과 같다.
1. **수명과 책임의 분리**: 영속 데이터(`foundation`, `data`)와 일회성 컴퓨팅(`cluster`, `platform`), 짧은 API 요청과 긴 비동기 워커, 일반 ARM64 CPU와 고가 AMD64 GPU를 물리적·논리적으로 분리한다.
2. **계층별 Zero-Trust 방어**: 네트워크(비공개 서브넷 + VPC Origin), 서비스 메시(L4 `STRICT` mTLS + L7 `AuthorizationPolicy`), AWS IAM(OIDC + Pod Identity), 애플리케이션(Fail-Close 세션·문서 권한)을 서로 대체하지 않고 계층별로 쌓는다.
3. **추측이 아닌 실측 기반 의사결정**: "좋아 보이는 기능"을 무조건 넣지 않고, 먼저 부하·장애를 실측해 실제 병목과 수치를 확인한 뒤 도입·튜닝 여부를 결정한다.
4. **지속 가능한 FinOps와 관측성**: 비용 절감을 일회성 이벤트가 아닌 자동화(시간제 클러스터·유휴 2분 회수·일일 비용 봇)로 만들고, Metrics·Logs·Traces 3축을 연결해 1분 내 원인을 특정한다.

---

## 3. 핵심 의사결정 및 트레이드오프 갈등 상세 기록

프로젝트를 진행하며 실제로 가장 치열하게 고민하고 갈등했던 **12가지 핵심 의사결정**을 4개 영역으로 정리한다.

---

### [영역 A] 백엔드 아키텍처 & 데이터 경계

#### 결정 1. 단일 RDS MySQL 내 스키마·계정 분리 vs 서비스별 물리 DB 분리
- **상황 및 갈등**: 5개 서비스(`identity`, `document`, `lms`, `ailab`, `omoki/rag`)가 각자 데이터를 소유하는 MSA를 설계할 때, 정석대로 서비스별 RDS 인스턴스 5개를 띄우면 물리 장애는 격리되지만 월 고정 DB 비용과 백업·파라미터 관리 부담이 5배로 폭증한다. 반대로 하나의 DB 스키마를 공유하면 교차 JOIN이 생겨 서비스 경계가 무너진다.
- **최종 결정**: **단일 RDS MySQL 8.4 LTS(`db.t4g.micro`) 인스턴스 위에 서비스별 스키마 5개와 전용 DB 계정을 분리**하고, **교차 스키마 JOIN·외래 키 금지(타 서비스 엔티티는 ID만 저장, 연동은 REST API 또는 이벤트)**를 팀 규약으로 확정했다.
- **실제 결과**: 23일간 RDS 비용을 **`$13.93`**으로 억제하면서도 코드상 데이터 소유권 경계를 완벽히 지켰다.
- **트레이드오프 및 회고**: 물리 DB 장애나 커넥션 경합은 여러 서비스에 동시 영향을 줄 수 있는 한계를 명확히 인지했다. 트래픽이 커지는 단계에서는 스키마와 계정이 이미 분리되어 있으므로 별도 물리 RDS로 무리 없이 떼어낼 수 있는 "확장 가능한 타협"이었다.

#### 결정 2. `document → identity` 동기 인증 결합(Fail-Close) vs Fail-Open / JWT 캐싱
- **상황 및 갈등**: `document`의 모든 요청이 `identity (/v2/auth/me)`를 동기 호출(5초 타임아웃)하는 구조라, `identity`가 흔들리면 `document` 전체가 영향을 받는다. "그렇다면 `identity`가 죽었을 때 `document`가 어떻게 동작해야 하는가?"를 놓고 가용성(Fail-Open/캐시)과 보안(Fail-Close) 사이에서 고민했다.
- **최종 결정**: 사내 문서 시스템은 퇴사자 비활성화, 부서/역할 권한, 강제 비밀번호 변경, CSRF 토큰 검증이 필수이므로 **인증의 기본 원칙은 완전한 Fail-Close(`503 IDENTITY_UNAVAILABLE`)를 유지**하기로 했다. 대신 "느린 Fail-Close(5초 행)"로 `document`까지 동반 마비되는 부작용은 인프라 계층의 **Istio Retry + Circuit Breaker(`cb-identity`)**로 차단하는 전략을 택했다.
- **회고 및 확장 방향**: 보안 원칙을 지키는 것이 최우선임을 확인했고, 향후 동시 접속이 더 커지면 `identity` `replicas >= 2` 이중화 + 프론트엔드 `401` vs `503` 분리 UX(편집 내용 보호) + 보안 트랙과 합의된 짧은 만료 시간(5~10분)의 JWKS 로컬 JWT 검증으로 점진 전환하는 로드맵을 정리했다.

#### 결정 3. 비동기 이벤트 정합성: 표준 SNS/SQS + Outbox + Transactional Inbox + CQRS 2단계
- **상황 및 갈등**: LMS 학습 로그·수강평·문서 변경 인덱싱·PDF 내보내기·학부모 메일을 동기 API로 묶으면 장애가 연쇄 전파된다. 비동기로 풀자니 ① DB 커밋과 메시지 발행 사이의 불일치, ② 표준 SNS/SQS의 중복·역순 전달, ③ 대량 `video_heartbeat` 메시지가 일반 학습 로그 처리를 막는 병목이 문제였다.
- **최종 결정**:
  - **발행 측(Outbox)**: 원본 변경과 Outbox 기록을 같은 DB 트랜잭션에 남기고, 별도 워커가 `FOR UPDATE SKIP LOCKED` + `60초 lease_token`으로 At-Least-Once 발행한다.
  - **큐 분리**: SNS 필터 정책으로 대량 `재생·응답 상세` 큐와 기본 큐를 분리하고, 실패 메시지는 6개 전용 DLQ로 격리해 Grafana CloudWatch 알람 + 수동 Redrive 런북으로 운영한다(무한 자동 재처리 금지).
  - **소비자 측 멱등성(Transactional Inbox)**: `document-lms-receiver`는 `document_inbox` 테이블에 `(event_id, consumer_name)` 복합 키로 `ON DUPLICATE KEY UPDATE` + `FOR UPDATE` 락을 걸어 중복 실행을 원천 차단하고, 하위 사본·집계 테이블도 모두 `ON DUPLICATE KEY UPDATE` 업서트를 적용했다.
  - **조회 분리(CQRS 2단계)**: 물리 DB 분리나 Event Sourcing 같은 과잉 설계 대신, 같은 MySQL 스키마 안에 보고서용 사전 집계 테이블을 두는 실용적 CQRS 2단계를 선택했다.
- **실제 결과**: 12월 17일 검증에서 Outbox 4건 발행 → 큐 분리 → Document Inbox 4건 멱등 처리 및 중복 재전송 0건 확인. 12월 22일 실운영 학부모 메일 DLQ 7건 감지(`Firing`) → 확인·Purge → `Normal` 복구까지 전체 루프를 실증했다.

---

### [영역 B] 클라우드 인프라 & 비용 최적화 (FinOps)

#### 결정 4. 도쿄(`ap-northeast-1`) → 버지니아(`us-east-1`) 전면 리전 이전 vs EKS만 이전 + VPC Peering
- **상황 및 갈등**: 12월 15일, 도쿄 리전에서 `g6.xlarge` Spot GPU 재고 부족과 쿼터 제약이 발생했다. "모든 리소스를 버지니아로 전면 이전할 것인가, 아니면 EKS만 버지니아로 옮기고 도쿄 RDS/S3와 VPC Peering으로 연결할 것인가?"를 두고 크게 갈등했다.
- **트레이드오프 분석**:
  - *VPC Peering 혼합안*: 이전 작업은 적지만, 모든 DB 조회·S3 전송마다 리전 간(Cross-Region) 데이터 전송비(`$0.02/GB`)와 `~150ms` 왕복 지연이 상시 발생하고, 두 리전을 동시에 관리해야 하는 운영 복잡도가 치솟는다.
  - *전면 이전안*: 한국 사용자 기준 공인 RTT가 `~40ms → ~180ms`로 늘어나고 하루 동안 전체 이관 작업을 수행해야 하지만, 클러스터·DB·S3·GPU가 같은 리전에 모여 **내부 지연 `< 5ms`, 리전 간 전송비 `$0`, GPU 가격·재고 대폭 개선**을 얻는다.
- **최종 결정**: **버지니아(`us-east-1`) 전면 이전**을 결단했다. 단, Terraform `state`/`plan` S3 버킷(`papers-tf*`)은 빈도가 낮고 이동 리스크가 크므로 도쿄에 유지하고, 도쿄 잔여 리소스를 전수 정리해 이중 과금을 차단했다.
- **실제 결과**: 외부 `k6` 테스트에서 한국 → 버지니아 왕복을 포함하고도 P95 `376.95ms`로 실사용에 전혀 무리가 없었고, Spot GPU 2대 동시 확보 및 모델 15.21 GiB S3 다운로드 2분 9초(`NAT $0`)를 안정적으로 달성했다.

#### 결정 5. 일일 `EKS Stop → Start` 시간제 운영 + NAT Gateway 수명 이동 + RTO 병렬 단축
- **상황 및 갈등**: 개발·검증 환경에서 EKS 컨트롤 플레인(`$0.10/hr`), 기본 노드, NAT Gateway(`$0.045/hr`)를 24시간 켜두면 사용하지 않는 야간·주말 비용이 예산의 70%를 차지한다. 하지만 클러스터를 매일 지웠다가 다시 만들면 ① Qdrant·Prometheus·Grafana 영속 데이터 유실 위험, ② 매일 40분 가까운 재기동 대기 시간, ③ 종료 중 실패 시 잔여 자원 과금 위험이 따른다.
- **최종 결정 및 개선 과정**:
  1. Terraform을 영속 계층(`bootstrap-*`, `foundation`, `data`)과 일일 종료 계층(`cluster`, `platform`)으로 분리하고, **NAT Gateway와 EIP를 `foundation`에서 `cluster`로 이동**해 야간 NAT 시간 요금까지 차단했다.
  2. `EKS Stop`에서 `papers.io/velero-backup=required` 라벨 기준으로 필수 PVC를 Velero 백업 + AWS EBS 스냅샷 교차 확인 후에만 destroy를 실행하도록 안전장치를 걸었다. (12월 11일 `ec2:DeleteTags` 권한 누락으로 5단계 EBS 정리가 건너뛰어진 장애를 겪은 뒤 destroy IAM 정책을 보완해 생성·삭제 권한 대칭 원칙을 확립했다.)
  3. `EKS Start`의 단계별 초 단위 로그를 분석해 **`6. Velero/Argo CD`(11m 28s)와 `7. CloudFront VPC Origin`(10m 35s)이 직렬 누적(22m 03s)**되는 병목을 발견, `prepare-vpc-origin`을 병렬 분리해 **전체 RTO를 `39m 33s → 33m 15s`(-15.9%, 병렬 구간 -29.9%, 최종 전환 9초)**로 단축했다.
  4. 클러스터 재기동 직후 HPA 초기 메트릭 지연으로 Argo CD `root`가 `OutOfSync`로 빠지던 문제를 `root-app.yaml` `syncPolicy.retry` + HPA `sync-wave: "1"`로 영구 해소했다.
- **실제 결과**: 12월 1~23일 EKS 컨트롤 플레인 비용 **`$16.52`**(상시 `$55.20` 대비 **`-70.1%`**), 주말 완전 종료일 일일 총비용 **`$0.72/일`** 달성.

#### 결정 6. Step Functions + 상시 러너 → GitHub Actions + Private VPC CodeBuild 러너 + GitHub OIDC
- **상황 및 갈등**: 초기 설계는 AWS Step Functions + CodeBuild 프로젝트 3개로 종료·복구를 오케스트레이션하려 했으나, ① Terraform 코드·실행 이력이 GitHub Actions와 AWS 콘솔로 이원화되고, ② Private EKS API에 접근하려면 VPC 내부 러너가 필요한데 상시 Self-hosted EC2 러너를 두면 유휴 비용과 보안 패치 부담이 생기며, ③ IAM 권한을 너무 좁히면 `foundation` 변경·삭제 시마다 권한 에러("닭과 달걀 문제")가 터졌다.
- **최종 결정**: 오케스트레이션을 **GitHub Actions(`concurrency: papers-eks-lifecycle`)로 일원화**하고, 일반 AWS API 작업은 무료 `ubuntu-latest`에서, **Private EKS API 접속이 필요한 단계만 일회성 Private VPC CodeBuild GHA 러너(`papers-gha-runner`, 유휴 비용 `$0`)**에서 실행하도록 분리했다. 실제 AWS 권한은 CodeBuild 역할이 아닌 **GitHub OIDC(`plan`/`apply`/`destroy`/`bootstrap` 4개 역할)**로 최소 권한 분리했다.
- **실제 결과**: 23일간 CodeBuild 비용 **`$2.71`**, 장기 AWS 액세스 키 0개 유지, 전체 수명주기 이력을 GitHub Actions 한 곳에서 추적할 수 있게 됐다.

#### 결정 7. ARM64(`t4g.xlarge`) 전환 · RDS 8.4 LTS 업그레이드 · S3 Gateway Endpoint · CloudWatch 로그 억제
- **상황 및 갈등**: 비용을 깎기 위해 여러 세부 영역에서 호환성·운영 편의성과의 트레이드오프를 조율했다.
  - **ARM64(`t4g.xlarge`) vs x86(`t3.xlarge`/`m7i.xlarge`)**: ARM64는 시간 단가가 19.2%~48.4% 저렴하지만, GitHub Actions 기본 러너(`amd64`)에서 빌드·Trivy 스캔 시 아키텍처 불일치(실제로 PR #256에서 Trivy `amd64` 러너 vs `arm64` ECR 매니페스트 실패 및 `ecr:GetDownloadUrlForLayer` 누락 3연속 장애 발생)를 해결해야 했다. → 전 7종 앱 빌드와 `TRIVY_PLATFORM: linux/arm64`를 일관되게 통일해 해결.
  - **RDS MySQL 8.0 → 8.4 LTS**: 비용 점검 중 `8.0.46`에 Extended Support 추가 요금이 붙는 것을 발견. 9.x Innovation 대신 8.4 LTS 인플레이스 업그레이드 + `open-source-rds-extended-support-disabled`로 과금을 차단했다. (1차 apply에서 파라미터 그룹 선삭제 실패를 겪고 "새 그룹 추가 → 전환 → 옛 그룹 삭제" 3단계 패턴 확립.)
  - **S3 Gateway Endpoint**: GPU 기동마다 15.21 GiB 모델 다운로드가 NAT(`$0.045/GB`, 회당 `$0.68`)를 타지 않도록 VPC private route table에 연결해 모델 전송 NAT 처리비 `$0` 달성.
  - **CloudWatch 로그 비활성화**: 앱 로그·메트릭은 이미 Loki·Prometheus·Tempo(S3)에 수집 중인데 EKS 컨트롤 플레인 5종 로그와 CodeBuild 플랫폼 로그가 중복 과금되고 있었다. 사고 추적용 컨트롤 플레인 로그 상실이라는 트레이드오프를 인지한 상태에서, 개발·검증 환경 우선순위에 따라 양쪽 모두 비활성화해 **23일간 CloudWatch 총비용 `$0.03`**을 달성했다.

---

### [영역 C] 서비스 메시, 보안 & 장애 복원력 (Resilience)

#### 결정 8. Istio Ambient Mesh(Sidecarless) + Waypoint L7 `AuthorizationPolicy` 4종
- **상황 및 갈등**: 단일 기본 CPU 노드(`t4g.xlarge`, 16 GiB)에 30개 이상의 시스템·앱 파드를 올려야 하는 제약 속에서, 기존 Istio Sidecar 방식을 쓰면 26개 앱 파드마다 Envoy 프록시(`50~80Mi` × 26 = **`1.3 ~ 2.1 GiB`**)가 붙어 기본 노드를 1대로 유지할 수 없었다. 그렇다고 메시를 포기하면 Zero-Trust mTLS와 L7 인가를 구현할 수 없다.
- **최종 결정**: **Istio Ambient Mesh `1.32.1`**(노드당 L4 `ztunnel` 1개 + 네임스페이스당 L7 `Waypoint` 1개)을 채택하고, `STRICT` mTLS 및 L7 `AuthorizationPolicy` 4종(`document-internal`, `qdrant`, `llm-gateway`, `vllm-shared`)을 적용했다.
- **실제 결과 (`EXP-05`, `DEV-02`)**: 데이터플레인 실사용량 **`49m CPU / 131Mi RAM`**(Sidecar 대비 **메모리 ~90~93.7% 절감**), Tempo 4-hop 실측 Waypoint 추가 지연 **`1.02 ~ 1.34ms`/hop**, 비인가 내부 호출 4종 모두 `403 RBAC: access denied` 차단 실증.

#### 결정 9. 서킷 브레이커 선제 도입 보류 → 실측 근거 확보 후 정식 도입 & `preStop` 5초 튜닝
- **상황 및 갈등**: `DEV-06` 1차 진행 시 `PDB`와 `Timeout/Retry`는 바로 적용했지만, **Circuit Breaker(`DestinationRule`)는 "아직 과부하 장애를 재현하지 않은 상태에서 임의 수치로 넣으면 설득력이 없다"고 판단해 의도적으로 보류**했다. 또한 롤링 배포나 Spot 중단 시 실제로 5xx가 발생하는지도 추측하지 않고 직접 실험으로 검증하기로 했다.
- **실측으로 얻은 결정적 근거 및 조치**:
  1. **`EXP-06` (Retry Storm → Circuit Breaker)**: `identity`의 `attempts: 2` 재시도 정책이 실제 503 장애 시 클라이언트 50건 요청을 **업스트림 `150건(3.0x)`으로 증폭**시키는 것을 실측했다. `DestinationRule` (`cb-identity`, `consecutive5xxErrors: 5`, `baseEjectionTime: 30s`) 적용 후 **업스트림 도달 `5건(-96.7%)`, 호출 측 응답 `2,501ms → 483ms(-80.7% Fail-Fast)`**을 증명한 뒤 정식 PR(#334)로 반영했다.
  2. **`EXP-02` (무중단 롤링 배포 → `preStop` 5초)**: `lms-api` 50 RPS × 50초(2,500건) 롤링 재시작 중 `preStop` 미적용 시 **`5xx` 5건(0.20%)**이 실제 발생함을 확인했고, `lifecycle.preStop` 5초 적용 후 **`0건(0.00%)`**으로 100% 해소해 `lms-api`·`document`·`identity`에 정식 반영했다.
  3. **`EXP-01` (Spot 강제 드레인 Chaos)**: 431.68 RPS 부하 중 Spot 노드 강제 드레인 시 `PDB(maxUnavailable: 1)`가 2개 파드 동시 축출을 5회 차단하고 40초간 순차 이전하는 것을 검증했으며, 드레인 직후 Keep-Alive 절단 `5xx(2.87%)`를 보완하기 위해 `internal-retry-lms-api` `VirtualService`를 추가했다.

#### 결정 10. SSM Bastion(`t4g.nano`) & CloudFront VPC Origin 통합 진입점
- **상황 및 갈등**: `EKS Stop`으로 클러스터가 내려간 시간에도 개발·운영자가 비공개 RDS에 접근해야 했는데, RDS를 Public으로 열면 보안 사고 위험이 크고 Kubernetes Job만 쓰면 EKS가 꺼져 있을 때 접속할 수 없다. 또한 외부 진입점도 서비스마다 공개 ALB를 두면 비용과 인증서 관리 포인트가 늘어난다.
- **최종 결정**: 공개 IP가 없는 **`t4g.nano` SSM Session Manager Bastion**을 `data` 수명에 두어 EKS 상태와 무관하게 안전한 포트 포워딩 DB 접근을 확보했고, 외부 진입은 **CloudFront VPC Origin → 단일 사설 NLB → Istio Gateway**로 통합하고 정적 산출물·Storybook은 별도 S3 + CloudFront로 분리했다.

---

### [영역 D] AI/LLM 추론 인프라 & 관측성 (Observability)

#### 결정 11. GPU 2장 물리 분리 & 실험 폐기 후 재설계 → vLLM `--max-num-seqs 16 → 32` 튜닝
- **상황 및 갈등**: `us-east-1` G/VT 8 vCPU 쿼터(`g6.xlarge` 2대 한도)에서 4개 서비스(`omoki`, `ailab`, `document`, `lms-absa`)의 LLM 추론과 AI Lab 4종 후보 모델 평가를 모두 수용해야 했다.
  - **1차 갈등 (실험 설계 자기 비판)**: 처음에는 `vllm-shared`에 `max_tokens: 128` 단독 부하를 걸어 테스트했으나, **"KV 캐시가 9.1%밖에 안 남았는데 `--max-num-seqs 16` 임의 상한에 막힌 데다 실제 바둑이(입력·출력 가드레일 3회 직렬 호출) 경로도 아니므로 무의미하다"**고 판단해 1차 결과를 과감히 폐기했다.
  - **2차 갈등 (GPU 1장 공유 vs 2장 물리 분리)**: 이어 실제 `Badugi` 클래스로 GPU 1장 공유 테스트를 돌렸더니 동시성 24에서 `output_guard`가 본 답변 대기열 맨 뒤로 밀려 P95 `9.93s`로 폭증했다. 실제 AI Lab 구성대로 **GPU 1번(`vllm-shared`, 가드레일 전용) + GPU 2번(`vllm-ailab-qwen14b`, 본 답변 전용)**으로 물리 분리해 재실측하자 가드레일 비중이 `8.8~12.2%`(`output_guard` P95 `1.24s`)로 안정화됐다.
  - **3차 발견 (KV 캐시 유휴 → 파라미터 튜닝)**: 2장 분리 실측에서도 GPU 2번 KV 캐시 피크가 `25.9%`(74% 여유)에 불과한데 `--max-num-seqs 16` 때문에 동시성 24에서 `TTFT P95`가 `12.17s`로 꺾이는 것을 발견했다.
- **최종 결정 및 검증 (`EXP-03`)**: GPU 추가 증설 대신 `vllm-shared`와 `vllm-ailab-qwen14b`의 **`--max-num-seqs`를 `16 → 32`로 상향**해 재실측했다.
  - **결과**: **GPU 추가 비용 `$0`**으로 동시성 24 **`TTFT P95 12.17s → 3.94s (-67.6%)`**, 처리량 `45.2 → 54.9 Turns/min (+21.5%)`, 동시성 32 **`66.1 Turns/min` (`100%` 성공, 기존 피크 대비 `+46.2%`)**을 달성하고 코드에 정식 반영했다.
  - 아울러 LLM 추론은 일반 API와 달리 `503 Fail-Fast`보다 파라미터 튜닝·비동기 대기열·LiteLLM 외부 API Fallback Bursting이 UX에 적합하다는 아키텍처 결론을 내렸다.

#### 결정 12. 3축 관측성(Metrics·Logs·Traces) 장애 해결 & 공용 `llm-gateway` 모델 별칭 분리
- **상황 및 갈등**:
  - **트레이스 0건 & Tempo OOM**: OTel을 붙였는데 Tempo에 트레이스가 전혀 안 쌓였고, `Traces Drilldown`을 켜자 `empty ring` 500 에러와 함께 Tempo가 `OOMKilled`로 죽는 연쇄 장애를 겪었다.
  - **프록시 분리 고민**: 4개 서비스가 `vllm-shared`를 호출할 때 "트레이싱 구분을 위해 LiteLLM 프록시를 4개 띄워야 하는가?"라는 의문이 제기됐다.
- **최종 결정 및 해결**:
  1. `alloy.yaml` 4317 포트명을 `otlp-grpc` → `grpc-otlp`(`appProtocol: grpc`)로 수정해 Istio → Alloy OTLP gRPC `100% rq_error`를 해소하고, Tempo에 `metricsGenerator(local-blocks)` + `limits.memory: 1536Mi` / `GOMEMLIMIT: 1200MiB`를 적용해 OOM을 해결했다.
  2. 분산 트레이싱은 부모 스팬(`omoki-api`, `ailab-api`, `document`)으로, Prometheus 메트릭은 가상 모델 별칭(`requested_model`: `baduki-chat`, `omoki-guardrail`, `document-report`, `ailab-*`)으로 완벽히 분리되므로 **공용 `llm-gateway` 1개를 유지**하고, `lms-absa-gateway`만 `lms` 네임스페이스 L7 `AuthorizationPolicy`·토큰 격리 목적으로 분리했다.
  3. `DASH-01` 대시보드 구축 및 `EXP-04` Fault Injection(`1.8s` 지연 주입 → `trace_id: 448b78be9098796d3fc97b0a0c31c8c3` → Tempo 워터폴 병목 특정 → Loki 2개 스트림 교차 매칭)으로 1분 RCA 체계를 완성했다.

---

## 4. 종합 회고 (잘한 점, 아쉬운 점, 면접 활용 포인트)

### 4.1 잘한 점
1. **가설 → 실측 → 자기 비판(폐기) → 재검증의 데이터 기반 엔지니어링**: "서킷 브레이커를 근거 없이 먼저 넣지 않겠다", "KV 캐시가 남는 단독 LLM 테스트는 무의미하니 폐기하고 실제 바둑이 GPU 2장 분리로 다시 잰다"처럼 구색 맞추기가 아니라 실제 숫자와 운영 맥락으로 판단을 검증했다.
2. **비용·보안·가용성의 트레이드오프를 숨기지 않고 명시적으로 설계**: `Single-AZ RDS`, `일일 EKS Stop/Start`, `CloudWatch 로그 억제`, `Fail-Close 인증` 모두 대가(콜드 스타트, 복구 시간, 로그 보관 한계)를 정확히 인지하고 보완 장치(Velero 스냅샷 교차 검증, SSM Bastion, Circuit Breaker, FinOps 일일 봇)와 세트로 설계했다.
3. **IaC + GitOps + 관측성 + 카오스 검증까지 운영 루프 완성**: 클러스터를 매일 지우고 다시 띄워도 33분 만에 데이터와 대시보드까지 그대로 복구되는 완전한 재현성을 증명했다.

### 4.2 아쉬운 점 및 상용 서비스 확장 시 보완 과제
1. **단일 장애점(SPOF) 해소**: 현재 비용 제약으로 `RDS Single-AZ`, `기본 CPU 노드 1대`, `identity replicas: 1`로 운영 중이다. 실제 상용 전환 시 `RDS Multi-AZ`, `identity replicas >= 2 + PDB`, `기본 CPU 노드 2대(Multi-AZ)`로 확장해야 한다.
2. **GPU 콜드 스타트 단축**: Spot GPU 기동 + 15.21 GiB 모델 복사 + vLLM 이미지 풀·로딩에 약 10~11분이 걸린다. 상용화 시 EBS Snapshot 기반 프리워밍 AMI 또는 경량 모델(`Qwen3-4B-FP8`) 티어링 + 외부 API 피크 Bursting(LiteLLM Fallback) 결합이 필요하다.
3. **CI 보안 게이팅 고도화**: 현재 `Trivy` 이미지·IaC 스캔이 전 7종 ARM64 파이프라인에 통합되어 가시화(`exit-code: 0`) 중이며, 베이스 이미지(특히 `document` Chromium 계층) 취약점 정리 후 `CRITICAL` 차단 게이팅(`exit-code: 1`)으로 승격하는 단계가 남아 있다.

### 4.3 면접·포트폴리오 핵심 질문 매핑

| 면접 단골 질문 | Papers 프로젝트 실증 답변 키워드 |
|---|---|
| **"클라우드 비용을 어떻게 최적화했나요?"** | 4주 예산 `$500` → 23일 실제 **`$129.26`**. Terraform 수명 분리(`EKS Stop/Start`, NAT 이동)로 EKS `-70.1%`·주말 `$0.72/일`, ARM64 전환, S3 Gateway Endpoint로 모델 15.21 GiB NAT 처리비 `$0`, Spot GPU `WhenEmpty 2m`, CloudWatch `$0.03`, 일일 FinOps Lambda 봇 |
| **"Spot 인스턴스나 배포 중 장애는 어떻게 막았나요?"** | `EXP-02`: `50 RPS` 롤링 재시작 중 `5xx 5건 → 0건` (`preStop 5초`). `EXP-01`: `431 RPS` Spot 강제 드레인 시 `PDB(maxUnavailable: 1)` 동시 축출 5회 차단 + `internal-retry-lms-api` 보강 |
| **"MSA 장애 전파를 어떻게 설계·검증했나요?"** | `document → identity` Fail-Close 원칙 유지 + `EXP-06`: `attempts: 2` 재시도가 만드는 3배 Retry Storm(`150건`)을 직접 재현하고 `cb-identity` Circuit Breaker로 **`5건(-96.7%)` 차단 · Fail-Fast `-80.7%`** 입증. 비동기 작업은 Outbox + `document_inbox` 멱등성 + DLQ 6종 알람으로 격리 |
| **"Istio를 왜 Ambient Mesh로 선택했나요?"** | `EXP-05`: 26개 앱 파드 기준 데이터플레인 **`49m CPU / 131Mi RAM`**(Sidecar 대비 메모리 ~90~94% 절감), Waypoint 지연 `1.02~1.34ms`, L7 `AuthorizationPolicy` 4종 `403` 차단 실증 |
| **"LLM 서빙 성능 병목을 어떻게 분석하고 개선했나요?"** | GPU 2장 물리 분리(`vllm-shared` 가드레일 + `vllm-ailab-qwen14b` 본 답변) 실제 바둑이 A/B 테스트에서 KV 캐시 여유(`25.9%`) 발견 → `--max-num-seqs 16 → 32` 튜닝으로 **추가 비용 `$0`, 동시성 24 TTFT P95 `-67.6%`, 최대 처리량 `+46.2%` (`66.1 Turns/min`)** |
| **"장애가 나면 원인을 어떻게 찾나요?"** | Metrics(Prometheus)·Logs(Loki)·Traces(Tempo) 3축 연결. OTLP `grpc-otlp` 장애 및 Tempo OOM 직접 해결. `EXP-04`: `1.8s` Fault Injection → Tempo 워터폴 병목 특정 → 동일 `trace_id` Loki 2개 스트림 1분 RCA 실증 |
