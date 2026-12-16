import { afterEach, expect, it, vi } from 'vitest';
import type { AuthSession } from '@papers/schemas';
import { workNoteChecklistIds } from '@papers/schemas';
import { workNotes } from '../utils/notes';
import {
  getWorkNoteChecklist,
  setWorkNoteCheck,
  resetWorkNoteChecklist,
} from './work-notes-v2';
afterEach(() => vi.unstubAllGlobals());
it('maps every visible checklist item to a stable shared identifier', () => {
  for (const note of workNotes)
    expect(note.checklist.map((item) => item.id)).toEqual(
      workNoteChecklistIds[note.slug],
    );
});
it('sends an explicit value, CSRF and credentials without accepting an owner override', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  const session = { csrf_token: 'x'.repeat(32) } as AuthSession;
  await setWorkNoteCheck('weekly-report', 'scope', true, session);
  expect(fetch.mock.calls[0][0]).toContain(
    '/v2/me/work-notes/weekly-report/checklist/scope',
  );
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: 'PUT',
    credentials: 'include',
    headers: { 'X-CSRF-Token': session.csrf_token },
    body: JSON.stringify({ checked: true }),
  });
  await resetWorkNoteChecklist('weekly-report', session);
  expect(fetch.mock.calls[1][1].method).toBe('DELETE');
});
it('validates returned identifiers and propagates outages instead of inventing an empty list', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            slug: 'weekly-report',
            checked_item_ids: ['other-guide-item'],
          }),
        ),
      ),
  );
  await expect(getWorkNoteChecklist('weekly-report')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});
