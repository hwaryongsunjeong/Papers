import { parentLetter } from './letter.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { MailFailure, type MailInput, type MailSender } from './runtime.js';
export const MAX_MAIL_PDF_BYTES = 5 * 1024 * 1024;
const wrap = (bytes: Buffer) =>
  bytes
    .toString('base64')
    .match(/.{1,76}/g)
    ?.join('\r\n') ?? '';
function encodedSubject(value: string) {
  const parts: string[] = [];
  let part = '';
  for (const c of value) {
    if (Buffer.byteLength(part + c) > 42) {
      parts.push(part);
      part = '';
    }
    part += c;
  }
  if (part) parts.push(part);
  return parts
    .map((p) => '=?UTF-8?B?' + Buffer.from(p).toString('base64') + '?=')
    .join('\r\n ');
}
export function validateRecipient(address: string) {
  if (!z.email().safeParse(address).success || /[^\x21-\x7e]/.test(address))
    throw new MailFailure('SEND_FAILED', 'failed');
  const domain = address.slice(address.lastIndexOf('@') + 1).toLowerCase();
  if (
    /(^|\.)(example\.(com|net|org)|invalid|test|localhost|local)$/.test(domain)
  )
    throw new MailFailure('SEND_FAILED', 'failed');
}
export function parentMailMime(from: string, input: MailInput) {
  z.email().parse(from);
  validateRecipient(input.recipient);
  z.uuid().parse(input.document_id);
  z.uuid().parse(input.mail_id);
  if (
    input.pdf.length > MAX_MAIL_PDF_BYTES ||
    !input.pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))
  )
    throw new MailFailure('RENDER_FAILED', 'failed');
  const boundary = 'papers_' + randomUUID().replaceAll('-', '');
  const alt = 'alternative_' + randomUUID();
  const letter = parentLetter(input.period);
  return Buffer.from(
    [
      `From: ${encodedSubject('에듀페이퍼스')} <${from}>`,
      `To: ${input.recipient}`,
      `Subject: ${encodedSubject(letter.subject)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      `Content-Type: multipart/alternative; boundary="${alt}"`,
      '',
      `--${alt}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrap(Buffer.from(letter.text)),
      `--${alt}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrap(Buffer.from(letter.html)),
      `--${alt}--`,
      `--${boundary}`,
      'Content-Type: application/pdf',
      'Content-Disposition: attachment;',
      ` filename*=UTF-8''${encodeURIComponent(letter.filename)}`,
      'Content-Transfer-Encoding: base64',
      '',
      wrap(input.pdf),
      `--${boundary}--`,
      '',
    ].join('\r\n'),
  );
}
export class SesMailSender implements MailSender {
  constructor(
    private readonly client: SESv2Client,
    private readonly from: string,
    private readonly configurationSet: string,
  ) {
    z.string()
      .regex(/^[A-Za-z0-9_-]{1,64}$/)
      .parse(configurationSet);
    z.email().parse(from);
    if (/[^\x21-\x7e]/.test(from))
      throw new Error('ASCII sender address required');
  }
  async send(input: MailInput) {
    const raw = parentMailMime(this.from, input);
    try {
      const output = await this.client.send(
        new SendEmailCommand({
          ConfigurationSetName: this.configurationSet,
          FromEmailAddress: this.from,
          Destination: { ToAddresses: [input.recipient] },
          Content: { Raw: { Data: raw } },
          EmailTags: [{ Name: 'papers-mail-id', Value: input.mail_id }],
        }),
        { abortSignal: AbortSignal.timeout(15000) },
      );
      if (!output.MessageId)
        throw new MailFailure('DELIVERY_UNKNOWN', 'unknown');
      return output.MessageId;
    } catch (error) {
      if (error instanceof MailFailure) throw error;
      const name = (error as { name?: string }).name;
      // Only explicit provider rejections are safe to retry; SDK retries are disabled.
      if (
        [
          'TooManyRequestsException',
          'ThrottlingException',
          'LimitExceededException',
        ].includes(name ?? '')
      )
        throw new MailFailure('SEND_FAILED');
      if (
        [
          'MessageRejected',
          'MessageRejectedException',
          'MailFromDomainNotVerifiedException',
          'AccountSuspendedException',
          'SendingPausedException',
          'BadRequestException',
          'NotFoundException',
          'AccessDeniedException',
          'AccessDenied',
        ].includes(name ?? '')
      )
        throw new MailFailure('SEND_FAILED', 'failed');
      throw new MailFailure('DELIVERY_UNKNOWN', 'unknown');
    }
  }
}
