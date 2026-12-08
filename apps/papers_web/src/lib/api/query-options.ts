import { queryOptions } from '@tanstack/react-query';
import type { ZodType } from 'zod';
import { api, type Service } from './client';
import { apiKey } from './query-client';

/**
 * 로그인 사용자 데이터 조회의 표준 queryOptions.
 * 키는 사용자·서비스·전체 경로로 격리하고(apiKey), 응답은 Zod 스키마로 검증한다.
 * 기능 폴더의 `api/`에서 이 팩토리로 화면별 옵션을 만든다.
 */
export function privateQueryOptions<T>({
  userId,
  service,
  path,
  schema,
  staleTime,
}: {
  userId: string;
  service: Service;
  path: string;
  schema: ZodType<T>;
  staleTime?: number;
}) {
  return queryOptions({
    queryKey: apiKey(userId, service, path),
    queryFn: ({ signal }) => api(service, path, { signal, schema }),
    ...(staleTime === undefined ? {} : { staleTime }),
  });
}
