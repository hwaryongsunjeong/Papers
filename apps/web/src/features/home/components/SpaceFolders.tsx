import { canManageCompany } from '@/features/company/model/permissions';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import Link from 'next/link';
import { lightFolderColor } from '@/features/spaces/model/spaceAppearance';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Pin, Plus } from 'lucide-react';
import { useStored } from '@/features/workspace/model/useStored';
import type { HomeSpace } from '@/features/home/model/useHomeSpaces';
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
    <section className="folderShelf" data-empty={spaces.length === 0}>
      <div className="folderScroller" ref={scroller} onScroll={update}>
        {ordered.length ? (
          ordered.map((space) => (
            <article
              key={space.id}
              className="spaceFolder"
              style={
                {
                  '--folder-color': lightFolderColor(space.color),
                } as CSSProperties
              }
            >
              <Link
                className="folderOpen"
                href={'/spaces/' + space.id + '/board'}
                aria-label={space.name + ' 보드 열기'}
              >
                <span className="folderBack" />
                {Array.from(
                  { length: Math.min(3, space.docs.length) },
                  (_, i) => (
                    <span className={'folderPaper paper' + i} key={i}>
                      <i />
                      <i />
                      <i />
                    </span>
                  ),
                )}
                <span className="folderFront">
                  <b>{space.name}</b>
                  <small>{space.docs.length}개 문서</small>
                </span>
              </Link>
              <button
                className={
                  'folderPin ' + (pins.includes(space.id) ? 'pinned' : '')
                }
                aria-label={
                  space.name +
                  ' ' +
                  (pins.includes(space.id) ? '고정 해제' : '고정')
                }
                aria-pressed={pins.includes(space.id)}
                onClick={() => pin(space.id)}
              >
                <Pin
                  size={16}
                  fill={pins.includes(space.id) ? 'currentColor' : 'none'}
                />
              </button>
            </article>
          ))
        ) : (
          <div className="emptyFolder">
            <svg viewBox="0 0 500 210" preserveAspectRatio="none" aria-hidden>
              <path d="M20 5H135L160 30H480Q495 30 495 48V190Q495 205 480 205H20Q5 205 5 190V20Q5 5 20 5Z" />
            </svg>
            <h2>
              {noCompany
                ? '아직 소속된 회사가 없어요'
                : canCreate
                  ? '스페이스를 생성하세요'
                  : '참여 중인 스페이스가 없어요'}
            </h2>
            {noCompany ? (
              <Link href="/onboarding/company">
                <Plus size={14} />
                회사 만들기
              </Link>
            ) : canCreate ? (
              <Link href="/spaces/new">
                <Plus size={14} />
                스페이스 만들기
              </Link>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                회사 관리자에게 스페이스 참여를 요청해 주세요.
              </p>
            )}
          </div>
        )}
      </div>
      <span className="shelfFade left" data-visible={edges.left} />
      <span className="shelfFade right" data-visible={edges.right} />
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
