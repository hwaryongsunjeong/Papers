import { z } from 'zod';
import { database, write } from '@papers/server';
async function main() {
  const [id] = z
    .array(z.uuid())
    .length(1)
    .parse(process.argv.slice(2).filter((value) => value !== '--'));
  const db = database('document');
  try {
    const result = await write(
      db,
      `UPDATE document_outbox SET blocked_at=NULL,available_at=UTC_TIMESTAMP(3),last_error_code=NULL,lease_token=NULL,leased_until=NULL WHERE event_id=? AND published_at IS NULL AND (leased_until IS NULL OR leased_until<UTC_TIMESTAMP(3))`,
      [id],
    );
    console.log('Outbox rows scheduled:', result.affectedRows);
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Outbox retry failed; provide an unpublished event UUID and runtime configuration',
  );
  process.exitCode = 1;
});
