import {
  lmsCategoriesSchema,
  lmsLearnerSchema,
  lmsLearnersSchema,
  lmsEnrollmentsSchema,
  lmsErrorSchema,
  lmsTrackDetailSchema,
  lmsTrackQuerySchema,
  lmsTracksSchema,
  type LmsTrackQuery,
} from '@papers/schemas';
export class CatalogError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function catalogQuery(query: LmsTrackQuery) {
  const parsed = lmsTrackQuerySchema.parse(query);
  return new URLSearchParams(
    Object.entries(parsed).filter(
      ([, value]) => value !== undefined && value !== '',
    ) as [string, string][],
  ).toString();
}
async function get<T>(
  path: string,
  schema: { parse: (value: unknown) => T },
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/catalog/${path}`, {
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const error = lmsErrorSchema.safeParse(body);
    throw new CatalogError(
      response.status,
      error.success ? error.data.message : '강좌 정보를 불러오지 못했습니다.',
    );
  }
  return schema.parse(body);
}
export const getCategories = (signal?: AbortSignal) =>
  get('categories', lmsCategoriesSchema, signal);
export const getTracks = (query: LmsTrackQuery, signal?: AbortSignal) =>
  get(`tracks?${catalogQuery(query)}`, lmsTracksSchema, signal);
export const getTrack = (id: string, signal?: AbortSignal) =>
  get(`tracks/${encodeURIComponent(id)}`, lmsTrackDetailSchema, signal);

export const getLearners = (signal?: AbortSignal) =>
  get('learners', lmsLearnersSchema, signal);
export const getEnrollments = (id: string, signal?: AbortSignal) =>
  get(
    `learners/${encodeURIComponent(id)}/enrollments`,
    lmsEnrollmentsSchema,
    signal,
  );

export const getLearner = (id: string, signal?: AbortSignal) =>
  get(`learners/${encodeURIComponent(id)}`, lmsLearnerSchema, signal);
