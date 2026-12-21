import { expect, it, vi } from 'vitest';
import type { SESv2Client } from '@aws-sdk/client-sesv2';
import { SesMailSender, parentMailMime, validateRecipient } from './ses.js';
const input = {
  mail_id: '10000000-0000-4000-8000-000000000001',
  document_id: '20000000-0000-4000-8000-000000000001',
  recipient: 'success@simulator.amazonses.com',
  title: '한글 보고서\r\nBcc: injected@example.com',
  pdf: Buffer.from('%PDF-fixture'),
};
it('encodes one recipient and a PDF MIME attachment without header injection', () => {
  const mime = parentMailMime('reports@paperbird.cloud', input).toString();
  expect(mime).toContain('To: ' + input.recipient);
  expect(mime).not.toMatch(/^Bcc:/m);
  expect(mime).toContain('Content-Type: application/pdf');
  expect(mime).toContain(input.pdf.toString('base64'));
  expect(
    mime.split('\r\n').every((line) => Buffer.byteLength(line) < 998),
  ).toBe(true);
  for (const address of [
    'parent@example.com',
    'parent@example.invalid',
    'p@sub.example.org',
    'p@localhost',
    'p@fake.test',
  ])
    expect(() => validateRecipient(address)).toThrow();
});
it('accepts a provider ID and bounds the single SDK request', async () => {
  const send = vi.fn().mockResolvedValue({ MessageId: 'accepted' });
  const sender = new SesMailSender(
    { send } as unknown as SESv2Client,
    'reports@paperbird.cloud',
    'papers-parent-mail',
  );
  expect(await sender.send(input)).toBe('accepted');
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0].input.ConfigurationSetName).toBe(
    'papers-parent-mail',
  );
  expect(send.mock.calls[0][0].input.Destination).toEqual({
    ToAddresses: [input.recipient],
  });
  expect(send.mock.calls[0][1].abortSignal).toBeInstanceOf(AbortSignal);
});
it('distinguishes explicit rejection, throttle and ambiguous response loss', async () => {
  for (const [name, outcome] of [
    ['TooManyRequestsException', 'retry'],
    ['MessageRejected', 'failed'],
    ['TimeoutError', 'unknown'],
    ['InternalServerError', 'unknown'],
  ]) {
    const sender = new SesMailSender(
      { send: vi.fn().mockRejectedValue({ name }) } as unknown as SESv2Client,
      'reports@paperbird.cloud',
      'papers-parent-mail',
    );
    await expect(sender.send(input)).rejects.toMatchObject({ outcome });
  }
  const sender = new SesMailSender(
    { send: vi.fn().mockResolvedValue({}) } as unknown as SESv2Client,
    'reports@paperbird.cloud',
    'papers-parent-mail',
  );
  await expect(sender.send(input)).rejects.toMatchObject({
    code: 'DELIVERY_UNKNOWN',
  });
});

it('delivers a private branded alternative with a readable dated filename', () => {
  const raw = parentMailMime('reports@paperbird.cloud', {
    ...input,
    period: {
      kind: 'd7',
      from: '2026-12-08T15:00:00.000Z',
      to: '2026-12-15T15:00:00.000Z',
    },
  }).toString();
  expect(raw).toContain('multipart/alternative');
  expect(raw).not.toContain(input.document_id);
  expect(raw).not.toMatch(/filename=/i);
  expect(raw).toContain(
    encodeURIComponent('에듀페이퍼스_학습리포트_2026-12-15.pdf'),
  );
  for (const type of ['plain', 'html']) {
    const part = raw.split('Content-Type: text/' + type + ';')[1];
    const body = Buffer.from(
      part.split('\r\n\r\n')[1].split('\r\n--')[0],
      'base64',
    ).toString();
    expect(body).toContain('2026.12.09 – 2026.12.15');
    expect(body).toContain('에듀페이퍼스');
    expect(body).not.toMatch(/Bcc:|injected|<script|https?:/i);
  }
});
