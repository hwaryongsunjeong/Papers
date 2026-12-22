import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { database, rows, write, transaction, type Sql } from '@papers/server';

export type UserRow = {
  id: string;
  login_id: string;
  name: string;
  role: string;
  dept_key: string | null;
  is_active: number;
  must_change_password: number;
  created_at: string;
  deletion_due_at?: string | null;
  expired?: number;
  version: number;
  password_hash: string;
};
export type SessionRow = UserRow & {
  session_id: string;
  session_id_hash: string;
};

@Injectable()
export class AuthRepository implements OnModuleDestroy {
  readonly db = database('identity');
  async onModuleDestroy() {
    await this.db.end();
  }
  transaction<T>(action: (db: Sql) => Promise<T>) {
    return transaction(this.db, action);
  }
  async byLogin(login: string) {
    const [user] = await rows<UserRow>(
      this.db,
      'SELECT * FROM app_user WHERE login_id_norm=? AND deleted_at IS NULL',
      [login],
    );
    return user;
  }
  async lockUser(db: Sql, id: string) {
    const [user] = await rows<UserRow>(
      db,
      'SELECT *,deletion_due_at<=UTC_TIMESTAMP(3) AS expired FROM app_user WHERE id=? AND deleted_at IS NULL FOR UPDATE',
      [id],
    );
    return user;
  }
  async session(hash: string, db: Sql = this.db) {
    const [row] = await rows<SessionRow>(
      db,
      'SELECT u.*, s.id AS session_id, s.session_id_hash FROM login_session s JOIN app_user u ON u.id=s.user_id WHERE s.session_id_hash=? AND s.revoked_at IS NULL AND s.expires_at>UTC_TIMESTAMP(3) AND s.created_at>TIMESTAMPADD(HOUR,-12,UTC_TIMESTAMP(3)) AND u.is_active=1',
      [hash],
    );
    return row;
  }
  async createSession(db: Sql, id: string, hash: string, userId: string) {
    await write(
      db,
      'INSERT INTO login_session (id,session_id_hash,user_id,expires_at) VALUES (?,?,?,TIMESTAMPADD(HOUR,12,UTC_TIMESTAMP(3)))',
      [id, hash, userId],
    );
  }
  async revoke(db: Sql, hash: string) {
    await write(
      db,
      'UPDATE login_session SET revoked_at=UTC_TIMESTAMP(3) WHERE session_id_hash=? AND revoked_at IS NULL',
      [hash],
    );
  }
  async changePassword(
    db: Sql,
    userId: string,
    hash: string,
    sessionId: string,
  ) {
    await write(
      db,
      'UPDATE app_user SET password_hash=?,must_change_password=0,version=version+1 WHERE id=?',
      [hash, userId],
    );
    await write(
      db,
      'UPDATE login_session SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND id<>? AND revoked_at IS NULL',
      [userId, sessionId],
    );
  }
}
