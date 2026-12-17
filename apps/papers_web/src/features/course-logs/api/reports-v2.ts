import {
  courseReportDraftRequestSchema,
  courseReportDraftSchema,
  documentSchema,
  type AuthSession,
} from '@papers/schemas';
import { z } from 'zod';
import { documentRequest } from '@/features/documents/api/documents-v2';
export const openCourseReport = (
  trackId: string,
  session: AuthSession,
  signal?: AbortSignal,
) =>
  documentRequest('course-report-drafts', courseReportDraftSchema, {
    method: 'PUT',
    body: courseReportDraftRequestSchema.parse({
      track_id: trackId,
      period: 'd30',
    }),
    csrf: session.csrf_token,
    signal,
    timeoutMs: 45_000,
  });
export const confirmCourseReport = (id: string, session: AuthSession) =>
  documentRequest(
    `course-report-drafts/${z.uuid().parse(id)}/document`,
    documentSchema,
    {
      method: 'POST',
      csrf: session.csrf_token,
    },
  );
