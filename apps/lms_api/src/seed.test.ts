import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lmsIdSchema } from '@papers/schemas';
type SeedContent = {
  content_id: string;
  questions?: {
    question_id: string;
    choices: string[];
    correct_choice_index: number;
  }[];
};
const seed = JSON.parse(
  readFileSync(new URL('../seed/catalog.json', import.meta.url), 'utf8'),
) as {
  tracks: {
    track_id: string;
    track_content_id: string;
    sections: { section_id: string; contents: SeedContent[] }[];
  }[];
};
describe('catalog seed integrity', () => {
  it('uses globally unique IDs within each database table', () => {
    const sections = seed.tracks.flatMap((t) => t.sections);
    const contents = sections.flatMap((s) => s.contents);
    const questions = contents.flatMap((c) => c.questions ?? []);
    for (const ids of [
      seed.tracks.map((t) => t.track_id),
      sections.map((s) => s.section_id),
      [
        ...seed.tracks.map((t) => t.track_content_id),
        ...contents.map((c) => c.content_id),
      ],
      questions.map((q) => q.question_id),
    ]) {
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids)
        expect(lmsIdSchema.safeParse(id).success).toBe(true);
    }
  });
  it('has valid answer indices and at least two choices for every quiz question', () => {
    for (const q of seed.tracks
      .flatMap((t) => t.sections)
      .flatMap((s) => s.contents)
      .flatMap((c) => c.questions ?? [])) {
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.correct_choice_index).toBeGreaterThanOrEqual(0);
      expect(q.correct_choice_index).toBeLessThan(q.choices.length);
    }
  });
});
