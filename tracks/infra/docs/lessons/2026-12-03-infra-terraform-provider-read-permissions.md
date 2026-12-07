# Terraform 생성 권한과 생성 직후 조회 권한을 함께 확인한다

- 날짜 / 이슈: 2026-12-03 / #51·#47
- 증상: 네트워크 apply가 EIP와 SSM 파라미터를 생성한 뒤 `DescribeAddressesAttribute`, `DescribeParameters` 권한 부족으로 부분 실패했다. 이미 생성된 다섯 객체는 state에서 tainted로 표시됐다.
- 원인: 생성 API 위주로 실행 역할 정책을 작성해 provider가 생성 직후 호출하는 조회 API를 빠뜨렸다. plan 성공은 생성 후 조회 권한까지 보장하지 않았다.
- 복구: 누락 조회 권한을 추가하고 실제 객체·state·값을 대조한 뒤 담당자 승인으로 tainted 표시만 해제했다. 삭제 0개의 새 plan을 담당자가 수동 적용했다.
- 예방: 새 리소스를 추가할 때 provider의 생성 후 읽기·태그 조회 API와 적용 역할 권한을 함께 검토한다. 실패 후에는 기존 plan을 재사용하지 않고 실제 자원과 state를 대조한 뒤 새 plan을 확인한다.
