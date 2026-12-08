import { readSession } from './session';
import { readAdministratorSetup } from '@/features/company/api/invitations';
import { companyCreatedSchema } from '@/features/company/schemas/invitations';
import { api, ApiError, type Account } from '@/lib/api/client';
import {
  emailStatus,
  isEmailVerified,
  type EmailProof,
} from './emailVerification';

type Signup = {
  name: string;
  email: string;
  password: string;
  emailVerificationId: string;
};

const consumed = (proof: EmailProof | null, draft: Signup) =>
  proof?.state === 'consumed' &&
  proof.challengeId === draft.emailVerificationId &&
  proof.email === draft.email.trim().toLowerCase();
const loginRequired = () =>
  new ApiError(
    409,
    'SIGNUP_LOGIN_REQUIRED',
    '가입이 완료됐을 수 있어요. 가입한 이메일로 로그인해 주세요. 최초 관리자 등록이 남아 있다면 홈의 관리자 등록 알림에서 이어갈 수 있어요.',
  );

// Only resume a matching, authenticated founder's incomplete onboarding.
// A company name or submitted password alone is never proof of ownership.
async function resumeCompany(
  account: Account,
  email: string,
  companyName: string,
) {
  if (account.user?.email.toLowerCase() !== email.trim().toLowerCase()) return;
  const matches = account.companies?.filter(
    (company) =>
      company.name.trim().normalize('NFC') ===
        companyName.trim().normalize('NFC') && company.role === 'executive',
  );
  if (matches?.length !== 1) return;
  const setup = await readAdministratorSetup(matches[0].id);
  if (setup.canInvite && ['required', 'invited'].includes(setup.state))
    return { companyId: matches[0].id };
}

export async function registerCompany(draft: Signup, companyName: string) {
  const current = await readSession();
  const existing = await resumeCompany(current, draft.email, companyName);
  if (existing) return existing;
  const proof = await emailStatus();
  if (consumed(proof, draft)) throw loginRequired();
  if (
    proof.challengeId !== draft.emailVerificationId ||
    !isEmailVerified(proof, draft.email, Date.now())
  )
    throw new ApiError(
      410,
      'EMAIL_VERIFICATION_EXPIRED',
      '이메일 인증이 만료되었거나 변경됐어요. 다시 인증해 주세요.',
    );
  try {
    return await api('identity', '/auth/signup', {
      method: 'POST',
      csrf: current.csrfToken,
      body: { ...draft, companyName },
      schema: companyCreatedSchema,
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const duplicate = error.status === 409 && error.code === 'ALREADY_EXISTS';
    if (
      duplicate ||
      error.status === 410 ||
      error.status === 0 ||
      error.status >= 500 ||
      error.code === 'INVALID_RESPONSE'
    ) {
      try {
        const account = await readSession();
        const recovered = await resumeCompany(
          account,
          draft.email,
          companyName,
        );
        if (recovered) return recovered;
      } catch {
        // Preserve the original result. Never retry the registration POST.
      }
      const latest = await emailStatus().catch(() => null);
      if (consumed(latest, draft)) throw loginRequired();
    }
    if (duplicate)
      throw new ApiError(
        409,
        'ALREADY_EXISTS',
        '회원가입에 사용한 이메일이 이미 등록되어 있어요. 기존 계정으로 로그인하거나 이메일을 수정해 주세요. 최초 관리자 등록이 남아 있다면 로그인 후 홈의 관리자 등록 알림에서 이어갈 수 있어요.',
      );
    throw error;
  }
}
