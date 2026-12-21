# JavaScript Basic 영상 제공

2026-12-21 · 운영 반영 전

## 결정

기존 비공개 S3 버킷 안에서 점검 페이지와 분리한 `videos/js-basic/` 경로에 재배포 허락을 받은 MP4만 둔다. 기존 CloudFront 배포의 `/videos/js-basic/*.mp4` 요청만 `maintenance-s3` 오리진으로 보낸다. S3 퍼블릭 액세스 차단, OAC와 버킷 정책은 그대로 유지한다. 별도 서버와 신규 권한은 필요 없다.

CloudFront에서 로그인 없이 열 수 있는 공개 콘텐츠다. 동일 배포의 다른 도메인에서도 이 경로로 접근할 수 있다. 비공개 자료는 이 경로에 넣지 않는다. EKS 중단 중에도 영상 요청은 S3로 전달된다. S3 저장·요청 및 CloudFront 전송 사용량에 따라 비용이 발생할 수 있다.

## 운영 순서

1. MP4를 `videos/js-basic/js-basic-v01.mp4`부터 `js-basic-v27.mp4`까지 올린다. Content-Type은 `video/mp4`, Cache-Control은 `public, max-age=86400`으로 둔다. 기존 파일은 덮어쓰지 않는다.
2. 팀장 검토 후 main에 반영하고 Terraform 워크플로에서 foundation plan을 생성한다. 기존 오리진, 기본 동작 및 점검 경로 유지와 영상 캐시 동작 하나의 추가를 확인한다. 다른 변경이 섞이면 적용을 중단한다. 검토한 저장 plan 키로 apply한다.
3. CloudFront 배포 완료 후 각 영상에 대해 아래와 같이 응답 206, Content-Range와 Content-Type을 확인한다. S3 직접 요청은 익명 접근이 거절돼야 한다.

```sh
curl -fsS -D - -o /dev/null -H 'Range: bytes=0-1023' https://lms.paperbird.cloud/videos/js-basic/js-basic-v01.mp4
```

4. LMS 웹 플레이어 PR을 반영한다. 운영 화면에서 재생과 탐색을 확인한다. 기존 JS 강좌를 다시 등록할 필요는 없다.

## 복구

플레이어에 문제가 있으면 웹 변경부터 되돌린다. 경로를 철회할 때는 이 캐시 동작만 제거하는 PR과 foundation 저장 plan을 적용한다. 점검 페이지, DB와 S3 원본은 보존한다. 긴급 캐시 제거가 필요하면 해당 영상 경로만 무효화한다.
