import { z } from 'zod';
import { departmentKeySchema } from '../../identity/v2/auth';
import { documentUserRefSchema } from './documents';
export const calendarEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));
const id = z.uuid().toLowerCase();
const instant = z.iso
  .datetime()
  .refine((v) => Number(v.slice(0, 4)) >= 1000, 'Unsupported database year');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const createCalendarSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  color,
  scope: z.enum(['team', 'personal']),
});
export const updateCalendarSchema = createCalendarSchema
  .omit({ scope: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0);
export const calendarSchema = createCalendarSchema.extend({
  id,
  department_key: departmentKeySchema.nullable(),
  owner: documentUserRefSchema,
  built_in: z.boolean(),
});
export const calendarsResponseSchema = z.strictObject({
  items: z.array(calendarSchema),
});
const attendee = z.strictObject({
  email: calendarEmailSchema,
  response: z
    .enum(['accepted', 'declined', 'tentative'])
    .nullable()
    .default(null),
});
const attendees = z
  .array(attendee)
  .max(100)
  .refine(
    (v) => new Set(v.map((a) => a.email)).size === v.length,
    'Duplicate attendees',
  );
const fields = {
  calendar_id: id,
  title: z.string().trim().min(1).max(300),
  start_at: instant,
  end_at: instant,
  all_day: z.boolean().default(false),
  kind: z.enum(['report', 'review', 'general']).default('general'),
  document_id: id.nullable().default(null),
  description: z.string().max(4000).nullable().default(null),
  location: z.string().max(300).nullable().default(null),
  meeting_url: z
    .url()
    .max(2000)
    .refine((v) => /^https?:\/\//i.test(v))
    .nullable()
    .default(null),
  facility_id: id.nullable().default(null),
  attendees: attendees.default([]),
};
export const calendarRepeatSchema = z.strictObject({
  rule: z.enum(['daily', 'weekly', 'monthly']),
  count: z.number().int().min(1).max(52),
});
export const createCalendarEventSchema = z
  .strictObject({ ...fields, repeat: calendarRepeatSchema.optional() })
  .refine(
    (v) => Date.parse(v.end_at) >= Date.parse(v.start_at),
    'Invalid interval',
  )
  .refine(
    (v) => !v.facility_id || Date.parse(v.end_at) > Date.parse(v.start_at),
    'Reservations require positive duration',
  );
export const updateCalendarEventSchema = z
  .strictObject({
    ...fields,
    all_day: fields.all_day.removeDefault(),
    kind: fields.kind.removeDefault(),
    document_id: fields.document_id.removeDefault(),
    description: fields.description.removeDefault(),
    location: fields.location.removeDefault(),
    meeting_url: fields.meeting_url.removeDefault(),
    facility_id: fields.facility_id.removeDefault(),
    attendees: fields.attendees.removeDefault(),
  })
  .partial()
  .extend({ version: z.number().int().positive() })
  .refine((v) => Object.keys(v).length > 1);
export const calendarApplySchema = z.strictObject({
  apply: z.enum(['this', 'series']).default('this'),
});
export const calendarEventsQuerySchema = z
  .strictObject({
    from: instant,
    to: instant,
    calendar_ids: z.preprocess(
      (v) => (typeof v === 'string' ? v.split(',') : v),
      z.array(id).min(1).max(100).optional(),
    ),
    attendee_email: calendarEmailSchema.optional(),
  })
  .refine((v) => {
    const n = Date.parse(v.to) - Date.parse(v.from);
    return n > 0 && n <= 62 * 86400000;
  }, 'Range must be within 62 days');
export const calendarEventSchema = z
  .strictObject(fields)
  .omit({ facility_id: true, attendees: true })
  .extend({
    id,
    scope: z.enum(['team', 'personal']),
    facility: z.strictObject({ id, name: z.string() }).nullable(),
    attendees: z.array(attendee.extend({ user_id: id.nullable() })),
    series: z
      .strictObject({
        series_id: id,
        repeat_rule: calendarRepeatSchema.shape.rule,
        repeat_count: calendarRepeatSchema.shape.count,
      })
      .nullable(),
    author: documentUserRefSchema,
    version: z.number().int().positive(),
  });
export const calendarEventsResponseSchema = z.strictObject({
  items: z.array(calendarEventSchema),
});
export const facilitiesResponseSchema = z.strictObject({
  items: z.array(z.strictObject({ id, name: z.string().min(1).max(100) })),
});
export const calendarFavoritesResponseSchema = z.strictObject({
  items: z.array(
    z.strictObject({ email: calendarEmailSchema, created_at: instant }),
  ),
});
export type CreateCalendar = z.infer<typeof createCalendarSchema>;
export type UpdateCalendar = z.infer<typeof updateCalendarSchema>;
export type CreateCalendarEvent = z.infer<typeof createCalendarEventSchema>;
export type UpdateCalendarEvent = z.infer<typeof updateCalendarEventSchema>;
export type CalendarEventsQuery = z.infer<typeof calendarEventsQuerySchema>;
