import { z } from 'zod';

// Stable identifiers: copy edits/reordering must never reassign a saved check.
export const workNoteChecklistIds = {
  'weekly-report': ['scope', 'sources', 'facts', 'next-actions'],
  'review-ready': [
    'review-points',
    'consistent-data',
    'revision-notes',
    'verified-facts',
  ],
  'model-comparison': [
    'conditions',
    'quality-safety',
    'real-measurements',
    'limitations',
  ],
  'reading-reports': ['scope', 'interpretation', 'decisions', 'follow-up'],
} as const;
export const workNoteSlugSchema = z.enum([
  'weekly-report',
  'review-ready',
  'model-comparison',
  'reading-reports',
]);
export type WorkNoteSlug = z.infer<typeof workNoteSlugSchema>;
export const workNoteItemParamsSchema = z
  .strictObject({
    slug: workNoteSlugSchema,
    item_id: z.string().min(1).max(40),
  })
  .refine(
    (v) =>
      (workNoteChecklistIds[v.slug] as readonly string[]).includes(v.item_id),
    'Unknown checklist item',
  );
export const setWorkNoteCheckSchema = z.strictObject({ checked: z.boolean() });
export const workNoteChecklistSchema = z
  .strictObject({
    slug: workNoteSlugSchema,
    checked_item_ids: z.array(z.string().max(40)).max(4),
  })
  .superRefine((v, ctx) => {
    const allowed: readonly string[] = workNoteChecklistIds[v.slug];
    if (
      new Set(v.checked_item_ids).size !== v.checked_item_ids.length ||
      v.checked_item_ids.some((id) => !allowed.includes(id))
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid checked items' });
  });
export type WorkNoteChecklist = z.infer<typeof workNoteChecklistSchema>;
