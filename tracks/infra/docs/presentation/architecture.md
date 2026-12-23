# Papers 백엔드와 인프라 아키텍처 설명 보고서

## 발표 요약

Papers는 사내 문서, 학습 데이터, 검색과 AI 실험을 한 서비스로 제공한다. 각 기능의 데이터 책임과 장애 양상이 다르기 때문에 백엔드를 서비스와 워커로 나누고, 공개 진입점과 내부 데이터 경로를 구분했다. 일반 업무 처리는 ARM CPU에서, 모델 추론은 필요한 GPU 노드에서 실행한다.

```mermaid
flowchart LR
    U[사용자] --> CF[CloudFront] --> NLB[사설 NLB]
    NLB --> G[Istio Gateway] --> WEB[웹과 공개 API]
    WEB --> S[Identity · Document · LMS · Omoki · AI Lab]
    S --> DB[(RDS MySQL)]
    S --> SNS[SNS] --> Q[SQS · DLQ] --> W[비동기 워커]
    S --> OBJ[(S3)]
    W --> V[(Qdrant)]
    S --> L[LLM Gateway · vLLM] --> GPU[GPU 노드]
```

그림은 설명을 위한 논리적 흐름이다. 모든 서비스가 각 저장소를 직접 사용하는 것은 아니다.

## 왜 서비스와 데이터 책임을 나눴는가

Identity는 직원의 인증과 역할, Document는 문서·권한·승인·내보내기, LMS는 학습 원본, Omoki는 검색과 색인, AI Lab은 실험과 평가를 담당한다. 각 서비스가 자신의 데이터를 책임지면 변경과 장애의 영향을 좁히고 API와 이벤트로 경계를 관리할 수 있다.

웹은 Next.js 기반이며 Identity·Document·LMS는 NestJS 백엔드를 사용한다. 공통 RDS MySQL 인스턴스를 사용하되 서비스별 스키마와 계정을 나눈다. 서비스 간 직접 JOIN에 의존하지 않고 API 또는 이벤트로 협력한다. 문서 접근 시에는 Identity의 확인 결과를 이용하고 확인에 실패하면 접근을 거부한다.

## 공개 요청과 비동기 처리

사용자는 CloudFront를 통해 접속하고 CloudFront VPC Origin은 사설 NLB와 Istio Gateway를 거쳐 웹과 공개 API에 요청을 전달한다. 문서 처리, 검색과 모델 및 데이터베이스는 별도의 내부 경로에 둔다. 공개 진입점을 모아 외부 노출을 관리하고 경로별 라우팅을 일관되게 적용하기 위한 구성이다. 정적 산출물과 Storybook은 별도의 CloudFront와 S3 경로를 사용한다.

요청 안에서 모든 처리를 기다리면 외부 전달 실패가 사용자 응답과 결합된다. LMS의 학습 원본 저장과 Outbox 기록을 함께 남긴 뒤 publisher가 SNS로 발행하고, 소비자별 SQS를 통해 문서 처리와 색인 등 후속 작업을 수행한다. 실패 메시지는 DLQ에서 확인하고 재처리한다. 소비자는 중복 전달을 고려해야 하며 큐가 업무 처리의 성공을 자동으로 보장하지는 않는다.

## GPU는 어떻게 사용하는가

기본 업무 워크로드와 GPU 추론을 분리했다. CPU 노드는 ARM64이며 GPU 노드는 x86 환경으로 별도 관리한다. Karpenter는 GPU Pod가 요구하는 용량을 확보하고 Spot을 우선한다. Spot 용량이 부족하면 온디맨드 풀을 사용할 수 있으며, 빈 노드는 정리한다. 따라서 특정 시점에 어떤 GPU가 실행 중인지는 요청과 공급 상황에 따라 달라진다.

공용 `vllm-shared`는 Qwen3-14B-FP8을 사용하며 여러 추론 기능을 지원한다. AI Lab은 후보 모델별 Deployment를 두고 평가 실행에 맞춰 크기를 조정한다. 공용 모델과 실험 모델의 제어 경계를 분리해 실험 중 공용 서빙에 미치는 영향을 줄인다. 모델 가중치는 S3에 캐시하고 vLLM 이미지는 ECR에서 가져와 시작 경로를 관리한다. GPU가 대기 중일 때도 비용이 발생하므로 모델 가동 시간, 대기 시간과 중단 위험을 함께 관찰해야 한다.

## 운영과 관측

GitHub Actions가 앱 이미지를 ECR에 게시하고 Git의 배포 선언을 갱신하면 Argo CD가 클러스터와 동기화한다. Prometheus, Loki, Tempo와 Grafana를 사용해 지표, 로그, 트레이스를 살핀다. 이 구성은 배포 이력과 운영 상태를 팀이 공통으로 확인하도록 돕는다.

## 근거

- [서비스 경계와 기술 스택](../../../../docs/SPEC.md), [인프라 아키텍처](../architecture-v8.md), [운영 및 장애 대응](../operations-and-incident-report.md)
- [Document 설명](../../../../apps/document/README.md), [LMS API 설명](../../../../apps/lms_api/README.md)
- [공유 vLLM](../../../../infra/argocd/applications/llm-gateway/resources/vllm-shared.yaml), [GPU Spot 풀](../../../../infra/argocd/applications/karpenter/nodepools/resources/gpu-spot.yaml), [AI Lab 실행기](../../../../apps/ailab/runner/adapters.py)
