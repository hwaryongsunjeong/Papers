import { z } from 'zod';
import { createDocumentRequestSchema, documentBodySchema } from './documents';

export const documentFileLimit = 256 * 1024;
export const importDocumentRequestSchema = z.strictObject({
  title: createDocumentRequestSchema.shape.title,
  filename: z
    .string()
    .min(1)
    .max(255)
    .regex(
      /^[^/\\\p{Cc}]+\.(txt|md|markdown)$/iu,
      'TXT 또는 Markdown 파일을 선택해 주세요.',
    ),
  content_base64: z
    .string()
    .min(1)
    .max(4 * Math.ceil(documentFileLimit / 3))
    .base64(),
});
export type ImportDocumentRequest = z.infer<typeof importDocumentRequestSchema>;

export function extractDocumentFile(
  file: Pick<ImportDocumentRequest, 'filename' | 'content_base64'>,
) {
  if (
    !importDocumentRequestSchema.shape.filename.safeParse(file.filename).success
  )
    throw new Error('TXT 또는 Markdown 파일을 선택해 주세요.');
  if (
    !importDocumentRequestSchema.shape.content_base64.safeParse(
      file.content_base64,
    ).success
  )
    throw new Error('비어 있지 않은 256KB 이하 파일을 선택해 주세요.');
  const binary = atob(file.content_base64);
  if (binary.length > documentFileLimit || btoa(binary) !== file.content_base64)
    throw new Error('올바른 256KB 이하 파일을 선택해 주세요.');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true })
      .decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
      .replace(/\r\n?/gu, '\n');
  } catch {
    throw new Error('UTF-8로 저장한 파일을 선택해 주세요.');
  }
  if (!text.trim() || /\p{Cc}/u.test(text.replace(/[\n\t]/gu, '')))
    throw new Error(
      '읽을 수 있는 텍스트가 필요합니다. 바이너리 파일은 지원하지 않아요.',
    );
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  if (lines.length > 2000)
    throw new Error('문서는 최대 2,000줄까지 가져올 수 있어요.');
  const markdown = !/\.txt$/iu.test(file.filename);
  const blocks = lines.map((line) => {
    const heading = markdown && /^(#{1,3})\s+(.+)$/u.exec(line);
    if (heading)
      return {
        type: 'heading',
        props: { level: heading[1].length },
        content: heading[2],
      };
    if (markdown && /^[-*+] +\S/u.test(line))
      return { type: 'bulletListItem', content: line.replace(/^[-*+] +/u, '') };
    return { type: 'paragraph', content: line };
  });
  const result = documentBodySchema.safeParse(blocks);
  if (!result.success)
    throw new Error('문서가 너무 복잡합니다. 파일을 나누어 주세요.');
  return { text, body: result.data };
}
