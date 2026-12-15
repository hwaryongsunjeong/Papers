import { describe, expect, it } from 'vitest';
import {
  createUserRequestSchema,
  updateUserRequestSchema,
  resetPasswordResponseSchema,
  usersQuerySchema,
} from './users';

describe('Identity employee contract', () => {
  const input = {
    name: ' 직원 ',
    login_id: ' STAFF@Example.com ',
    role: 'STAFF',
    department_key: 'service',
  };
  it('normalizes names and email while rejecting privilege escalation and unknown fields', () => {
    expect(createUserRequestSchema.parse(input)).toMatchObject({
      name: '직원',
      login_id: 'staff@example.com',
    });
    for (const invalid of [
      { ...input, role: 'ADMIN' },
      { ...input, department_key: null },
      { ...input, password: 'Injected1!' },
      { ...input, is_active: false },
    ])
      expect(createUserRequestSchema.safeParse(invalid).success).toBe(false);
  });
  it('accepts the one-time response and explicit non-recoverable replay', () => {
    expect(
      resetPasswordResponseSchema.parse({ temporary_password: null })
        .temporary_password,
    ).toBeNull();
    expect(
      resetPasswordResponseSchema.safeParse({
        temporary_password: 'Abcdefgh123!',
      }).success,
    ).toBe(true);
    expect(
      resetPasswordResponseSchema.safeParse({ temporary_password: '' }).success,
    ).toBe(false);
  });
  it('bounds pages and accepts only explicit boolean filters', () => {
    expect(usersQuerySchema.parse({}).limit).toBe(20);
    expect(usersQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(usersQuerySchema.safeParse({ is_active: '0' }).success).toBe(false);
  });
});

it('requires an optimistic version and accepts only name/status changes', () => {
  expect(updateUserRequestSchema.parse({ name: ' 직원 ', version: 1 })).toEqual(
    { name: '직원', version: 1 },
  );
  expect(
    updateUserRequestSchema.safeParse({ is_active: false, version: 2 }).success,
  ).toBe(true);
  for (const input of [
    { name: '직원' },
    { version: 1 },
    { role: 'ADMIN', version: 1 },
    { login_id: 'new@example.com', version: 1 },
    { department_key: 'lab', version: 1 },
  ])
    expect(updateUserRequestSchema.safeParse(input).success).toBe(false);
});
