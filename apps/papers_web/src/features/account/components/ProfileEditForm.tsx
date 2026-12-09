'use client';
import { useState } from 'react';
import { Button, Input } from '@/components/ui';
type ProfileDraft = { name: string; email: string; bio: string };
export function ProfileEditForm({
  profile,
  onSave,
  onNotice,
}: {
  profile: ProfileDraft;
  onSave: (value: ProfileDraft) => boolean;
  onNotice: (message: string) => void;
}) {
  const [draft, setDraft] = useState(profile);
  return (
    <form
      className="rounded-xl bg-muted p-6 md:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.name.trim()) {
          onNotice('이름을 입력해 주세요.');
          return;
        }
        onNotice(
          onSave({ ...draft, name: draft.name.trim() })
            ? '프로필을 저장했어요.'
            : '저장하지 못했어요. 다시 시도해 주세요.',
        );
      }}
    >
      <h2 className="m-0 text-lg font-semibold">기본 정보</h2>
      <div className="mt-6 space-y-5">
        <label className="grid gap-2 text-[13px] font-medium text-foreground">
          이름
          <Input
            className="h-10 border-0 bg-white text-[13px] text-foreground shadow-none"
            value={draft.name}
            maxLength={40}
            required
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label className="grid gap-2 text-[13px] font-medium text-foreground">
          연락 이메일
          <Input
            className="h-10 border-0 bg-white text-[13px] text-foreground shadow-none"
            type="email"
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            placeholder="name@company.com"
          />
          <span className="text-xs font-normal text-muted-foreground">
            로그인 아이디와 별도로 사용하는 연락처예요.
          </span>
        </label>
        <label className="grid gap-2 text-[13px] font-medium text-foreground">
          한 줄 소개
          <textarea
            aria-label="한 줄 소개"
            value={draft.bio}
            maxLength={160}
            onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
            placeholder="담당하는 업무를 알려주세요."
            className="min-h-32 rounded-lg border-0 bg-white p-3 text-[13px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={JSON.stringify(profile) === JSON.stringify(draft)}
          >
            저장
          </Button>
        </div>
      </div>
    </form>
  );
}
