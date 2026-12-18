// Only for a fresh, disposable local database after migrate + seed.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database, rows, write } from '@papers/server';
import { retireTrack, syncReferences } from '../dist/sync-reference.js';
import { Catalog } from '../dist/catalog.js';
import { Learning } from '../dist/learning.js';
assert.equal(process.env.LMS_DB_HOST, '127.0.0.1');
assert.equal(process.env.LMS_DB_NAME, 'lms_lifecycle_test');
assert(!process.env.LMS_DB_TUNNEL_PORT);
const db = database('lms'),
  catalog = new Catalog(),
  learning = new Learning();
try {
  const id = 'integer-m1';
  const [track] = await rows(
    db,
    "SELECT content_id FROM content WHERE track_id=? AND content_type='track'",
    [id],
  );
  const start = (user_id) =>
    learning.record({
      log_id: randomUUID(),
      event_time: new Date().toISOString(),
      event_name: 'course_start',
      device_os: 'Other',
      user_id,
      content_id: track.content_id,
    });
  assert.ok(await syncReferences(db));
  assert.equal(await syncReferences(db), 0);
  const snapshots = await rows(
    db,
    "SELECT payload FROM lms_outbox WHERE event_type='lms.reference.updated' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.data.kind'))='learner'",
  );
  assert.equal(snapshots.length, 5);
  for (const { payload } of snapshots) {
    const { data } =
      typeof payload === 'string' ? JSON.parse(payload) : payload;
    assert.deepEqual(Object.keys(data).sort(), [
      'consent',
      'guardian_email',
      'kind',
      'name',
      'user_id',
    ]);
    assert.deepEqual(Object.keys(data.consent).sort(), [
      'granted',
      'updated_at',
      'version',
    ]);
  }
  const [lesson] = await rows(
    db,
    "SELECT content_id FROM content WHERE track_id=? AND content_type='video' ORDER BY content_id LIMIT 1",
    [id],
  );
  const directVideo = (user_id) =>
    learning.record({
      log_id: randomUUID(),
      event_time: new Date().toISOString(),
      user_id,
      content_id: lesson.content_id,
      event_name: 'video_start',
      position_sec: 0,
      watched_sec: 0,
      playback_rate: 1,
      device_os: 'Other',
    });
  await start('learner02');
  assert.equal(await retireTrack(db, id), true);
  assert.equal(await retireTrack(db, id), false);
  assert.equal(await syncReferences(db), 0);
  assert.ok((await catalog.detail(id)).retired_at);
  assert(!(await catalog.list({})).items.some((t) => t.track_id === id));
  await assert.rejects(
    start('learner03'),
    (e) => e.getStatus() === 409 && e.getResponse().code === 'TRACK_RETIRED',
  );
  await assert.rejects(
    directVideo('learner03'),
    (e) => e.getStatus() === 409 && e.getResponse().code === 'TRACK_RETIRED',
  );
  assert.equal(
    (
      await rows(
        db,
        "SELECT 1 FROM enrollment WHERE track_id=? AND user_id='learner03'",
        [id],
      )
    ).length,
    0,
  );
  await start('learner02');
  await directVideo('learner02');
  assert.equal(await retireTrack(db, id, true), true);
  assert.equal(await retireTrack(db, id, true), false);
  assert.equal((await catalog.detail(id)).retired_at, undefined);
  await start('learner03');
  const insert = () =>
    write(db, "INSERT INTO section VALUES('lifecycle',?,'test',9999)", [id]);
  await insert();
  assert.equal(await syncReferences(db), 1);
  await write(db, "DELETE FROM section WHERE section_id='lifecycle'");
  await assert.rejects(syncReferences(db), /REMOVALS_PENDING/);
  assert.equal(await syncReferences(db, true), 1);
  assert.equal(await syncReferences(db, true), 0);
  const history = () =>
    rows(
      db,
      "SELECT revision,removed_at FROM lms_reference_state WHERE entity_kind='section' AND entity_id='lifecycle'",
    );
  assert.ok((await history())[0].removed_at);
  await insert();
  assert.equal(await syncReferences(db), 1);
  assert.deepEqual((await history())[0], { revision: 3, removed_at: null });
  await write(
    db,
    "INSERT INTO lms_reference_state(entity_kind,entity_id) VALUES('learner','missing')",
  );
  await write(db, "DELETE FROM section WHERE section_id='lifecycle'");
  await assert.rejects(syncReferences(db, true), /LEARNER_MISSING/);
  assert.equal((await history())[0].revision, 3);
  console.log(
    'PASS LMS retirement, start eligibility, restoration, removal preview, reappearance and learner guard',
  );
} finally {
  await Promise.all([
    db.end(),
    catalog.onModuleDestroy(),
    learning.onModuleDestroy(),
  ]);
}
