import { beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError, type Account } from '@/lib/api/client';
import { registerCompany } from './companySignup';
import { emailStatus } from './emailVerification';
vi.mock('./emailVerification', async (original) => ({
  ...(await original<typeof import('./emailVerification')>()),
  emailStatus: vi.fn(),
}));
vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  api: vi.fn(),
}));
const request = vi.mocked(api);
const draft = {
  name: '임원',
  email: 'founder@example.test',
  password: 'fixture-only',
  emailVerificationId: '11111111-1111-4111-8111-111111111111',
};
const anonymous: Account = { user: null, csrfToken: 'fixture' };
const registered: Account = {
  user: { id: 'founder', name: '임원', email: draft.email },
  csrfToken: 'fixture',
  companies: [{ id: 'company', name: '같은 회사 이름', role: 'executive' }],
};
const proof = {
  state: 'verified' as const,
  email: draft.email,
  challengeId: draft.emailVerificationId,
  verifiedUntil: '2099-01-01T00:00:00Z',
};
beforeEach(() => {
  request.mockReset();
  vi.mocked(emailStatus).mockReset().mockResolvedValue(proof);
});

it('이미 소비된 증명인데 세션이 없으면 가입을 재전송하지 않고 로그인을 안내한다', async () => {
  request.mockResolvedValue(anonymous);
  vi.mocked(emailStatus).mockResolvedValue({ ...proof, state: 'consumed' });
  await expect(registerCompany(draft, '회사')).rejects.toMatchObject({
    code: 'SIGNUP_LOGIN_REQUIRED',
    message: expect.stringContaining('로그인'),
  });
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(0);
});

it('커밋 후 응답과 세션 쿠키를 잃어도 소비 상태를 확인해 로그인으로 복구한다', async () => {
  vi.mocked(emailStatus)
    .mockResolvedValueOnce(proof)
    .mockResolvedValueOnce({ ...proof, state: 'consumed' });
  request
    .mockResolvedValueOnce(anonymous)
    .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '응답 유실'))
    .mockResolvedValueOnce(anonymous);
  await expect(registerCompany(draft, '회사')).rejects.toMatchObject({
    code: 'SIGNUP_LOGIN_REQUIRED',
  });
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(1);
});

it('410 뒤에는 최신 소비 상태를 읽고 만료와 가입 완료 가능성을 구분한다', async () => {
  vi.mocked(emailStatus)
    .mockResolvedValueOnce(proof)
    .mockResolvedValueOnce({ ...proof, state: 'consumed' });
  request
    .mockResolvedValueOnce(anonymous)
    .mockRejectedValueOnce(
      new ApiError(410, 'EMAIL_VERIFICATION_EXPIRED', '만료'),
    )
    .mockResolvedValueOnce(anonymous);
  await expect(registerCompany(draft, '회사')).rejects.toMatchObject({
    code: 'SIGNUP_LOGIN_REQUIRED',
  });
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(1);
});

it('같은 회사명의 NFC/NFD 표기는 같은 인증 회사로 복구한다', async () => {
  request
    .mockResolvedValueOnce(registered)
    .mockResolvedValueOnce({ canInvite: true, state: 'required' });
  await expect(
    registerCompany(draft, '같은 회사 이름'.normalize('NFD')),
  ).resolves.toEqual({ companyId: 'company' });
  expect(request.mock.calls.every((c) => !c[2]?.method)).toBe(true);
});

it('정규화 후 회사명이 둘 이상 일치하면 임의의 회사를 선택하지 않는다', async () => {
  const ambiguous = {
    ...registered,
    companies: [
      registered.companies![0],
      {
        id: 'second',
        name: '같은 회사 이름'.normalize('NFD'),
        role: 'executive',
      },
    ],
  };
  request
    .mockResolvedValueOnce(ambiguous)
    .mockRejectedValueOnce(new ApiError(409, 'ALREADY_EXISTS', '중복'))
    .mockResolvedValueOnce(ambiguous);
  await expect(registerCompany(draft, '같은 회사 이름')).rejects.toMatchObject({
    code: 'ALREADY_EXISTS',
  });
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(1);
  expect(
    request.mock.calls.some((c) => c[1].endsWith('/administrator-setup')),
  ).toBe(false);
});

it('익명 신규 가입은 회사 이름과 계정 정보를 한 번만 제출한다', async () => {
  request
    .mockResolvedValueOnce(anonymous)
    .mockResolvedValueOnce({ companyId: 'new-company' });
  await expect(registerCompany(draft, '같은 회사 이름')).resolves.toEqual({
    companyId: 'new-company',
  });
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1][2]).toMatchObject({
    method: 'POST',
    body: { ...draft, companyName: '같은 회사 이름' },
  });
});

it('이미 생성된 자기 회사의 최초 관리자 등록을 POST 없이 이어간다', async () => {
  request
    .mockResolvedValueOnce(registered)
    .mockResolvedValueOnce({ canInvite: true, state: 'required' });
  await expect(registerCompany(draft, '같은 회사 이름')).resolves.toEqual({
    companyId: 'company',
  });
  expect(request.mock.calls.every((c) => !c[2]?.method)).toBe(true);
});

it('서버 생성 뒤 응답만 유실되면 인증된 자기 회사만 복구한다', async () => {
  request
    .mockResolvedValueOnce(anonymous)
    .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '연결 실패'))
    .mockResolvedValueOnce(registered)
    .mockResolvedValueOnce({ canInvite: true, state: 'invited' });
  await expect(registerCompany(draft, '같은 회사 이름')).resolves.toEqual({
    companyId: 'company',
  });
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(1);
});

it('중복 가입은 회사 이름 오류 대신 이메일 안내로 반환한다', async () => {
  request
    .mockResolvedValueOnce(anonymous)
    .mockRejectedValueOnce(
      new ApiError(409, 'ALREADY_EXISTS', '이미 등록된 항목입니다.'),
    )
    .mockResolvedValueOnce(anonymous);
  await expect(registerCompany(draft, '다른 회사 이름')).rejects.toMatchObject({
    code: 'ALREADY_EXISTS',
    message: expect.stringContaining('이메일'),
  });
});

it('다른 로그인 계정이나 창립자가 아닌 임원의 회사를 복구하지 않는다', async () => {
  request
    .mockResolvedValueOnce({
      ...registered,
      user: { ...registered.user!, email: 'other@example.test' },
    })
    .mockResolvedValueOnce({ companyId: 'new-company' });
  await expect(registerCompany(draft, '같은 회사 이름')).resolves.toEqual({
    companyId: 'new-company',
  });
  expect(request).toHaveBeenCalledTimes(2);
  request.mockReset();
  request
    .mockResolvedValueOnce(registered)
    .mockResolvedValueOnce({ canInvite: false, state: 'complete' })
    .mockRejectedValueOnce(new ApiError(409, 'ALREADY_EXISTS', '중복'))
    .mockResolvedValueOnce(registered)
    .mockResolvedValueOnce({ canInvite: false, state: 'complete' });
  await expect(registerCompany(draft, '같은 회사 이름')).rejects.toMatchObject({
    code: 'ALREADY_EXISTS',
  });
});

it('생성 후 상태 재조회도 실패하면 원래 불확실 오류를 유지하고 재전송하지 않는다', async () => {
  const error = new ApiError(
    0,
    'REQUEST_TIMEOUT',
    '등록 결과를 확인해 주세요.',
  );
  request
    .mockResolvedValueOnce(anonymous)
    .mockRejectedValueOnce(error)
    .mockRejectedValueOnce(new Error('offline'));
  await expect(registerCompany(draft, '같은 회사 이름')).rejects.toBe(error);
  expect(
    request.mock.calls.filter((c) => c[2]?.method === 'POST'),
  ).toHaveLength(1);
});
