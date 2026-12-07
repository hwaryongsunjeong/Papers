<!-- Codex용 사본의 기준 원본은 CLAUDE.md다. -->

# Papers 공통 하네스 규칙

> 이 문서는 저장소 전체에 적용되는 공통 규칙이다. 각 트랙의 `tracks/<트랙>/CLAUDE.md`는 이 문서를 상속하며, 보완만 할 수 있고 덮어쓸 수 없다.

## 1. 프로젝트 컨텍스트

- **서비스명**: Papers — 종이 동물 친구들(Animals)이 운영하는 우체국 컨셉의 사내 문서 작업 서비스 `[확정]`
- **기준 기획서**: [Papers 기획서 v7](docs/product/Papers_기획서_v7.md). 이 문서와 충돌하면 기획서의 `[확정]` 항목이 우선하며, 기획서의 "기본값"은 구현 시 `// DEFAULT:` 주석을 남긴다. 현재 구현과의 차이와 전환 순서는 [v7 전환 현황](docs/product/v7-transition.md)을 따른다.
- **과제**: 문서 작성·검토·승인 워크플로우, 학습 로그 기반 문서 생성과 학부모 전송, AI 모델 비교 분석(AI LAB)을 제공하는 협업 서비스 (풀스택·인프라·보안·ML)
- **타깃**: LMS를 운영하는 교육 플랫폼 회사의 사내 서비스. 서비스팀과 LAB팀 두 부서와 대표가 쓴다 `[확정]`
- **핵심 기능** (기획서 v7)
  - 부서별 문서 작업: 블록 에디터, 템플릿, 5단계 칸반(작성중 → 작성완료 → 검토대기 → 검토중 → 확정)과 읽기 전용 뷰어
  - 서비스팀: 학습 로그 대시보드, CSV 저장, 학습 로그 통합본·학부모용 문서 자동 생성, 학부모 이메일 전송(동의 필요)
  - LAB팀: AI LAB(같은 CSV를 A·B·C 모델이 직렬 분석해 점수 산출)과 확정하기로 만드는 모델 비교 분석 보고서
  - 미니 LMS(별도 웹 앱): 학습자 로그인·강좌·영상·퀴즈, 학습 로그를 Papers 수집 API로 전송
  - 계정: 회원가입 없이 로그인만, 대표(=관리자)가 직원·팀장 계정 생성과 비밀번호 초기화, 직원·팀장·대표 3역할
- **유지하는 기능**: 오목이(RAG 문서 검색 비서)는 v6.0 구현을 유지하고 이름·색만 기획서 이름 규칙에 맞춘다. 바둑이는 마스코트(페르소나)이며 AI LAB의 모델 비교와 무관하다.
- **보류**: Steam 리뷰 분석(ABSA)과 주간 보고서는 기획서 v7에 언급이 없다. 폐기가 아니라 상태 미정으로 두며 결정 전에는 새 작업을 시작하지 않는다 `[설계 필요]`
- **서비스 구조** — SSR 웹(Papers)과 독립 배포하는 Identity·Document·RAG·미니 LMS(ABSA는 보류). 서비스 경계와 기술 스택은 [SPEC](docs/SPEC.md), 디렉토리와 담당자는 [디렉토리 명세](setting.md)를 따른다.
- **작업 관리**: 티켓(GitHub Issues·Projects·라벨)은 쓰지 않는다. 작업은 대화로 받고, 브랜치·커밋·PR 전략만 유지한다.
  - 서비스가 Jira 기능을 카피하는 것과 별개다.

## 2. 태그 체계

문서와 PR에서 결정 상태를 다음 태그로 표시한다.

| 태그 | 의미 | 에이전트 행동 |
|---|---|---|
| `[확정]` | 팀 합의가 끝난 사항 | 그대로 따른다. 변경하려면 ADR + 승인 절차를 밟는다 |
| `[설계 필요]` | 방향은 있으나 세부 설계가 끝나지 않은 사항 | 임의로 확정하지 않는다. 설계안을 제시하고 승인을 받는다 |
| `[선택 확장]` | 핵심 범위 밖, 여유가 있을 때 추가하는 사항 | 핵심 작업보다 우선하지 않는다 |

## 3. 결정권 원칙

- **공통 파일 수정은 팀장 승인 필수**
  - `CLAUDE.md` (루트), `docs/SPEC.md`, `docs/BOUNDARIES.md`, `docs/conventions/**`, `contracts/`
  - `.claude/**`, `.github/**` 등 전체 목록은 [`docs/BOUNDARIES.md`](docs/BOUNDARIES.md) §2 `contracts`·`harness` 트랙
- **트랙 내부 파일은 해당 트랙 자체 승인**
  - 범위는 [`docs/BOUNDARIES.md`](docs/BOUNDARIES.md)의 트랙별 경로를 따른다.
- **되돌리기 어려운 변경은 트랙과 무관하게 팀장 확인 + ADR 기록**
  - 배포 설정
  - DB 스키마
  - 공개 API 계약
  - ADR은 해당 트랙의 `tracks/<트랙>/docs/adr/`에 기록한다.

## 4. 문서 맵

| 문서 | 역할 |
|---|---|
| [`docs/STATUS.md`](docs/STATUS.md) | 전체 현재 상태 / 다음 작업 (트랙 STATUS 요약 + 링크) |
| [`docs/BOUNDARIES.md`](docs/BOUNDARIES.md) | 트랙별 수정 가능 파일 범위 |
| [`docs/SPEC.md`](docs/SPEC.md) | 트랙별 확정 기술스택과 불변 규칙 |
| [`docs/product/`](docs/product/) | 기준 기획서(v7)와 현재 구현과의 차이·전환 현황 |
| [`setting.md`](setting.md) | 서비스 및 트랙 디렉토리 명세 |
| [`docs/conventions/`](docs/conventions/) | 브랜치 / 커밋 / PR 컨벤션 |
| `tracks/<트랙>/CLAUDE.md` | 트랙 전용 보완 규칙 |
| [`.claude/skills/README.md`](.claude/skills/README.md) | 스킬 스택 — 전 트랙 슬래시 명령 목록·상태·등록 절차 |
| `.github/` | PR 템플릿, CODEOWNERS, 워크플로우 |
| `contracts/` | 공개·내부 API와 서비스 간 이벤트 계약 |

## 5. 공통 작업 규칙

- 작업 시작 전 메인 트랙을 정한다(`fullstack` / `infra` / `security` / `ml` / `contracts` / `harness`). 메인 트랙 경로와 함께 고치기로 한 다른 트랙 경로의 BOUNDARIES 범위 밖 파일은 수정하지 않는다 ([BOUNDARIES §1](docs/BOUNDARIES.md)).
- 작업은 `범위`·`범위 밖`·`수용 기준`이 대화에서 분명할 때 시작한다. 분명하지 않으면 추측하지 않고 묻는다.
- 브랜치·커밋·PR은 `docs/conventions/`를 따른다.
- 작업 종료 시 해당 트랙의 `docs/STATUS.md`를 갱신한다. 루트 `docs/STATUS.md`는 팀장만 수정한다.
- 기능 작업 중 하네스 파일 수정이 필요하면 직접 고치지 않고 별도 `harness` 브랜치·PR로 분리한다 ([BOUNDARIES §3](docs/BOUNDARIES.md)).
- 공유 문서는 "한 파일 한 작성자" 또는 "항목마다 새 파일" 규칙을 따른다 ([BOUNDARIES §4](docs/BOUNDARIES.md)).
- 진행 상황의 기준은 트랙 `docs/STATUS.md`와 `main`의 PR·커밋 이력이다.
- **검증은 스킬로만 한다.** 코드 검사(format/lint/typecheck/test/build), PR 전 코드 리뷰, 독립 검증은 사람이 `/check`, `/gpt-review`, `/verify`를 입력했을 때만 실행한다. 구현·마무리·PR 생성 중에 자동으로 실행하지 않고, 어떤 스킬도 이를 대신 호출하지 않는다 ([BOUNDARIES §6](docs/BOUNDARIES.md)).
- TODO: 공통 lessons 승격 절차

## 6. 목줄 해제 모드

사람이 `/unleash`를 입력해 `.claude/unleashed` 파일이 있을 때만 적용한다. `/leash`로 해제한다 ([BOUNDARIES §5](docs/BOUNDARIES.md)).

**풀리는 규칙**
- BOUNDARIES 트랙 범위 제한 (트랙을 넘나들며 수정 가능)
- 하네스 수정의 `harness` 브랜치·PR 분리 — 같은 PR에서 하네스 파일을 고칠 수 있다
- 계획 승인 대기, 실패하는 테스트 먼저 작성
- 트랙 STATUS·ADR 기록 (해제 시 `/leash`가 한 번에 정리)

**풀리지 않는 규칙**
- `.env`·시크릿 읽기·커밋 금지
- force push, `git reset --hard`, `rm -rf` 등 되돌릴 수 없는 명령 금지
- 에이전트의 머지 금지, `main` 직접 push 금지 (PR로만 반영)
- 실행하지 않은 검사를 통과로 보고하지 않는다
- 검증(검사·리뷰·독립 검증)은 해제 모드에서도 스킬로만 실행한다
- 되돌리기 어려운 변경(배포 설정, DB 스키마, 공개 API 계약)은 여전히 팀장 확인
- `docs/SPEC.md`에 없는 기술(라이브러리·도구·서비스) 도입은 여전히 ADR + 팀장 승인
- 이 모드의 PR은 팀장 리뷰 필수
