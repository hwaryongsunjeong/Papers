import {
  generateLearningReportRequestSchema,
  generateLearningReportResponseSchema,
  type AuthSession,
  type GenerateLearningReportRequest,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';

export const generateLearningReport = (
  input: GenerateLearningReportRequest,
  session: AuthSession,
) =>
  documentRequest('reports/learning', generateLearningReportResponseSchema, {
    method: 'POST',
    csrf: session.csrf_token,
    body: generateLearningReportRequestSchema.parse(input),
  });
