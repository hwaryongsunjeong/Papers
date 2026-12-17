import { randomUUID } from 'node:crypto';
import { database, rows, transaction, write } from '@papers/server';
import { loginRequestSchema, newPasswordSchema } from '@papers/schemas';
import { hashPassword } from './auth.js';

async function seed() {
  const input = loginRequestSchema.parse({
    login_id: process.env.IDENTITY_ADMIN_LOGIN_ID,
    password: process.env.IDENTITY_ADMIN_PASSWORD,
  });
  newPasswordSchema.parse(input.password);
  const db = database('identity');
  try {
    const passwordHash = await hashPassword(input.password);
    await transaction(db, async (tx) => {
      const existing = await rows(
        tx,
        'SELECT id FROM app_user WHERE role=? AND is_active=1 FOR UPDATE',
        ['ADMIN'],
      );
      if (existing.length)
        throw new Error('An active administrator already exists');
      await write(
        tx,
        "INSERT INTO app_user (id,name,login_id,role,dept_key,password_hash,must_change_password) VALUES (?,?,?,'ADMIN',NULL,?,1)",
        [randomUUID(), '관리자', input.login_id, passwordHash],
      );
    });
    console.log('Identity v2 administrator created; password change required.');
  } finally {
    await db.end();
  }
}
seed().catch(() => {
  // Never print validation input, credentials, SQL, or connection details.
  console.error(
    'Administrator seed failed. Check configuration and existing account.',
  );
  process.exitCode = 1;
});
