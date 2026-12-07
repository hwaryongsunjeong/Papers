# Papers 디렉토리 명세

> 저장소 구조의 기준 문서다. 수정은 `harness` 트랙과 팀장 승인 절차를 따른다.

```text
Papers/
├── AGENTS.md                 # CLAUDE.md의 Codex용 사본
├── CLAUDE.md                 # 공통 하네스 원본
├── setting.md                # 디렉토리 명세
├── apps/
│   ├── web/                  # SSR 웹 (풀스택)
│   ├── identity/             # 로그인·부서·역할·임시 비밀번호 API (풀스택)
│   ├── document/             # 문서·칸반 승인·조회 권한 API (풀스택)
│   ├── lms/                  # 미니 LMS: 학습자 사이트, 학습 로그 전송 (담당 [설계 필요], 기본 풀스택)
│   ├── rag/
│   │   ├── api/              # 검색·답변 HTTP API (풀스택)
│   │   ├── search/           # 검색·권한·프롬프트 (보안)
│   │   └── indexer/          # 확정 문서 인덱싱 워커 (인프라)
│   └── absa/                 # 리뷰 수집·API·배치·학습 (ML, v7 범위 밖으로 보류)
├── packages/
│   └── schemas/              # TypeScript 앱의 공유 스키마
├── contracts/                # OpenAPI 및 서비스 간 이벤트 계약
├── infra/                    # Terraform, 배포·관측·복구와 플랫폼 구성
├── sc-test/                  # 보안 검증 스크립트와 도구
├── docs/
│   ├── STATUS.md             # 전체 상태 요약 (팀장)
│   ├── product/              # 기준 기획서(v7)와 v7 전환 현황
│   ├── BOUNDARIES.md         # 트랙별 수정 경로와 승인 규칙
│   ├── SPEC.md               # 서비스 경계와 기술 스택
│   ├── conventions/         # 브랜치·커밋·PR 규칙
│   ├── journal/              # 결정 일지
│   └── lessons/              # 공통으로 승격된 교훈
├── tracks/
│   ├── fullstack/            # 규칙, 워크플로우, STATUS, ADR, 교훈
│   ├── infra/                # 규칙, STATUS, ADR, 교훈
│   ├── security/             # 규칙, STATUS, ADR, 교훈, 검증 기록 및 보관된 하네스
│   └── ml/                   # 규칙, STATUS, ADR, 교훈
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

기준 기획서는 [Papers 기획서 v7](docs/product/Papers_기획서_v7.md)이고 현재 구현과의 차이는 [v7 전환 현황](docs/product/v7-transition.md)에 있다. `apps/lms`는 기획서 v7의 미니 LMS 자리이며 아직 README만 있다.

업무 서비스의 배포·데이터 경계는 [SPEC](docs/SPEC.md), 경로별 담당은 [BOUNDARIES](docs/BOUNDARIES.md)를 따른다. 각 앱 README에서 현재 구현 상태와 검사 진입점을 확인한다.

## Claude Code와 Codex 하네스

공통 규칙 원본은 [CLAUDE.md](CLAUDE.md), 스킬 원본은 [.claude/skills/](.claude/skills/)다. Claude Code는 원본을 읽고 Codex는 Git에 포함된 [AGENTS.md](AGENTS.md)와 [.agents/skills/](.agents/skills/)를 읽는다. 트랙 규칙은 각 `tracks/<트랙>/CLAUDE.md`에서 관리한다.

원본이 바뀌면 대응하는 Codex 사본도 함께 갱신한다. Claude가 리뷰를 조율하는 `/codex`는 Claude Code에서 실행한다.
