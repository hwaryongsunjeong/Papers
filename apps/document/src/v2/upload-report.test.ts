import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import 'reflect-metadata';
import type { Request } from 'express';
import { IdentityV2 } from './identity.js';
import { generateUploadReport, previewUploadedFile } from './upload-report.js';

const source = '발표 자료는 금요일까지 제출합니다.';
const report = {
  summary: '발표 준비 일정',
  findings: [{ detail: '금요일까지 발표 자료 제출', quote: '금요일까지 제출' }],
};
function answer(value: unknown) {
  return Response.json({
    choices: [{ message: { content: JSON.stringify(value) } }],
  });
}
beforeEach(() => {
  vi.stubEnv(
    'DOCUMENT_REPORT_GENERATOR_URL',
    'http://localhost:4000/v1/chat/completions',
  );
  vi.stubEnv('DOCUMENT_REPORT_GENERATOR_TOKEN', 'test');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
it('원문은 별도 사용자 데이터로만 전송하고 구조화된 근거를 대조한다', async () => {
  const send = vi.fn(async (_url: URL, _init: RequestInit) => answer(report));
  vi.stubGlobal('fetch', send);
  expect(await generateUploadReport(source)).toEqual(report);
  const request = send.mock.calls[0][1];
  const body = JSON.parse(String(request.body));
  expect(body.messages[0].content).not.toContain(source);
  expect(body.messages[1]).toEqual({
    role: 'user',
    content: JSON.stringify({ source }),
  });
  expect(body.response_format.type).toBe('json_schema');
  expect(request.redirect).toBe('error');
});
it('길이 초과나 설정 누락 시 호출하지 않는다', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  await expect(generateUploadReport('가'.repeat(6001))).rejects.toMatchObject({
    status: 400,
  });
  vi.stubEnv('DOCUMENT_REPORT_GENERATOR_TOKEN', '');
  await expect(generateUploadReport(source)).rejects.toMatchObject({
    status: 503,
  });
  expect(send).not.toHaveBeenCalled();
});
it('제목과 본문 사이의 줄바꿈·탭·연속 공백만 정규화한다', async () => {
  const text = '가상 과학 실습 기록\r\n\n실습 참가자는\t총 18명이다.';
  const data = {
    summary: '실습 참가자 18명',
    findings: [
      {
        detail: '참가자 18명',
        quote: '가상 과학 실습 기록  실습 참가자는\n총 18명이다.',
      },
    ],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(data)));
  const output = await generateUploadReport(text);
  expect(output.findings[0].quote).toBe(
    '가상 과학 실습 기록 실습 참가자는 총 18명이다.',
  );
});
it('같은 문장의 서로 다른 사실을 살리고 중복 설명만 제거한다', async () => {
  const text = '수학 수업에 24명이 참여했고 21명이 과제를 제출했다.';
  const data = {
    summary: '수업 참여와 과제 제출',
    findings: [
      { detail: '참여 인원은 24명이다.', quote: text },
      { detail: '과제 제출자는 21명이다.', quote: text },
      { detail: '참여  인원은 24명이다', quote: '24명이 참여했고' },
    ],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(data)));
  expect(await generateUploadReport(text)).toEqual({
    ...data,
    findings: data.findings.slice(0, 2),
  });
});
it('잘못된 항목을 제외하고 확인된 설명으로 요약을 대체한다', async () => {
  const data = {
    summary: '다음 주 제출',
    findings: [
      { detail: '일정', quote: '다음 주' },
      null,
      { detail: '제출', quote: '발표자료는' },
      ...report.findings,
    ],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(data)));
  expect(await generateUploadReport(source)).toEqual({
    ...report,
    summary: report.findings[0].detail,
  });
});
it('유효한 근거가 없으면 422로 안내하며 장애와 구별한다', async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      answer({ ...report, findings: [{ detail: '일정', quote: '다음 주' }] }),
    )
    .mockResolvedValueOnce(new Response('가'.repeat(30000)))
    .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
    .mockResolvedValueOnce(answer(report));
  vi.stubGlobal('fetch', send);
  await expect(generateUploadReport(source)).rejects.toMatchObject({
    status: 422,
    response: { code: 'REPORT_NO_EVIDENCE' },
  });
  for (let i = 0; i < 2; i++)
    await expect(generateUploadReport(source)).rejects.toMatchObject({
      status: 503,
    });
  await expect(generateUploadReport(source)).resolves.toEqual(report);
});
it('중복 실행을 막고 제한 시간이 지나면 잠금을 푼다', async () => {
  const abort = new AbortController();
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(abort.signal);
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) =>
            abort.signal.addEventListener('abort', () => reject(new Error())),
          ),
      )
      .mockResolvedValueOnce(answer(report)),
  );
  const first = generateUploadReport(source);
  await expect(generateUploadReport(source)).rejects.toMatchObject({
    status: 429,
  });
  abort.abort();
  await expect(first).rejects.toMatchObject({ status: 504 });
  vi.restoreAllMocks();
  await expect(generateUploadReport(source)).resolves.toEqual(report);
});
const csrf = 'x'.repeat(32);
const file = {
  title: '회의',
  filename: '회의.md',
  content_base64: Buffer.from(source).toString('base64'),
};
const req = (token = csrf) =>
  ({
    method: 'POST',
    headers: { cookie: 'test=session' },
    get: (key: string) => (key === 'origin' ? 'http://localhost:3000' : token),
  }) as unknown as Request;
const session = (role: string) =>
  Response.json({
    csrf_token: csrf,
    user: {
      role,
      id: '10000000-0000-4000-8000-000000000001',
      name: '검증',
      login_id: 'writer@example.test',
      is_active: true,
      must_change_password: false,
      created_at: '2026-12-01T00:00:00Z',
      version: 1,
      department_key: role === 'ADMIN' ? null : 'service',
    },
  });
it('인증·작성 권한·CSRF·UTF-8 확인을 통과해야 모델에 전달한다', async () => {
  vi.stubEnv('WEB_ORIGIN', 'http://localhost:3000');
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(session('ADMIN'))
    .mockResolvedValueOnce(session('STAFF'))
    .mockResolvedValueOnce(session('LEAD'))
    .mockResolvedValueOnce(session('STAFF'))
    .mockResolvedValueOnce(answer(report));
  vi.stubGlobal('fetch', send);
  const identity = new IdentityV2();
  await expect(
    previewUploadedFile(identity, req(), file),
  ).rejects.toMatchObject({ status: 401 });
  await expect(
    previewUploadedFile(identity, req(), file),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    previewUploadedFile(identity, req('invalid'), file),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    previewUploadedFile(identity, req(), { ...file, content_base64: '/w==' }),
  ).rejects.toMatchObject({ status: 400 });
  expect(send).toHaveBeenCalledTimes(4);
  await expect(previewUploadedFile(identity, req(), file)).resolves.toEqual(
    report,
  );
  expect(send).toHaveBeenCalledTimes(6);
});
