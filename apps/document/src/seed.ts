import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { database, transaction, write } from '@papers/server';
import { content } from './content.js';
const stable = (key: string) => {
  const hex = createHash('sha256')
    .update('papers/catalog/v1/' + key)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
async function main() {
  const db = database('document');
  try {
    const data = JSON.parse(
      await readFile(resolve(import.meta.dirname, '../catalog.json'), 'utf8'),
    ) as Record<
      'templates' | 'blocks',
      {
        key: string;
        name: string;
        description: string;
        category: string;
        content: unknown;
      }[]
    >;
    await transaction(db, async (tx) => {
      for (const item of data.templates)
        await write(
          tx,
          "INSERT INTO templates (id,company_id,scope,name,description,category,report_type,required_fields_json,content_json,author_id) VALUES (?,NULL,'system',?,?,?,?,?,?,NULL) ON DUPLICATE KEY UPDATE id=id",
          [
            stable('template/' + item.key),
            item.name,
            item.description,
            item.category,
            item.key,
            JSON.stringify(['title', 'body', 'reviewerId']),
            JSON.stringify(content(item.content)),
          ],
        );
      for (const item of data.blocks)
        await write(
          tx,
          'INSERT INTO reusable_blocks (id,company_id,name,description,category,content_json,author_id) VALUES (?,NULL,?,?,?,?,NULL) ON DUPLICATE KEY UPDATE id=id',
          [
            stable('block/' + item.key),
            item.name,
            item.description,
            item.category,
            JSON.stringify(content(item.content)),
          ],
        );
      // Explicit refresh only touches built-in entries; user copies and documents stay intact.
      if (process.argv.includes('--refresh-system')) {
        for (const [kind, entries] of Object.entries(data)) {
          const isTemplate = kind === 'templates';
          const tableName = isTemplate ? 'templates' : 'reusable_blocks';
          for (const item of entries) {
            const body = JSON.stringify(content(item.content));
            await write(
              tx,
              `UPDATE ${tableName} SET content_json=CAST(? AS JSON), version=version+1 WHERE id=? AND company_id IS NULL AND author_id IS NULL ${isTemplate ? "AND scope='system'" : ''} AND content_json<>CAST(? AS JSON)`,
              [
                body,
                stable((isTemplate ? 'template/' : 'block/') + item.key),
                body,
              ],
            );
          }
        }
      }
    });
    console.log(
      process.argv.includes('--refresh-system')
        ? 'Built-in catalog refreshed; user content preserved'
        : 'Papers catalog seeded; existing entries preserved',
    );
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('Catalog seed failed');
  process.exitCode = 1;
});
