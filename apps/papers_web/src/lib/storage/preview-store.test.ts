import { beforeEach, expect, it, vi } from 'vitest';
import {
  previewStore,
  readJson,
  storedKeys,
  writeJson,
  writeRaw,
  writeRawMany,
} from './preview-store';

const memory = new Map<string, string>();
const fake = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: vi.fn((k: string, v: string) => void memory.set(k, v)),
  removeItem: (k: string) => void memory.delete(k),
};

beforeEach(() => {
  memory.clear();
  fake.setItem.mockImplementation(
    (k: string, v: string) => void memory.set(k, v),
  );
  vi.stubGlobal('sessionStorage', fake);
  previewStore.setState({ values: {}, saveFailed: false });
});

it('쓰면 세션 저장소와 스토어에 같은 원문이 남는다', () => {
  expect(writeJson('pb-ui-a', { n: 1 })).toBe(true);
  expect(memory.get('pb-ui-a')).toBe('{"n":1}');
  expect(readJson('pb-ui-a', null)).toEqual({ n: 1 });
  expect(storedKeys('pb-ui-')).toEqual(['pb-ui-a']);
});

it('null을 쓰면 지운다', () => {
  writeJson('pb-ui-a', 1);
  writeRaw('pb-ui-a', null);
  expect(memory.has('pb-ui-a')).toBe(false);
  expect(readJson('pb-ui-a', 'x')).toBe('x');
});

it('쓰기가 실패하면 앞서 쓴 키를 되돌리고 실패를 알린다', () => {
  writeJson('pb-ui-a', 'old');
  fake.setItem.mockImplementation((k: string, v: string) => {
    if (k === 'pb-ui-b') throw new Error('quota');
    memory.set(k, v);
  });
  expect(
    writeRawMany([
      ['pb-ui-a', '"new"'],
      ['pb-ui-b', '"x"'],
    ]),
  ).toBe(false);
  expect(memory.get('pb-ui-a')).toBe('"old"');
  expect(readJson('pb-ui-a', null)).toBe('old');
  expect(previewStore.getState().saveFailed).toBe(true);
  fake.setItem.mockImplementation(
    (k: string, v: string) => void memory.set(k, v),
  );
  writeJson('pb-ui-c', 1);
  expect(previewStore.getState().saveFailed).toBe(false);
});

it('깨진 JSON은 fallback을 돌려준다', () => {
  writeRaw('pb-ui-bad', '{');
  expect(readJson('pb-ui-bad', 7)).toBe(7);
});
