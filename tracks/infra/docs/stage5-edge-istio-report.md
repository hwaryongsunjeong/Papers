# 5단계 진입 경로, 서비스 보안(Istio Ambient mTLS) 및 네임스페이스 실증 보고서

- **작성일**: 2026-12-10 (KST)
- **기준 리전 / 계정**: `us-east-1` (N. Virginia) / AWS `973042980684`
- **사용 도메인**: `paperbird.cloud` (Route 53 Hosted Zone `Z0882921IZ7LPHD63LB0`)
- **기준 PR**: [PR #39](https://github.com/hwaryongsunjeong/Papers/pull/39) (5-1) · [PR #40](https://github.com/hwaryongsunjeong/Papers/pull/40)~[#42](https://github.com/hwaryongsunjeong/Papers/pull/42) (5-2)
- **관련 문서**: [STATUS](STATUS.md) · [v8 아키텍처](architecture-v8.md) · [3·4단계 보고서](stage3-4-recovery-report.md)

---

## 1. 5-1단계: 표준 네임스페이스 · Istio Ambient `1.32.1` · 사설 NLB · `STRICT` mTLS

1. **네임스페이스 구성 (`cluster-baseline`, wave `-25`)**:
   - **Ambient 메시 편입 (`istio.io/dataplane-mode: ambient`)**: `papers`, `lms`, `omoki`, `ailab`, `observability`
   - **제어/인프라 계층 (메시 제외)**: `istio-system`, `external-secrets` (기존 `kube-system`, `argocd`, `velero`와 동일)
2. **Gateway API + Istio Ambient `1.32.1` (100% Argo CD App of Apps, 멀티소스)**:
   - `gateway-api-crds` (`v1.6.1`, wave `-18`), `istio-base` (`1.32.1`, wave `-16`), `istiod` (`-15`), `istio-cni` (`-14`), `ztunnel` (`-13`), `istio-ingress` (`-12`)
   - `istiod`·`istio-cni`·`ztunnel`은 **Argo CD 멀티소스(`sources:` — 공식 Helm 차트 `https://blob.istio.io/istio-release/charts` + Git `values/*.yaml`)**로 구성했다.
3. **사설 NLB 및 `STRICT` mTLS 실측 결과**:
   - `Gateway/papers-gateway` (`istio-system`) → AWS LBC가 사설 NLB **`k8s-istiosys-papersga-c35347539d`** (`Type: network`, `Scheme: internal`, `State: active`) 자동 프로비저닝
   - `PeerAuthentication/default` (`istio-system`): `mtls.mode: STRICT`
   - 실측 결과 (시험 파드 정리 완료):
     - `lms`(Ambient) → `papers`(Ambient): **`HTTP 200`** (자동 `ztunnel` HBONE mTLS)
     - `default`(비메시 평문) → `papers`(Ambient): **`Connection reset by peer` (차단 확인)**
     - `papers-gateway` → `HTTPRoute` → `papers`(Ambient): **`HTTP 200`**

---

## 2. 5-2단계: Route 53 · ACM `us-east-1` · 무료 티어 CloudFront VPC Origin · `argocd.paperbird.cloud`

1. **영구 Edge 기반 (`foundation/edge.tf`, [run #484502...](https://github.com/hwaryongsunjeong/Papers/actions/runs/48450205941))**:
   - `us-east-1` ACM 인증서(`paperbird.cloud`, `*.paperbird.cloud`) + Route 53 DNS 자동 검증 완료
   - 비공개 S3 점검 페이지 버킷(`papers-maintenance-973042980684`, OAC 전용, 풀스택 수동 업로드용)
   - 무료 티어 CloudFront 배포 **`E1K8AID3DXERX2`** (`djpv90ji1ev20.cloudfront.net`, `PriceClass_200`, `sni-only`, 유료 WAF/Origin Shield 미사용) + Route 53 A/AAAA Alias(`paperbird.cloud`, `argocd.paperbird.cloud`, `grafana.paperbird.cloud`, `lms.paperbird.cloud`)
2. **CloudFront VPC Origin 자동 연결 (`EKS Start`, [run #48457441166](https://github.com/hwaryongsunjeong/Papers/actions/runs/48457441166))**:
   - VPC Origin **`vo_40zM4VDNovvDUtuABSMFng`** (`Status: Deployed`) → 사설 NLB `k8s-istiosys-papersga-c35347539d` 연결 완료
   - `argocd-server` (`server.insecure: true`) + `HTTPRoute/argocd` (`argocd.paperbird.cloud`) 연동
3. **외부 HTTPS 및 사설 NLB 격리 실측**:
   - `https://argocd.paperbird.cloud/api/version` → **`HTTP/2 200`, `{"Version":"v3.6.3"}`** (`via: CloudFront`, `server: istio-envoy`, `x-amz-cf-pop: ICN57-P6`)
   - 인터넷 → 사설 NLB 직접 접근(`http://k8s-istiosys-papersga-c35347539d-...`) → **`Connection timed out` (외부 직접 접근 100% 차단 확인)**

---

## 3. 실증 중 발견·해결한 이슈

1. **CloudFront VPC Origin 최초 생성 SLR ([PR #41](https://github.com/hwaryongsunjeong/Papers/pull/41))**: 계정 최초 `CreateVpcOrigin` 시 필요한 `vpcorigin.cloudfront.amazonaws.com` Service-Linked Role 생성 권한 추가.
2. **IAM 인라인 정책 10,240바이트 한도 ([PR #42](https://github.com/hwaryongsunjeong/Papers/pull/42))**: `papers-gha-tf-apply` 인라인 정책을 동일 최소 권한 범위 내에서 간결한 패턴으로 압축하고, 6단계 확장을 위해 `papers-gha-bootstrap`에 `iam:AttachRolePolicy`/`DetachRolePolicy` 추가.
3. **CloudFront `DefaultRootObject = "index.html"`과 Argo CD `/` 301 루프**: `DefaultRootObject`가 `index.html`이면 CloudFront가 `/`를 `/index.html`로 바꿔 전달하고 Argo CD가 다시 `./`로 301 리다이렉트하는 루프가 발생한다. `eks-start.yaml`(VPC Origin 전환 시 `DefaultRootObject = ""`)과 `eks-stop.yaml`(점검 S3 전환 시 `DefaultRootObject = "index.html"`)에서 동적으로 전환하도록 수정했다.
