import { z } from 'zod';
const time = z.iso.datetime({ offset: true });
const text = z.string().max(1000);
export const labReportScopeSchema = z.enum(['all', '0', '1', '2']);
export const labReportStateSchema = z.enum([
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled',
]);
export const labReportDataSchema = z
  .object({
    version: z.literal(1),
    generated_at: time,
    author_name: z.string().max(40).optional(),
    run: z.object({
      started_at: time,
      finished_at: time,
      dataset: z.object({
        file_name: text,
        source: z.enum(['prepared', 'uploaded']),
        prompt_count: z.number().int().nonnegative(),
      }),
      guardrail: z.boolean(),
      requests_per_second: z.number().int().positive(),
      context_mode: z.enum(['keep', 'none']),
      simulation: z.boolean(),
    }),
    models: z
      .array(
        z.object({
          slot: z.union([z.literal(0), z.literal(1), z.literal(2)]),
          display_name: text,
          model_id: text,
          model_revision: text,
          loading: z
            .object({
              model_loading_sec: z.number().nonnegative(),
              warmup_sec: z.number().nonnegative(),
            })
            .nullable(),
          metrics: z
            .array(
              z.object({
                name: text,
                group: z.enum(['core', 'detail']),
                value: z.number(),
                unit: text,
                direction: z.enum(['higher_better', 'lower_better']).nullable(),
              }),
            )
            .max(100),
          samples: z
            .array(
              z.object({
                prompt_no: z.number().int().nonnegative(),
                prompt: z.string().max(1000),
                response: z.string().max(2000),
                response_ms: z.number().int().nonnegative(),
                guardrail_result: z.enum(['passed', 'blocked']).nullable(),
                error_code: text.nullable().optional(),
                score: z.number().nullable().optional(),
              }),
            )
            .max(3),
        }),
      )
      .min(1)
      .max(3),
  })
  .refine(
    (v) => new Set(v.models.map((m) => m.slot)).size === v.models.length,
    'Duplicate model slot',
  );
export const labReportEventSchema = z.object({
  event_id: z.uuid(),
  type: z.literal('ailab.report.requested'),
  version: z.literal(1),
  producer: z.literal('ailab'),
  occurred_at: time,
  traceparent: z.string().max(256).nullish(),
  payload: z
    .object({
      request_id: z.uuid(),
      lab_run_id: z.uuid(),
      scope: labReportScopeSchema,
      created_by: z.object({ id: z.uuid(), name: z.string().min(1).max(40) }),
      report_data: labReportDataSchema,
    })
    .refine(
      (p) =>
        p.scope === 'all' ||
        (p.report_data.models.length === 1 &&
          String(p.report_data.models[0].slot) === p.scope),
      'Scope and model slots differ',
    ),
});
export const labReportStatusSchema = z.object({
  request_id: z.uuid(),
  status: labReportStateSchema,
  document_id: z.uuid().nullable(),
  attempt_count: z.number().int().nonnegative(),
  last_error_code: z.string().max(80).nullable(),
});
export const labReportStatusesRequestSchema = z.strictObject({
  request_ids: z.array(z.uuid()).min(1).max(4),
});
export const labReportStatusesSchema = z.object({
  items: z
    .array(z.object({ request_id: z.uuid(), status: labReportStateSchema }))
    .max(4),
  // Compatibility with the current Python AI Lab status checker.
  statuses: z.record(z.uuid(), labReportStateSchema),
});
export type LabReportEvent = z.infer<typeof labReportEventSchema>;
export type LabReportData = z.infer<typeof labReportDataSchema>;
