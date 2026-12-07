from pathlib import Path
from runpy import run_path
from unittest import TestCase


convert = run_path(str(Path(__file__).with_name("sync-codex-skills.py")))["convert"]


class ConvertSkillTest(TestCase):
    def test_converts_commands_but_preserves_paths(self):
        source = """---
name: finish
description: 모드 변환
---
`/finish` 후 /verify를 호출한다.
`tracks/fullstack/docs/lessons/INDEX.md`
`docs/logging.md`와 `https://example.org/verify`
"""
        converted = convert("finish", source)
        self.assertIn("`$finish` 후 $verify를 호출한다.", converted)
        self.assertIn("tracks/fullstack/docs/lessons/INDEX.md", converted)
        self.assertIn("docs/logging.md", converted)
        self.assertIn("https://example.org/verify", converted)

    def test_preserves_existing_skill_file_references(self):
        source_path = Path(__file__).parent / "skills" / "finish" / "SKILL.md"
        converted = convert("finish", source_path.read_text(encoding="utf-8"))
        self.assertIn("tracks/fullstack/docs/lessons/INDEX.md", converted)
        self.assertIn("workflow.md §11의 리뷰 대상", converted)

    def test_preserves_quoted_description(self):
        source = '---\nname: finish\ndescription: "[fullstack] /finish 실행"\n---\n'
        self.assertIn('description: "[fullstack] $finish 실행"', convert("finish", source))
