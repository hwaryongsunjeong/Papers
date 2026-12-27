# 강좌 로그 이중 스크롤 운영 검증

2026년 12월 27일(KST) 서비스팀 직원 계정으로 로그인한 Chrome에서 [JavaScript Basic 강좌 로그](https://paperbird.cloud/departments/service/learning-logs/courses/js-basic)를 배포 전후에 비교했다. 세 화면 크기 모두 본문 아래 흰 여백이 사라졌고 마지막 개선 기록까지 스크롤할 수 있었다.

## 배포와 원인

- 후기 차트의 화면 낭독기용 긍정·부정 레이블 26개가 문서 본문을 기준으로 배치돼 외부 스크롤 영역이 늘어났다. [PR #336](https://github.com/hwaryongsunjeong/Papers/pull/336)에서 강좌 분석 영역에 상대 위치를 지정했다. 배포 후 레이블 수는 유지됐고 위치 기준인 `offsetParent`가 `BODY`에서 `SECTION`으로 바뀌었다.
- 로컬 웹 format, lint, typecheck, test(85개 파일 485건), build가 통과했다. [웹 CI](https://github.com/hwaryongsunjeong/Papers/actions/runs/52042036314)에서 ARM 이미지 발행과 Trivy 검사가 완료됐고 GitOps 커밋 `eec8c0a2`가 웹 이미지 태그를 `93cab088`로 시작하는 머지 커밋으로 갱신했다.
- 운영 강좌 로그가 내려주는 JavaScript에 변경된 클래스가 포함된 뒤 아래 브라우저 검증을 진행했다. AWS 세션 만료로 EKS Pod 상태는 직접 조회하지 않았다.

## 운영 측정값

단위는 CSS 픽셀이다. 외부 스크롤 길이는 `document.documentElement.scrollHeight - window.innerHeight`, 본문 스크롤 길이는 `main[data-app-main]`의 `scrollHeight - clientHeight`로 측정했다.

| Chrome 화면 크기 | 외부 스크롤 배포 전 | 외부 스크롤 배포 후 | 본문 스크롤 배포 전·후 동일 |
| --- | ---: | ---: | ---: |
| 2508 × 1279 | 2,290 | 0 | 2,660 |
| 1440 × 900 | 2,669 | 0 | 3,039 |
| 390 × 844 | 4,722 | 0 | 5,094 |

세 크기에서 퀴즈·후기·개선 기록 탭을 차례로 눌렀을 때 해당 영역이 본문 안에 보이고 바깥 창의 세로 위치는 0으로 유지됐다. 본문을 끝까지 내린 뒤 개선 기록 하단이 보였고 가로 넘침도 없었다. 390px 검증은 데스크톱 Chrome의 화면 크기를 조절해 진행했다.
