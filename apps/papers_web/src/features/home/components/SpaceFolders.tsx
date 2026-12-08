'use client';
import { homeClassNames } from '@/features/home/components/homeStyles';
import { SpaceFolderCard } from './SpaceFolderCard';

import { canManageCompany } from '@/features/company/utils/permissions';
import { useProduct } from '@/providers/ProductProvider';
import Link from 'next/link';

import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useStored } from '@/features/workspace/hooks/useStored';
import type { HomeSpace } from '@/features/home/hooks/useHomeSpaces';
export function SpaceFolders({
  spaces,
  sample,
}: {
  spaces: HomeSpace[];
  sample: boolean;
}) {
  const product = useProduct();
  const canCreate =
    !product || product.account.companies?.some(canManageCompany);
  const noCompany = !!product && !product.account.companies?.length;
  const [localPins, setPins] = useStored<string[]>(
    sample ? 'folder-pins-preview' : 'folder-pins',
    sample ? ['demo'] : [],
  );
  const pins = product?.preferences.pinnedSpaces ?? localPins;
  const [error, setError] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const update = () => {
    const el = scroller.current;
    if (el)
      setEdges({
        left: el.scrollLeft > 2,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      });
  };
  const pinKey = pins.join(',');
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, [spaces.length, pinKey]);
  const ordered = [...spaces].sort((a, b) => {
    const ai = pins.indexOf(a.id),
      bi = pins.indexOf(b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
  async function pin(id: string) {
    if (product) {
      await product.savePreferences((current) => ({
        pinnedSpaces: current.pinnedSpaces.includes(id)
          ? current.pinnedSpaces.filter((p) => p !== id)
          : [...current.pinnedSpaces, id],
      }));
      return;
    }
    setError('');
    if (
      !setPins((current) =>
        current.includes(id)
          ? current.filter((p) => p !== id)
          : [...current, id],
      )
    )
      setError('고정을 변경하지 못했어요. 다시 시도해 주세요.');
  }
  return (
    <section
      className={homeClassNames('folderShelf')}
      data-empty={spaces.length === 0}
    >
      <div
        className={homeClassNames('folderScroller')}
        ref={scroller}
        onScroll={update}
      >
        {ordered.length ? (
          ordered.map((space) => (
            <SpaceFolderCard
              key={space.id}
              space={space}
              pins={pins}
              pin={pin}
            />
          ))
        ) : (
          <div className={homeClassNames('emptyFolder')}>
            <svg viewBox="0 0 500 210" preserveAspectRatio="none" aria-hidden>
              <path d="M20 5H135L160 30H480Q495 30 495 48V190Q495 205 480 205H20Q5 205 5 190V20Q5 5 20 5Z" />
            </svg>
            <h2>
              {noCompany
                ? '아직 소속된 회사가 없어요'
                : canCreate
                  ? '부서를 생성하세요'
                  : '참여 중인 부서가 없어요'}
            </h2>
            {noCompany ? (
              <Link href="/onboarding/company">
                <Plus size={14} />
                회사 만들기
              </Link>
            ) : canCreate ? (
              <Link href="/spaces/new">
                <Plus size={14} />
                부서 만들기
              </Link>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                회사 관리자에게 부서 참여를 요청해 주세요.
              </p>
            )}
          </div>
        )}
      </div>
      <span
        className={homeClassNames('shelfFade left')}
        data-visible={edges.left}
      />
      <span
        className={homeClassNames('shelfFade right')}
        data-visible={edges.right}
      />
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
