'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createLegacyInvitation } from '@/features/company/api/invitations';

import { useState, useRef, useCallback, useLayoutEffect } from 'react';

import { useSession } from '@/features/auth/api/session';
import { type Account } from '@/lib/api/client';

import {
  Setup,
  useSetup,
} from '@/features/auth/components/AdministratorSetupSupport';
export function useAdministratorSetupFormState({
  session,
  company,
}: {
  session: ReturnType<typeof useSession>;
  company: NonNullable<Account['companies']>[number] | undefined;
}) {
  const mutation = useMutation({
    mutationFn: (work: () => Promise<void>) => work(),
    retry: false,
    gcTime: 0,
  });
  const busy = mutation.isPending;
  const client = useQueryClient();
  const account = session.account;
  const query = useSetup(account, company?.id, true);
  const [email, setEmail] = useState('');
  const [editingInvite, setEditingInvite] = useState(false);

  const inFlight = useRef(false);
  const [error, setError] = useState<{
    message: string;
    state?: Setup['state'];
  }>();
  const [link, setLink] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<'replace' | 'next' | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const pendingButton = useRef<HTMLButtonElement>(null);
  const stageContainer = useRef<HTMLDivElement>(null);
  const focusRequestedRef = useRef(false);
  const dialogCancelledRef = useRef(true);
  const complete = query.data?.state === 'complete';
  const existingAdmin = company?.role === 'admin';
  const finished = complete && !existingAdmin;
  const pending = query.data?.state === 'invited';
  const stage = finished
    ? 'complete'
    : link
      ? 'link'
      : pending && !editingInvite && !busy
        ? 'pending'
        : 'form';
  const step = finished || stage === 'pending' ? 3 : stage === 'link' ? 2 : 1;
  const showError = error && error.state === query.data?.state && !finished;
  const expiry = query.data?.expiresAt ? new Date(query.data.expiresAt) : null;

  // Radix closes after its exit animation. Restore again there as well as
  // after React commits the request result; never focus a disabled/unmounted
  // form control. Background queries alone must not move the user's focus.
  const focusStage = useCallback(
    (returnToSubmit = false) => {
      const target = finished
        ? stageContainer.current
        : stage === 'link'
          ? copyButton.current
          : busy
            ? stageContainer.current
            : stage === 'pending'
              ? pendingButton.current
              : returnToSubmit
                ? submitButton.current
                : emailInput.current;
      target?.focus();
    },
    [busy, finished, stage],
  );
  useLayoutEffect(() => {
    if (!focusRequestedRef.current || (confirm && !finished)) return;
    focusStage();
    if (!busy || stage === 'link' || finished)
      focusRequestedRef.current = false;
  }, [focusStage, confirm, finished, busy, stage]);

  function editInvitation() {
    focusRequestedRef.current = true;
    setEmail(query.data?.pendingEmail ?? '');
    setError(undefined);
    setNotice('');
    setEditingInvite(true);
  }
  async function createInvitation(replacePending = false) {
    if (
      inFlight.current ||
      !account ||
      !company ||
      !query.data?.canInvite ||
      finished
    )
      return;
    inFlight.current = true;
    focusRequestedRef.current = true;
    dialogCancelledRef.current = false;

    setConfirm(null);
    setError(undefined);
    setNotice('');
    await mutation
      .mutateAsync(async () => {
        try {
          const result = await createLegacyInvitation(
            company.id,
            {
              email,
              role: 'admin',
              ...(replacePending ? { replacePending: true } : {}),
            },
            account.csrfToken,
          );
          setLink(window.location.origin + '/invite/' + result.token);
          setEditingInvite(false);
          await client.invalidateQueries({
            queryKey: [
              'private',
              account.user!.id,
              'identity',
              '/companies/' + company.id + '/administrator-setup',
            ],
          });
        } catch (e) {
          // Reconcile a possible concurrent invitation, but keep the failed action
          // visible until editing resumes or the server advances to completion.
          const latest = await query.refetch();
          setError({
            message:
              e instanceof Error ? e.message : '초대 링크를 만들지 못했어요.',
            state: latest.data?.state,
          });
        } finally {
          inFlight.current = false;
        }
      })
      .finally(() => mutation.reset());
  }

  return {
    session,
    company,
    account,
    query,
    email,
    setEmail,
    editingInvite,
    setEditingInvite,
    busy,
    inFlight,
    error,
    setError,
    link,
    setLink,
    notice,
    setNotice,
    confirm,
    setConfirm,
    linkInput,
    submitButton,
    copyButton,
    cancelButton,
    emailInput,
    pendingButton,
    stageContainer,
    focusRequestedRef,
    dialogCancelledRef,
    complete,
    existingAdmin,
    finished,
    pending,
    stage,
    step,
    showError,
    expiry,
    focusStage,
    editInvitation,
    createInvitation,
  };
}
export type AdministratorSetupFormState = ReturnType<
  typeof useAdministratorSetupFormState
>;
