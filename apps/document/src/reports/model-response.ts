import { z } from 'zod';

export async function readReportResponse(response: Response) {
  if (
    !response.ok ||
    Number(response.headers.get('content-length') ?? 0) > 65536
  ) {
    await response.body?.cancel();
    throw new Error('Invalid model response');
  }
  // Bound streamed data as well as headers, using the same request deadline.
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Invalid response body');
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 65536) {
        await reader.cancel();
        throw new Error('Invalid response body');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return z
    .object({
      choices: z
        .array(z.object({ message: z.object({ content: z.string() }) }))
        .min(1),
    })
    .parse(JSON.parse(Buffer.concat(chunks).toString()));
}
