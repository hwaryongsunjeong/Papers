'use client';
import { useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  updateProfileRequestSchema,
  type AuthSession,
  type IdentityProfile,
} from '@papers/schemas';
import { Button, Textarea } from '@/components/ui';
import { ProfileInput } from './ProfileFields';
import { profileKey, readProfileV2, saveProfileV2 } from '../api/profile-v2';
type Draft = Pick<IdentityProfile, 'display_name' | 'contact_email' | 'intro'>;
export function ProfileV2({ session }: { session: AuthSession }) {
  const cache = useQueryClient();
  const id = useId();
  const pending = useRef(false);
  const query = useQuery({
    queryKey: profileKey(session.user.id),
    queryFn: ({ signal }) => readProfileV2(signal),
    retry: false,
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [base, setBase] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const value = draft ?? query.data;
  const initial = base ?? query.data;
  const keys = ['display_name', 'contact_email', 'intro'] as const;
  const dirty =
    value && initial && keys.some((key) => value[key] !== initial[key]);
  function change(key: (typeof keys)[number], text: string) {
    if (!value) return;
    if (!draft) setBase(value);
    setDraft({ ...value, [key]: text });
    setSaved(false);
  }
  return (
    <section
      className="rounded-xl bg-muted p-6 md:p-8"
      aria-labelledby={id + '-title'}
    >
      <h2 id={id + '-title'} className="m-0 text-lg font-semibold">
        기본 정보
      </h2>
      <p className="pt-2 text-xs text-muted-foreground">
        표시 이름과 연락 이메일을 설정하세요. 계정 이름과 로그인 이메일은
        유지됩니다.
      </p>
      {query.isPending && <p role="status">프로필을 불러오는 중…</p>}
      {query.isError && (
        <div role="alert">
          <p>{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            프로필 다시 불러오기
          </Button>
        </div>
      )}
      {value && (
        <form
          className="mt-6 space-y-5"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending.current || !dirty || !initial) return;
            const patch = Object.fromEntries(
              keys
                .filter((key) => value[key] !== initial[key])
                .map((key) => [
                  key,
                  key === 'contact_email'
                    ? value[key]?.trim() || null
                    : value[key],
                ]),
            );
            const parsed = updateProfileRequestSchema.safeParse(patch);
            if (!parsed.success) {
              setError(parsed.error.issues[0].message);
              return;
            }
            pending.current = true;
            setBusy(true);
            setError('');
            setSaved(false);
            try {
              const result = await saveProfileV2(parsed.data, session);
              cache.setQueryData(profileKey(session.user.id), result);
              setDraft(null);
              setBase(null);
              setSaved(true);
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : '프로필을 저장하지 못했어요.',
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="grid gap-2">
            <label htmlFor={id + '-name'} className="text-sm font-medium">
              표시 이름
            </label>
            <ProfileInput
              id={id + '-name'}
              value={value.display_name}
              required
              maxLength={40}
              disabled={busy}
              autoComplete="nickname"
              onChange={(e) => change('display_name', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor={id + '-email'} className="text-sm font-medium">
              연락 이메일
            </label>
            <ProfileInput
              id={id + '-email'}
              type="email"
              value={value.contact_email ?? ''}
              maxLength={254}
              disabled={busy}
              autoComplete="email"
              placeholder="선택 사항"
              onChange={(e) => change('contact_email', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor={id + '-intro'} className="text-sm font-medium">
              한 줄 소개
            </label>
            <Textarea
              id={id + '-intro'}
              value={value.intro}
              maxLength={160}
              disabled={busy}
              rows={4}
              className="min-h-32 rounded-lg border-0 bg-white p-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onChange={(e) => change('intro', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {value.intro.length}/160자
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error} 입력한 내용은 유지되어 있어요.
            </p>
          )}
          {saved && (
            <p role="status" className="text-sm">
              프로필을 저장했어요.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || !draft}
              onClick={() => {
                setDraft(null);
                setBase(null);
                setError('');
                setSaved(false);
              }}
            >
              프로필 변경 취소
            </Button>
            <Button type="submit" disabled={busy || !dirty}>
              {busy ? '저장 중…' : '프로필 저장'}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
