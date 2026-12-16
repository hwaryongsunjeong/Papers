import type { LearningReceiver } from './receiver.js';
// Commit first. A lost acknowledgement is safe: the next delivery hits the Inbox.
export async function receiveAndAcknowledge(
  receiver: Pick<LearningReceiver, 'accept'>,
  body: string,
  ack: () => Promise<void>,
) {
  const result = await receiver.accept(body);
  await ack();
  return result;
}
