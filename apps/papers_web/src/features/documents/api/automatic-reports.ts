import {
  automaticReportRequestSchema,
  automaticReportStatusSchema,
  type AuthSession,
  type AutomaticReportRequest,
  type AutomaticReportStatus,
} from '@papers/schemas';
import { documentRequest } from './documents-v2';

export class ReportJobFailed extends Error {}

export async function createAutomaticReport(
  input: AutomaticReportRequest,
  session: AuthSession,
) {
  let job: AutomaticReportStatus = await documentRequest(
    'reports/jobs',
    automaticReportStatusSchema,
    {
      method: 'POST',
      csrf: session.csrf_token,
      body: automaticReportRequestSchema.parse(input),
    },
  );
  const deadline = Date.now() + 600_000;
  for (;;) {
    if (job.request_id !== input.request_id || job.kind !== input.kind)
      throw new Error('요청한 보고서와 응답이 다릅니다.');
    if (job.status === 'completed' || job.status === 'confirmed') return job;
    if (job.status === 'failed')
      throw new ReportJobFailed(
        job.error_code === 'REPORT_TOO_LARGE'
          ? '보고서 범위를 줄여 주세요.'
          : job.error_code === 'FORBIDDEN'
            ? '보고서를 생성할 권한이 없어요.'
            : '보고서를 생성하지 못했어요. 다시 시도해 주세요.',
      );
    if (Date.now() >= deadline)
      throw new Error(
        '상태 확인이 지연되고 있어요. 다시 시도하면 같은 요청을 확인합니다.',
      );
    await new Promise((resolve) => setTimeout(resolve, 2000));
    job = await documentRequest(
      'reports/jobs/' + input.request_id,
      automaticReportStatusSchema,
    );
  }
}
