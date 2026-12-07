import { describe, expect, it } from 'vitest';
import { canUseDocuments } from './identity.js';
describe('independent employee access', () => {
  it('denies revoked access even if an old effective role remains', () => {
    expect(canUseDocuments({ role: 'leader', employeeEnabled: false })).toBe(
      false,
    );
    expect(canUseDocuments({ role: 'member', employeeEnabled: 0 })).toBe(false);
  });
  it('denies management-only space scope but accepts explicitly enabled work scope', () => {
    expect(canUseDocuments({ role: 'admin', employeeEnabled: true })).toBe(
      false,
    );
    expect(canUseDocuments({ role: 'leader', employeeEnabled: true })).toBe(
      true,
    );
    expect(canUseDocuments({ role: 'member', employeeEnabled: 1 })).toBe(true);
    expect(canUseDocuments({ role: 'executive' })).toBe(true);
  });
});
