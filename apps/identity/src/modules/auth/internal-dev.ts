import { createServer, type Server } from 'node:http';
import {
  Injectable,
  type OnModuleInit,
  type OnModuleDestroy,
} from '@nestjs/common';
import { rows } from '@papers/server';
import { z } from 'zod';
import { AuthRepository } from './auth.repository.js';
// Explicit local adapter only. Never exposed on the public Identity listener.
@Injectable()
export class InternalDevUsers implements OnModuleInit, OnModuleDestroy {
  private server?: Server;
  constructor(private readonly repository: AuthRepository) {}
  async onModuleInit() {
    if (process.env.IDENTITY_INTERNAL_DEV_MODE !== 'loopback') return;
    if (process.env.NODE_ENV === 'production')
      throw new Error('Loopback internal adapter is development-only.');
    this.server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method !== 'GET' || url.pathname !== '/internal/v2/users') {
        res.writeHead(404).end('{}');
        return;
      }
      const parsed = z
        .array(z.uuid())
        .min(1)
        .max(100)
        .safeParse(url.searchParams.get('ids')?.split(','));
      if (!parsed.success) {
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
        }>(
          this.repository.db,
          `SELECT id,name,role,dept_key,is_active FROM app_user WHERE id IN (${parsed.data.map(() => '?').join(',')})`,
          parsed.data,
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
                comments: true,
                review: true,
                summary: false,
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
      this.server!.listen(
        Number(process.env.IDENTITY_INTERNAL_DEV_PORT ?? 4011),
        '127.0.0.1',
        resolve,
      );
    });
  }
  async onModuleDestroy() {
    if (this.server)
      await new Promise<void>((resolve) => this.server!.close(() => resolve()));
  }
}
