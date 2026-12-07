/** Only these driver codes may appear in logs; never stringify an unknown value. */
const diagnosticErrorCodes: readonly string[] = Object.freeze([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR',
  'ER_SERVER_SHUTDOWN',
  'ER_BAD_FIELD_ERROR',
  'ER_NO_SUCH_TABLE',
]);

export function safeDiagnosticCode(code: unknown): string {
  return typeof code === 'string' && diagnosticErrorCodes.includes(code)
    ? code
    : 'UNCLASSIFIED';
}
