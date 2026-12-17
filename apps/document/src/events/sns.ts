import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import type { DocumentChangedEvent } from '@papers/schemas';

export function documentSnsPublisher(client: SNSClient, topic: string) {
  return async (event: DocumentChangedEvent) => {
    const result = await client.send(
      new PublishCommand({
        TopicArn: topic,
        Message: JSON.stringify(event),
        MessageAttributes: {
          type: { DataType: 'String', StringValue: event.type },
          version: { DataType: 'Number', StringValue: String(event.version) },
        },
      }),
      { abortSignal: AbortSignal.timeout(10000) },
    );
    if (!result.MessageId) throw new Error('SNS acknowledgement missing');
  };
}
