import type { LearningReportData, ParentMailFailure } from '@papers/schemas';
export class MailFailure extends Error {
  constructor(
    readonly code: ParentMailFailure,
    readonly outcome: 'retry' | 'blocked' | 'failed' | 'unknown' = 'retry',
  ) {
    super(code);
  }
}
export type MailJob = {
  id: string;
  document_id: string;
  source_version: number;
  learner_user_id: string;
  requested_by: string;
  recipient_email: string;
  consent_version: number;
  snapshot: unknown;
  status: string;
  version: number;
  attempts: number;
  dispatch_version: number;
  send_started_at: string | null;
  provider_message_id: string | null;
  last_error_code: ParentMailFailure | null;
  lease_token: string | null;
  busy: number;
  due: number;
};
export type MailInput = {
  mail_id: string;
  document_id: string;
  recipient: string;
  title: string;
  period?: LearningReportData['data']['period'];
  pdf: Buffer;
};
export interface MailSender {
  send(input: MailInput): Promise<string>;
}
