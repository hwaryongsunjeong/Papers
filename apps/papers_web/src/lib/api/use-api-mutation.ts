'use client';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { toast } from '@/store/toast-store';
import { useSession } from '@/features/auth/api/session';
import { ApiError } from './client';

export function requireCsrf(csrf: string | undefined): string {
  if (!csrf)
    throw new ApiError(
      403,
      'CSRF_REQUIRED',
      '계정 확인 후 다시 시도해 주세요.',
    );
  return csrf;
}

export async function invalidateAfter(client: QueryClient, keys: QueryKey[]) {
  await Promise.all(
    keys.map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

export function mutationErrorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : '요청을 처리하지 못했어요. 다시 시도해 주세요.';
}

/**
 * 쓰기 요청의 표준 래퍼 (웹 기반 공사 1단계).
 * - 세션의 CSRF 토큰을 mutationFn에 넘긴다. 없으면 요청 전에 막는다.
 * - 성공하면 `invalidate`가 돌려준 키들을 무효화한다 (refetch를 직접 부르지 않는다).
 * - 실패하면 오류 토스트를 띄운다. `errorToast: false`면 화면이 직접 처리한다(`onError`·반환값의 error).
 * busy·error 상태는 반환값의 isPending·error를 쓴다.
 */
export function useApiMutation<TVariables, TData = unknown>({
  mutationFn,
  csrfToken,
  invalidate,
  errorToast = true,
  successToast,
  onSuccess,
  onError,
}: {
  mutationFn: (variables: TVariables, csrf: string) => Promise<TData>;
  /** v2 callers pass their authenticated session token; legacy callers use the session cache. */
  csrfToken?: string;
  invalidate?: (data: TData, variables: TVariables) => QueryKey[];
  errorToast?: boolean;
  successToast?: string;
  onSuccess?: (
    data: TData,
    variables: TVariables,
  ) => unknown | Promise<unknown>;
  onError?: (error: Error, variables: TVariables) => void;
}) {
  const client = useQueryClient();
  const session = useSession(false);
  return useMutation({
    mutationFn: (variables: TVariables) =>
      mutationFn(
        variables,
        requireCsrf(csrfToken ?? session.account?.csrfToken),
      ),
    onSuccess: async (data, variables) => {
      if (invalidate)
        await invalidateAfter(client, invalidate(data, variables));
      if (successToast) toast.success(successToast);
      await onSuccess?.(data, variables);
    },
    onError: (error, variables) => {
      if (errorToast) toast.error(mutationErrorMessage(error));
      onError?.(error, variables);
    },
  });
}
