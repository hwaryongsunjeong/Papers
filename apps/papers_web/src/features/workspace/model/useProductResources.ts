'use client';
import {
  useQueries,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  api,
  ApiError,
  type Account,
  type CatalogItem,
  type Member,
  type ServerDocument,
  type Service,
} from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { readAllPages } from '@/lib/api/pagination';
import type {
  Profile,
  SpaceSettings,
} from '@/features/account/model/settingsModel';
import type {
  Preferences,
  ProductSpace,
  ServerEvent,
  ServerNotification,
} from './ProductProvider';

// Retain last successful data only on transport/server failures, never after
// access revocation. A denied secondary resource must not unmount the editor.
function visible<T>(query: UseQueryResult<T>): T | undefined {
  return query.error instanceof ApiError &&
    [401, 403, 404].includes(query.error.status)
    ? undefined
    : query.data;
}
const emptyPreferences: Preferences = {
  version: 0,
  pinnedSpaces: [],
  favorites: [],
  recent: [],
  compact: null,
};

export function useProductResources(
  account: Account | undefined,
  path: string,
  enabled: boolean,
) {
  const uid = account?.user?.id ?? 'anonymous';
  const granted = account?.spaces ?? [];
  // Permissions form part of every private key. Never carry data between users
  // or use keepPreviousData across different permission scopes/spaces.
  const scope = granted
    .map((s) => s.id + ':' + s.role)
    .sort()
    .join(',');
  const key = (service: Service, url: string) => [
    ...apiKey(uid, service, '/product' + url),
    scope,
  ];
  const requested = path.startsWith('/spaces/')
    ? path.split('/')[2]
    : undefined;
  // Global pages do not implicitly select the first accessible space.
  const selected = granted.find((s) => s.id === requested);
  const home = path === '/';
  const search = path.includes('/search');
  const calendar = home || path === '/calendar';
  const catalog = /\/(templates|blocks|docs)(\/|$)/.test(path) || search;
  const membership = /\/(members|board|docs)(\/|$)/.test(path);
  const companyRoster = path.includes('/members');
  const active = enabled && !!account?.user;
  function options<T>(
    service: Service,
    url: string,
    needed = true,
    list = false,
  ) {
    return {
      queryKey: key(service, url),
      enabled: active && needed,
      staleTime: 30000,
      queryFn: async ({ signal }: { signal: AbortSignal }): Promise<T> =>
        list
          ? ((await readAllPages(url, (page) => api(service, page, { signal })))
              .items as T)
          : api<T>(service, url, { signal }),
    };
  }
  const profile = useQuery(options<Profile>('identity', '/account/profile'));
  const preferences = useQuery(
    options<Preferences>('identity', '/account/preferences'),
  );
  const notifications = useQuery({
    ...options<ServerNotification[]>(
      'document',
      '/notifications?limit=100',
      true,
      true,
    ),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
  });
  const settings = useQueries({
    queries: granted.map((s) =>
      options<SpaceSettings>('identity', `/spaces/${s.id}/settings`),
    ),
  });
  const documents = useQueries({
    queries: granted.map((s) =>
      options<ServerDocument[]>(
        'document',
        `/spaces/${s.id}/documents?limit=100`,
        s.role !== 'admin' &&
          (home ||
            search ||
            (selected?.id === s.id && /\/(board|docs)(\/|$)/.test(path))),
        true,
      ),
    ),
  });
  const events = useQueries({
    queries: granted.map((s) =>
      options<ServerEvent[]>(
        'document',
        `/spaces/${s.id}/events?limit=100`,
        calendar,
        true,
      ),
    ),
  });
  const members = useQuery(
    options<Member[]>(
      'identity',
      `/companies/${selected?.companyId}/members?limit=100&spaceId=${selected?.id}`,
      membership && !!selected,
      true,
    ),
  );
  const companyMembers = useQuery(
    options<Member[]>(
      'identity',
      `/companies/${selected?.companyId}/members?limit=100`,
      companyRoster && !!selected,
      true,
    ),
  );
  // Search spans granted spaces without changing the navigation selection.
  const catalogSpaces = search ? granted : selected ? [selected] : [];
  const templates = useQueries({
    queries: catalogSpaces.map((s) =>
      options<CatalogItem[]>(
        'document',
        `/spaces/${s.id}/templates?limit=100`,
        catalog,
        true,
      ),
    ),
  });
  const blocks = useQueries({
    queries: catalogSpaces.map((s) =>
      options<CatalogItem[]>(
        'document',
        `/spaces/${s.id}/blocks?limit=100`,
        catalog,
        true,
      ),
    ),
  });
  const spaces: ProductSpace[] = granted.map((s, index) => {
    const setting = visible(settings[index]);
    return {
      ...s,
      ...(setting
        ? { name: setting.name, color: setting.color, avatar: setting.avatar }
        : {}),
      docs: visible(documents[index]) ?? [],
    };
  });
  const space = spaces.find((s) => s.id === selected?.id);
  const all = [
    profile,
    preferences,
    notifications,
    members,
    companyMembers,
    ...templates,
    ...blocks,
    ...settings,
    ...documents,
    ...events,
  ];
  // Only initial resources needed by the current page gate rendering. Background
  // errors are local and preserve the mounted editor and its unsaved input.
  const required = [
    ...(home || search || path.endsWith('/board')
      ? documents.filter((q) => q.fetchStatus !== 'idle' || q.isFetched)
      : []),
    ...(catalog ? [...templates, ...blocks] : []),
    ...(companyRoster && selected ? [companyMembers] : []),
  ];
  const loading = required.some(
    (q) => !q.isFetched && q.isPending && q.fetchStatus === 'fetching',
  );
  const allowed = new Set(granted.map((s) => s.id));
  const stored = visible(preferences) ?? emptyPreferences;
  return {
    data: {
      profile: visible(profile) ?? {
        id: uid,
        name: account?.user?.name ?? '',
        avatar: '',
        job: '',
        bio: '',
        focus: '',
        hours: '',
        timezone: '',
        notifications: {
          documentStatus: true,
          comments: true,
          reportArrival: true,
        },
      },
      spaces,
      space,
      companyMembers: visible(companyMembers) ?? [],
      members: visible(members) ?? [],
      templates: templates.flatMap((q, i) =>
        (visible(q) ?? []).map((item) => ({
          ...item,
          spaceId: catalogSpaces[i].id,
        })),
      ),
      blocks: blocks.flatMap((q, i) =>
        (visible(q) ?? []).map((item) => ({
          ...item,
          spaceId: catalogSpaces[i].id,
        })),
      ),
      preferences: {
        ...stored,
        pinnedSpaces: stored.pinnedSpaces.filter((id) => allowed.has(id)),
        favorites: stored.favorites.filter((e) => allowed.has(e.spaceId)),
        recent: stored.recent.filter((e) => allowed.has(e.spaceId)),
      },
      notifications: visible(notifications) ?? [],
      events: events.flatMap((q) => visible(q) ?? []),
    },
    preferenceKey: key('identity', '/account/preferences'),
    error: all.find((q) => q.error)?.error,
    loading,
    missingSpace: !!requested && !selected,
  };
}
