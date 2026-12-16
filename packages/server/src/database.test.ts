import { afterEach, expect, it, vi } from 'vitest';
const { createPool, connect } = vi.hoisted(() => ({
  createPool: vi.fn(() => ({ on: vi.fn() })),
  connect: vi.fn(),
}));
vi.mock('mysql2/promise', () => ({ createPool }));
vi.mock('node:net', () => ({ createConnection: connect }));
import { database } from './index.js';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
function environment() {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('LMS_DB_HOST', 'example.us-east-1.rds.amazonaws.com');
  vi.stubEnv('LMS_DB_NAME', 'lms');
  vi.stubEnv('LMS_DB_USER', 'svc_lms');
  vi.stubEnv('LMS_DB_PASSWORD', 'test-only');
  vi.stubEnv('LMS_DB_TUNNEL_PORT', undefined);
}
it('a local tunnel retains TLS and the real RDS hostname', () => {
  environment();
  vi.stubEnv('LMS_DB_TUNNEL_PORT', '13306');
  database('lms');
  const options = (
    createPool.mock.calls as unknown as [[Record<string, unknown>]]
  )[0][0];
  expect(options.host).toBe('example.us-east-1.rds.amazonaws.com');
  expect(options.ssl).toMatchObject({
    rejectUnauthorized: true,
    verifyIdentity: true,
  });
  expect(options.allowPublicKeyRetrieval).toBe(false);
  (options.stream as () => void)();
  expect(connect).toHaveBeenCalledWith({ host: '127.0.0.1', port: 13306 });
});
it('rejects a malformed tunnel port before opening a connection', () => {
  environment();
  vi.stubEnv('LMS_DB_TUNNEL_PORT', '0');
  expect(() => database('lms')).toThrow('LMS_DB_TUNNEL_PORT is invalid');
  expect(createPool).not.toHaveBeenCalled();
});
it('keeps direct development loopback connections available', () => {
  environment();
  vi.stubEnv('LMS_DB_HOST', '127.0.0.1');
  database('lms');
  const options = (
    createPool.mock.calls as unknown as [[Record<string, unknown>]]
  )[0][0];
  expect(options.ssl).toBeUndefined();
  expect(options.stream).toBeUndefined();
});
