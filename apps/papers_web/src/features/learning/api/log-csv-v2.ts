import {
  learningLogsQuerySchema,
  learningLogsResponseSchema,
  type LearningLogsQuery,
  type LearningLogRecord,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
import { buildCsv, csvFileName } from '../utils/csv';

export const activityLimit = 10_000;
const csvLimit = 50_000;
const pageSize = 100;

/** Read every cursor page or fail. Partial totals and partial exports are unsafe. */
export async function readLearningRows(
  input: Omit<LearningLogsQuery, 'cursor' | 'limit'>,
  signal?: AbortSignal,
  limit: typeof csvLimit | typeof activityLimit = csvLimit,
) {
  const rows = new Map<string, LearningLogRecord>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  let pages = 0;
  do {
    const query = learningLogsQuerySchema.parse({
      ...input,
      cursor,
      limit: pageSize,
    });
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) params.set(key, String(value));
    const page = await documentRequest(
      'dashboards/learning/logs?' + params,
      learningLogsResponseSchema,
      { signal },
    );
    for (const row of page.items) rows.set(row.log_id, row);
    cursor = page.next_cursor ?? undefined;
    pages++;
    if (rows.size > limit || (pages * pageSize >= limit && cursor)) {
      if (limit === activityLimit)
        throw new RangeError('로그가 많아요. 기간이나 학습자를 좁혀 주세요.');
      throw new Error(
        '로그가 50,000건을 넘어요. 기간이나 학습자를 좁혀 다시 저장해 주세요.',
      );
    }
    if (cursor && cursors.has(cursor))
      throw new Error('로그 목록이 갱신됐어요. 다시 시도해 주세요.');
    if (cursor) cursors.add(cursor);
  } while (cursor);
  return [...rows.values()];
}

export async function readLearningCsv(
  input: Omit<LearningLogsQuery, 'cursor' | 'limit'>,
  signal?: AbortSignal,
) {
  const rows = await readLearningRows(input, signal);
  return { csv: buildCsv(rows), count: rows.length };
}

export async function downloadLiveLearningCsv(
  input: Omit<LearningLogsQuery, 'cursor' | 'limit'>,
  signal: AbortSignal,
  filters?: { track: string; device: string },
) {
  const rows = await readLearningRows(
    { ...input, track_id: filters?.track || input.track_id },
    signal,
  );
  const selected = filters?.device
    ? rows.filter((r) => r.device_os === filters.device)
    : rows;
  const result = { csv: buildCsv(selected), count: selected.length };
  signal.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([result.csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFileName(new Date());
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return result.count;
}
