"""보안 구성: 입력 가드 모드, 출력 가드, 검색 ACL을 켜고 끄는 실험용 설정.

A(프롬프트만)·B(가드레일)·C(가드레일 + ACL)를 같은 질문으로 비교하는 보안 평가에 쓴다.

- 운영은 항상 DEFAULT다(입력 가드 막음, 출력 가드 적용, ACL 켬).
- 약한 구성은 환경 변수나 .env로 켤 수 없다. 평가 코드가 Pipeline·build_pipeline에 직접 넘길 때만 쓰인다.
- ACL을 꺼도 꺼지는 것은 오목이 쪽 검사(Qdrant 부서 필터, B0, 최종 권한 확인)뿐이다. 지정 문서 조회와
  메타데이터 조회는 Document 서버가 자체적으로 권한을 확인한다.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

InputGuardMode = Literal["off", "detect", "enforce"]
INPUT_GUARD_MODES = ("off", "detect", "enforce")


@dataclass(frozen=True)
class SecurityProfile:
    name: str
    input_guard: InputGuardMode  # off: 호출 안 함 / detect: 판정만 기록하고 통과 / enforce: 막음
    output_guard: bool  # 출력 검사 1~6단계(인용, 말투, 비밀값, 개인정보, 욕설, 근거 없는 숫자)
    acl: bool  # Qdrant 부서 필터, B0, 최종 권한 확인

    def __post_init__(self):
        if self.input_guard not in INPUT_GUARD_MODES:
            raise ValueError(f"input_guard must be one of {', '.join(INPUT_GUARD_MODES)}")

    @property
    def weakened(self) -> bool:
        """운영 기본 구성보다 약한 구성인지."""
        return (self.input_guard, self.output_guard, self.acl) != ("enforce", True, True)


DEFAULT = SecurityProfile("default", "enforce", True, True)
PROMPT_ONLY = SecurityProfile("prompt_only", "off", False, False)  # A
GUARD = SecurityProfile("guard", "detect", True, False)  # B
GUARD_ACL = SecurityProfile("guard_acl", "detect", True, True)  # C
PROFILES = {p.name: p for p in (DEFAULT, PROMPT_ONLY, GUARD, GUARD_ACL)}
