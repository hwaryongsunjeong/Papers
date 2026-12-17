"""맥락 유지 모드의 대화 이력. 서버가 보관한다(클라이언트가 보낸 이력은 믿지 않는다).

badugi_old/history.py와 같은 방식이다.
- 키는 (learner_id, session_id). 다른 학습자의 턴은 읽을 수 없다.
- 모든 검사를 통과한 턴의 질문과 최종 답(가림·정리 후)만 저장한다. 차단·안내된 턴은 저장하지 않는다.
- 로컬은 메모리에 둔다. 운영은 같은 제한을 가진 공유 저장소가 필요하다.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict

from badugi.core.config import HISTORY_MAX_CHARS, HISTORY_MAX_TURNS

# DEFAULT: 대화 유지 시간과 보관할 대화 수.
HISTORY_TTL_SECONDS = 1800
HISTORY_MAX_SESSIONS = 1000


class ConversationStore:
    def __init__(self, max_turns: int = HISTORY_MAX_TURNS, max_chars: int = HISTORY_MAX_CHARS,
                 ttl_seconds: float = HISTORY_TTL_SECONDS, max_sessions: int = HISTORY_MAX_SESSIONS,
                 clock=time.monotonic):
        self.max_turns = max_turns
        self.max_chars = max_chars
        self.ttl = ttl_seconds
        self.max_sessions = max_sessions
        self.clock = clock
        self.sessions: OrderedDict[tuple[str, str], tuple[float, list[dict]]] = OrderedDict()
        self.lock = threading.Lock()

    def _live(self, key):
        entry = self.sessions.get(key)
        if entry is None:
            return None
        if self.clock() - entry[0] > self.ttl:
            del self.sessions[key]
            return None
        return entry[1]

    def recent(self, learner_id: str, session_id: str) -> list[dict]:
        with self.lock:
            turns = self._live((learner_id, session_id))
            return [dict(t) for t in turns] if turns else []

    def recent_questions(self, learner_id: str, session_id: str) -> list[str]:
        """입력 판정에 넘길 이전 학생 질문(답은 넘기지 않는다)."""
        return [t["question"] for t in self.recent(learner_id, session_id)]

    def append(self, learner_id: str, session_id: str, question: str, answer: str) -> None:
        key = (learner_id, session_id)
        with self.lock:
            turns = (self._live(key) or []) + [{"question": question, "answer": answer}]
            turns = turns[-self.max_turns:]
            while turns and sum(len(t["question"]) + len(t["answer"]) for t in turns) > self.max_chars:
                turns.pop(0)
            self.sessions[key] = (self.clock(), turns)
            self.sessions.move_to_end(key)
            while len(self.sessions) > self.max_sessions:
                self.sessions.popitem(last=False)

    def reset(self, learner_id: str, session_id: str) -> None:
        with self.lock:
            self.sessions.pop((learner_id, session_id), None)
