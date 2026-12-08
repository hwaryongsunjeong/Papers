import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';
import {
  invalidateAfter,
  mutationErrorMessage,
  requireCsrf,
} from './use-api-mutation';

describe('useApiMutation 순수 로직', () => {
  it('CSRF가 없으면 요청 전에 CSRF_REQUIRED로 막는다', () => {
    expect(() => requireCsrf(undefined)).toThrow(ApiError);
    expect(requireCsrf('token')).toBe('token');
  });
  it('성공 뒤 지정한 키들을 무효화한다', async () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');
    await invalidateAfter(client, [
      ['private', 'u1', 'identity', '/x'],
      ['session'],
    ]);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['session'] });
  });
  it('ApiError는 서버 문구를, 그 밖의 오류는 기본 문구를 쓴다', () => {
    expect(
      mutationErrorMessage(new ApiError(409, 'CONFLICT', '이미 변경됐어요.')),
    ).toBe('이미 변경됐어요.');
    expect(mutationErrorMessage(new Error('boom'))).toBe(
      '요청을 처리하지 못했어요. 다시 시도해 주세요.',
    );
  });
});
