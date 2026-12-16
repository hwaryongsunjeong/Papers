import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogError, catalogQuery, getTrack, getTracks } from './api';
afterEach(() => vi.unstubAllGlobals());
describe('catalog transport', () => {
  it('encodes literal search terms and shared filter values', () => {
    const query = new URLSearchParams(
      catalogQuery({
        q: '  %_ & 분수 ',
        category_id: 'cat1',
        difficulty: 'basic',
      }),
    );
    expect(query.get('q')).toBe('%_ & 분수');
    expect(query.get('category_id')).toBe('cat1');
  });
  it('does not replace server failures with static courses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            code: 'SERVICE_UNAVAILABLE',
            message: '연결 실패',
            trace_id: 'test',
          },
          { status: 503 },
        ),
      ),
    );
    await expect(getTracks({})).rejects.toMatchObject({
      status: 503,
      message: '연결 실패',
    });
  });
  it('distinguishes missing courses', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { code: 'TRACK_NOT_FOUND', message: '강좌 없음', trace_id: 'test' },
            { status: 404 },
          ),
        ),
    );
    await expect(getTrack('absent')).rejects.toBeInstanceOf(CatalogError);
  });
  it('rejects malformed successful responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ items: [{ track_id: 'bad' }] })),
    );
    await expect(getTracks({})).rejects.toThrow();
  });
});
