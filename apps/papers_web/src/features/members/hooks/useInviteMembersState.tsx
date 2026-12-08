'use client';
import { useInvitationBatch } from '@/features/company/hooks/useInvitationBatch';
import { useMutation } from '@tanstack/react-query';

import { useProduct } from '@/providers/ProductProvider';

import { useEffect, useRef, useState } from 'react';

import { save } from '@/features/workspace/__fixtures__/fixtures';
import { validEmail } from '@/features/members/utils/InviteMembersSupport';
export function useInviteMembersState({
  base,
  space,
  onClose,
  onSuccess,
}: {
  base: string;
  space: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const product = useProduct();
  const [links, setLinks] = useState<{ email: string; url: string }[]>([]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [emails, setEmails] = useState<string[]>([]),
    [draft, setDraft] = useState(''),
    [spaces, setSpaces] = useState([space]);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const batch = useInvitationBatch();
  const previewMutation = useMutation({
    retry: false,
    mutationFn: async (input: {
      emails: string[];
      spaceIds: string[];
      role: FormDataEntryValue | null;
      message: FormDataEntryValue | null;
    }) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (!active.current) return;
      if (!save(base + '/invite', { ...input, email: input.emails.join(',') }))
        throw new Error(
          '초대 미리보기를 저장하지 못했어요. 다시 시도해 주세요.',
        );
      onSuccess();
    },
  });
  const sending = batch.isPending || previewMutation.isPending;
  const add = (value: string) => {
    const added = value.split(/[,\s]+/).filter(Boolean);
    setEmails((current) => [...new Set([...current, ...added])]);
    setDraft('');
    setError('');
    return [...new Set([...emails, ...added])];
  };

  const inviteMembersOnSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting.current || sending) return;
    const form = e.currentTarget;
    const all = draft.trim() ? add(draft) : emails;
    if (!all.length || all.some((email) => !validEmail(email))) {
      setError('이메일 형식을 확인해 주세요.');
      form.querySelector<HTMLInputElement>('#invite-email')?.focus();
      return;
    }
    if (!spaces.length) {
      setError('부서를 한 개 이상 선택해 주세요.');
      return;
    }
    const data = new FormData(form);
    submitting.current = true;
    setError('');
    try {
      if (product?.space) {
        await batch.send({
          companyId: product.space.companyId,
          csrf: product.account.csrfToken,
          emails: all,
          role: data.get('role') === '팀장' ? 'leader' : 'member',
          spaceIds: [...spaces],
          completed: links.map((link) => link.email),
          onCreated: (email, token) => {
            setLinks((current) => [
              ...current,
              { email, url: location.origin + '/invite/' + token },
            ]);
            setEmails((current) => current.filter((value) => value !== email));
          },
        });
      } else {
        await previewMutation.mutateAsync({
          emails: all,
          spaceIds: [...spaces],
          role: data.get('role'),
          message: data.get('message'),
        });
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : '초대 링크를 만들지 못했어요.',
      );
    } finally {
      submitting.current = false;
    }
  };
  return {
    base,
    space,
    onClose,
    onSuccess,
    product,
    links,
    setLinks,
    active,
    emails,
    setEmails,
    draft,
    setDraft,
    spaces,
    setSpaces,
    error,
    setError,
    sending,
    add,
    inviteMembersOnSubmit,
  };
}
export type InviteMembersState = ReturnType<typeof useInviteMembersState>;
