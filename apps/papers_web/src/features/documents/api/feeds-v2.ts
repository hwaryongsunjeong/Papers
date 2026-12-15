import { z } from 'zod';
import {
  documentHistoryResponseSchema,
  documentCommentsResponseSchema,
  documentNotificationsResponseSchema,
  type AuthSession,
} from '@papers/schemas';
import { documentRequest } from './documents-v2';
const pageQuery = (cursor: string | null) =>
  '?limit=20' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
export const documentFeedKey = (id: string, kind: 'history' | 'comments') =>
  ['private', 'document-feed', 'v2', id, kind] as const;
export const notificationKey = ['private', 'notifications', 'v2'] as const;
export const readDocumentHistoryV2 = (
  id: string,
  cursor: string | null,
  signal?: AbortSignal,
) =>
  documentRequest(
    'documents/' + encodeURIComponent(id) + '/history' + pageQuery(cursor),
    documentHistoryResponseSchema,
    { signal },
  );
export const readDocumentCommentsV2 = (
  id: string,
  cursor: string | null,
  signal?: AbortSignal,
) =>
  documentRequest(
    'documents/' + encodeURIComponent(id) + '/comments' + pageQuery(cursor),
    documentCommentsResponseSchema,
    { signal },
  );
export const readNotificationsV2 = (
  unread: boolean,
  cursor: string | null,
  signal?: AbortSignal,
) =>
  documentRequest(
    'notifications' + pageQuery(cursor) + (unread ? '&unread=true' : ''),
    documentNotificationsResponseSchema,
    { signal },
  );
export const markNotificationReadV2 = (
  id: string | null,
  session: AuthSession,
) =>
  documentRequest(
    id === null
      ? 'notifications/read-all'
      : 'notifications/' + encodeURIComponent(id) + '/read',
    z.undefined(),
    { method: 'POST', csrf: session.csrf_token },
  );
