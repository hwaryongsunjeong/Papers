import { it, expect, vi } from 'vitest';
import { receiveAndAcknowledge } from './delivery.js';
it('does not acknowledge invalid data or a failed transaction', async () => {
  const ack = vi.fn();
  await expect(
    receiveAndAcknowledge(
      {
        accept: async () => {
          throw new Error('rollback');
        },
      },
      'bad',
      ack,
    ),
  ).rejects.toThrow();
  expect(ack).not.toHaveBeenCalled();
});
it('acknowledges committed duplicates and propagates ack failure for redelivery', async () => {
  const order: string[] = [];
  await receiveAndAcknowledge(
    {
      accept: async () => {
        order.push('commit');
        return 'duplicate';
      },
    },
    'message',
    async () => {
      order.push('ack');
    },
  );
  expect(order).toEqual(['commit', 'ack']);
  await expect(
    receiveAndAcknowledge(
      { accept: async () => 'stored' },
      'message',
      async () => {
        throw new Error('network');
      },
    ),
  ).rejects.toThrow();
});
