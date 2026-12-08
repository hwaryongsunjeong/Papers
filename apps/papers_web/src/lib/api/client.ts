export type {
  Content,
  Space,
  Account,
  ServerDocument,
  CatalogItem,
  Member,
} from './types';
import type { ZodType } from 'zod';
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
const origins = {
  identity: process.env.NEXT_PUBLIC_IDENTITY_API_URL ?? 'http://localhost:4010',
  document: process.env.NEXT_PUBLIC_DOCUMENT_API_URL ?? 'http://localhost:4020',
};
export type Service = keyof typeof origins;
export type RequestOptions = {
  method?: string;
  body?: unknown;
  csrf?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};
/**
 * 응답 스키마. 주면 응답을 safeParse로 검증하고, 맞지 않으면 INVALID_RESPONSE를 던진다.
 * 새 코드는 스키마를 넘겨 `as T` 단언 없이 타입을 얻는다. 스키마 없는 기존 호출은 그대로 동작한다.
 */
export type ApiOptions<T> = RequestOptions & { schema?: ZodType<T> };
/** Transport only: no retries or persistent cache, especially for mutations. */
export async function api<T>(
  service: Service,
  path: string,
  options: ApiOptions<T> = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://'))
    throw new ApiError(0, 'INVALID_PATH', '잘못된 API 경로입니다.');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !options.csrf)
    throw new ApiError(
      403,
      'CSRF_REQUIRED',
      '계정 확인 후 다시 시도해 주세요.',
    );
  const timeout = new AbortController();
  const timer = setTimeout(
    () => timeout.abort(new DOMException('Request timed out', 'TimeoutError')),
    options.timeoutMs ?? 15000,
  );
  const request = new AbortController();
  const cancel = () => request.abort(options.signal?.reason);
  const expire = () => request.abort(timeout.signal.reason);
  const signal = request.signal;
  try {
    if (options.signal?.aborted) cancel();
    else options.signal?.addEventListener('abort', cancel, { once: true });
    timeout.signal.addEventListener('abort', expire, { once: true });
    const response = await fetch(origins[service] + '/v1' + path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal,
      headers: {
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
        ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    if (response.status === 204) return undefined as T;
    let data: unknown;
    try {
      data = await response.json();
    } catch (e) {
      if (signal.aborted) throw e;
      throw new ApiError(
        response.status,
        'INVALID_RESPONSE',
        '서버 응답을 읽을 수 없습니다. 다시 시도해 주세요.',
      );
    }
    if (!response.ok) {
      const payload =
        data && typeof data === 'object'
          ? (data as { code?: unknown; message?: unknown })
          : {};
      throw new ApiError(
        response.status,
        typeof payload.code === 'string' ? payload.code : 'REQUEST_FAILED',
        typeof payload.message === 'string'
          ? payload.message
          : '요청을 처리하지 못했습니다.',
      );
    }
    if (data === null)
      throw new ApiError(
        response.status,
        'INVALID_RESPONSE',
        '서버 응답이 비어 있습니다.',
      );
    if (options.schema) {
      const parsed = options.schema.safeParse(data);
      if (!parsed.success)
        throw new ApiError(
          response.status,
          'INVALID_RESPONSE',
          '서버 응답 형식이 올바르지 않습니다. 다시 시도해 주세요.',
        );
      return parsed.data;
    }
    // 스키마 없는 기존 호출만 이 단언을 쓴다. 새 코드는 schema를 넘긴다.
    return data as T;
  } catch (error) {
    if (options.signal?.aborted)
      throw options.signal.reason ?? new DOMException('Aborted', 'AbortError');
    if (timeout.signal.aborted)
      throw new ApiError(
        0,
        'REQUEST_TIMEOUT',
        '응답 시간이 초과되었습니다. 변경 요청은 반영됐을 수 있으니 다시 불러온 뒤 확인해 주세요.',
      );
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      '서비스에 연결할 수 없습니다. 입력 내용은 유지됩니다.',
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancel);
    timeout.signal.removeEventListener('abort', expire);
  }
}
