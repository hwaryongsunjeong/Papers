'use client';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { api } from '@/lib/api/client';
import { useEffect, useRef, useState } from 'react';

import { save } from '@/features/workspace/model/fixtures';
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
  const [error, setError] = useState(''),
    [sending, setSending] = useState(false);
  const add = (value: string) => {
    const added = value.split(/[,\s]+/).filter(Boolean);
    setEmails((current) => [...new Set([...current, ...added])]);
    setDraft('');
    setError('');
    return [...new Set([...emails, ...added])];
  };
  
 const inviteMembersOnSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          if (sending) return;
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
          setSending(true);
          if (product?.space) {
            setError('');
            try {
              for (const email of all) {
                const result = await api<{ token: string }>(
                  'identity',
                  `/companies/${product.space.companyId}/invites`,
                  {
                    method: 'POST',
                    csrf: product.account.csrfToken,
                    body: {
                      email,
                      role: data.get('role') === '팀장' ? 'leader' : 'member',
                      spaceIds: spaces,
                    },
                  },
                );
                setLinks((current) => [
                  ...current,
                  { email, url: location.origin + '/invite/' + result.token },
                ]);
                setEmails((current) => current.filter((v) => v !== email));
              }
            } catch (e) {
              setError(
                e instanceof Error ? e.message : '초대 링크를 만들지 못했어요.',
              );
            } finally {
              setSending(false);
            }
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 250));
          if (!active.current) return;
          if (
            !save(base + '/invite', {
              spaceIds: spaces,
              email: all.join(','),
              emails: all,
              role: data.get('role'),
              message: data.get('message'),
            })
          ) {
            setSending(false);
            setError('초대 미리보기를 저장하지 못했어요. 다시 시도해 주세요.');
            return;
          }
          onSuccess();
        };
 return { base, space, onClose, onSuccess, product, links, setLinks, active, emails, setEmails, draft, setDraft, spaces, setSpaces, error, setError, sending, setSending, add, inviteMembersOnSubmit };
}
export type InviteMembersState = ReturnType<typeof useInviteMembersState>;
