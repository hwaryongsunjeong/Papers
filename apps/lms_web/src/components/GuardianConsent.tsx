'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  lmsConsentChangeSchema,
  lmsLearnerSchema,
  type LmsLearner,
  type LmsConsentChange,
} from '@papers/schemas';
import { getLearner } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { useLearner } from './LearnerProvider';
export function GuardianConsent({ userId }: { userId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => getLearner(userId, signal),
    [userId],
  );
  const state = useCatalog(userId, load, true);
  const retry = state.retry;
  useEffect(() => {
    const refresh = () => retry();
    window.addEventListener('focus', refresh);
    const storage = (e: StorageEvent) => {
      if (e.key === 'lms-consent-updated') refresh();
    };
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', storage);
    };
  }, [retry]);
  return (
    <section
      aria-label="보호자 동의 설정"
      className="mb-8 rounded-2xl border border-line p-5 sm:p-6"
    >
      <h3 className="mb-2 text-base font-bold">보호자에게 학습 정보 전달</h3>
      {state.error ? (
        <div role="alert">
          <p className="text-sm text-sub">동의 정보를 불러오지 못했습니다.</p>
          <button
            type="button"
            onClick={state.retry}
            className="min-h-11 text-sm font-semibold text-brand"
          >
            동의 정보 다시 불러오기
          </button>
        </div>
      ) : state.data ? (
        <ConsentForm
          key={userId + ':' + state.data.consent.version}
          learner={state.data}
          reload={state.retry}
        />
      ) : (
        <p role="status" className="text-sm text-sub">
          동의 정보를 불러오는 중이에요.
        </p>
      )}
    </section>
  );
}
function ConsentForm({
  learner,
  reload,
}: {
  learner: LmsLearner;
  reload: () => void;
}) {
  const profiles = useLearner();
  const [granted, setGranted] = useState(learner.consent.granted);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [saved, setSaved] = useState(false);
  const pending = useRef<LmsConsentChange | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function save() {
    if (saving || conflict) return;
    setSaving(true);
    setError('');
    setSaved(false);
    const request =
      pending.current ??
      lmsConsentChangeSchema.parse({
        request_id: crypto.randomUUID(),
        granted,
        expected_version: learner.consent.version,
      });
    pending.current = request;
    try {
      const response = await fetch(
        `/api/catalog/learners/${encodeURIComponent(learner.user_id)}/consent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (response.status === 409) {
        if (active.current) setConflict(true);
        throw new Error(
          '다른 화면에서 동의 정보가 변경되었습니다. 최신 정보를 불러와 주세요.',
        );
      }
      if (!response.ok)
        throw new Error(
          '저장하지 못했습니다. 선택을 유지했으니 다시 시도해 주세요.',
        );
      lmsLearnerSchema.parse(await response.json());
      profiles.retry();
      try {
        localStorage.setItem('lms-consent-updated', crypto.randomUUID());
      } catch {
        /* Storage can be unavailable. */
      }
      if (active.current) {
        setSaved(true);
        pending.current = null;
        reload();
      }
    } catch (e) {
      if (active.current)
        setError(
          e instanceof Error
            ? e.message
            : '저장하지 못했습니다. 다시 시도해 주세요.',
        );
    } finally {
      if (active.current) setSaving(false);
    }
  }
  return (
    <div>
      <p className="mb-3 break-words text-sm text-sub">
        {learner.name} · 보호자 이메일 {learner.guardian_email_masked}
      </p>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-6">
        <input
          type="checkbox"
          checked={granted}
          disabled={saving || conflict}
          onChange={(e) => {
            setGranted(e.target.checked);
            pending.current = null;
            setError('');
            setSaved(false);
          }}
          className="mt-1 h-4 w-4 shrink-0 accent-brand"
        />
        <span>내 학습 데이터를 부모(보호자)에게 전달하는 것에 동의합니다</span>
      </label>
      <p className="mt-1 text-xs leading-5 text-sub">
        동의를 해제하면 이후 학부모 문서 발송이 제한됩니다. 이 화면은 데모
        학습자의 동의를 체험하는 설정입니다.
      </p>
      <p role="status" className="mt-3 text-sm text-sub">
        저장된 상태: {learner.consent.granted ? '동의' : '미동의'}
        {saved ? ' · 저장했습니다.' : ''}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-brand">
          {error}
        </p>
      )}
      {conflict ? (
        <button
          type="button"
          onClick={reload}
          className="mt-3 min-h-11 rounded-xl border border-line px-4 text-sm font-semibold"
        >
          최신 동의 정보 불러오기
        </button>
      ) : (
        <button
          type="button"
          disabled={saving || (!error && granted === learner.consent.granted)}
          onClick={save}
          className="mt-3 min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? '저장 중…'
            : error
              ? '동의 저장 다시 시도'
              : '동의 설정 저장'}
        </button>
      )}
    </div>
  );
}
