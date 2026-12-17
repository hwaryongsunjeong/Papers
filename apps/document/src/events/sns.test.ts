import { expect, it, vi } from 'vitest';
import type { SNSClient } from '@aws-sdk/client-sns';
import type { DocumentChangedEvent } from '@papers/schemas';
import { documentSnsPublisher } from './sns.js';
it('publishes the immutable envelope with contract attributes and a bounded request', async () => {
  const send = vi.fn().mockResolvedValue({ MessageId: 'accepted' });
  const event = {
    type: 'document.document.changed',
    version: 1,
  } as DocumentChangedEvent;
  await documentSnsPublisher({ send } as unknown as SNSClient, 'topic')(event);
  const [command, options] = send.mock.calls[0];
  expect(command.input).toEqual({
    TopicArn: 'topic',
    Message: JSON.stringify(event),
    MessageAttributes: {
      type: { DataType: 'String', StringValue: 'document.document.changed' },
      version: { DataType: 'Number', StringValue: '1' },
    },
  });
  expect(options.abortSignal).toBeInstanceOf(AbortSignal);
});
it('does not accept a failed or missing SNS acknowledgement', async () => {
  for (const send of [
    vi.fn().mockRejectedValue(new Error('network')),
    vi.fn().mockResolvedValue({}),
  ]) {
    await expect(
      documentSnsPublisher(
        { send } as unknown as SNSClient,
        'topic',
      )({} as DocumentChangedEvent),
    ).rejects.toThrow();
  }
});
