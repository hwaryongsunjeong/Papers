#!/usr/bin/env bash
# 로컬 오목이를 한 번에 띄운다(Linux·macOS용, start.ps1과 같은 동작):
# Docker(MySQL·Qdrant) → 가상 데이터 시드 → 채팅(대역 서버·인덱서 포함).
# 로컬 개발 전용. 가상 사용자 목록: .venv/bin/python chat.py --users
#
#   ./start.sh                                  # 기본 사용자 svc-staff1로 대화
#   ./start.sh -u ceo                           # 다른 사용자
#   ./start.sh -u lab-lead -q "모델 B 평균 응답 시간은 얼마야?"   # 질문 하나만

set -euo pipefail

user="svc-staff1"
question=""
has_question=0

usage() {
    echo "사용법: $0 [-u 사용자ID] [-q 질문]" >&2
    exit 2
}

while getopts ":u:q:h" option; do
    case "$option" in
        u) user="$OPTARG" ;;
        q) question="$OPTARG"; has_question=1 ;;
        h) usage ;;
        *) usage ;;
    esac
done

cd "$(dirname "$0")"

python=".venv/bin/python"
if [ ! -x "$python" ]; then
    echo "Python 가상환경이 없어요. README의 설치 절차를 먼저 실행하세요." >&2
    exit 1
fi
if [ ! -f ".env" ]; then
    echo ".env가 없어요. .env.example을 복사해 값을 채우세요." >&2
    exit 1
fi

export PYTHONIOENCODING=utf-8

if ! docker compose up -d --wait; then
    echo "Docker 기동 실패. Docker가 켜져 있는지 확인하세요." >&2
    exit 1
fi
if ! "$python" -m standins.seed; then
    echo "가상 데이터 시드 실패. MySQL 상태를 확인하세요." >&2
    exit 1
fi

if [ "$has_question" -eq 1 ]; then
    exec "$python" chat.py --local --user "$user" --question "$question"
fi
exec "$python" chat.py --local --user "$user"
