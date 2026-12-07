# CodeBuild 명령은 실제 빌드 셸에서 검증한다

- 날짜: 2026-12-01
- 상황: plan buildspec의 SHA 검사에 Bash 전용 `[[ ... ]]`를 사용했고, CodeBuild 기본 셸에서 실행 실패했다.
- 교훈: buildspec의 명령을 로컬 Bash 구문 검사만으로 통과 처리하지 않는다. 기본 셸에서 실행할 명령은 POSIX 문법을 쓰거나 셸을 명시하고 실제 CodeBuild에서 정상 입력과 잘못된 입력을 모두 확인한다.

별도 `.sh` 파일을 `bash`로 명시해 실행하는 것과 buildspec의 각 명령을 CodeBuild 기본 셸이 실행하는 것은 구분한다.
