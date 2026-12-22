import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createConnection } from 'node:net';
import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import {
  createPool,
  type Pool,
  type PoolConnection,
  type RowDataPacket,
  type ResultSetHeader,
} from 'mysql2/promise';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { safeDiagnosticCode } from './diagnostics.js';
import { migrationStatements } from './migration-sql.js';
export { safeDiagnosticCode } from './diagnostics.js';
export { initTracing, traceAccessLog } from './tracing.js';
export type Sql = Pool | PoolConnection;
export const uuid = z.string().uuid();
export const role = z.enum(['admin', 'member', 'leader', 'executive']);
export const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
export const password = z.string().min(12).max(128);
export const name = z.string().trim().min(1).max(120);
export const version = z.number().int().positive();
export const token = () => randomBytes(32).toString('base64url');
export const digest = (v: string) =>
  createHash('sha256').update(v).digest('hex');
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function fail(status: number, code: string, message: string): never {
  throw new HttpException({ code, message }, status);
}
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new HttpException(
      {
        code: 'INVALID_INPUT',
        message: '입력값을 확인해 주세요.',
        fieldErrors: result.error.flatten().fieldErrors,
      },
      400,
    );
  return result.data;
}
export function database(service: 'identity' | 'document' | 'lms') {
  const prefix = service.toUpperCase();
  const required = (key: string) => {
    const value = process.env[prefix + '_' + key];
    if (!value) throw new Error(prefix + '_' + key + ' is required');
    return value;
  };
  const host = required('DB_HOST');
  const tunnel = process.env[prefix + '_DB_TUNNEL_PORT'];
  const tunnelPort = tunnel === undefined ? undefined : Number(tunnel);
  if (
    tunnelPort !== undefined &&
    (!Number.isInteger(tunnelPort) || tunnelPort < 1024 || tunnelPort > 65535)
  )
    throw new Error(prefix + '_DB_TUNNEL_PORT is invalid');
  const local =
    tunnelPort === undefined &&
    process.env.NODE_ENV !== 'production' &&
    ['127.0.0.1', 'localhost', '::1'].includes(host);
  const pool = createPool({
    host,
    ...(tunnelPort === undefined
      ? {}
      : {
          stream: () =>
            createConnection({ host: '127.0.0.1', port: tunnelPort }),
        }),
    allowPublicKeyRetrieval: local,
    ssl: local
      ? undefined
      : {
          rejectUnauthorized: true,
          verifyIdentity: true,
          ...(process.env[prefix + '_DB_CA']
            ? { ca: process.env[prefix + '_DB_CA'] }
            : {}),
        },
    port: Number(process.env[prefix + '_DB_PORT'] ?? 3306),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    database: required('DB_NAME'),
    connectionLimit: 10,
    timezone: 'Z',
    charset: 'utf8mb4',
    multipleStatements: false,
    dateStrings: true,
    decimalNumbers: true,
  });
  pool.on('connection', (connection) => {
    connection.query("SET time_zone = '+00:00'");
  });
  return pool;
}
export async function rows<T extends object>(
  db: Sql,
  sql: string,
  args: (string | number | boolean | Date | Buffer | null)[] = [],
): Promise<T[]> {
  const [data] = await db.execute<RowDataPacket[]>(sql, args);
  return data as T[];
}
export async function write(
  db: Sql,
  sql: string,
  args: (string | number | boolean | Date | Buffer | null)[] = [],
) {
  const [data] = await db.execute<ResultSetHeader>(sql, args);
  return data;
}
export async function transaction<T>(
  pool: Pool,
  action: (tx: PoolConnection) => Promise<T>,
) {
  const tx = await pool.getConnection();
  try {
    await tx.beginTransaction();
    const result = await action(tx);
    await tx.commit();
    return result;
  } catch (error) {
    await tx.rollback();
    throw error;
  } finally {
    tx.release();
  }
}
export async function migrate(pool: Pool, dir: string) {
  const connection = await pool.getConnection();
  try {
    const [lock] = await rows<{ locked: number }>(
      connection,
      "SELECT GET_LOCK(CONCAT(DATABASE(), ':migrate'), 30) AS locked",
    );
    if (lock?.locked !== 1) throw new Error('Migration lock unavailable');
    await write(
      connection,
      'CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(180) PRIMARY KEY, checksum CHAR(64) NOT NULL, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    );
    for (const file of (await readdir(dir))
      .filter((f) => /^\d+.*\.sql$/.test(f))
      .sort()) {
      const source = await readFile(join(dir, file), 'utf8');
      const checksum = digest(source);
      const [applied] = await rows<{ checksum: string }>(
        connection,
        'SELECT checksum FROM schema_migrations WHERE name=?',
        [file],
      );
      if (applied) {
        if (applied.checksum !== checksum)
          throw new Error('Applied migration was changed: ' + file);
        continue;
      }
      // Migrations contain only explicit DDL, no stored procedures. MySQL DDL auto-commits.
      for (const sql of migrationStatements(source))
        await write(connection, sql);
      await write(
        connection,
        'INSERT INTO schema_migrations (name,checksum) VALUES (?,?)',
        [file, checksum],
      );
      console.log('Applied ' + file);
    }
  } finally {
    await rows(
      connection,
      "SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':migrate'))",
    ).catch(() => {});
    connection.release();
    await pool.end();
  }
}
export function cookies(req: Request): Record<string, string> {
  return Object.fromEntries(
    (req.headers.cookie ?? '').split(';').flatMap((pair) => {
      const i = pair.indexOf('=');
      if (i < 0) return [];
      try {
        return [
          [pair.slice(0, i).trim(), decodeURIComponent(pair.slice(i + 1))],
        ];
      } catch {
        return [];
      }
    }),
  );
}
export const webOrigin = () =>
  process.env.WEB_ORIGIN ?? 'http://localhost:3960';
export function origin(req: Request) {
  if (req.get('origin') !== webOrigin())
    fail(403, 'ORIGIN_DENIED', '허용되지 않은 요청 출처입니다.');
}
export function cookie(
  res: Response,
  key: string,
  value: string,
  maxAge: number,
) {
  res.cookie(key, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}
export const pageQuery = z.object({
  cursor: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  q: z.string().trim().max(120).default(''),
  category: z.string().max(80).optional(),
});
export function cursor(value?: string) {
  if (!value) return '';
  try {
    return parse(uuid, Buffer.from(value, 'base64url').toString());
  } catch {
    fail(400, 'INVALID_CURSOR', '페이지 커서가 올바르지 않습니다.');
  }
}
export function page<T extends { id: string }>(items: T[], limit: number) {
  const more = items.length > limit;
  const data = items.slice(0, limit);
  return {
    items: data,
    nextCursor: more
      ? Buffer.from(data[data.length - 1].id).toString('base64url')
      : null,
  };
}
@Catch()
export class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const payload = error.getResponse();
      res.status(error.getStatus()).json(
        typeof payload === 'object' && 'code' in payload
          ? payload
          : {
              code: 'HTTP_' + error.getStatus(),
              message:
                typeof payload === 'string'
                  ? payload
                  : ((payload as { message?: string }).message ??
                    '요청을 처리하지 못했습니다.'),
            },
      );
      return;
    }
    const status = (error as { status?: number })?.status;
    if (status === 400 || status === 413) {
      res.status(status).json({
        code: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON',
        message:
          status === 413
            ? '요청 본문이 너무 큽니다.'
            : 'JSON 요청 본문이 올바르지 않습니다.',
      });
      return;
    }
    const code = (error as { code?: string })?.code;
    if (code === 'ER_DUP_ENTRY') {
      res
        .status(409)
        .json({ code: 'ALREADY_EXISTS', message: '이미 등록된 항목입니다.' });
      return;
    }
    if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') {
      res.status(409).json({
        code: 'RETRY_TRANSACTION',
        message: '동시에 변경된 항목입니다. 다시 시도해 주세요.',
      });
      return;
    }
    // Do not emit SQL, request bodies, passwords, cookies, or driver connection details.
    console.error(
      'Request failed',
      error instanceof Error ? error.name : 'UnknownError',
      safeDiagnosticCode(code),
    );
    res.status(503).json({
      code: 'SERVICE_UNAVAILABLE',
      message: '저장 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
    });
  }
}
export type CompanyPermissions = {
  isAdministrator?: boolean | number;
  employeeEnabled?: boolean | number;
  employeeRole?: string | null;
  isOwner?: boolean | number;
  policyVersion?: number;
  version?: number;
};
export type Member = CompanyPermissions & {
  id: string;
  name: string;
  role: 'admin' | 'member' | 'leader' | 'executive';
  teamId: string | null;
  status: string;
};
export type Principal = {
  canCreateCompany?: boolean;
  user: { id: string; name: string; email: string };
  csrfToken: string;
  companies: ({
    id: string;
    name: string;
    role: string;
  } & CompanyPermissions)[];
  spaces: (CompanyPermissions & {
    id: string;
    companyId: string;
    name: string;
    color: string;
    gameId: string | null;
    role: string;
    teamId: string | null;
  })[];
  space?: CompanyPermissions & {
    id: string;
    companyId: string;
    role: string;
    teamId: string | null;
  };
};

/** Public readiness. Reuse the application pool and never expose database diagnostics. */
export function databaseHealth(db: Sql) {
  return async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await db.query({ sql: 'SELECT 1', timeout: 2000 });
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    } catch {
      res
        .status(503)
        .json({ status: 'unavailable', timestamp: new Date().toISOString() });
    }
  };
}
