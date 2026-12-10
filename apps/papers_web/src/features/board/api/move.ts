import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import {
  documentVersionSchema,
  moveInputSchema,
  type MoveInput,
} from '../schemas/move';

const documentPath = (spaceId: string, id: string) =>
  `/spaces/${encodeURIComponent(spaceId)}/documents/${encodeURIComponent(id)}`;
export function documentVersionOptions(
  userId: string,
  spaceId: string,
  id: string,
) {
  const path = documentPath(spaceId, id);
  // This projection must not replace the editor's complete document cache.
  return queryOptions({
    queryKey: [
      ...apiKey(userId, 'document', path),
      'board-transition',
    ] as const,
    queryFn: ({ signal }) =>
      api('document', path, { signal, schema: documentVersionSchema }),
    staleTime: 0,
  });
}
export class BoardMoveError extends ApiError {
  constructor(
    error: unknown,
    readonly savedVersion?: number,
  ) {
    super(
      error instanceof ApiError ? error.status : 0,
      error instanceof ApiError ? error.code : 'MOVE_FAILED',
      (savedVersion !== undefined
        ? '리뷰어 변경은 저장됐지만 상태 변경은 확인하지 못했어요. '
        : '') +
        (error instanceof Error ? error.message : '상태를 변경하지 못했어요.'),
    );
  }
}
export async function moveDocument(
  client: QueryClient,
  userId: string,
  variables: MoveInput,
  csrf: string,
) {
  const input = moveInputSchema.safeParse(variables);
  if (!input.success)
    throw new ApiError(400, 'INVALID_INPUT', input.error.issues[0].message);
  const { spaceId, id, target, reviewer, reason, expectedVersion } = input.data;
  const path = documentPath(spaceId, id);
  let savedVersion: number | undefined;
  try {
    let current = await client.fetchQuery(
      documentVersionOptions(userId, spaceId, id),
    );
    if (current.version !== expectedVersion)
      throw new ApiError(
        409,
        'VERSION_CONFLICT',
        '다른 변경이 저장됐어요. 보드를 새로고침한 뒤 다시 확인해 주세요.',
      );
    if (target === '검토대기' && reviewer !== current.reviewerId) {
      current = await api('document', path, {
        method: 'PATCH',
        csrf,
        body: { version: current.version, reviewerId: reviewer },
        schema: documentVersionSchema,
      });
      savedVersion = current.version;
    }
    await api(
      'document',
      path +
        '/' +
        (target === '검토대기'
          ? 'review-request'
          : target === '확정'
            ? 'approve'
            : 'reject'),
      {
        method: 'POST',
        csrf,
        body: {
          version: current.version,
          ...(target === '반려' ? { reason } : {}),
        },
      },
    );
  } catch (error) {
    throw new BoardMoveError(error, savedVersion);
  }
}
