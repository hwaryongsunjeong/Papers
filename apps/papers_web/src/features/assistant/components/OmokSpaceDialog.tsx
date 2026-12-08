
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { Button } from '@/components/ui';
import type { HomeSpace } from '@/features/home/hooks/useHomeSpaces';
export function OmokSpaceDialog({
  open,
  close,
  spaces,
}: {
  open: boolean;
  close: () => void;
  spaces: HomeSpace[];
}) {
  const [selected, setSelected] = useState('');
  const router = useRouter();
  const choice = spaces.find((s) => s.id === selected)?.id || spaces[0]?.id;
  return (
    <WorkspaceDialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
      title={spaces.length ? '어떤 부서에서 작업할까요?' : '부서가 없어요!'}
      className={assistantClassNames(homeClassNames(spaces.length
          ? 'omokSpacePicker sm:max-w-[540px]'
          : 'omokNoSpace sm:max-w-[480px]'))}
    >
      {spaces.length ? (
        <>
          <p>고른 부서에 맞춰 오목이가 초안을 만들어 드려요.</p>
          <div
            className={assistantClassNames(homeClassNames("omokSpaceOptions"))}
            role="radiogroup"
            aria-label="작업할 부서"
          >
            {spaces.map((s) => (
              <label key={s.id} data-selected={choice === s.id}>
                <Initial name={s.name} color={s.color} avatar={s.avatar} />
                <span>
                  <b>{s.name}</b>
                  <small>문서 {s.docs.length}개</small>
                </span>
                <input
                  type="radio"
                  name="omok-space"
                  checked={choice === s.id}
                  onChange={() => setSelected(s.id)}
                />
              </label>
            ))}
          </div>
          <footer>
            <Button variant="outline" onClick={close}>
              취소
            </Button>
            <Button
              onClick={() => {
                close();
                router.push('/spaces/' + choice + '/omok');
              }}
            >
              오목이와 시작하기
            </Button>
          </footer>
        </>
      ) : (
        <>
          <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
          <h3>부서를 먼저 생성해봐요!</h3>
          <p>부서를 만들면 오목이와 함께 문서를 쓸 수 있어요.</p>
          <footer>
            <Button variant="outline" onClick={close}>
              닫기
            </Button>
            <Button asChild>
              <Link href="/spaces/new">부서 만들기</Link>
            </Button>
          </footer>
        </>
      )}
    </WorkspaceDialog>
  );
}
