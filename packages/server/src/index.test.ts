import { expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import type { Pool } from 'mysql2/promise';
import {
  cookies,
  databaseHealth,
  cursor,
  page,
  parse,
  name,
  password,
  transaction,
} from './index.js';
it('형식이 잘못된 쿠키가 다른 세션 쿠키 읽기를 방해하지 않는다', () => {
  expect(
    cookies({
      headers: { cookie: 'bad=%ZZ; pb_session=valid; equals=a=b' },
    } as Request),
  ).toEqual({ pb_session: 'valid', equals: 'a=b' });
});
it('잘못된 입력과 커서를 거부하고 이름 공백을 정규화한다', () => {
  expect(parse(name, '  공간  ')).toBe('공간');
  expect(() => parse(name, '   ')).toThrow();
  expect(() => parse(password, 'short')).toThrow();
  expect(() => cursor('invalid')).toThrow();
});
it('추가 행이 있을 때만 다음 페이지 커서를 반환한다', () => {
  const id = 'b4af1f4e-59ed-4dd2-9eae-5ff1dfe180e1';
  const result = page([{ id }, { id: 'second' }], 1);
  expect(result.items).toEqual([{ id }]);
  expect(cursor(result.nextCursor!)).toBe(id);
  expect(page([{ id }], 1).nextCursor).toBeNull();
});
it('작업 실패 시 커밋하지 않고 롤백 후 연결을 반납한다', async () => {
  const tx = {
    beginTransaction: vi.fn(),
    commit: vi.fn(),
    rollback: vi.fn(),
    release: vi.fn(),
  };
  const db = { getConnection: async () => tx } as unknown as Pool;
  await expect(
    transaction(db, async () => {
      throw new Error('write failed');
    }),
  ).rejects.toThrow('write failed');
  expect(tx.commit).not.toHaveBeenCalled();
  expect(tx.rollback).toHaveBeenCalledOnce();
  expect(tx.release).toHaveBeenCalledOnce();
});

it('실패 로그는 허용된 원인 코드만 기록하고 SQL·자격 증명을 출력하지 않는다', async () => {
  const { Errors } = await import('./index.js');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  try {
    const error = Object.assign(new Error('sensitive SQL password=fixture'), {
      code: 'ECONNREFUSED',
    });
    new Errors().catch(error, {
      switchToHttp: () => ({ getResponse: () => res }),
    } as never);
    expect(log).toHaveBeenCalledWith('Request failed', 'Error', 'ECONNREFUSED');
    expect(JSON.stringify(log.mock.calls)).not.toContain('password');
  } finally {
    log.mockRestore();
  }
});

it('상태 확인은 DB 오류 내용을 노출하지 않고 장애 시 503을 반환한다', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(new Error('private diagnostic'));
  const handler = databaseHealth({ query } as unknown as Pool);
  const res = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  await handler({} as Request, res as unknown as Response);
  expect(res.json).toHaveBeenCalledWith({
    status: 'ok',
    timestamp: expect.any(String),
  });
  await handler({} as Request, res as unknown as Response);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenLastCalledWith({
    status: 'unavailable',
    timestamp: expect.any(String),
  });
});
