---
name: pick
description: "[fullstack] /compare 이후 한 안을 선택하고 나머지 안의 PR을 닫는다."
argument-hint: "<1|2>"
disable-model-invocation: true
---

# /pick — 안 선택

선택: `$ARGUMENTS`

1. 두 안의 draft PR과 현재 라운드를 확인한다 (`gh pr list --base main`).
2. 선택되지 않은 안의 PR을 이유와 함께 닫는다: `gh pr close <PR> --comment "<이유>"`
3. 선택 이유를 선택한 PR 설명에 적는다 (`gh pr comment`).
4. 브랜치 삭제는 **사람이 확인한 뒤에만** 한다.
5. 다음 진행을 묻는다: 순차로 다듬기(`/seq` 흐름) 또는 여러 작업으로 나눠 병렬 진행(`/parallel`). 검증은 사람이 `/check`, `/gpt-review`, `/verify`로 직접 실행한다.
