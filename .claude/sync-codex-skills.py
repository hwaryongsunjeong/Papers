#!/usr/bin/env python3
"""Generate local Codex skills from the repository Claude skill sources."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SKILL_NAMES = [
    "back-to-design",
    "check",
    "compare",
    "finish",
    "gpt-review",
    "leash",
    "lesson",
    "log",
    "parallel",
    "pick",
    "progress",
    "refine",
    "retry",
    "seq",
    "unleash",
    "verify",
]
MANUAL_ONLY = {
    "back-to-design",
    "check",
    "compare",
    "finish",
    "gpt-review",
    "leash",
    "parallel",
    "pick",
    "refine",
    "retry",
    "seq",
    "unleash",
    "verify",
}


def convert(name: str, text: str) -> str:
    text = re.sub(r"^argument-hint:.*\n", "", text, flags=re.MULTILINE)
    text = re.sub(r"^disable-model-invocation:.*\n", "", text, flags=re.MULTILINE)
    text = text.replace("`$ARGUMENTS`", "`<호출 입력>`")
    text = text.replace("$ARGUMENTS", "<호출 입력>")
    skill_names = "|".join(map(re.escape, SKILL_NAMES))
    text = re.sub(rf"(?<![\w./-])/({skill_names})(?![A-Za-z0-9_./-])", r"$\1", text)
    text = text.replace(
        "Claude Code 내장 명령과 이름이 같아",
        "기존 Claude 하네스의 내장 명령과 이름이 같아",
    )

    marker = "\n---\n"
    frontmatter_end = text.find(marker, 3)
    if not text.startswith("---\n") or frontmatter_end < 0:
        raise ValueError(f"Invalid frontmatter in skill {name}")
    insert_at = frontmatter_end + len(marker)
    note = f"<!-- 로컬 Codex용 변환본. 원본: .claude/skills/{name}/SKILL.md -->\n"
    return text[:insert_at] + note + text[insert_at:]


def main() -> None:
    output_root = ROOT / ".agents" / "skills"
    output_root.mkdir(parents=True, exist_ok=True)

    for name in SKILL_NAMES:
        source = ROOT / ".claude" / "skills" / name / "SKILL.md"
        destination = output_root / name
        destination.mkdir(parents=True, exist_ok=True)
        (destination / "SKILL.md").write_text(
            convert(name, source.read_text(encoding="utf-8")),
            encoding="utf-8",
        )

        policy = destination / "agents" / "openai.yaml"
        if name in MANUAL_ONLY:
            policy.parent.mkdir(exist_ok=True)
            policy.write_text(
                "policy:\n  allow_implicit_invocation: false\n",
                encoding="utf-8",
            )

    print(f"Generated {len(SKILL_NAMES)} Codex skills")


if __name__ == "__main__":
    main()
