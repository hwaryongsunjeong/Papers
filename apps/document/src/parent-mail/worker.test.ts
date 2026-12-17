import { expect, it, vi } from 'vitest';
import { receiveParentMail } from './worker.js';
it('records terminal failures in the DLQ before ACK and never ACKs incomplete work', async () => {
  const order: string[] = [];
  const ack = vi.fn(async () => {
      order.push('ack');
    }),
    dlq = vi.fn(async () => {
      order.push('dlq');
    });
  await receiveParentMail({ accept: async () => 'failed' }, 'event', ack, dlq);
  expect(order).toEqual(['dlq', 'ack']);
  ack.mockClear();
  await expect(
    receiveParentMail(
      { accept: async () => 'failed' },
      'event',
      ack,
      async () => {
        throw Error('DLQ unavailable');
      },
    ),
  ).rejects.toThrow();
  expect(ack).not.toHaveBeenCalled();
  for (const status of ['retry', 'busy', 'lease_lost'] as const)
    await receiveParentMail({ accept: async () => status }, 'event', ack, dlq);
  expect(ack).not.toHaveBeenCalled();
  await expect(
    receiveParentMail(
      {
        accept: async () => {
          throw Error('bad event');
        },
      },
      'event',
      ack,
      dlq,
    ),
  ).rejects.toThrow();
  expect(ack).not.toHaveBeenCalled();
});
