'use client';
import { spaceTextColor } from '@/features/spaces/model/spaceAppearance';
import { UserAvatar } from '@/components/common/UserAvatar';
import {
  House,
  CalendarDays,
  Columns3,
  File,
  Users,
  Search,
  ClipboardList,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  Menu as MenuIcon,
  type LucideIcon,
} from 'lucide-react';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { api } from '@/lib/api/client';
import { useSession } from '@/features/auth/api/session';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';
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
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useStored } from '@/features/workspace/model/useStored';
import {
  ShellTools,
  ShellTooltip,
} from '@/features/home/components/ShellTools';
import { Badge, Shell, Side, Main } from '@/features/home/components/styles';
import { IdentitySwitcher } from '@/features/department/components/IdentitySwitcher';
import {
  navItems,
  roleName,
  type NavIcon,
} from '@/features/department/model/identity';
import { usePreviewIdentity } from '@/features/department/model/usePreviewIdentity';
import { AccessToast } from '@/features/department/components/AccessToast';

const compactQuery = '(max-width: 1440px)';
function subscribeCompact(change: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}
function Mark() {
  return <Image {...logoMark} alt="" />;
}
const navIcons: Record<NavIcon, LucideIcon> = {
  home: House,
  calendar: CalendarDays,
  board: Columns3,
  learning: ClipboardList,
  lab: FlaskConical,
  documents: File,
  users: Users,
  search: Search,
};
// DEFAULT: 프리뷰 프로필은 역할 이름과 예시 이메일을 쓴다 (실명·실제 도메인을 쓰지 않는다).
const previewEmail = { CEO: 'ceo', LEAD: 'lead', STAFF: 'staff' } as const;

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
  if (!product)
    return (
      <AppFrame spaces={[]} base="/">
        {children}
      </AppFrame>
    );
  return (
    <AppFrame
      spaces={product.spaces}
      base={product.space ? `/spaces/${product.space.id}` : '/'}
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
  base: previewBase,
  sample: previewSample = false,
}: {
  children: ReactNode;
  /** 이전 스페이스 기반 셸과의 호환용. 메뉴에는 쓰지 않는다. */
  spaces?: readonly { name: string; color: string; id?: string }[];
  base: string;
  sample?: boolean;
  /** 현재 경로로 판단하므로 쓰지 않는다. 기존 호출부 호환용. */
  home?: boolean;
  role?: '임원' | '팀장' | '직원';
}) {
  const product = useProduct();
  const session = useSession(false);
  const router = useRouter();
  const [logoutError, setLogoutError] = useState('');
  const path = usePathname();
  const { identity } = usePreviewIdentity();
  const items = navItems(identity);
  const home = path === '/' || path === '/preview/home';
  const sample = product ? false : previewSample;
  const base = product
    ? product.space
      ? `/spaces/${product.space.id}`
      : '/spaces/new'
    : previewBase;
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
  const profile = product?.account.user ?? {
    name: roleName[identity.role],
    email: `${previewEmail[identity.role]}@example.com`,
  };
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [path]);
  const isActive = (href: string) =>
    href === '/' ? home : path === href || path.startsWith(href + '/');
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
            <Link className="shellLogo" href="/" aria-label="Papers 홈">
              <Mark />
              <strong className="wide">Papers</strong>
            </Link>
          </header>
          <IdentitySwitcher
            compact={compact}
            open={opened === 'identity'}
            onOpenChange={(open) => setOpened(open ? 'identity' : '')}
          />
          <div className="sidebarSeparator" role="separator" />
          <nav aria-label="주 메뉴">
            {items.map((item) => {
              const Icon = navIcons[item.icon];
              const active = isActive(item.href);
              return (
                <ShellTooltip
                  key={item.id}
                  label={item.label}
                  disabled={!compact}
                  side="right"
                >
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    className={active ? 'navitem active' : 'navitem'}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={18} />
                    <span className="wide">{item.label}</span>
                  </Link>
                </ShellTooltip>
              );
            })}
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
                  name={profile.name}
                  photo={product?.profile.avatar || undefined}
                  size="profile"
                  online
                />
                <span className="wide">
                  <b>{profile.name}</b>
                  <small>{profile.email}</small>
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
                <nav aria-label="페이지 이동">
                  {[
                    ...items,
                    {
                      id: 'notifications',
                      label: '알림',
                      href: '/notifications',
                    },
                    { id: 'me', label: '내 정보', href: '/me' },
                  ].map((item) => (
                    <Link
                      key={item.id}
                      className="rounded-lg px-3 py-2.5 text-sm text-foreground no-underline hover:bg-muted focus-visible:outline-primary"
                      href={item.href}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </DialogContent>
          </Dialog>
          {logoutError && <p role="alert">{logoutError}</p>}
          {children}
          <AccessToast />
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
