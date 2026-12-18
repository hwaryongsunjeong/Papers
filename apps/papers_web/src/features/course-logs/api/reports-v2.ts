import {
  courseReportDraftRequestSchema,
  courseReportJobSchema,
  courseReportOpenResponseSchema,
  type CourseReportJob,
  documentSchema,
  type AuthSession,
} from '@papers/schemas';
import { z } from 'zod';
import { documentRequest } from '@/features/documents/api/documents-v2';
export const openCourseReport = async (
  trackId: string,
  session: AuthSession,
  signal?: AbortSignal,
): Promise<CourseReportJob> => {
  const data = await documentRequest(
    'course-report-drafts',
    courseReportOpenResponseSchema,
    {
      method: 'PUT',
      body: courseReportDraftRequestSchema.parse({
        track_id: trackId,
        period: 'd30',
      }),
      csrf: session.csrf_token,
      signal,
      // During a web-first rollout the previous API may still generate inline.
      timeoutMs: 45_000,
    },
  );
  return 'draft_id' in data
    ? { status: 'ready', job_id: data.draft_id, draft: data }
    : data;
};
export const readCourseReportJob = async (id: string, signal?: AbortSignal) => {
  const job = await documentRequest(
    `course-report-drafts/${z.uuid().parse(id)}`,
    courseReportJobSchema,
    { signal },
  );
  if (job.job_id !== id) throw new Error('요청한 보고서와 응답이 다릅니다.');
  return job;
};
export const confirmCourseReport = (id: string, session: AuthSession) =>
  documentRequest(
    `course-report-drafts/${z.uuid().parse(id)}/document`,
    documentSchema,
    {
      method: 'POST',
      csrf: session.csrf_token,
    },
  );
