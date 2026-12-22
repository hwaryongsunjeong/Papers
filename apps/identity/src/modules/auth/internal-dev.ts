import { createServer, type Server } from 'node:http';
import {
  Injectable,
  type OnModuleInit,
  type OnModuleDestroy,
} from '@nestjs/common';
import { retiredUsersResponseSchema } from '@papers/schemas';
import { rows } from '@papers/server';
import { z } from 'zod';
import { AuthRepository } from './auth.repository.js';
// Explicit local adapter only. Never exposed on the public Identity listener.
@Injectable()
export class InternalDevUsers implements OnModuleInit, OnModuleDestroy {
  private server?: Server;
  constructor(private readonly repository: AuthRepository) {}
  async onModuleInit() {
    const devLoopback = process.env.IDENTITY_INTERNAL_DEV_MODE === 'loopback';
    const meshIstio = process.env.IDENTITY_INTERNAL_MESH_MODE === 'istio';
    if (!devLoopback && !meshIstio) return;
    if (devLoopback && process.env.NODE_ENV === 'production')
      throw new Error('Loopback internal adapter is development-only.');
    const listenHost = meshIstio ? '0.0.0.0' : '127.0.0.1';
    const listenPort = Number(
      meshIstio
        ? (process.env.IDENTITY_INTERNAL_PORT ?? 4011)
        : (process.env.IDENTITY_INTERNAL_DEV_PORT ?? 4011),
    );
    this.server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (
        req.method === 'GET' &&
        url.pathname === '/internal/v2/retired-users'
      ) {
        const after = z
          .uuid()
          .nullable()
          .safeParse(url.searchParams.get('after'));
        if (!after.success) {
          res.writeHead(400).end('{}');
          return;
        }
        try {
          const users = await rows<{ id: string }>(
            this.repository.db,
            'SELECT id FROM app_user WHERE deleted_at IS NOT NULL AND id>? ORDER BY id LIMIT 101',
            [after.data ?? ''],
          );
          const ids = users.slice(0, 100).map((user) => user.id);
          res.end(
            JSON.stringify(
              retiredUsersResponseSchema.parse({
                ids,
                next_cursor: users.length > 100 ? ids.at(-1) : null,
              }),
            ),
          );
        } catch {
          res.writeHead(503).end('{}');
        }
        return;
      }
      if (req.method !== 'GET' || url.pathname !== '/internal/v2/users') {
        res.writeHead(404).end('{}');
        return;
      }
      const parsed = z
        .array(z.uuid())
        .min(1)
        .max(100)
        .safeParse(url.searchParams.get('ids')?.split(','));
      const department = z
        .enum(['service', 'lab'])
        .safeParse(url.searchParams.get('department_key'));
      const listLeads =
        department.success &&
        url.searchParams.get('role') === 'LEAD' &&
        !url.searchParams.has('ids');
      if (!parsed.success && !listLeads) {
        res.writeHead(400).end('{}');
        return;
      }
      try {
        const users = await rows<{
          id: string;
          name: string;
          role: string;
          dept_key: string | null;
          is_active: number;
          comments: number | null;
          review: number | null;
          summary: number | null;
        }>(
          this.repository.db,
          `SELECT u.id,u.name,u.role,u.dept_key,u.is_active,p.comments,p.review,p.summary FROM app_user u LEFT JOIN notification_preference p ON p.user_id=u.id WHERE ${listLeads ? "u.dept_key=? AND u.role='LEAD' AND u.is_active=1" : `u.id IN (${parsed.data!.map(() => '?').join(',')})`}`,
          listLeads ? [department.data!] : parsed.data!,
        );
        res.end(
          JSON.stringify({
            items: users.map((user) => ({
              id: user.id,
              name: user.name,
              role: user.role,
              department_key: user.dept_key,
              is_active: !!user.is_active,
              notification_preferences: {
                // DEFAULT: missing preference row uses the product defaults.
                comments: user.comments === null ? true : !!user.comments,
                review: user.review === null ? true : !!user.review,
                summary: user.summary === null ? false : !!user.summary,
              },
            })),
          }),
        );
      } catch {
        res.writeHead(503).end('{}');
      }
    });
    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(listenPort, listenHost, resolve);
    });
  }
  async onModuleDestroy() {
    if (this.server)
      await new Promise<void>((resolve) => this.server!.close(() => resolve()));
  }
}
