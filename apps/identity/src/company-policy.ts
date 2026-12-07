import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { fail } from '@papers/server';
import { z } from 'zod';
import { email, name } from '@papers/server';

export const companyName = z
  .string()
  .refine(
    (value) =>
      !/https?:\/\/|www\./i.test(value) &&
      !Array.from(value).some(
        (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127,
      ),
    '회사 이름에 링크나 줄바꿈을 넣을 수 없어요.',
  )
  .pipe(name);

export const employeeRange = z.enum(['1-5', '6-10', '11-15', '16+']);
export const agreements = z
  .object({ terms: z.literal('2026-12-03'), privacy: z.literal('2026-12-03') })
  .strict();
export const batchInput = z
  .object({
    emails: z
      .array(email)
      .min(1)
      .max(50)
      .transform((items) => [...new Set(items)]),
    requestId: z.uuid(),
  })
  .strict();
export function inviteKey() {
  const key =
    process.env.ADMIN_INVITE_ENCRYPTION_KEY ??
    process.env.EMAIL_VERIFICATION_HMAC_KEY;
  if (!key || key.length < 32)
    fail(503, 'MAIL_UNAVAILABLE', '초대 발송 설정을 준비 중이에요.');
  return createHash('sha256')
    .update('papers/admin-invite/v1\0' + key)
    .digest();
}
export function sealToken(value: string, key = inviteKey()) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}
export function openToken(value: string, key = inviteKey()) {
  const data = Buffer.from(value, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([
    cipher.update(data.subarray(28)),
    cipher.final(),
  ]).toString('utf8');
}
