import { z } from 'zod';

// identity의 회사 관리 응답(apps/identity/src/company-administration.ts) 기준.
// MySQL BOOLEAN은 0·1 숫자로 오고, 날짜는 dateStrings라서 'YYYY-MM-DD HH:mm:ss.SSS'(UTC, Z 없음)로 온다.
const flag = z.union([z.boolean(), z.number()]).transform(Boolean);

export const optionSchema = z.object({ id: z.string(), name: z.string() });

export const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
  employeeEnabled: flag,
  employeeRole: z.string().nullable(),
  isAdministrator: flag,
  version: z.number(),
  status: z.string(),
  teamId: z.string().nullable(),
  spaceIds: z.array(z.string()).optional(),
});

export const inviteSchema = z.object({
  id: z.string(),
  email: z.string(),
  expiresAt: z.string(),
  deliveryStatus: z.string(),
  batchId: z.string(),
});

/** 관리자(`/administrators`)·사원(`/employee-management`) 목록 한 페이지 */
export const rosterPageSchema = z.object({
  items: z.array(personSchema),
  nextCursor: z.string().nullable(),
  invites: z.array(inviteSchema).optional(),
  invitesNextCursor: z.string().nullable().optional(),
  spaces: z.array(optionSchema).optional(),
  teams: z.array(optionSchema),
  delivery: z.string().optional(),
});

export const companySpacesSchema = z.object({ items: z.array(optionSchema) });

export const inviteBatchResultSchema = z.object({
  results: z
    .array(z.object({ email: z.string(), status: z.string() }))
    .optional(),
});

export type Person = z.infer<typeof personSchema>;
export type Option = z.infer<typeof optionSchema>;
export type RosterPage = z.infer<typeof rosterPageSchema>;
export type Invite = z.infer<typeof inviteSchema> & { expired: boolean };
/** 모든 페이지를 모은 목록 */
export type Roster = Omit<RosterPage, 'invites'> & { invites: Invite[] };
export type RosterMode = 'administrators' | 'employees';

/** 구성원 편집 폼(FormData) */
export const memberFormSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  role: z.string().nullable(),
  teamName: z.string().nullable(),
  spaces: z.array(z.string()),
});
export type MemberForm = z.infer<typeof memberFormSchema>;
export function readMemberForm(form: FormData): MemberForm {
  return memberFormSchema.parse({
    from: form.get('from'),
    to: form.get('to'),
    role: form.get('role'),
    teamName: form.get('teamName'),
    spaces: form.getAll('spaces'),
  });
}

/** 관리자 초대 폼: 쉼표로 나눈 이메일 목록 */
export const inviteEmailsSchema = z
  .array(z.string())
  .min(1, '이메일 주소를 확인해 주세요.')
  .max(50, '한 번에 50명까지 초대할 수 있어요.')
  .refine(
    (emails) => emails.every(isValidEmail),
    '이메일 주소를 확인해 주세요.',
  );

export function isValidEmail(value: string) {
  return /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(value) && value.length <= 254;
}
