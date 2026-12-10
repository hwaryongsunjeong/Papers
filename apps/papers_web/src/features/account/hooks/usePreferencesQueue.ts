'use client';
import { useRef, useState } from 'react';
import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import type { z } from 'zod';
import type { Account } from '@/lib/api/client';
import { sessionKey } from '@/lib/api/query-client';
import {
  readPreferences,
  savePreferences as writePreferences,
} from '../api/settings';
import type { preferencesSchema } from '../schemas/settings';

type Preferences = z.infer<typeof preferencesSchema>;
type Change = (current: Preferences) => Partial<Preferences>;
type Save = { userId: string; queryKey: QueryKey; change: Change };

/** Serialize the entire read/versioned write, not just the PATCH. */
export function usePreferencesQueue(
  account: Account | undefined,
  queryKey: QueryKey,
  enabled: boolean,
) {
  const client = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [failure, setFailure] = useState<{
    userId: string;
    message: string;
  } | null>(null);
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async ({ userId, queryKey, change }: Save) => {
      const requireAccount = () => {
        const current = client.getQueryData<Account>(sessionKey);
        if (!current?.user || current.user.id !== userId)
          throw new Error('계정이 변경됐어요. 다시 로그인해 주세요.');
        return current;
      };
      requireAccount();
      const current = await readPreferences();
      const owner = requireAccount();
      const allowed = new Set(owner.spaces?.map((space) => space.id));
      const patch = change({
        ...current,
        pinnedSpaces: current.pinnedSpaces.filter((id) => allowed.has(id)),
        favorites: current.favorites.filter((entry) =>
          allowed.has(entry.spaceId),
        ),
        recent: current.recent.filter((entry) => allowed.has(entry.spaceId)),
      });
      const saved = await writePreferences(
        { ...patch, version: current.version },
        owner.csrfToken,
      );
      // A settled response from an old session must not recreate its private cache.
      requireAccount();
      client.setQueryData(queryKey, saved);
    },
  });

  function savePreferences(change: Change): Promise<boolean> {
    const userId = account?.user?.id;
    if (!enabled || !userId) return Promise.resolve(false);
    // Bind the principal and cache key at enqueue time; never retarget queued work.
    const input: Save = { userId, queryKey, change };
    const save = async () => {
      setFailure((current) => (current?.userId === userId ? null : current));
      try {
        await mutation.mutateAsync(input);
        return true;
      } catch (error) {
        if (client.getQueryData<Account>(sessionKey)?.user?.id === userId)
          setFailure({
            userId,
            message:
              error instanceof Error
                ? error.message
                : '설정을 저장하지 못했어요.',
          });
        return false;
      } finally {
        mutation.reset();
      }
    };
    // Failure must not block the next independently requested change.
    const pending = queue.current.then(save, save);
    queue.current = pending;
    return pending;
  }
  return {
    savePreferences,
    error:
      enabled && failure?.userId === account?.user?.id
        ? (failure?.message ?? '')
        : '',
  };
}
