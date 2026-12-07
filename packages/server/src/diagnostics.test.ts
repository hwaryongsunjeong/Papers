import { expect, it } from 'vitest';
import { safeDiagnosticCode } from './diagnostics.js';

it('허용된 진단 코드만 반환하고 알 수 없는 값과 객체는 문자열로 바꾸지 않는다', () => {
  expect(safeDiagnosticCode('ECONNREFUSED')).toBe('ECONNREFUSED');
  expect(safeDiagnosticCode('ER_NO_SUCH_TABLE')).toBe('ER_NO_SUCH_TABLE');
  for (const value of [
    undefined,
    null,
    503,
    'password=fixture',
    'ECONNREFUSED\nsecret',
    {
      toString: () => {
        throw new Error('must not serialize');
      },
    },
  ]) {
    expect(safeDiagnosticCode(value)).toBe('UNCLASSIFIED');
  }
});
