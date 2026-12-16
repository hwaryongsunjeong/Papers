import { documentBodySchema } from '@papers/schemas';
/** BlockNote includes optional undefined properties; validate the JSON sent over HTTP. */
export function editorDocumentBody(blocks: unknown) {
  return documentBodySchema.parse(JSON.parse(JSON.stringify(blocks)));
}
