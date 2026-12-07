# Papers 디렉토리 명세

> 아래는 현재 저장소 구조다. 서비스 경계는 [SPEC의 최근 결정](docs/SPEC.md#최근-결정과-목표-구조)을 따른다. 트랙은 팀 문서·정책을 위한 공간이다.

> 저장소 구조의 기준 문서다. 수정은 `harness` 트랙과 팀장 승인 절차를 따른다.

```text
Papers/
├── AGENTS.md                 # Codex용 공통 진입 지침
├── CLAUDE.md                 # 공통 하네스 원본
├── setting.md                # 디렉토리 명세
├── apps/
│   ├── papers_web/           # Papers SSR 웹 (풀스택)
│   ├── identity/             # 로그인·부서·역할·임시 비밀번호 API (풀스택)
│   ├── document/             # 문서·칸반 승인·조회 권한 API (풀스택)
│   ├── lms_web/              # LMS 학생 화면 (초기 구성)
│   ├── lms_api/              # LMS 백엔드 (초기 구성)
│   ├── omoki/                # 권한 기반 문서 검색·답변
│   └── ailab/                # 바둑이 후보 모델 비교 실험
├── packages/
│   └── schemas/              # TypeScript 앱의 공유 스키마
├── contracts/                # OpenAPI 및 서비스 간 이벤트 계약
├── infra/                    # Terraform, 배포·관측·복구와 플랫폼 구성
├── sc-test/                  # 보안 검증 스크립트와 도구
├── docs/
│   ├── STATUS.md             # 전체 상태 요약 (팀장)
│   ├── product/              # 기준 기획서(v8)와 v8 전환 현황
│   ├── BOUNDARIES.md         # 트랙별 수정 경로와 승인 규칙
│   ├── SPEC.md               # 서비스 경계와 기술 스택
│   ├── conventions/         # 브랜치·커밋·PR 규칙
│   ├── journal/              # 결정 일지
│   └── lessons/              # 공통으로 승격된 교훈
├── tracks/
│   ├── fullstack/            # 규칙, 워크플로우, STATUS, ADR, 교훈
│   ├── infra/                # 규칙, STATUS, ADR, 교훈
│   ├── security/             # 규칙, STATUS, ADR, 교훈, 검증 기록 및 보관된 하네스
│   └── ai/                   # AI 팀 문서와 정책
├── .claude/
│   ├── settings.json
│   ├── agents/
│   ├── skills/               # 스킬 원본과 목록
│   └── sync-codex-skills.py  # 기존 Codex 스킬 변환기
├── .agents/skills/           # Claude 스킬의 Codex용 사본
├── .github/                  # PR 템플릿, CODEOWNERS, 워크플로우
├── package.json              # pnpm 검사 진입점
├── pnpm-workspace.yaml       # TypeScript 앱·실행 단위와 공유 패키지
└── pnpm-lock.yaml
```

기준 기획서는 [Papers 기획서 v8](docs/product/Papers_기획서_v8.md)이고 현재 구현과의 차이는 [v8 전환 현황](docs/product/v8-transition.md)에 있다. `apps/lms_web`, `apps/lms_api`, `apps/omoki`, `apps/ailab`은 초기 구성 단계다.

업무 서비스의 배포·데이터 경계는 [SPEC](docs/SPEC.md), 경로별 담당은 [BOUNDARIES](docs/BOUNDARIES.md)를 따른다. 각 앱 README에서 현재 구현 상태와 검사 진입점을 확인한다.

## Claude Code와 Codex 하네스

공통 작업 규칙은 [CLAUDE.md](CLAUDE.md), 스킬 원본은 [.claude/skills/](.claude/skills/)다. Claude Code는 CLAUDE.md를 읽고 Codex는 간결한 [AGENTS.md](AGENTS.md)에서 CLAUDE.md와 공통 문서로 진입한다. Codex용 스킬은 [.agents/skills/](.agents/skills/)에 둔다. 트랙 규칙은 각 `tracks/<트랙>/CLAUDE.md`에서 관리한다.

공통 지침이 바뀌면 AGENTS.md의 안내도 정합성을 유지하고, 스킬 원본이 바뀌면 대응하는 Codex 사본도 함께 갱신한다. Claude가 리뷰를 조율하는 `/codex`는 Claude Code에서 실행한다.
