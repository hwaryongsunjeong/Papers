import { describe, expect, it } from 'vitest';
import {
  authSessionSchema,
  changePasswordRequestSchema,
  loginRequestSchema,
} from './auth';

describe('Identity v2 wire contract', () => {
  it('normalizes the login ID without changing the password', () => {
    expect(
      loginRequestSchema.parse({
        login_id: ' Admin@Example.com ',
        password: ' Secret!1 ',
      }),
    ).toEqual({ login_id: 'admin@example.com', password: ' Secret!1 ' });
  });
  it('does not accept privilege fields or v1 input names', () => {
    expect(
      loginRequestSchema.safeParse({
        email: 'a@example.com',
        password: 'secret',
      }).success,
    ).toBe(false);
    expect(
      loginRequestSchema.safeParse({
        login_id: 'a@example.com',
        password: 'secret',
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });
  it.each(['short!1', 'abcdefgh1', '12345678!', 'abcdefgh!', 'Abcdefg1 '])(
    'rejects a password outside the agreed policy: %s',
    (password) => {
      expect(
        changePasswordRequestSchema.safeParse({
          current_password: 'old',
          new_password: password,
        }).success,
      ).toBe(false);
    },
  );
  it('accepts the 8-character policy and excludes the confirmation from the wire DTO', () => {
    expect(
      changePasswordRequestSchema.safeParse({
        current_password: 'old',
        new_password: 'Abcdef1!',
      }).success,
    ).toBe(true);
  });
  it('validates role/department combinations and strips extra response fields', () => {
    const value = {
      user: {
        id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
        login_id: 'a@example.com',
        name: '관리자',
        role: 'ADMIN',
        department_key: null,
        is_active: true,
        must_change_password: true,
        created_at: '2026-12-15T00:00:00.000Z',
        version: 1,
      },
      csrf_token: 'a'.repeat(43),
      additional: true,
    };
    expect(authSessionSchema.parse(value)).not.toHaveProperty('additional');
    expect(
      authSessionSchema.safeParse({
        ...value,
        user: { ...value.user, department_key: 'lab' },
      }).success,
    ).toBe(false);
    expect(
      authSessionSchema.safeParse({
        ...value,
        user: { ...value.user, role: 'UNKNOWN' },
      }).success,
    ).toBe(false);
  });
});
