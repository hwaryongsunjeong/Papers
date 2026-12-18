import {
  parentMailPreviewSchema,
  parentMailSchema,
  parentMailsResponseSchema,
  parentMailHistoryResponseSchema,
  createParentMailSchema,
  cancelParentMailSchema,
  type AuthSession,
  type CreateParentMail,
} from '@papers/schemas';
import { documentRequest } from './documents-v2';

const documentMails = (id: string) =>
  `documents/${encodeURIComponent(id)}/parent-mails`;
const mail = (id: string) => `parent-mails/${encodeURIComponent(id)}`;
const cursorQuery = (cursor?: string | null) =>
  '?limit=20' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
export const readParentMailPreview = (id: string, signal?: AbortSignal) =>
  documentRequest(documentMails(id) + '/preview', parentMailPreviewSchema, {
    signal,
  });
export const listParentMails = (
  id: string,
  cursor?: string | null,
  signal?: AbortSignal,
) =>
  documentRequest(
    documentMails(id) + cursorQuery(cursor),
    parentMailsResponseSchema,
    { signal },
  );
export const readParentMail = (id: string, signal?: AbortSignal) =>
  documentRequest(mail(id), parentMailSchema, { signal });
export const readParentMailHistory = (
  id: string,
  cursor?: string | null,
  signal?: AbortSignal,
) =>
  documentRequest(
    mail(id) + '/history' + cursorQuery(cursor),
    parentMailHistoryResponseSchema,
    { signal },
  );
export const createParentMail = (
  id: string,
  input: CreateParentMail,
  session: AuthSession,
) =>
  documentRequest(documentMails(id), parentMailSchema, {
    method: 'POST',
    body: createParentMailSchema.parse(input),
    csrf: session.csrf_token,
  });
export const cancelParentMail = (
  id: string,
  version: number,
  session: AuthSession,
) =>
  documentRequest(mail(id) + '/cancel', parentMailSchema, {
    method: 'POST',
    body: cancelParentMailSchema.parse({ expected_version: version }),
    csrf: session.csrf_token,
  });

/** datetime-local is the browser's local time; API accepts UTC with millisecond precision. */
export function parentMailSchedule(value: string, now = Date.now()) {
  if (!value) throw new Error('예약할 날짜와 시간을 선택해 주세요.');
  const date = new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time) || time <= now || time > now + 30 * 86400_000)
    throw new Error('예약은 현재 시각 이후 30일 이내로 선택해 주세요.');
  return date.toISOString();
}
