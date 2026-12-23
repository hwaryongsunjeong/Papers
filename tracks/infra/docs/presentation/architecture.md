# Papers 백엔드·인프라 아키텍처 상세 보고서

작성 기준은 2026년 12월 23일의 저장소 `main`과 실제 운영 환경에서 완료한 부하·권한·복구 검증 결과다. 이 보고서는 서비스가 맡는 책임, 요청과 데이터가 이동하는 경로, 인프라 선택의 이유, GPU 운용 절차와 실측 성능 특성을 설명한다.

## 1. 시스템의 목적과 설계 조건

Papers는 교육 회사의 문서 작성·검토·승인, 학습 데이터 분석, 사내 검색과 AI 모델 평가를 함께 제공하는 시스템이다. 일반 문서 편집은 짧은 요청과 잦은 조회가 중심이지만, PDF 생성과 학습 데이터 집계는 오래 걸리거나 재시도가 필요하다. AI 모델 평가는 GPU 메모리와 모델 로딩 시간이 필요하며 문서 조회와 자원 특성이 다르다. 이러한 작업을 같은 프로세스와 자원에 밀집시키면 한 기능의 처리 지연이 다른 기능에 영향을 주고, GPU를 사용하지 않는 업무까지 높은 컴퓨팅 비용을 부담하게 된다.

이에 서비스의 업무 책임과 데이터를 나누고, API·워커·모델 서버를 필요한 단위로 배포했다. 일반 업무는 ARM64 CPU에서 처리하고 GPU Pod는 별도의 AMD64 GPU 노드에 배치한다. 비용을 줄이기 위해 EKS를 종료·재생성할 수 있도록 구성했으므로, 재생성 가능한 컴퓨팅 계층과 상시 유지해야 할 데이터 계층을 별도로 관리한다.

[서비스 목표와 경계](../../../../docs/SPEC.md), [운영 및 장애 대응 기록](../operations-and-incident-report.md)이 전체 판단의 근거다.

## 2. 서비스와 데이터 책임

| 구성 | 담당 업무 | 데이터와 연동 경계 |
|---|---|---|
| Papers Web | 직원용 문서·보고서·검색·AI Lab 화면 | Next.js SSR 웹이며 업무 판단은 해당 API가 담당한다. |
| Identity | 계정, 로그인, 부서, ADMIN·LEAD·STAFF 역할 | `identity` 스키마와 인증 세션을 소유한다. |
| Document | 문서, 양식, 승인·반려, 권한, 학습 데이터 사본, 집계와 보고서 | `document` 스키마를 소유하고 내보내기·메일도 별도 워커로 처리한다. |
| LMS Web·API | 학습자, 강좌, 콘텐츠, 학습 로그, 수강평(ABSA)과 동의 | 학습 원본은 `lms` 스키마가 소유하며 필요한 사실을 이벤트로 전달한다. |
| Omoki | 문서 검색·답변과 인덱싱 | `rag` 스키마 색인 상태와 Qdrant 검색 인덱스를 관리하며 조회 권한을 확인한다. |
| AI Lab | 모델별 평가 실행, 로딩·응답·지표 기록과 결과 보고서 요청 | `ailab` 스키마를 소유하고 실험 모델의 실행 수를 조정한다. |

Identity·Document·LMS API는 NestJS와 TypeScript 기반이며, Omoki와 AI Lab 실행기·모델 어댑터는 Python(FastAPI) 기반으로 구현한다. 단일 런타임으로 통일하기보다 업무 API와 AI 추론·평가 파이프라인이 요구하는 실행 환경을 분리한 구조다.

데이터베이스는 하나의 RDS MySQL 8.4 LTS 인스턴스를 사용하되 서비스별 스키마와 전용 계정을 나눈다. 단일 인스턴스로 비용과 운영 대상을 줄이면서, 서비스별 스키마 분리로 데이터 변경 책임과 접근 범위를 격리한다. 서비스 간 직접 JOIN이나 교차 스키마 외래 키를 사용하지 않고 REST API 또는 이벤트로 연동하며, 같은 스키마 내부에서만 외래 키를 사용한다.

[서비스 및 데이터 소유권](../../../../docs/SPEC.md), [Document의 현재 결정](../../../../apps/document/README.md), [LMS API 설명](../../../../apps/lms_api/README.md)에 이 책임이 정의돼 있다.

## 3. 사용자의 요청이 도달하는 경로

사용자는 Route 53에 등록된 도메인으로 접속한다. 서비스 요청은 CloudFront에 도달하고 VPC Origin을 통해 사설 NLB로 전달된다. NLB 뒤의 Istio Gateway가 호스트와 HTTP 경로에 따라 SSR 웹 또는 업무 API로 요청을 보낸다. 이 경로를 공유하면 공개 진입점과 경로 선언을 한곳에서 관리할 수 있고, 개별 API나 모델 서버마다 공개 로드밸런서를 둘 필요를 줄인다.

```mermaid
flowchart LR
    U[사용자] --> DNS[Route 53]
    U --> CF[CloudFront]
    CF --> VO[VPC Origin]
    VO --> NLB[사설 NLB]
    NLB --> IG[Istio Gateway]
    IG --> PW[Papers Web]
    IG --> LW[LMS Web]
    IG --> API[사용자용 업무 API]
    API --> IA[내부 API와 워커]
    API --> DB[(RDS MySQL 8.4)]
    CF --> S3[(영상·점검 자산 S3)]
```

Route 53은 DNS 응답을 제공하며 HTTP 본문이 통과하는 프록시가 아니다. 내부 API와 Qdrant, 모델 서버는 별도 내부 경로를 사용한다. 정적 산출물(`deliverables.paperbird.cloud`)과 Storybook(`storybook.paperbird.cloud`)은 별도의 CloudFront 배포와 S3 원본을 사용하므로 업무 API의 NLB 경로와 구분된다.

주 리전은 `us-east-1`이며 Terraform state와 plan용 버킷은 `ap-northeast-1`에 유지한다. VPC는 public·private·DB 서브넷을 구분하고, EKS API는 VPC 내부 접근과 운영자 IP를 제한한 public 접근을 함께 지원한다. SSM Bastion은 DB 관리 접근 경로로 사용한다.

외부 및 내부 API 경로의 안정성은 부하 테스트로 실증했다. 외부 웹·API 경로(`lms-web` + `document → identity`)는 70 VU 피크 구간에서 26,722건(133.52 RPS), 에러율 0.00%, P95 376.95ms로 처리했으며 `document` HPA가 1개에서 3개로 확장 후 자동 축소됐다. 내부 `lms-api`는 402.84 RPS(36,264건), 에러율 0.00%, P95 153.06ms를 기록했고, HPA 확장으로 Pending Pod가 발생하자 Karpenter가 `t4g.large` Spot 노드를 34.9초 만에 Ready로 합류시킨 뒤 부하 종료 후 총 6분 20초 만에 파드와 노드를 자동 회수했다.

[인프라 아키텍처](../architecture-v8.md), [운영 기록](../operations-and-incident-report.md), [부하·오토스케일링 검증 보고서](../load-test-autoscaling-report.md)를 근거로 한다.

## 4. 문서 권한과 Zero-Trust 서비스 경계

Document는 요청의 인증 세션을 Identity(`/v2/auth/me`)에 5초 타임아웃으로 동기 전달해 현재 사용자를 확인하고 문서 접근 여부를 판정한다. Identity의 확인이 실패한 상황에서는 사용자의 권한을 추정해 문서를 반환하지 않고 `503 IDENTITY_UNAVAILABLE`을 반환하는 Fail-Close 원칙을 따른다. 현재 직원의 부서·역할·비밀번호 변경 여부·CSRF 토큰이 권한 판단에 직접 관계하므로 Fail-Open은 허용하지 않는다.

검색도 같은 경계를 따른다. Qdrant는 벡터 검색 인덱스를 제공하지만 원본 문서의 권한 책임은 Document에 있다. 검색 결과와 답변 근거에는 현재 사용자가 조회할 수 있는 문서만 포함되도록 권한을 확인한다.

서비스 간 통신 계층에는 Istio Ambient Mesh(L4 mTLS `ztunnel` + L7 `Waypoint`)와 최소 권한 `AuthorizationPolicy` 4종을 적용해 비인가 내부 호출을 원천 차단했다. 실제 클러스터 검증에서 다음 4개 대상 모두 비인가 네임스페이스 호출 시 `403 RBAC: access denied` 차단을 확인했다.

- `papers/document-internal:4021`: 비인가(`lms/lms-api`) 403 차단 / 인가(`papers/document`, `omoki`, `ailab`) 통과
- `omoki/qdrant:6333`: 비인가(`papers/document`) 403 차단 / 인가(`omoki/omoki-api`) `200 all shards are ready` 통과
- `ailab/llm-gateway:4000`: 비인가(`lms/lms-api`) 403 차단 / 인가(`papers/document`, `omoki`, `ailab`) `200` 통과
- `omoki/vllm-shared:8000`: 비인가(`lms/lms-api`) 403 선차단

트래픽 가드레일로는 `document`·`lms-api`에 `PodDisruptionBudget(maxUnavailable: 1)`을 적용하고, 외부 `HTTPRoute` 타임아웃을 일반 API(10~15초, 보고서 45초)와 LLM 장시간 API(`omoki` 180초, `ailab` 300초)로 분리했다. 내부 `VirtualService`에서는 `identity`에 2회 재시도(5초 타임아웃), `llm-gateway`에 재시도 비활성(`attempts: 0`, 120초 타임아웃)을 적용했다.

[SPEC](../../../../docs/SPEC.md), [Document 내부 API](../../../../apps/document/INTERNAL_API.md), [Istio 인가 정책](../../../../infra/argocd/applications/istio/ingress/resources/authorization-policies.yaml)이 관련 근거다.

## 5. 학습 데이터와 문서 처리의 비동기 흐름

LMS는 학습 로그와 강좌·학습자·동의 원본을 소유하고, Document는 대시보드와 보고서에 필요한 사실을 사본으로 저장한다. 매번 대시보드를 열 때 LMS를 동기 호출하면 LMS의 지연이 조회에 바로 영향을 주므로, 이벤트 기반 사본과 사전 집계 테이블로 조회 경로를 분리했다.

LMS와 AI Lab, Document는 원본 변경과 Outbox 기록을 같은 DB 트랜잭션에 남긴다. 별도 publisher(`document-event-publisher`, `lms-event-publisher`, `ailab-outbox`, `document-export-publisher`, `document-parent-mail-publisher`)가 Outbox를 읽어 SNS/SQS에 발행하고 소비자 워커(`omoki-indexer`, `document-lms-receiver`, `document-lab-receiver`, `document-export-worker`, `document-parent-mail-worker`)가 메시지를 반영한다. 실패한 메시지는 6개 전용 DLQ에 격리해 Grafana CloudWatch 알람으로 즉시 감지하고, 원인 수정 후 수동 Redrive로 재처리한다.

비동기 전달의 정합성은 **At-Least-Once 발행(Outbox) + 소비자 멱등성(Transactional Inbox·Upsert)** 조합으로 보장한다. 발행 워커(`document/src/events/publisher.ts`)는 `FOR UPDATE SKIP LOCKED`와 60초 `lease_token`으로 다중 워커 간 동시 선점을 막고, SNS 접수 직후 DB 갱신에 실패하면 lease 만료 후 동일한 `event_id`로 재발행한다. 표준 SNS/SQS 특성상 중복·역순 전달이 발생할 수 있으므로 소비자 계층에서 멱등성을 강제한다. `document-lms-receiver`는 `document_inbox` 테이블에 `(event_id, consumer_name)` 키로 `ON DUPLICATE KEY UPDATE` 후 `FOR UPDATE` 락을 걸어 이미 처리된 이벤트를 건너뛰고, 하위 사본·집계 테이블(`document_learning_log`, `document_learning_detail`, `document_lms_review`, `document_lms_reference`, `document_learning_track_completion`)에도 모두 `ON DUPLICATE KEY UPDATE` 업서트를 적용한다. `document-export`는 `request_id`와 `request_hash` 기반 중복 방지를, `omoki-indexer`는 `event_id`와 문서 `version` 기준 최신 본문 조회 및 Qdrant 덮어쓰기(Upsert)를 통해 동일 이벤트 재수신 시에도 최종 상태가 일치하도록 보장한다.

Document 내부에서는 쓰기 코드와 조회 코드를 나누고 같은 MySQL 스키마에 보고서용 사전 집계를 유지하는 CQRS 2단계를 기준으로 삼는다. API·이벤트 수신·집계·보고서 생성 작업을 별도 Deployment로 나눠 긴 작업이 사용자 요청 처리와 경쟁하지 않도록 구성했다.

[학습 로그 경계](../../../../docs/SPEC.md), [LMS API](../../../../apps/lms_api/README.md), [자동 보고서](../../../../apps/document/LEARNING_REPORTS.md), [Outbox 전달](../../../../apps/document/OUTBOX_DELIVERY.md)을 근거로 한다.

## 6. 내보내기와 보호자 메일

PDF·CSV 내보내기는 요청 접수와 파일 생성을 분리한다. `document-export-worker`가 요청 시점 사본을 기준으로 파일을 만들고 비공개 S3에 저장하며, 다운로드는 권한을 다시 확인한 뒤 서명 URL을 발급한다.

보호자 메일은 `document-parent-mail-worker`가 처리하며 SES로 발송한다. 동의 사본이 과거 상태일 수 있으므로 발송 직전 LMS 내부 API에서 현재 이메일과 수신 동의를 다시 확인한다. 미동의는 발송을 차단하고, 일시적인 오류는 제한된 재시도 후 실패 상태로 안내한다.

[내보내기 API](../../../../apps/document/EXPORTS_API.md), [메일 워커](../../../../apps/document/PARENT_MAIL_WORKER.md)가 상세 절차의 근거다.

## 7. GPU와 모델 서빙의 역할 분리

일반 웹과 업무 API는 ARM64 `t4g.xlarge` 기본 CPU 노드에서 실행하고, GPU 추론 Pod는 `nvidia.com/gpu=true:NoSchedule` taint와 toleration으로 분리된 AMD64 GPU 노드(`g6.xlarge`, NVIDIA L4 24GB)에만 배치한다.

GPU 인프라는 Karpenter 2개 풀(`gpu-spot` weight 100, `gpu-ondemand` weight 10, 각 풀 `limits.cpu: "8"`)로 `g6.xlarge` 기준 최대 2장까지 동시 운용할 수 있으며, GPU 2장의 역할은 다음과 같이 명확히 분리되어 있다.

| GPU 슬롯 | Deployment / 모델 | 경유 프록시 및 모델 별칭 | 사용 서비스와 용도 |
|---|---|---|---|
| **GPU 1번 (운영 공용)** | `vllm-shared` (`Qwen3-14B-FP8`) | `llm-gateway` (`ailab:4000`): `omoki-guardrail`, `omoki-planner`, `baduki-chat`, `document-report` | `omoki-api` 가드레일·검색 플래너, `ailab-api` 바둑이 챗봇·가드레일, `document` 강좌 보고서 생성 |
| **GPU 1번 (LMS 격리)** | `vllm-shared` (`Qwen3-14B-FP8`) | `lms-absa-gateway` (`lms:4000`, 전용 토큰·28s 타임아웃): `lms-absa` | `lms-absa` 수강평·피드백 감성 분석 (`lms` 네임스페이스 권한 경계 유지) |
| **GPU 2번 (AI Lab 스왑)** | `vllm-ailab-*` 4종 중 택 1 (`Qwen3-14B`, `Gemma3-12B`, `Llama3.1-8B`, `Qwen3-4B` FP8) | `llm-gateway` (`ailab:4000`): `ailab-*` | `ailab-api` `VllmSwapRunner` 후보 모델 벤치마크 및 바둑이 평가 본 답변 생성 |

오목이의 최종 답변 생성과 AI Lab 블라인드 채점(Judge)은 자체 GPU 대신 외부 DeepSeek API(`deepseek-chat`)를 호출하고, 문서 임베딩은 OpenAI(`text-embedding-3-small`)를 사용한다. 공용 `llm-gateway` 1개를 여러 서비스가 공유하더라도 Tempo는 호출 부모 스팬(`omoki-api`, `ailab-api`, `document`)으로, Prometheus는 가상 모델 별칭(`model_name`)으로 트래픽과 토큰 사용량을 완전히 분리 집계한다.

실제 운영 구성과 동일하게 GPU 1번(`vllm-shared`)을 가드레일 전용, GPU 2번(`vllm-ailab-qwen14b`, `--max-num-seqs 16`)을 본 답변 생성 전용으로 물리 분리해 바둑이(`Badugi`, `max_tokens: 800`, Short ~920 tok / Long ~1,250 tok 혼합) A/B 부하 테스트를 실측한 결과는 다음과 같다.

- GPU 물리 분리 덕분에 동시성 `1 → 24` 전 구간에서 가드레일 오버헤드(`input_guard` + `output_guard`)는 전체 E2E의 **`8.8% ~ 12.2%`** (`output_guard` P95 `1.24s`)로 안정 유지됐다.
- 동시성 `16`에서 최대 처리량 **`44.6 Turns/min`** (E2E P95 `21.21s`)에 도달했고, 동시성 `24`에서는 처리량이 `45.2 Turns/min`(+1.3%)으로 정체되며 GPU 2번 `generation TTFT P95`가 `3.11s → 12.17s`로 급증했다.
- Prometheus 기준 KV 캐시 피크는 GPU 1번 `4.2%`, GPU 2번 `25.9%`로 메모리에 74% 이상 여유가 있어, 동시성 24 포화의 직접 원인은 GPU 메모리 부족이 아닌 `--max-num-seqs 16` 상한 설정임을 확인했다.

[공유 모델 선언](../../../../infra/argocd/applications/llm-gateway/resources/vllm-shared.yaml), [AI Lab 실행기](../../../../apps/ailab/runner/adapters.py), [GPU 상세 보고서](../gpu-llm-architecture.md), [부하 테스트 보고서](../load-test-autoscaling-report.md)가 근거다.

## 8. 모델 시작부터 GPU 노드 정리까지

모델 Deployment를 `replicas: 1`로 확장하면 Karpenter가 `gpu-spot`(우선) 또는 `gpu-ondemand`(폴백)에서 `g6.xlarge` 노드를 확보한다. 12월 23일 실제 `vllm-ailab-qwen14b` 기동 실측에서는 신규 Spot 노드(`gpu-spot-f2kbv`)가 **1분 10초 만에 Ready 및 스케줄링**됐고, `model-sync` init container가 S3 버킷(`papers-llm-models-prod`)에서 15.21 GiB `Qwen3-14B-FP8` 가중치를 **2분 9초 만에 로컬 `emptyDir`로 복사**했다. 이후 ECR 미러 이미지 풀링과 vLLM 엔진·safetensors 로딩을 거쳐 서비스 준비(`Ready`)가 완료된다.

Hugging Face와 Transformers는 `HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`로 설정해 기동 시 외부 모델 저장소 의존성을 제거했다. S3 Gateway Endpoint를 VPC private route table에 연결해 모델 가중치 다운로드 트래픽이 NAT Gateway를 거치지 않도록 구성했다.

평가나 업무가 끝나 Deployment를 `replicas: 0`으로 내리면 Pod 종료 후 노드가 비게 되며, Karpenter의 `consolidationPolicy: WhenEmpty` 및 `consolidateAfter: 2m` 정책에 따라 2분 뒤 EC2 GPU 인스턴스가 자동 삭제된다.

[GPU NodePool](../../../../infra/argocd/applications/karpenter/nodepools/resources/gpu-spot.yaml)과 [모델 선언](../../../../infra/argocd/applications/llm-gateway/resources/vllm-shared.yaml)이 근거다.

## 9. 영속 데이터와 복구

RDS MySQL 8.4 LTS는 EKS 수명과 독립적으로 상시 유지한다. 암호화된 gp3 저장소, 비공개 접근, TLS 필수(`require_secure_transport`)를 적용하며 자동 백업 기반 PITR(비계획 장애 RPO 약 5분)을 지원한다. 현재 인스턴스는 비용 효율을 우선한 Single-AZ 구성이다.

Qdrant, Prometheus, Grafana의 Kubernetes 영속 볼륨은 gp3 PVC로 관리하고 `EKS Stop` 직전 Velero EBS 스냅샷을 생성해 계획 중단 시 `RPO = 0`을 보장한다. `EKS Start` 시에는 Terraform으로 클러스터와 플랫폼을 재생성한 뒤 Velero로 볼륨을 복원하고 Argo CD로 애플리케이션을 동기화한다.

[복구 설계](../eks-recovery-design.md), [복구 시간 기록](../dr-rto-rpo-report.md), [RDS 선언](../../../../infra/terraform/data/rds.tf)을 참고한다.

## 10. 배포·권한·관측이 아키텍처를 지지하는 방식

GitHub Actions가 `linux/arm64` 이미지를 빌드해 ECR에 게시하고 Git의 Deployment 태그를 갱신하면 Argo CD가 `main`과 클러스터를 자동 동기화한다. Terraform은 AWS 기반을, Argo CD는 플랫폼과 앱 배치를 관리한다.

AWS API 접근에는 워크로드별 Pod Identity와 최소 권한 역할을 사용하고, External Secrets Operator가 Secrets Manager의 비밀값을 Kubernetes Secret으로 동기화한다.

관측성은 Prometheus(메트릭), Alloy·Loki(로그), OpenTelemetry·Tempo(트레이스) 3축으로 구성하고 Grafana에서 통합 조회한다. 전 7종 앱(NestJS 3, Next.js 2, FastAPI 2)과 Istio 메시가 W3C `trace_id`를 전파하며, `papers-gateway-istio → document → identity Waypoint → identity` 4-hop 단일 워터폴과 Tempo ↔ Loki(`tracesToLogsV2`) 상호 점프를 실증 완료했다. 자세한 알림 경로와 운영 공유 절차는 [자동화 보고서](automation.md)에 정리한다.

## 11. 아키텍처 제약과 운영 트레이드오프

현재 아키텍처는 프로젝트 예산과 운영 효율을 우선해 설계됐으며 다음의 명확한 트레이드오프를 전제로 운용한다.

- **Single-AZ RDS 및 기본 CPU 노드 집중**: 상시 유지 비용을 최소화하는 대신, DB 장애 조치나 상시 멀티노드 고가용성보다 빠른 재구축과 백업 복구에 무게를 둔다.
- **GPU 콜드 스타트와 Spot 중단 가능성**: 유휴 GPU 비용을 `$0`으로 유지하기 위해 `emptyDir` 모델 캐시와 Spot 우선 정책을 채택했으므로, 신규 GPU 기동 시 모델 복사·로딩 시간이 발생하며 Spot 중단 시 재기동 절차가 필요하다.
- **동기 인증 결합**: `document → identity` 동기 호출은 보안상 Fail-Close가 타당하며, 트래픽 증가 시 `identity` 이중화(`replicas >= 2` + PDB)와 Istio Circuit Breaker로 장애 전파를 격리하는 방향으로 확장한다.
