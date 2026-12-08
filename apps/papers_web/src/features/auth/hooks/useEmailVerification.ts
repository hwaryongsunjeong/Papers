'use client';
import { useEffect, useRef, useState } from 'react';
import { emailAction, emailStatus, isEmailVerified, type EmailProof } from '@/features/auth/api/emailVerification';
import { ApiError } from '@/lib/api/client';

export function useEmailVerification(email?: string, fallbackEmail = '') {
  const [proof, setProof] = useState<EmailProof | null>(null);
  const [error, setError] = useState('');
  const [statusError, setStatusError] = useState('');
  const [duplicate, setDuplicate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(0);
  const revision = useRef({ value: 0 });
  const locked = useRef(false);
  useEffect(() => {
    let active = true;
    const requestState = revision.current;
    const refresh = () => {
      const rev = revision.current.value;
      void emailStatus()
        .then((value) => {
          if (active && rev === revision.current.value && !locked.current) {
            setProof(value);
            setStatusError('');
          }
        })
        .catch(() => {
          if (active && rev === revision.current.value && !locked.current)
            setStatusError(
              '인증 상태를 확인하지 못했어요. 상태를 다시 확인해 주세요.',
            );
        });
    };
    refresh();
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      requestState.value++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const effectiveEmail = email ?? proof?.email ?? fallbackEmail;
  const current =
    proof?.email === effectiveEmail.trim().toLowerCase() ? proof : null;
  async function action(
    kind: 'begin' | 'request' | 'verify' | 'status',
    submittedCode = code,
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setStatusError('');
    setDuplicate(false);
    const rev = ++revision.current.value;
    let operation = kind === 'begin' ? 'status' : kind;
    try {
      let result: EmailProof;
      if (kind === 'begin') {
        // Reconcile before sending: a lost read or an edited/restored address
        // must not replace a pending/verified challenge. One lock covers both.
        const latest = await emailStatus();
        if (rev !== revision.current.value) return;
        const matches = latest.email === effectiveEmail.trim().toLowerCase();
        const reusable =
          matches &&
          (isEmailVerified(latest, effectiveEmail, Date.now()) ||
            (latest.state === 'pending' &&
              Date.parse(latest.expiresAt ?? '') > Date.now()) ||
            Date.parse(latest.resendAfter ?? '') > Date.now());
        if (reusable) result = latest;
        else {
          operation = 'request';
          result = await emailAction('request', {
            email: effectiveEmail.trim().toLowerCase(),
          });
        }
      } else
        result =
          kind === 'status'
            ? await emailStatus()
            : await emailAction(
                kind,
                kind === 'request'
                  ? { email: effectiveEmail.trim().toLowerCase() }
                  : { challengeId: current?.challengeId, code: submittedCode },
              );
      if (rev === revision.current.value) {
        setProof(result);
        setNow(Date.now());
        if (operation === 'request') setCode('');
        return result;
      }
    } catch (e) {
      if (rev === revision.current.value) {
        if (operation === 'status')
          setStatusError('인증 상태를 확인하지 못했어요. 다시 시도해 주세요.');
        else
          setError(
            e instanceof Error ? e.message : '인증 요청을 처리하지 못했어요.',
          );
        setDuplicate(e instanceof ApiError && e.code === 'ALREADY_EXISTS');
        if (
          e instanceof ApiError &&
          ['EMAIL_VERIFICATION_EXPIRED', 'EMAIL_CODE_LIMIT'].includes(e.code)
        )
          setProof(null);
        if (
          operation === 'request' ||
          (e instanceof ApiError && e.code === 'EMAIL_VERIFICATION_EXPIRED')
        ) {
          // A failed/uncertain delivery may already have replaced the challenge.
          // Hide the old code immediately; never restore it if the status read fails.
          setProof(null);
          setCode('');
          const latest = await emailStatus().catch(() => null);
          if (rev === revision.current.value) {
            setProof(latest);
            setNow(Date.now());
          }
        }
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function reset() {
    revision.current.value++;
    setProof(null);
    setCode('');
    setError('');
    setStatusError('');
    setDuplicate(false);
  }
  return {
    proof: current,
    error: error || statusError,
    duplicate,
    busy,
    code,
    setCode,
    clearError: () => setError(''),
    reset,
    action,
    verified: now > 0 && isEmailVerified(current, effectiveEmail, now),
    seconds:
      Math.max(
        0,
        Math.ceil((Date.parse(current?.expiresAt ?? '') - now) / 1000),
      ) || 0,
    cooldown:
      Math.max(
        0,
        Math.ceil((Date.parse(current?.resendAfter ?? '') - now) / 1000),
      ) || 0,
  };
}
