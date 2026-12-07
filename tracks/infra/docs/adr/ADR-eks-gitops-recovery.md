# ADR: EKS 설치와 종료·복구 관리 경계

- 상태: 담당자와 설계 합의, 구현과 검증 대기
- 관련: #52, #58, 기존 ADR-44

## 결정

- 최초 EKS 생성은 `develop`의 CodeBuild plan을 담당자가 확인하고 저장 plan을 수동 apply한다.
- Terraform은 AWS 기반과 EKS 관리형 애드온, AWS Load Balancer Controller 및 Argo CD의 Helm 설치를 관리한다. EBS CSI와 CSI Snapshot Controller를 포함한다. Terraform이 root Application의 생성·삭제를 추적하고 `ignore_changes = all`로 속성 업데이트를 무시한다. Argo CD는 생성 이후 Git의 root 선언을 동기화한다.
- Terraform은 Velero도 Helm으로 설치한다. Argo CD는 Restore Application, VolumeSnapshotClass, ESO와 나머지 플랫폼·업무 선언을 관리한다. root는 자동 동기화와 self-heal을 사용하고 prune은 끈다. 자식은 자동 동기화를 사용하며 self-heal과 prune은 끈다. 복구 완료 전에 데이터 앱이 동기화되지 않도록 sync wave와 Restore health check를 이용한다.
- Velero는 전체 namespace의 PVC 및 연관 PV와 지원 볼륨 데이터를 백업한다. Kubernetes Secret은 제외하며 ESO 대상은 외부 원본에서 재생성한다. 그 외 Secret의 재생성 경로는 별도 확인한다. Velero 백업 저장 버킷과 복구 실행 기반은 foundation에서 관리한다.
- 담당자가 종료 Step Functions를 수동 시작하면 Velero 백업 성공 후 cluster Terraform destroy를 자동 실행한다. 재기동 Step Functions도 담당자가 수동 시작하며 EKS 생성, Velero 복원 및 앱 동기화를 순서대로 수행한다. 이는 이 두 운영 절차에 대한 ADR-44의 수동 apply 원칙 변경이다.
- 자동 실행은 현재 AWS 리소스 변경자가 없는 운영 조건에 따른 간소화다. 향후 다른 운영자의 콘솔 변경이 가능해지면 plan 검토 및 승인 단계를 재설계한다. 자동 실행에서도 직전 plan을 생성해 로그로 남기는 방향을 검토한다.
- 백업은 종료 시에만 실행하고 7일 보관한다. 백업 조회에 성공했으나 복원할 백업이 없으면 새 PVC로 시작한다. 백업 조회 또는 복원 실패 시 중단한다. 종료 전 쓰기 중지와 애플리케이션 정상 종료 자동화는 후속 개선으로 보류한다.

## 남은 설계와 검증

복원 완료 판정 및 자식 동기화 제어, 백업 범위와 스냅샷 완료 판정, 자동 destroy·재생성의 plan 전달과 권한, root Application finalizer, ESO 외 Secret 재생성, DNS·TLS와 EKS API 접근 경로는 구체화가 필요하다. 최초 설치와 복구 가능성 및 데이터 정합성은 이 기록만으로 검증되지 않는다.
