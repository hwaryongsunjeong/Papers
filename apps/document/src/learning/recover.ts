import { parseArgs } from 'node:util';
import { z } from 'zod';
import {
  logRecoveryPageSchema,
  referenceReplayPageSchema,
  logRecoveryQuerySchema,
} from '@papers/schemas';
import type { LearningRestorer } from './receiver.js';

export function options(args: string[]) {
  const { values } = parseArgs({
    args: args[0] === '--' ? args.slice(1) : args,
    options: {
      apply: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      scope: { type: 'string' },
      after: { type: 'string' },
      limit: { type: 'string' },
    },
  });
  const scope = z
    .enum(['all', 'reference', 'logs'])
    .parse(values.scope ?? 'all');
  const { after, limit } = logRecoveryQuerySchema.parse({
    after: values.after,
    limit: values.limit,
  });
  if (
    (values.apply && values['dry-run']) ||
    limit > 500 ||
    (after && scope === 'reference')
  )
    throw Error('Invalid recovery options');
  return { scope, limit, after, apply: values.apply === true };
}

export async function recover(
  base: string,
  token: string,
  opts: ReturnType<typeof options>,
  target?: Pick<LearningRestorer, 'reference' | 'log'>,
) {
  const root = new URL(base);
  if (
    !['http:', 'https:'].includes(root.protocol) ||
    root.username ||
    root.password ||
    root.search ||
    root.hash ||
    token.length < 32 ||
    opts.apply !== Boolean(target)
  )
    throw Error('Invalid recovery configuration');
  const stats = {
    mode: opts.apply ? 'apply' : 'dry-run',
    references: 0,
    logs: 0,
    details: 0,
    pages: 0,
  };
  for (const path of ['reference', 'learning-logs'] as const) {
    if (
      (opts.scope === 'reference' && path !== 'reference') ||
      (opts.scope === 'logs' && path === 'reference')
    )
      continue;
    const url = new URL(base.replace(/\/$/, '') + '/internal/v1/' + path);
    url.searchParams.set('limit', String(opts.limit));
    if (path === 'reference') url.searchParams.set('replay', 'true');
    else {
      url.searchParams.set('include_detail', 'true');
      if (opts.after) url.searchParams.set('after', opts.after);
    }
    const seen = new Set<string>();
    for (;;) {
      const response = await fetch(url, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
      });
      if (response.status !== 200) throw Error('LMS_HTTP_' + response.status);
      const raw: unknown = await response.json();
      let cursor: string | null;
      if (path === 'reference') {
        const page = referenceReplayPageSchema.parse(raw);
        cursor = page.next_cursor;
        if (!page.items.length) throw Error('EMPTY_REFERENCE');
        for (const item of page.items) {
          await target?.reference(item);
          stats.references++;
        }
      } else {
        const page = logRecoveryPageSchema.parse(raw);
        cursor = page.next_cursor;
        if (!page.items.length && cursor) throw Error('EMPTY_PAGE');
        for (const item of page.items) {
          const needsDetail =
            item.log.content_type === 'video' ||
            item.log.event_name === 'quiz_submit';
          if (needsDetail !== Boolean(item.detail))
            throw Error('INCOMPLETE_DETAIL');
          await target?.log(item);
          stats.logs++;
          if (item.detail) stats.details++;
        }
      }
      stats.pages++;
      if (!cursor) break;
      if (seen.has(cursor)) throw Error('CURSOR_LOOP');
      seen.add(cursor);
      url.searchParams.set('cursor', cursor);
    }
  }
  return stats;
}
