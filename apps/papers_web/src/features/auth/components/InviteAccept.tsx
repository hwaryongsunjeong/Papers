import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { inputClass } from '@/features/workspace/model/fields';

export function InviteAccept({
  token,
  csrf,
  busy,
  run,
  done,
  existingEmail,
}: {
  token: string;
  csrf: string;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  done: () => Promise<unknown>;
  existingEmail?: string;
}) {
  const [accepted, setAccepted] = useState(false);
  if (accepted)
    return (
      <p role="status" className="rounded-xl bg-green-50 p-4 text-sm">
        회사 초대를 수락했어요.
      </p>
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-white p-4"
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void run(async () => {
          await api(
            'identity',
            '/invites/' + encodeURIComponent(token) + '/accept',
            {
              method: 'POST',
              csrf,
              body: existingEmail
                ? { email: existingEmail }
                : {
                    email: data.get('email'),
                    name: data.get('name'),
                    password: data.get('password'),
                  },
            },
          );
          await done();
          setAccepted(true);
        });
      }}
    >
      <h2 className="font-semibold">회사 초대 수락</h2>
      {existingEmail ? (
        <p className="text-sm">{existingEmail} 계정으로 참여합니다.</p>
      ) : (
        <>
          <label className="block text-sm">
            초대받은 이메일
            <input name="email" type="email" required className={inputClass} />
          </label>
          <label className="block text-sm">
            이름
            <input name="name" required className={inputClass} />
          </label>
          <label className="block text-sm">
            새 비밀번호
            <input
              type="password"
              name="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              className={inputClass}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            이미 계정이 있다면 먼저 로그인해 주세요.
          </p>
        </>
      )}
      <Button disabled={busy}>초대 수락</Button>
    </form>
  );
}
