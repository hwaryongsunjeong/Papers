import { z } from 'zod';
import { fail, parse } from '@papers/server';
const types = new Set([
  'paragraph',
  'heading',
  'bulletListItem',
  'numberedListItem',
  'checkListItem',
  'toggleListItem',
  'quote',
  'codeBlock',
  'table',
  'image',
  'video',
  'audio',
  'file',
  'divider',
  'pbPanel',
  'pbColumns',
  'pbColumn',
  'pbDecision',
  'pbStatus',
]);
export type Content = { schemaVersion: 1; blocks: Record<string, unknown>[] };
export function content(value: unknown): Content {
  const parsed = parse(
    z
      .object({
        schemaVersion: z.literal(1),
        blocks: z.array(z.record(z.string(), z.json())).min(1).max(2000),
      })
      .strict(),
    value,
  );
  if (Buffer.byteLength(JSON.stringify(parsed), 'utf8') > 800000)
    fail(400, 'CONTENT_TOO_LARGE', '문서 본문이 너무 큽니다.');
  let nodes = 0;
  const walk = (input: unknown, depth: number) => {
    if (depth > 20 || ++nodes > 25000)
      fail(400, 'CONTENT_TOO_COMPLEX', '본문 구조가 너무 복잡합니다.');
    if (Array.isArray(input)) {
      input.forEach((v) => walk(v, depth + 1));
      return;
    }
    if (input && typeof input === 'object') {
      for (const [key, v] of Object.entries(input)) {
        if (
          [
            '__proto__',
            'constructor',
            'prototype',
            'html',
            'innerHTML',
          ].includes(key)
        )
          fail(400, 'UNSAFE_CONTENT', '지원하지 않는 본문 속성입니다.');
        if (
          ['url', 'href', 'src'].includes(key) &&
          typeof v === 'string' &&
          v
        ) {
          const cleaned = v.trim();
          if (/^\/images\/forms\/[a-z-]+\.svg$/.test(cleaned)) continue;
          if (
            [...cleaned].some((char) => char.charCodeAt(0) <= 32) ||
            !/^https?:\/\//i.test(cleaned)
          )
            fail(
              400,
              'UNSAFE_URL',
              'HTTP 또는 HTTPS 링크만 사용할 수 있습니다.',
            );
          try {
            new URL(cleaned);
          } catch {
            fail(400, 'UNSAFE_URL', '링크가 올바르지 않습니다.');
          }
        }
        walk(v, depth + 1);
      }
    }
  };
  const block = (b: Record<string, unknown>, depth: number) => {
    if (depth > 10 || typeof b.type !== 'string' || !types.has(b.type))
      fail(400, 'INVALID_BLOCK', '지원하지 않는 블록입니다.');
    if (b.children !== undefined) {
      if (!Array.isArray(b.children))
        fail(400, 'INVALID_BLOCK', '하위 블록이 올바르지 않습니다.');
      for (const child of b.children) {
        if (!child || typeof child !== 'object' || Array.isArray(child))
          fail(400, 'INVALID_BLOCK', '하위 블록이 올바르지 않습니다.');
        block(child as Record<string, unknown>, depth + 1);
      }
    }
    if (
      b.type === 'pbColumns' &&
      (!Array.isArray(b.children) ||
        b.children.length !== 2 ||
        b.children.some((c) => c.type !== 'pbColumn'))
    )
      fail(400, 'INVALID_COLUMNS', '2단 구성에는 두 개의 열이 필요합니다.');
  };
  walk(parsed, 0);
  parsed.blocks.forEach((b) => block(b, 0));
  return parsed as Content;
}
export function plainText(input: unknown): string {
  if (typeof input === 'string') return input;
  if (Array.isArray(input))
    return input
      .map(plainText)
      .join(
        input.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            ['text', 'link'].includes(item.type),
        )
          ? ''
          : '\n',
      );
  if (!input || typeof input !== 'object') return '';
  const b = input as Record<string, unknown>;
  if (typeof b.text === 'string') return b.text;
  if (Array.isArray(b.rows))
    return b.rows.map((row) => plainText(row)).join('\n');
  if (Array.isArray(b.cells)) return b.cells.map(plainText).join(' | ');
  return [b.content, b.children, b.blocks]
    .filter((v) => v !== undefined)
    .map(plainText)
    .join('\n');
}
