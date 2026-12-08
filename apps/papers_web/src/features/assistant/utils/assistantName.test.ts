import { describe, expect, it } from 'vitest';
import { ASSISTANT_NAME } from '@/features/assistant/utils/assistantName';

describe('ASSISTANT_NAME', () => {
  it('비어 있지 않은 임시 이름이고 이전 이름이 아니다', () => {
    expect(ASSISTANT_NAME.trim()).not.toBe('');
    expect(ASSISTANT_NAME).not.toMatch(/PaperBird|바둑이 LAB/);
  });
});
