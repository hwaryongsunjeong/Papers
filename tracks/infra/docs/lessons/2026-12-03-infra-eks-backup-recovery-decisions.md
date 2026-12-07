# EKS 종료와 복구 설계 결정

> **OUTDATED — 당시 논의 기록.** 현재의 제품 모델·배포 및 복구 기준은 [v8 인프라 아키텍처](../architecture-v8.md)와 [SPEC](../../../../docs/SPEC.md)을 따른다.

- EKS 종료·재생성의 번거로움을 줄이기 위해 Velero와 EBS CSI 스냅샷 기반 복구를 검토한다. PVC와 워크로드 선언은 Kubernetes/GitOps 경계를 유지한다. Velero는 Terraform Helm, VolumeSnapshotClass와 Restore Application은 Argo CD, EBS CSI와 Snapshot Controller는 Terraform 관리형 애드온으로 계획한다.
- Velero 백업 저장용 S3 버킷은 EKS의 cluster 범위와 별개인 foundation Terraform으로 관리한다. 백업 보관 기간은 7일이며 평상시 예약 백업은 사용하지 않는다.
- 전체 namespace의 PVC와 관련 PV 및 볼륨 데이터를 백업 대상으로 한다. PV는 cluster 범위이므로 Velero 리소스 필터와 CSI snapshot 연관 리소스 포함 여부를 구현 시 검증한다. Kubernetes Secret은 백업에서 제외하고 ESO가 관리하는 Secret은 외부 원본에서 재생성한다. ESO가 관리하지 않는 Secret의 원본과 재생성 경로는 별도로 확인한다.
- 담당자가 Step Functions 종료를 수동 실행하면 Velero 백업의 필수 대상 성공을 확인한 뒤 cluster Terraform destroy를 자동 실행한다. 백업 실패 시 destroy를 중단한다. 종료 전 요청 차단·쓰기 중지·정상 종료는 후속 개선으로 보류하며 데이터 정합성은 아직 보장되지 않는다.
- 재기동도 담당자가 Step Functions를 실행해 EKS와 Velero 준비, 백업 복원, 앱 동기화를 순서대로 진행하도록 설계한다. 복원 완료 전 앱이 빈 PVC를 만들지 않도록 제어한다. 자식 Application 자동 동기화를 허용하며 self-heal과 prune은 끈다.
- Velero 및 S3 조회 성공 후 복원할 백업이 없으면 새 PVC로 시작한다. 조회 실패 또는 복원 실패는 중단한다. 별도 운영 시작 기록은 만들지 않는다.
- 복원 순서 제어, 정확한 백업 대상과 완료 판정, IAM·네트워크, Terraform plan 전달 및 실패 시 재실행은 구현 전에 상세 설계한다. 복원 과정과 데이터 정합성을 이미 검증했다고 가정하지 않는다.
- Velero v1.18.2의 `backup create --wait`는 실패 상태에서도 명령이 정상 종료될 수 있다. Step Functions의 삭제 조건은 CLI 종료 코드만 사용하지 않고 Backup phase와 필수 볼륨의 결과를 확인한다.
- Velero v1.18.2 `volumeinfo`의 `pvInfo`에는 EBS volumeHandle이 없다. 테스트에 가상의 필드를 넣으면 실제 정상 백업을 실패로 오판하는 결함을 놓친다. PVC·PV 이름과 CSI snapshot 결과를 실제 스키마로 대조하고, EBS 볼륨 ID 변경은 백업 전후 Kubernetes inventory로 확인한다.
- 담당자는 스냅샷 복원이 새 EBS를 생성하므로 백업 확인 후 원본 EBS를 삭제하기로 했다. 원본 EBS와 로드밸런서의 안전한 정리·실패 복구는 구현과 실제 검증이 필요하다.
- 복원 시작 여부는 Argo CD가 실행하는 Kubernetes Job으로 판단하는 방향을 담당자가 수용했다. Step Functions가 Argo CD 설정을 직접 변경하는 방식은 사용하지 않는다. 백업 없음과 조회·동기화 실패를 구분하고 완료 Job의 삭제·재실행 기준은 확정하지 않았다.
