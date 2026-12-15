import { randomBytes } from 'node:crypto';
import { Catch, type ArgumentsHost } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Errors } from '@papers/server';

@Catch()
export class AuthErrors extends Errors {
  override catch(error: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();
    const parent = request.get('traceparent') ?? '';
    const traceId = /^00-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/.exec(
      parent,
    )?.[1];
    const trace_id =
      traceId && !/^0+$/.test(traceId)
        ? traceId
        : randomBytes(16).toString('hex');
    const json = response.json.bind(response);
    response.json = (body: Record<string, unknown>) => {
      const limited = body.code === 'AUTH_RATE_LIMIT';
      if (limited) response.setHeader('Retry-After', '900');
      return json({
        ...body,
        ...(limited ? { code: 'RATE_LIMITED' } : {}),
        trace_id,
      });
    };
    super.catch(error, host);
  }
}
