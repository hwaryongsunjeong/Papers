'use client';
import type { ZodType } from 'zod';
import { resourceOptions, resourceListOptions } from '../api/resources';
import {
  profileSchema,
  preferencesSchema,
  spaceSettingsSchema,
} from '@/features/account/schemas/settings';
import { memberSchema } from '@/features/auth/schemas/session';
import { notificationSchema } from '@/features/search/schemas/notification';
import { documentSchema } from '@/features/documents/schemas/document';
import { eventSchema } from '@/features/home/schemas/calendar';
import { catalogItemSchema } from '@/features/catalog/schemas/catalog';
import {
  useQueries,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { ApiError, type Account, type Service } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';

import type { Preferences, ProductSpace } from '@/providers/ProductProvider';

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
    schema: ZodType<T>,
    needed = true,
  ) {
    return resourceOptions(
      service,
      url,
      schema,
      key(service, url),
      active && needed,
    );
  }
  function listOptions<T>(
    service: Service,
    url: string,
    schema: ZodType<T>,
    needed = true,
  ) {
    return resourceListOptions(
      service,
      url,
      schema,
      key(service, url),
      active && needed,
    );
  }
  const profile = useQuery(
    options('identity', '/account/profile', profileSchema),
  );
  const preferences = useQuery(
    options('identity', '/account/preferences', preferencesSchema),
  );
  const notifications = useQuery({
    ...listOptions('document', '/notifications?limit=100', notificationSchema),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
  });
  const settings = useQueries({
    queries: granted.map((s) =>
      options('identity', `/spaces/${s.id}/settings`, spaceSettingsSchema),
    ),
  });
  const documents = useQueries({
    queries: granted.map((s) =>
      listOptions(
        'document',
        `/spaces/${s.id}/documents?limit=100`,
        documentSchema,
        s.role !== 'admin' &&
          (home ||
            search ||
            (selected?.id === s.id && /\/(board|docs)(\/|$)/.test(path))),
      ),
    ),
  });
  const events = useQueries({
    queries: granted.map((s) =>
      listOptions(
        'document',
        `/spaces/${s.id}/events?limit=100`,
        eventSchema,
        calendar,
      ),
    ),
  });
  const members = useQuery(
    listOptions(
      'identity',
      `/companies/${selected?.companyId}/members?limit=100&spaceId=${selected?.id}`,
      memberSchema,
      membership && !!selected,
    ),
  );
  const companyMembers = useQuery(
    listOptions(
      'identity',
      `/companies/${selected?.companyId}/members?limit=100`,
      memberSchema,
      companyRoster && !!selected,
    ),
  );
  // Search spans granted spaces without changing the navigation selection.
  const catalogSpaces = search ? granted : selected ? [selected] : [];
  const templates = useQueries({
    queries: catalogSpaces.map((s) =>
      listOptions(
        'document',
        `/spaces/${s.id}/templates?limit=100`,
        catalogItemSchema,
        catalog,
      ),
    ),
  });
  const blocks = useQueries({
    queries: catalogSpaces.map((s) =>
      listOptions(
        'document',
        `/spaces/${s.id}/blocks?limit=100`,
        catalogItemSchema,
        catalog,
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
