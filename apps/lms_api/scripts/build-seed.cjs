// Explicit snapshot generation only. Runtime LMS API does not import frontend fixtures.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(
  path.resolve(__dirname, '../../lms_web/src/data/courses.ts'),
  'utf8',
);
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const moduleExports = {};
new Function('exports', code)(moduleExports);
const categories = ['수학', '영어', '과학', '코딩', '국어', '사회'].map(
  (name, i) => ({ id: `cat${i + 1}`, name }),
);
const tracks = moduleExports.courses.map((c) => ({
  track_id: c.id,
  title: c.title,
  category_id: categories.find((x) => x.name === c.category).id,
  difficulty: { 초급: 'basic', 중급: 'intermediate', 고급: 'advanced' }[
    c.level
  ],
  subtitle: c.subtitle,
  instructor_name: c.instructor.name,
  instructor_bio: c.instructor.intro,
  tags: c.tags,
  thumbnail_theme: c.theme,
  badge: c.badge ?? null,
  grade_label: c.grade,
  updated_label: c.updatedAt,
  description: c.description,
  goals: c.goals,
  audience: c.audience,
  track_content_id: `${c.id}-root`,
  sections: c.sections.map((s, i) => ({
    section_id: s.id,
    title: s.title,
    position: i + 1,
    contents: s.lessons.map((l, j) => ({
      content_id: l.id,
      title: l.title,
      position: j + 1,
      content_type: l.kind,
      ...(l.kind === 'video'
        ? { duration_sec: l.seconds, summary: l.summary }
        : {
            questions: l.questions.map((q, k) => ({
              question_id: `${l.id}-${q.id}`,
              position: k + 1,
              prompt: q.prompt,
              choices: q.choices,
              correct_choice_index: q.answer,
              explanation: q.explanation,
            })),
          }),
    })),
  })),
}));
fs.writeFileSync(
  path.resolve(__dirname, '../seed/catalog.json'),
  JSON.stringify({ categories, tracks }, null, 2) + '\n',
);
console.log(
  `Generated ${tracks.length} catalog seed tracks (no fake ratings or enrollments)`,
);
