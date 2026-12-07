---
name: refine
description: "[fullstack] /compare 이후 거의 맞는 안을 피드백대로 다듬는다. 순차 모드로 전환한다."
argument-hint: "<피드백 문장>"
disable-model-invocation: true
---

# /refine — 선택안 다듬기

피드백: `$ARGUMENTS`

1. 선택할 안이 분명하지 않으면 먼저 사람에게 묻는다.
2. 다른 안의 PR을 이유와 함께 닫고, 선택한 PR에 피드백을 기록한다.
3. 선택한 브랜치에서 피드백을 반영한다. 모션 줄이기 처리는 유지한다.
4. 반영이 끝나면 **멈춘다.** draft PR을 ready로 바꾸는 것과 검증(`/check`, `/gpt-review`, `/verify`)은 사람이 정한다. 자동으로 실행하지 않는다.
