# Foundation 네트워크

v8의 사용자 경로는 CloudFront VPC origin → 사설 NLB → Istio Ingress Gateway다. 노드·NLB는 private subnet, RDS는 DB subnet에 배치한다. NAT 및 endpoint는 외부 AI API·AWS API 접근과 비용을 함께 검증한다. 아래 CIDR와 적용 기록은 foundation의 기존 기반을 설명한다. [v8 인프라 아키텍처](../../tracks/infra/docs/architecture-v8.md)

VPC `10.0.0.0/16`을 도쿄 1a·1c·1d에 구성한다. 각 AZ의 노드용 private subnet은 `/20`, public과 DB subnet은 각각 `/24`다. AWS 예약 주소를 제외한 사용 가능 IPv4는 `/20`당 4,091개, `/24`당 251개다.

| AZ | 노드 private | public | DB private |
| --- | --- | --- | --- |
| 1a | `10.0.0.0/20` | `10.0.48.0/24` | `10.0.51.0/24` |
| 1c | `10.0.16.0/20` | `10.0.49.0/24` | `10.0.52.0/24` |
| 1d | `10.0.32.0/20` | `10.0.50.0/24` | `10.0.53.0/24` |

public subnet은 인터넷 게이트웨이로 라우팅하고 노드용 private subnet은 1c public subnet의 NAT Gateway 한 개로 송신한다. 노드 및 subnet의 자동 공인 IP 할당은 사용하지 않는다. DB subnet은 별도 route table을 사용하며 인터넷 기본 경로가 없다. 인터넷 방향 NLB 발견을 위한 public 태그와 내부 LB 발견을 위한 private 태그를 지정한다. 보안 그룹과 EKS 관리 API 접근 규칙은 실제 클러스터 구성 시 목적에 맞춰 정하며, subnet의 라우팅만으로 접근 권한이 결정되지는 않는다.

NAT Gateway와 Elastic IP는 foundation에 남으므로 EKS를 내리는 동안에도 비용이 발생한다. 1c 장애는 다른 AZ의 인터넷 송신에도 영향을 주고 다른 AZ의 NAT 사용은 AZ 간 전송 비용이 발생할 수 있다. 추가 NAT나 endpoint는 비용·복구 경로를 확인한 후 별도로 결정한다.

## Parameter Store 전달

`/papers/network/vpc-id`, `/papers/network/private-subnet-ids`, `/papers/network/public-subnet-ids`, `/papers/network/db-subnet-ids`에 비민감 ID를 String으로 보관한다. subnet ID는 AZ 이름 오름차순으로 쉼표로 구분한다. cluster root는 VPC 및 private subnet 경로를 읽으며 foundation state 전체를 읽지 않는다. 해당 설정은 foundation의 수동 apply가 성공한 뒤 cluster plan으로 확인한다. cluster apply는 이번 네트워크 생성에 필요하지 않다.

## CodeBuild 실행 역할 권한

현재 실행 역할에는 네트워크 생성 권한이 없다. 아래 정책은 2026-12-03 실행 역할에 적용한 구성이다. 첫 apply에서 누락된 EIP 속성 및 SSM 메타데이터 조회 권한을 추가했다. `<ACCOUNT_ID>`를 실제 계정으로 교체한다. EC2 조회 및 생성 작업의 `Resource`는 `*`로 두되 리전을 도쿄로 제한한다. 이는 이름이 다른 네트워크에도 동작할 수 있는 권한이므로 계획과 실행 역할 사용을 엄격히 검토한다. 삭제 권한은 포함하지 않는다. SSM은 네트워크 경로로 제한한다.

`papers-terraform-plan`의 `network-read`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect":"Allow","Action":["ec2:DescribeVpcs","ec2:DescribeVpcAttribute","ec2:DescribeInternetGateways","ec2:DescribeSubnets","ec2:DescribeAddresses","ec2:DescribeAddressesAttribute","ec2:DescribeNatGateways","ec2:DescribeRouteTables","ec2:DescribeTags"],"Resource":"*","Condition":{"StringEquals":{"aws:RequestedRegion":"ap-northeast-1"}}},
    {"Effect":"Allow","Action":["ssm:GetParameter","ssm:ListTagsForResource"],"Resource":"arn:aws:ssm:ap-northeast-1:<ACCOUNT_ID>:parameter/papers/network/*"},
    {"Effect":"Allow","Action":["ssm:DescribeParameters"],"Resource":"*","Condition":{"StringEquals":{"aws:RequestedRegion":"ap-northeast-1"}}}
  ]
}
```

`papers-terraform-apply`의 `network-create`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect":"Allow","Action":["ec2:DescribeVpcs","ec2:DescribeVpcAttribute","ec2:DescribeInternetGateways","ec2:DescribeSubnets","ec2:DescribeAddresses","ec2:DescribeAddressesAttribute","ec2:DescribeNatGateways","ec2:DescribeRouteTables","ec2:DescribeTags","ec2:CreateVpc","ec2:ModifyVpcAttribute","ec2:CreateInternetGateway","ec2:AttachInternetGateway","ec2:CreateSubnet","ec2:ModifySubnetAttribute","ec2:AllocateAddress","ec2:CreateNatGateway","ec2:CreateRouteTable","ec2:CreateRoute","ec2:AssociateRouteTable","ec2:CreateTags"],"Resource":"*","Condition":{"StringEquals":{"aws:RequestedRegion":"ap-northeast-1"}}},
    {"Effect":"Allow","Action":["ssm:GetParameter","ssm:ListTagsForResource","ssm:PutParameter","ssm:AddTagsToResource"],"Resource":"arn:aws:ssm:ap-northeast-1:<ACCOUNT_ID>:parameter/papers/network/*"},
    {"Effect":"Allow","Action":["ssm:DescribeParameters"],"Resource":"*","Condition":{"StringEquals":{"aws:RequestedRegion":"ap-northeast-1"}}}
  ]
}
```

정책을 적용하면 실제 foundation plan으로 누락 권한을 확인하고 담당자가 plan을 검토해 수동 apply한다. 생성·변경 범위가 예상과 다르면 적용하지 않는다. Parameter Store 값은 foundation apply가 끝난 다음 cluster plan에서 읽는다.

## 적용 결과 (2026-12-03)

첫 apply `3d2f4f43-4fe3-4b23-ac73-055916be4386`에서 `ec2:DescribeAddressesAttribute`와 `ssm:DescribeParameters` 누락으로 부분 실패했다. VPC·서브넷·EIP·파라미터가 이미 생성됐고 NAT는 아직 없었다. 권한 보완 후 실제 EIP와 파라미터 값을 state와 대조하고 담당자 승인에 따라 일회성 CodeBuild `2c073ebd-6c4e-4e53-b367-e8d4b3c8af84`로 다섯 객체의 tainted 표시만 해제했다. 복구 전 state S3 버전은 보존됐다. 새 plan은 NAT와 경로 2개 생성, 삭제 0개였으며 담당자가 실행한 apply `e46de23c-55d7-4c2a-8154-b644972539cf`가 성공했다.

NAT가 1c에서 available이고 public·private·DB route table과 각 서브넷 연결이 계획과 일치함을 확인했다. 네 개 SSM 파라미터가 존재하며 cluster plan `07061928-c099-4fd2-b004-bb32ce86eeab`도 성공했다. 실제 노드의 인터넷 통신과 EKS 접근은 후속 작업에서 검증한다.
