import {
  lmsReviewsSchema,
  lmsOwnReviewSchema,
  lmsReviewSchema,
  lmsReviewWriteSchema,
  lmsErrorSchema,
  type LmsReviewQuery,
  type LmsReviewWrite,
} from '@papers/schemas';
import { CatalogError } from './catalog/api';
async function request<T>(
  path: string,
  schema: { parse: (v: unknown) => T },
  signal?: AbortSignal,
  body?: LmsReviewWrite,
) {
  const r = await fetch('/api/catalog/' + path, {
    cache: 'no-store',
    method: body ? 'PUT' : 'GET',
    ...(body
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lmsReviewWriteSchema.parse(body)),
        }
      : {}),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
  });
  const data: unknown = await r.json();
  if (!r.ok) {
    const e = lmsErrorSchema.safeParse(data);
    throw new CatalogError(
      r.status,
      e.success
        ? e.data.message
        : '수강평을 처리하지 못했습니다. 다시 시도해 주세요.',
    );
  }
  return schema.parse(data);
}
export const getReviews = (
  track: string,
  query: LmsReviewQuery,
  signal?: AbortSignal,
) =>
  request(
    `tracks/${encodeURIComponent(track)}/reviews?${new URLSearchParams({ sort: query.sort, limit: String(query.limit), ...(query.cursor ? { cursor: query.cursor } : {}) })}`,
    lmsReviewsSchema,
    signal,
  );
export const getOwnReview = (
  user: string,
  track: string,
  signal?: AbortSignal,
) =>
  request(
    `learners/${encodeURIComponent(user)}/reviews/${encodeURIComponent(track)}`,
    lmsOwnReviewSchema,
    signal,
  );
export const saveReview = (user: string, track: string, body: LmsReviewWrite) =>
  request(
    `learners/${encodeURIComponent(user)}/reviews/${encodeURIComponent(track)}`,
    lmsReviewSchema,
    undefined,
    body,
  );
