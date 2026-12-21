import { expect, it } from 'vitest';
import {
  lmsConsentChangeSchema,
  lmsReferenceSchema,
  lmsReferenceEventSchema,
} from './reference';
import { lmsEventEnvelopeSchema } from './events';
const request = {
  request_id: '11111111-1111-4111-8111-111111111111',
  granted: false,
  expected_version: 1,
};
it('requires a boolean, version, stable ID and rejects client email changes', () => {
  expect(lmsConsentChangeSchema.parse(request)).toEqual(request);
  for (const bad of [
    { ...request, granted: 'false' },
    { ...request, expected_version: 0 },
    { ...request, guardian_email: 'a@example.com' },
    { ...request, request_id: 'x' },
  ])
    expect(lmsConsentChangeSchema.safeParse(bad).success).toBe(false);
});
const ref = {
  entity_id: 'learner01',
  revision: 2,
  data: {
    kind: 'learner',
    user_id: 'learner01',
    name: '학습자',
    guardian_email: 'parent@example.com',
    consent: {
      granted: false,
      version: 2,
      updated_at: '2026-12-16T00:00:00.000Z',
    },
  },
};
it('keeps only the reporting allowlist and checks entity identity', () => {
  expect(
    lmsReferenceSchema.parse({
      ...ref,
      data: { ...ref.data, activity_level: 'high', monthly_sessions: 3 },
    }).data,
  ).not.toHaveProperty('activity_level');
  expect(
    lmsReferenceSchema.safeParse({ ...ref, entity_id: 'other' }).success,
  ).toBe(false);
  expect(lmsReferenceSchema.safeParse({ ...ref, revision: 0 }).success).toBe(
    false,
  );
});
it('accepts reference envelopes and rejects unsupported versions', () => {
  const e = {
    event_id: request.request_id,
    version: 1,
    occurred_at: '2026-12-16T00:00:00.000Z',
    producer: 'lms_api',
    type: 'lms.reference.updated',
    payload: ref,
  };
  expect(lmsEventEnvelopeSchema.parse(e).type).toBe('lms.reference.updated');
  expect(lmsEventEnvelopeSchema.safeParse({ ...e, version: 2 }).success).toBe(
    false,
  );
});

it('round trips active, retired, removed and restored references without ambiguous or learner removals', () => {
  const data = {
    kind: 'track',
    track_id: 't1',
    title: '수학',
    category_id: 'math',
    category_name: '수학',
    difficulty: 'basic',
  };
  const active = { entity_id: 't1', revision: 1, data };
  const at = '2026-12-18T00:00:00.000Z';
  const removal = {
    entity_id: 't1',
    revision: 3,
    kind: 'track',
    removed_at: at,
  };
  for (const payload of [
    active,
    { ...active, revision: 2, data: { ...data, retired_at: at } },
    removal,
    { ...active, revision: 4 },
  ]) {
    expect(lmsReferenceEventSchema.parse(payload)).toEqual(payload);
  }
  expect(JSON.stringify(lmsReferenceEventSchema.parse(active))).toBe(
    JSON.stringify(active),
  );
  for (const invalid of [
    { ...active, data: { ...data, retired_at: null } },
    { ...removal, kind: 'learner' },
    { ...removal, data },
    { ...removal, revision: 0 },
  ]) {
    expect(lmsReferenceEventSchema.safeParse(invalid).success).toBe(false);
  }
});
