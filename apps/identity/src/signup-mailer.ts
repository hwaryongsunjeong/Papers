import { createServer } from 'node:http';
import nodemailer from 'nodemailer';
import { fail } from '@papers/server';

export type VerificationMail = {
  email: string;
  code: string;
  challengeId: string;
  inviteUrl?: string;
  companyName?: string;
};
export interface SignupMailer {
  delivery: 'smtp' | 'local';
  send(mail: VerificationMail): Promise<void>;
  close(): void;
}

/** Explicit development mailbox. No CORS, no remote binding, bounded memory. */
export function createSignupMailer(): SignupMailer {
  if (process.env.PB_LOCAL_MAILBOX === '1') {
    if (
      process.env.NODE_ENV !== 'development' ||
      !['http://localhost:3960', 'http://127.0.0.1:3960'].includes(
        process.env.WEB_ORIGIN ?? '',
      )
    )
      throw new Error(
        'Local mailbox requires an explicit loopback development runtime',
      );
    const messages: (VerificationMail & { receivedAt: number })[] = [];
    const server = createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      );
      if (
        req.method !== 'GET' ||
        req.headers.host !== '127.0.0.1:4030' ||
        req.headers.origin ||
        (req.headers['sec-fetch-site'] &&
          req.headers['sec-fetch-site'] !== 'none' &&
          req.headers['sec-fetch-site'] !== 'same-origin' &&
          !(req.url === '/' && req.headers['sec-fetch-mode'] === 'navigate'))
      ) {
        res.writeHead(403).end();
        return;
      }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1:4030');
      const recent = messages.filter(
        (m) =>
          m.receivedAt > Date.now() - 10 * 60_000 &&
          (!url.searchParams.has('email') ||
            m.email === url.searchParams.get('email')),
      );
      if (url.pathname === '/messages') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(recent));
        return;
      }
      if (url.pathname !== '/') {
        res.writeHead(404).end();
        return;
      }
      const escape = (s: string) =>
        s.replace(
          /[&<>"']/g,
          (c) =>
            ({
              '&': '&amp;',
              '<': '&lt;',
              '>': '&gt;',
              '"': '&quot;',
              "'": '&#39;',
            })[c]!,
        );
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        `<html lang="ko"><title>Papers 개발용 메일함</title><style>body{font:16px system-ui;max-width:800px;margin:48px auto;padding:24px}article{border:1px solid #ddd;padding:20px;margin:12px 0;border-radius:16px}strong{font-size:28px;letter-spacing:6px}</style><h1>개발용 인증메일</h1><p>실제 이메일로 발송하지 않습니다. 최근 10분의 메일만 표시합니다.</p><a href="/">새로고침</a>${recent
          .slice()
          .reverse()
          .map(
            (m) =>
              `<article><p>${escape(m.email)}</p>${m.inviteUrl ? `<p>${escape(m.companyName ?? '')} 관리자 초대</p><a href="${escape(m.inviteUrl)}">관리자 계정 만들기</a>` : `<strong>${m.code}</strong>`}<p>${new Date(m.receivedAt).toISOString()}</p></article>`,
          )
          .join('')}</html>`,
      );
    });
    const ready = new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(4030, '127.0.0.1', resolve);
    });
    // Attach a handler immediately even before the first send.
    void ready.catch(() => undefined);
    return {
      delivery: 'local',
      async send(mail) {
        await ready;
        messages.push({ ...mail, receivedAt: Date.now() });
        if (messages.length > 200) messages.shift();
      },
      close() {
        server.close();
      },
    };
  }
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  return {
    delivery: 'smtp',
    async send(mail) {
      const user = process.env.GMAIL_SENDER;
      const pass = process.env.GMAIL_APP_PASSWORD;
      const clientId = process.env.GMAIL_OAUTH_CLIENT_ID;
      const clientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET;
      const refreshToken = process.env.GMAIL_OAUTH_REFRESH_TOKEN;
      if (!user || (!pass && !(clientId && clientSecret && refreshToken)))
        fail(
          503,
          'MAIL_UNAVAILABLE',
          '인증메일 발송 설정을 준비 중이에요. 잠시 후 다시 시도해 주세요.',
        );
      transport ??= nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: pass
          ? { user, pass }
          : { type: 'OAuth2', user, clientId, clientSecret, refreshToken },
        tls: { rejectUnauthorized: true },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        logger: false,
        debug: false,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      const result = await transport.sendMail({
        from: { name: 'Papers', address: user },
        to: mail.email,
        subject: mail.inviteUrl
          ? 'Papers 회사 관리자 초대'
          : 'Papers 가입 인증번호',
        text: mail.inviteUrl
          ? `${mail.companyName}의 관리자로 초대받았어요.\n아래 링크에서 관리자 계정을 만들어 주세요. 링크는 7일간 사용할 수 있어요.\n${mail.inviteUrl}\n요청하지 않았다면 이 메일을 무시해 주세요.`
          : `Papers 가입 인증번호는 ${mail.code}입니다.\n10분 안에 입력해 주세요. 요청하지 않았다면 이 메일을 무시해 주세요.`,
      });
      if (!result.accepted?.length)
        fail(
          503,
          'MAIL_UNAVAILABLE',
          '메일을 발송하지 못했어요. 다시 시도해 주세요.',
        );
    },
    close() {
      transport?.close();
    },
  };
}
