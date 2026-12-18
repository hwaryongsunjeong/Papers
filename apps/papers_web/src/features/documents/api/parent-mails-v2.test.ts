import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema } from '@papers/schemas';
import {
  cancelParentMail,
  createParentMail,
  listParentMails,
  parentMailSchedule,
  readParentMailPreview,
} from './parent-mails-v2';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const now = '2026-12-18T03:00:00.000Z';
const person = { id, name: '직원' };
const session = authSessionSchema.parse({
  user: {
    ...person,
    login_id: 'staff@example.com',
    role: 'STAFF',
    department_key: 'service',
    is_active: true,
    must_change_password: false,
    created_at: now,
    version: 1,
  },
  csrf_token: 'a'.repeat(43),
});
const job = {
  id,
  document_id: id,
  source_version: 1,
  learner_user_id: 'u1',
  requested_by: person,
  recipient_email_masked: 'p***@example.test',
  scheduled_at: null,
  version: 1,
  can_cancel: true,
  created_at: now,
  updated_at: now,
  status: 'queued',
};
afterEach(() => vi.unstubAllGlobals());
it('sends version-bound requests without allowing caller-supplied recipients and keeps retry IDs', async () => {
  const fetch = vi.fn().mockImplementation(async () => Response.json(job));
  vi.stubGlobal('fetch', fetch);
  const input = {
    request_id: id,
    expected_version: 1,
    expected_recipient_revision: 4,
  };
  await createParentMail(id, input, session);
  await createParentMail(id, input, session);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': session.csrf_token },
  });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(input);
  expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body);
  expect(() =>
    createParentMail(
      id,
      { ...input, guardian_email: 'override@example.test' } as typeof input,
      session,
    ),
  ).toThrow();
});
it('retains consent and disabled state from preview instead of treating them as send permission', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        Response.json({
          document_id: id,
          source_version: 1,
          title: '학부모 보고서',
          learner: { user_id: 'u1', name: '학습자' },
          guardian_email: 'guardian@example.test',
          reference_revision: 4,
          consent: { granted: false, version: 4, updated_at: now },
          requests_enabled: false,
        }),
      ),
  );
  const preview = await readParentMailPreview(id);
  expect(preview.requests_enabled).toBe(false);
  expect(preview.consent.granted).toBe(false);
});
it('passes cancellation version and surfaces processing races', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        {
          code: 'MAIL_NOT_CANCELLABLE',
          message: '이미 처리 중이에요.',
          trace_id: 'test',
        },
        { status: 409 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(cancelParentMail(id, 7, session)).rejects.toMatchObject({
    status: 409,
    code: 'MAIL_NOT_CANCELLABLE',
  });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    expected_version: 7,
  });
});
it('encodes list cursors and validates masked status responses', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ items: [job], next_cursor: 'next' }));
  vi.stubGlobal('fetch', fetch);
  expect(
    (await listParentMails(id, 'a+b&c')).items[0].recipient_email_masked,
  ).toBe('p***@example.test');
  expect(fetch.mock.calls[0][0]).toContain('cursor=a%2Bb%26c');
});
it('converts selected local datetime to precise UTC and rejects past/invalid/out-of-range schedules', () => {
  const clock = new Date(2026, 11, 18, 12).getTime();
  expect(parentMailSchedule('2026-12-18T13:30', clock)).toBe(
    new Date(2026, 11, 18, 13, 30).toISOString(),
  );
  for (const value of ['', 'invalid', '2026-12-18T11:59', '2027-02-01T12:00'])
    expect(() => parentMailSchedule(value, clock)).toThrow();
});
