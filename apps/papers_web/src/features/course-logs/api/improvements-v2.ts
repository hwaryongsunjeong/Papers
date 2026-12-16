import { z } from 'zod';
import {
  lmsIdSchema,
  improvementCoursesResponseSchema,
  improvementCourseDetailSchema,
  improvementsResponseSchema,
  improvementSchema,
  createImprovementSchema,
  updateImprovementSchema,
  deleteImprovementSchema,
  type AuthSession,
  type CreateImprovement,
  type UpdateImprovement,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
export const improvementKey = ['document-v2', 'course-improvements'] as const;
const path = (track: string) =>
  'learning/courses/' + encodeURIComponent(lmsIdSchema.parse(track));
export const improvementCourses = (after?: string, signal?: AbortSignal) =>
  documentRequest(
    'learning/courses?' +
      new URLSearchParams({ limit: '50', ...(after ? { after } : {}) }),
    improvementCoursesResponseSchema,
    { signal },
  );
export const improvementCourse = (track: string, signal?: AbortSignal) =>
  documentRequest(path(track), improvementCourseDetailSchema, { signal });
export const listImprovements = (
  track: string,
  cursor?: string,
  signal?: AbortSignal,
) =>
  documentRequest(
    path(track) +
      '/improvements?' +
      new URLSearchParams({ limit: '20', ...(cursor ? { cursor } : {}) }),
    improvementsResponseSchema,
    { signal },
  );
export const createImprovement = (
  track: string,
  body: CreateImprovement,
  session: AuthSession,
) =>
  documentRequest(path(track) + '/improvements', improvementSchema, {
    method: 'POST',
    body: createImprovementSchema.parse(body),
    csrf: session.csrf_token,
  });
export const updateImprovement = (
  track: string,
  id: string,
  body: UpdateImprovement,
  session: AuthSession,
) =>
  documentRequest(
    path(track) + '/improvements/' + z.uuid().parse(id),
    improvementSchema,
    {
      method: 'PATCH',
      body: updateImprovementSchema.parse(body),
      csrf: session.csrf_token,
    },
  );
export const removeImprovement = (
  track: string,
  id: string,
  version: number,
  session: AuthSession,
) =>
  documentRequest(
    path(track) + '/improvements/' + z.uuid().parse(id),
    z.void(),
    {
      method: 'DELETE',
      body: deleteImprovementSchema.parse({ version }),
      csrf: session.csrf_token,
    },
  );
