# 서비스별 CI 입력과 권한

[이슈 #40](https://github.com/hwaryongsunjeong/Papers/issues/40)의 조사 및 설계 기록이다. 2026-12-01 `develop` 커밋 `9587abbeae4d57da11d6c2ee5ce4a9becfd40de5`와 당시 인프라 아키텍처 v0.1을 대조했다. 현재 기준은 [v8 인프라 아키텍처](../../tracks/infra/docs/architecture-v8.md)다. 같은 날 AWS 읽기 전용 조회에서 GitHub Actions OIDC 공급자와 도쿄 리전 ECR 저장소는 각각 0개였다.

## v8 전환 기준

GHA에서 `main`의 승인된 이미지를 빌드·게시하고 Argo CD는 검토된 Git 선언과 ECR digest를 사용한다. GHA 이벤트 조건, OIDC 신뢰 조건, CodeBuild 소스 확인 및 Argo CD `targetRevision`을 함께 전환한다. 아래의 `develop` 게시 동작은 구형 workflow 관찰값이다.

## 배포 단위와 입력

| 배포 단위 | 코드 담당 | 확인 경로 | 현재 상태와 필요한 입력 |
| --- | --- | --- | --- |
| SSR 웹 | 풀스택 | `apps/papers_web/` | Next.js 코드와 `format`, `lint`, `typecheck`, `test`, `build` 스크립트 및 Vitest 테스트가 있다. Dockerfile·이미지 빌드 컨텍스트·ECR 대상은 아직 없다. |
| Identity API | 풀스택 | `apps/identity/` | README만 있다. 테스트·빌드 명령, Dockerfile·컨텍스트, 공유 패키지 의존성, ECR 대상 확인 필요. |
| Document API | 풀스택 | `apps/document/` | README만 있다. 테스트·빌드 명령, Dockerfile·컨텍스트, 공유 패키지 의존성, ECR 대상 확인 필요. |
| RAG API | 풀스택, 검색 로직은 보안 | `apps/omoki/api/`, `apps/omoki/search/` | 실행 코드가 없다. API와 검색 모듈의 빌드 관계, 테스트·빌드 명령, Dockerfile·컨텍스트, ECR 대상은 양 담당자와 확인한다. |
| RAG 인덱서 | 인프라 | `apps/omoki/indexer/` | 실행 코드가 없다. 테스트·빌드 명령, Dockerfile·컨텍스트, 의존성과 ECR 대상 확인 필요. |
| 미니 LMS | 미정(기본 풀스택) | `apps/lms_web/` 및 `apps/lms_api/` | [기획서 v8](../../docs/product/Papers_기획서_v8.md)의 별도 웹 앱이다. README만 있으며 스택·테스트·빌드 명령·Dockerfile·ECR 대상은 담당이 정해진 뒤 확인한다. |

현재 `packages/schemas/`에는 `format`, `lint`, `typecheck`, `test`, `build` 스크립트가 있다. 루트 `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`은 웹 검사의 공통 입력이다. 현재 웹 package에는 `@papers/schemas` workspace 의존성이 선언돼 있지 않으며, 향후 추가되면 영향 경로를 다시 확인한다. 공유 패키지는 컨테이너 배포 단위로 간주하지 않는다. 웹 package에는 `pnpm --filter @papers/web`의 각 스크립트가 정의돼 있다. 2026-12-02 풀스택이 사용하는 Node.js `26.13.1`과 pnpm `10.33.2`로 격리된 checkout에서 frozen lockfile 설치 후 다섯 명령을 모두 실행해 성공했다. 의존성 설치는 `--ignore-scripts`로 수행했다.

### 웹 PR 검사의 확인된 입력

| 단계 | `apps/papers_web/package.json`에 정의된 실행 명령 |
| --- | --- |
| 포맷 | `pnpm --filter @papers/web run format` |
| 린트 | `pnpm --filter @papers/web run lint` |
| 타입 | `pnpm --filter @papers/web run typecheck` |
| 테스트 | `pnpm --filter @papers/web run test` |
| 빌드 | `pnpm --filter @papers/web run build` |

루트 `package.json`은 `pnpm@10.33.2`를 지정한다. 후보 변경 경로는 `apps/papers_web/**`, 루트 `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`과 해당 검사 workflow다. 풀스택 담당자가 사용하는 Node.js 버전은 `26.13.1`이다. 병합 커밋 `d40ee4633dadfccd6c2bd3dff592c6698f14e9c6`의 격리 checkout에서 Node.js `26.13.1`, pnpm `10.33.2`, frozen lockfile 및 `--ignore-scripts` 설치로 다섯 명령이 모두 성공했다. 별도 서비스 비밀값은 입력하지 않았다. 이는 로컬 격리 실행 결과이며 GitHub Actions 실행 성공은 아직 검증하지 않았다. 캐시와 workflow 설정은 #43에서 검토한다.

## 이벤트와 권한 설계

| 단계 | 입력과 실행 | 권한 경계 |
| --- | --- | --- |
| PR 검사 | 해당 서비스와 실제 공유 의존성의 변경에 대해 테스트·빌드를 수행한다. 준비된 입력이 있는 단위부터 적용한다. | 저장소 읽기에 필요한 권한으로 실행한다. 외부 PR 코드와 캐시·산출물은 게시 권한이 있는 작업과 분리한다. |
| 이미지 게시 | 보호 브랜치의 검증된 소스에서 서비스별 이미지를 빌드·검사하고 ECR에 게시한다. 소스 SHA와 digest를 기록한다. | GitHub OIDC 역할을 배포 단위와 대상 ECR에 맞춰 제한한다. 신뢰 조건과 실제 거부 시험은 #57에서 확정한다. Terraform apply와 클러스터 관리자 권한을 부여하지 않는다. |
| GitOps 반영 | 검사 결과와 이미지 digest를 GitOps 변경으로 제안하고 검토한다. Argo CD가 승인된 Git 선언을 동기화한다. | 변경 경로의 리뷰·검사 보호를 확인한다. 게시 작업에 직접 EKS 배포 권한을 주지 않는다. |

러너 종류, 이벤트 필터, 캐시 키와 artifact 전달 경계는 각 서비스의 실제 빌드 입력과 신뢰 경로가 준비된 뒤 구체화한다. 외부 PR의 코드·캐시·artifact를 게시 작업에서 신뢰하려면 별도의 검증 경로가 필요하다. 실제 적용 전에 [변경 리뷰 기록](../../tracks/infra/docs/change-review.md)의 보호 조건을 확인한다. Terraform `plan`은 CodeBuild에서 수행하고 `apply`는 승인 후 사람이 수동으로 수행한다.

## 남은 확인

웹은 검사 명령을 확인할 수 있어 PR 검사 입력을 먼저 정리할 수 있다. 이미지 게시에는 웹 Dockerfile·빌드 컨텍스트·ECR 저장소와 보호 브랜치의 게시 조건이 추가로 필요하다. 다른 서비스는 실행 코드가 들어온 뒤 각 담당과 테스트·빌드·이미지 입력을 확인한다. OIDC 역할은 GitHub Actions의 ECR 게시에 사용하며, CodeBuild의 GitHub Source 연결과 별도다. `.github/workflows` 변경은 공통 하네스 경로이므로 이 이슈에서 직접 수정하지 않고 별도 승인된 작업으로 처리한다.

## GitHub Actions 적용 전 상태 (2026-12-02)

웹은 위 검사를 첫 적용 후보로 한다. `.github/workflows/**`는 공통 하네스이므로 승인된 별도 이슈 #43에서 팀장 리뷰를 받는다. #43의 선행 이슈인 #40은 이 문서 리뷰 및 완료 판정 전까지 열린 상태다. 이미지 게시에는 웹 Dockerfile과 ECR 대상이 없으며, GitHub OIDC 역할 #57은 #52·#53 등의 선행 조건을 충족한 후 실제 게시 대상에 맞게 검증한다. Terraform 실행은 계속 CodeBuild를 사용한다.

## OUTDATED — 전환 전 웹 컨테이너와 이미지 게시

웹 Dockerfile은 `apps/papers_web/Dockerfile`, 빌드 컨텍스트는 저장소 루트다. lockfile 기반 의존성 다운로드 계층과 빌드·실행 계층을 분리한다. `.github/workflows/web.yml`은 `develop`에 push할 때 `apps/papers_web/**`가 변경된 경우에만 실행한다. PR에서는 실행하지 않는다. 웹 검사 성공 후 ARM 이미지를 빌드해 ECR에 게시하며 `web-publish` 캐시를 사용한다. 게시 job에만 AWS OIDC 권한을 부여한다.
