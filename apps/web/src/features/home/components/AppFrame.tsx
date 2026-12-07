'use client';
import { canManageCompany } from '@/features/company/model/permissions';

import { CompanyNavigation } from '@/features/company/components/CompanyNavigation';
import { spaceTextColor } from '@/features/spaces/model/spaceAppearance';
import { UserAvatar } from '@/components/common/UserAvatar';
import {
  House,
  CalendarDays,
  Columns3,
  File,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Check,
  Menu as MenuIcon,
  Layers,
} from 'lucide-react';
import {
  useProduct,
  roleLabel,
} from '@/features/workspace/model/ProductProvider';
import { api } from '@/lib/api/client';
import { useSession } from '@/features/auth/api/session';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Menu } from '@/features/workspace/components/Menu';
import { subscribe, useStored } from '@/features/workspace/model/useStored';
import {
  colors,
  readSpaces,
  selectSpace,
  type Color,
  type Space,
} from '@/features/spaces/model/spacePreview';
import { sampleIds, sampleSpaces } from '@/features/home/model/sample';
import {
  ShellTools,
  ShellTooltip,
} from '@/features/home/components/ShellTools';
import { Badge, Shell, Side, Main } from '@/features/home/components/styles';

const compactQuery = '(max-width: 1440px)';
function subscribeCompact(change: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}
function Mark() {
  return <Image src="/images/bird-emblem.webp" width={32} height={24} alt="" />;
}
export function Initial({
  name,
  color,
  small = false,
  abbreviation,
  avatar,
}: {
  name: string;
  color: string;
  small?: boolean;
  abbreviation?: string;
  avatar?: string;
}) {
  return (
    <Badge
      aria-hidden
      style={{
        background: color,
        color: spaceTextColor(color),
        ...(small
          ? { width: 26, height: 26, borderRadius: 8, fontSize: 10 }
          : {}),
      }}
    >
      {avatar ? (
        <Image
          unoptimized
          width={320}
          height={320}
          src={avatar}
          alt=""
          className="size-full rounded-[inherit] object-cover"
        />
      ) : (
        abbreviation?.trim() || Array.from(name).slice(0, 2).join('')
      )}
    </Badge>
  );
}

const FrameContext = createContext(false);
export function AppFrame(props: ComponentProps<typeof AppFrameShell>) {
  const mounted = useContext(FrameContext);
  if (mounted) return <>{props.children}</>;
  return (
    <FrameContext.Provider value={true}>
      <AppFrameShell {...props} />
    </FrameContext.Provider>
  );
}
/** The real workspace shell stays mounted across route changes. Preview pages
 * retain their own sample-specific shell without nesting another sidebar. */
export function ProductFrame({ children }: { children: ReactNode }) {
  const product = useProduct();
  const path = usePathname();
  if (!product) return children;
  return (
    <AppFrame
      spaces={product.spaces}
      base={product.space ? `/spaces/${product.space.id}` : '/'}
      home={path === '/'}
    >
      {product.loading ? (
        <div className="workspacePageLoading" role="status">
          <span />
          페이지 내용을 불러오고 있어요.
        </div>
      ) : (
        children
      )}
    </AppFrame>
  );
}
function AppFrameShell({
  children,
  spaces: previewSpaces,
  base: previewBase,
  sample: previewSample = false,
  home = false,
  role: previewRole = '임원',
}: {
  children: ReactNode;
  spaces: readonly { name: string; color: string; id?: string }[];
  base: string;
  sample?: boolean;
  home?: boolean;
  role?: '임원' | '팀장' | '직원';
}) {
  const product = useProduct();
  const session = useSession(false);
  const router = useRouter();
  const [logoutError, setLogoutError] = useState('');
  const path = usePathname();
  const sample = product ? false : previewSample;
  const spaces = product?.spaces ?? previewSpaces;
  const base = product
    ? product.space
      ? `/spaces/${product.space.id}`
      : '/spaces/new'
    : previewBase;
  const canManage =
    !product || product.account.companies?.some(canManageCompany);
  const role = product
    ? product.space?.role === 'member'
      ? '직원'
      : product.space?.role === 'leader'
        ? '팀장'
        : '임원'
    : previewRole;
  const searchLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (path === '/search') return;
    const openSearch = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.key !== '/' ||
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector('[role="dialog"][data-state="open"]') ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest(
              'input, textarea, select, [contenteditable="true"]',
            )))
      )
        return;
      event.preventDefault();
      // Use the same link event as ordinary navigation so editor draft guards run.
      searchLink.current?.click();
    };
    document.addEventListener('keydown', openSearch);
    return () => document.removeEventListener('keydown', openSearch);
  }, [path]);
  const narrow = useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  );
  const [preferredCompact, setPreferredCompact] = useStored<boolean | null>(
    'sidebar-compact',
    null,
  );
  const compact =
    (product ? product.preferences.compact : preferredCompact) ?? narrow;
  const [opened, setOpened] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [previewProfile] = useStored('profile', {
    name: '이승열',
    email: 'seungyeol@raongames.io',
  });
  const profile = product?.account.user ?? previewProfile;
  const [groupToggles, setGroupToggles] = useState<Record<string, boolean>>({});
  const [menuPath, setMenuPath] = useState(path);
  if (menuPath !== path) {
    setMenuPath(path);
    setGroupToggles({});
  }
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [path]);
  const homeUrl = sample ? '/preview/home' : '/';
  const localSpaceRaw = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(readSpaces()),
    () => '[]',
  );
  const localSpaces = JSON.parse(localSpaceRaw) as Space[];
  const localSpace =
    localSpaces.find((space) => space.id === base.split('/')[2]) ??
    localSpaces[0] ??
    null;
  const availableSpaces = product
    ? product.spaces
    : sample
      ? home
        ? spaces
        : sampleSpaces
      : localSpaces.length
        ? localSpaces.map((space) => ({ ...space, color: colors[space.color] }))
        : spaces;
  const spaceLinks = availableSpaces.map((space, i) => {
    const id = product
      ? product.spaces[i].id
      : sample
        ? 'id' in space && typeof space.id === 'string'
          ? space.id
          : sampleIds[i]
        : localSpaces[i]?.id || 'local';
    return { id, name: space.name, href: '/spaces/' + id + '/board' };
  });
  const selectedIndex = product
    ? product.spaces.findIndex((s) => s.id === product.space?.id)
    : sample
      ? Math.max(0, sampleIds.indexOf(base.split('/')[2]))
      : Math.max(
          0,
          localSpaces.findIndex((space) => space.id === base.split('/')[2]),
        );
  const currentSpace = availableSpaces[selectedIndex];
  const activeSpaceId = decodeURIComponent(base.split('/')[2] || 'demo');
  const [savedAppearance] = useStored<{
    color?: Color;
    abbreviation?: string;
    photo?: string;
  }>(activeSpaceId + '/settings', {});
  const [appearancePreview, setAppearancePreview] = useState<{
    spaceId: string;
    color: Color;
    abbreviation: string;
    photo?: string;
  } | null>(null);
  useEffect(() => {
    const preview = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail === null) setAppearancePreview(null);
      else if (
        detail &&
        typeof detail.spaceId === 'string' &&
        Object.hasOwn(colors, detail.color) &&
        typeof detail.abbreviation === 'string'
      )
        setAppearancePreview(detail);
    };
    window.addEventListener('pb-space-appearance-preview', preview);
    return () =>
      window.removeEventListener('pb-space-appearance-preview', preview);
  }, []);
  const appearance =
    appearancePreview?.spaceId === activeSpaceId
      ? appearancePreview
      : savedAppearance;
  const shownSpace = product
    ? product.space
    : currentSpace
      ? {
          ...currentSpace,
          color:
            appearance.color && Object.hasOwn(colors, appearance.color)
              ? colors[appearance.color]
              : currentSpace.color,
          abbreviation: appearance.abbreviation,
          avatar:
            appearance.photo ?? (!sample ? localSpace?.avatar : undefined),
        }
      : null;
  const hasSpace = !!shownSpace;
  const sections: Record<string, string> = {
    템플릿: 'templates',
    블록: 'blocks',
    '전달받은 보고서': 'reports',
    '구성원 보기': 'members',
    관리: 'settings',
    초대: 'members?invite=1',
  };
  function groupActive(label: string) {
    return label === '문서'
      ? ['templates', 'blocks', 'reports', 'docs'].some((part) =>
          path.startsWith(base + '/' + part),
        )
      : path.startsWith(base + '/members') || path === base + '/settings';
  }
  return (
    <>
      <Link
        ref={searchLink}
        href="/search"
        className="hidden"
        tabIndex={-1}
        aria-hidden
      >
        통합 검색
      </Link>
      <Shell data-compact={compact}>
        <Side aria-label="사이드바">
          <button
            type="button"
            className="collapseButton"
            aria-label={compact ? '사이드바 펼치기' : '사이드바 접기'}
            aria-expanded={!compact}
            onClick={() => {
              setOpened('');
              if (product)
                void product.savePreferences(() => ({ compact: !compact }));
              else setPreferredCompact(!compact);
            }}
          >
            {compact ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <header>
            <Link className="shellLogo" href={homeUrl} aria-label="Papers 홈">
              <Mark />
              <strong className="wide">Papers</strong>
            </Link>
          </header>
          <DropdownMenu
            open={opened === 'space'}
            onOpenChange={(open) => setOpened(open ? 'space' : '')}
          >
            <DropdownMenuTrigger asChild>
              <button
                className="workspace"
                type="button"
                aria-label="스페이스 선택"
              >
                {shownSpace ? (
                  <>
                    <Initial {...shownSpace} />
                    <span className="wide">
                      <b>{shownSpace.name}</b>
                      <small>스페이스{sample ? ' · 라온게임즈' : ''}</small>
                    </span>
                  </>
                ) : (
                  <>
                    <Layers size={18} />
                    <span className="wide">
                      {availableSpaces.length
                        ? '스페이스 선택'
                        : '스페이스 추가하기'}
                    </span>
                  </>
                )}
                <ChevronsUpDown className="wide workspaceChevron" size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="pb-shell-menu spaceMenu"
              side={compact ? 'right' : 'bottom'}
              align="start"
              sideOffset={16}
            >
              {availableSpaces.map((space, i) => (
                <DropdownMenuItem key={space.name} asChild>
                  <Link
                    href={spaceLinks[i].href}
                    onClick={() => {
                      if (!sample && !product)
                        selectSpace(localSpaces[i]?.id || 'local');
                    }}
                    data-selected={selectedIndex === i}
                  >
                    <Initial
                      {...(selectedIndex === i && shownSpace
                        ? shownSpace
                        : space)}
                      small
                    />
                    <span>
                      <b>{space.name}</b>
                      <small>
                        {product
                          ? roleLabel[product.spaces[i].role]
                          : sample
                            ? (sampleSpaces[i]?.role ?? '임원')
                            : '임원'}
                      </small>
                    </span>
                    {selectedIndex === i && <Check size={16} />}
                  </Link>
                </DropdownMenuItem>
              ))}
              {(canManage || !availableSpaces.length) && (
                <DropdownMenuItem asChild className="addSpaceItem">
                  <Link href="/spaces/new">+ 스페이스 추가하기</Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="sidebarSeparator" role="separator" />
          <nav aria-label="홈 메뉴">
            <ShellTooltip label="홈" disabled={!compact} side="right">
              <Link
                href={homeUrl}
                aria-label="홈"
                className={home ? 'navitem active' : 'navitem'}
                aria-current={home ? 'page' : undefined}
              >
                <House size={18} />
                <span className="wide">홈</span>
              </Link>
            </ShellTooltip>
            <ShellTooltip label="캘린더" disabled={!compact} side="right">
              <Link
                href={sample ? '/calendar?preview=1' : '/calendar'}
                aria-label="캘린더"
                className="navitem"
                aria-current={path === '/calendar' ? 'page' : undefined}
              >
                <CalendarDays size={18} />
                <span className="wide">캘린더</span>
              </Link>
            </ShellTooltip>
            <CompanyNavigation />
            {hasSpace && (
              <ShellTooltip label="보드" disabled={!compact} side="right">
                <Link
                  href={base + '/board'}
                  aria-label="보드"
                  aria-current={
                    path === base + '/board' ||
                    (path.startsWith(base + '/docs/') &&
                      !path.endsWith('/edit'))
                      ? 'page'
                      : undefined
                  }
                  className="navitem"
                >
                  <Columns3 size={18} />
                  <span className="wide">보드</span>
                </Link>
              </ShellTooltip>
            )}
            {hasSpace &&
              [
                ['문서', '템플릿', '블록', '전달받은 보고서'],
                ['멤버', '구성원 보기'],
              ].map(([label, ...items]) => {
                const Icon = label === '문서' ? File : Users;
                const active = groupActive(label);
                const expanded = groupToggles[label] ?? active;
                const links = items
                  .filter(
                    (item) =>
                      role === '임원' || !['관리', '초대'].includes(item),
                  )
                  .map((item) => (
                    <Link
                      key={item}
                      aria-current={
                        path === base + '/' + sections[item] ||
                        (item === '전달받은 보고서' &&
                          path.startsWith(base + '/reports/'))
                          ? 'page'
                          : undefined
                      }
                      href={base + '/' + sections[item]}
                    >
                      {item}
                      {(item === '관리' || item === '초대') && (
                        <span className="adminTag">관리자</span>
                      )}
                    </Link>
                  ));
                return compact ? (
                  <DropdownMenu
                    key={label}
                    modal={false}
                    open={opened === label}
                    onOpenChange={(open) => setOpened(open ? label : '')}
                  >
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={'navitem' + (active ? ' active' : '')}
                        aria-label={label}
                      >
                        <Icon size={18} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="right"
                      align="start"
                      sideOffset={12}
                      className="pb-shell-menu sidebarFlyout min-w-[220px] rounded-2xl p-3 border-[#30333d] bg-[#181b23] text-[#c7c8ce] [&_[data-slot=dropdown-menu-item]:focus]:bg-[#2c2f39] [&_[data-slot=dropdown-menu-item]:focus]:text-white"
                    >
                      <DropdownMenuLabel>{label}</DropdownMenuLabel>
                      {links.map((link) => (
                        <DropdownMenuItem key={link.key} asChild>
                          {link}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <div className="sidebarGroup" key={label}>
                    <button
                      type="button"
                      className="navitem"
                      aria-expanded={!!expanded}
                      aria-controls={'sidebar-' + label}
                      onClick={() => {
                        setGroupToggles((current) => ({
                          ...current,
                          [label]: !expanded,
                        }));
                      }}
                    >
                      <Icon size={18} />
                      <span>{label}</span>
                      <ChevronUp
                        className="disclosure"
                        size={14}
                        data-open={expanded}
                      />
                    </button>
                    <div
                      id={'sidebar-' + label}
                      className="sidebarSubmenu"
                      data-open={expanded}
                      inert={!expanded}
                    >
                      <div>{links}</div>
                    </div>
                  </div>
                );
              })}
            {hasSpace &&
              (canManageCompany(product?.space) || role !== '직원') && (
                <ShellTooltip label="설정" disabled={!compact} side="right">
                  <Link
                    href={base + '/settings'}
                    aria-label="설정"
                    aria-current={
                      path === base + '/settings' ? 'page' : undefined
                    }
                    className="navitem"
                  >
                    <Settings size={18} />
                    <span className="wide">설정</span>
                  </Link>
                </ShellTooltip>
              )}
          </nav>
          <DropdownMenu
            modal={false}
            open={opened === 'profile'}
            onOpenChange={(open) => setOpened(open ? 'profile' : '')}
          >
            <DropdownMenuTrigger asChild>
              <button
                className="profile"
                type="button"
                aria-label="내 계정 메뉴"
              >
                <UserAvatar
                  name={
                    product
                      ? profile.name
                      : role === '직원'
                        ? '안지호'
                        : profile.name || '이승열'
                  }
                  photo={product?.profile.avatar || undefined}
                  size="profile"
                  online
                />
                <span className="wide">
                  <b>
                    {product
                      ? profile.name
                      : role === '직원'
                        ? '안지호'
                        : profile.name || '이승열'}
                  </b>
                  <small>
                    {product
                      ? profile.email
                      : role === '직원'
                        ? 'jiho@raongames.io'
                        : profile.email || 'seungyeol@raongames.io'}
                  </small>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="pb-shell-menu profileMenu min-w-[220px] rounded-xl border-[#454149] bg-[#2b282f] p-1.5 text-[#f4f1f4]"
              side="top"
              align="start"
              sideOffset={12}
            >
              {[
                ['프로필', '/me'],
                ['계정 설정', '/me'],
                ['계정 전환', '/login'],
              ].map(([label, href]) => (
                <DropdownMenuItem
                  key={label}
                  asChild
                  className="focus:bg-[#423a45] focus:text-white"
                >
                  <Link href={href}>{label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                asChild
                className="text-red-300 data-[variant=destructive]:text-red-300 focus:bg-[#423a45]"
              >
                <Link
                  href="/"
                  onClick={async (event) => {
                    if (!product) return;
                    event.preventDefault();
                    setLogoutError('');
                    try {
                      await api('identity', '/auth/logout', {
                        method: 'POST',
                        csrf: product.account.csrfToken,
                      });
                      await session.refresh();
                      router.push('/');
                    } catch (error) {
                      setLogoutError(
                        error instanceof Error
                          ? error.message
                          : '로그아웃하지 못했어요.',
                      );
                    }
                  }}
                >
                  로그아웃
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Side>
        <Main ref={main} data-workspace={!home}>
          <Dialog open={mobileMenu} onOpenChange={setMobileMenu}>
            <DialogTrigger asChild>
              <button className="menuToggle">
                <MenuIcon size={17} /> 메뉴
              </button>
            </DialogTrigger>
            <DialogContent
              aria-describedby={undefined}
              onPointerDownOutside={(event) => event.preventDefault()}
              className="max-h-[85dvh] overflow-y-auto rounded-2xl p-6 [&_nav]:grid [&_nav]:gap-2 [&_nav_a]:p-2"
            >
              <DialogTitle>전체 메뉴</DialogTitle>
              <div
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('a'))
                    setMobileMenu(false);
                }}
              >
                <Menu
                  space={base.split('/').pop()}
                  hasSpace={hasSpace}
                  spaces={spaceLinks}
                  canAddSpace={!!canManage || !availableSpaces.length}
                  onSpaceSelect={(id) => {
                    if (!sample && !product) selectSpace(id);
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>
          {logoutError && <p role="alert">{logoutError}</p>}
          {children}
        </Main>
        <ShellTools
          base={base}
          sample={sample}
          scrollToTop={() =>
            main.current?.scrollTo({
              top: 0,
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'auto'
                : 'smooth',
            })
          }
        />
      </Shell>
    </>
  );
}
