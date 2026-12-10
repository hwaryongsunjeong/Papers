import { z } from 'zod';
export const eventInputSchema = z
  .object({
    title: z.string().trim().min(1, '일정 제목을 입력해 주세요.').max(300),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    kind: z.enum(['report', 'review', 'team']),
    documentId: z.string().nullable(),
  })
  .refine(
    (v) => Date.parse(v.endsAt) >= Date.parse(v.startsAt),
    '종료 시각은 시작 이후여야 합니다.',
  );
export const eventSchema = eventInputSchema.safeExtend({
  id: z.string(),
  spaceId: z.string(),
  authorId: z.string(),
  version: z.number().int().positive(),
});
export const eventTitleSchema = z
  .string()
  .trim()
  .min(1, '일정 제목을 입력해 주세요.')
  .max(300);
