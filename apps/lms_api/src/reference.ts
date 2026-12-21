import { randomUUID } from 'node:crypto';
import { rows, write, digest, type Sql } from '@papers/server';
import { lmsReferenceSchema, type LmsReference } from '@papers/schemas';
export async function enqueueReference(
  db: Sql,
  entity_id: string,
  data: LmsReference['data'],
) {
  const parsed = lmsReferenceSchema.parse({
    entity_id,
    revision: 1,
    data,
  }).data;
  const hash = digest(JSON.stringify(parsed));
  await write(
    db,
    `INSERT INTO lms_reference_state(entity_kind,entity_id) VALUES(?,?) ON DUPLICATE KEY UPDATE entity_id=VALUES(entity_id)`,
    [parsed.kind, entity_id],
  );
  const [state] = await rows<{ revision: number; source_hash: string }>(
    db,
    'SELECT revision,source_hash FROM lms_reference_state WHERE entity_kind=? AND entity_id=? FOR UPDATE',
    [parsed.kind, entity_id],
  );
  if (state.source_hash === hash) return false;
  const revision = state.revision + 1;
  await write(
    db,
    'UPDATE lms_reference_state SET revision=?,source_hash=?,removed_at=NULL WHERE entity_kind=? AND entity_id=?',
    [revision, hash, parsed.kind, entity_id],
  );
  await write(
    db,
    `INSERT INTO lms_outbox(event_id,log_id,event_type,payload) VALUES(?,NULL,'lms.reference.updated',?)`,
    [randomUUID(), JSON.stringify({ entity_id, revision, data: parsed })],
  );
  return true;
}
export async function lockConsent(db: Sql, id: string) {
  const [consent] = await rows<{
    user_id: string;
    guardian_email: string;
    consent_flag: number;
    version: number;
    consent_updated_at: string;
  }>(
    db,
    'SELECT user_id,guardian_email,consent_flag,version,consent_updated_at FROM guardian_consent WHERE user_id=? FOR UPDATE',
    [id],
  );
  if (!consent) return undefined;
  const [learner] = await rows<{ name: string }>(
    db,
    'SELECT name FROM learner WHERE user_id=?',
    [id],
  );
  return { ...consent, name: learner.name };
}
export async function enqueueLearner(db: Sql, id: string) {
  const r = await lockConsent(db, id);
  if (!r) throw new Error('Missing learner');
  return enqueueReference(db, id, {
    kind: 'learner',
    user_id: r.user_id,
    name: r.name,
    guardian_email: r.guardian_email,
    consent: {
      granted: Boolean(r.consent_flag),
      version: r.version,
      updated_at: new Date(
        r.consent_updated_at.replace(' ', 'T') + 'Z',
      ).toISOString(),
    },
  });
}
