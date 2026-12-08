import { z } from 'zod';

// Only the fields used by the version-checked transition are projected here.
export const documentVersionSchema = z.object({
  version: z.number().int().nonnegative(),
  reviewerId: z.string().nullable(),
});
export const moveInputSchema = z
  .object({
    spaceId: z.string().min(1),
    id: z.string().min(1),
    expectedVersion: z.number().int().nonnegative(),
    target: z.enum(['검토대기', '확정', '반려']),
    reviewer: z.string(),
    reason: z.string().max(4000),
  })
  .superRefine((input, ctx) => {
    if (input.target === '검토대기' && !input.reviewer)
      ctx.addIssue({
        code: 'custom',
        path: ['reviewer'],
        message: '팀장을 선택해 주세요.',
      });
    if (input.target === '반려' && !input.reason.trim())
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: '반려 사유를 입력해 주세요.',
      });
  });
export type MoveInput = z.infer<typeof moveInputSchema>;
