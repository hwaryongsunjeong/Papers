import { z } from 'zod';
import {
  libraryItemSchema,
  libraryListSchema,
  libraryRecentSchema,
  createLibraryItemSchema,
  updateLibraryItemSchema,
  type AuthSession,
  type CreateLibraryItem,
  type UpdateLibraryItem,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
export const libraryKey = ['private', 'library', 'v2'] as const;
export const listLibrary = (query: string, signal?: AbortSignal) =>
  documentRequest('library-items?' + query, libraryListSchema, { signal });
export const readLibrary = (id: string, signal?: AbortSignal) =>
  documentRequest(
    'library-items/' + encodeURIComponent(id),
    libraryItemSchema,
    { signal },
  );
export const recentLibrary = (
  kind: string,
  department: string,
  signal?: AbortSignal,
) =>
  documentRequest(
    `me/library/recent?item_type=${kind}&department_key=${department}`,
    libraryRecentSchema,
    { signal },
  );
export const saveLibrary = (
  body: CreateLibraryItem | UpdateLibraryItem,
  session: AuthSession,
  id?: string,
) =>
  documentRequest('library-items' + (id ? '/' + id : ''), libraryItemSchema, {
    method: id ? 'PATCH' : 'POST',
    csrf: session.csrf_token,
    body: id
      ? updateLibraryItemSchema.parse(body)
      : createLibraryItemSchema.parse(body),
  });
export const libraryAction = (
  id: string,
  action: 'delete' | 'favorite' | 'unfavorite' | 'use',
  session: AuthSession,
) =>
  documentRequest(
    'library-items/' +
      id +
      (action === 'delete' ? '' : action === 'use' ? '/uses' : '/favorite'),
    z.undefined(),
    {
      method:
        action === 'favorite' ? 'PUT' : action === 'use' ? 'POST' : 'DELETE',
      csrf: session.csrf_token,
      ...(action === 'use'
        ? { body: { department_key: session.user.department_key } }
        : {}),
    },
  );
