import { z } from 'zod';
import { authErrorSchema } from '@papers/schemas';
import { ApiError } from './client';
export class V2ApiError extends ApiError {
  constructor(
    status: number,
    code: string,
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
    readonly traceId?: string,
    readonly retryAfter?: string,
  ) {
    super(status, code, message);
  }
}

export function createV2Client(base: () => string) {
  return async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      csrf?: string;
      idempotencyKey?: string;
      signal?: AbortSignal;
      timeoutMs?: number;
    } = {},
  ): Promise<T> {
    const abort = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, options.timeoutMs ?? 15_000);
    const cancel = () => abort.abort();
    if (options.signal?.aborted) cancel();
    else options.signal?.addEventListener('abort', cancel, { once: true });
    try {
      const response = await fetch(base() + '/v2/' + path, {
        method: options.method ?? 'GET',
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        signal: abort.signal,
        headers: {
          ...(options.body === undefined
            ? {}
            : { 'Content-Type': 'application/json' }),
          ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
          ...(options.idempotencyKey
            ? { 'Idempotency-Key': options.idempotencyKey }
            : {}),
        },
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      let body: unknown;
      if (response.status !== 204) {
        try {
          body = await response.json();
        } catch {
          throw new V2ApiError(
            response.status,
            'INVALID_RESPONSE',
            '서버 응답을 읽을 수 없습니다.',
          );
        }
      }
      if (!response.ok) {
        const error = authErrorSchema.safeParse(body);
        if (!error.success)
          throw new V2ApiError(
            response.status,
            'INVALID_RESPONSE',
            '서버 오류 응답 형식이 올바르지 않습니다.',
          );
        throw new V2ApiError(
          response.status,
          error.data.code,
          error.data.message,
          error.data.field_errors,
          error.data.trace_id,
          response.headers.get('Retry-After') ?? undefined,
        );
      }
      const result = schema.safeParse(body);
      if (!result.success)
        throw new V2ApiError(
          response.status,
          'INVALID_RESPONSE',
          '서버 응답 형식이 올바르지 않습니다.',
        );
      return result.data;
    } catch (error) {
      if (options.signal?.aborted)
        throw (
          options.signal.reason ?? new DOMException('Aborted', 'AbortError')
        );
      if (timedOut)
        throw new V2ApiError(
          0,
          'REQUEST_TIMEOUT',
          '응답 시간이 초과되었습니다. 다시 확인해 주세요.',
        );
      if (error instanceof ApiError) throw error;
      throw new V2ApiError(
        0,
        'NETWORK_ERROR',
        '서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
    }
  };
}
