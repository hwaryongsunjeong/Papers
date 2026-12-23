# 인프라 코드 저장소

[AWS 인프라 및 배포 코드 보기 ↗](https://github.com/hwaryongsunjeong/Papers/tree/main/infra)

Papers는 AWS 버지니아 북부 리전에서 운영됩니다. Terraform으로 네트워크와 데이터베이스, EKS 클러스터를 구성하고 Argo CD로 서비스 배포 상태를 관리합니다.

## 구성별 코드

| 경로 | 주요 내용 |
| --- | --- |
| [terraform](https://github.com/hwaryongsunjeong/Papers/tree/main/infra/terraform) | 네트워크와 데이터 저장소, EKS 및 공통 플랫폼의 생성·변경 |
| [argocd](https://github.com/hwaryongsunjeong/Papers/tree/main/infra/argocd) | 애플리케이션 배포, 서비스 간 통신 정책, 모니터링 구성 |
| [operations](https://github.com/hwaryongsunjeong/Papers/tree/main/infra/operations) | 데이터베이스 변경 및 서비스별 운영 작업 |

## 배포와 운영

GitHub Actions가 검사한 컨테이너 이미지를 ECR에 게시합니다. Argo CD는 저장소에 지정한 이미지와 설정을 클러스터에 반영합니다. 배포 후에는 [Grafana 대시보드](#infra-grafana)에서 서비스 상태를 확인합니다.

[인프라 구성도](#architecture) · [운영 및 장애 대응 보고서](#infra-incidents)
