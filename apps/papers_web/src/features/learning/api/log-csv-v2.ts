import {
  learningLogsQuerySchema,
  learningLogsResponseSchema,
  type LearningLogsQuery,
  type LearningLogRecord,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
import { buildCsv, csvFileName } from '../utils/csv';

/** Read every cursor page; never download a truncated CSV on a failed page. */
export async function readLearningCsv(
  input: Omit<LearningLogsQuery, 'cursor' | 'limit'>,
  signal?: AbortSignal,
) {
  const rows = new Map<string, LearningLogRecord>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  let pages = 0;
  do {
    const query = learningLogsQuerySchema.parse({
      ...input,
      cursor,
      limit: 100,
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
    // Bound browser memory; refuse rather than silently omit rows.
    if (rows.size > 50_000 || (++pages >= 500 && cursor))
      throw new Error(
        '로그가 50,000건을 넘어요. 기간이나 학습자를 좁혀 다시 저장해 주세요.',
      );
    if (cursor && cursors.has(cursor))
      throw new Error('로그 목록이 갱신됐어요. 다시 시도해 주세요.');
    if (cursor) cursors.add(cursor);
  } while (cursor);
  return { csv: buildCsv([...rows.values()]), count: rows.size };
}

export async function downloadLiveLearningCsv(
  input: Omit<LearningLogsQuery, 'cursor' | 'limit'>,
  signal: AbortSignal,
) {
  const result = await readLearningCsv(input, signal);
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
