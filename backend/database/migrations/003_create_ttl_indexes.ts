import type { Db } from 'mongodb';

import type { Migration } from './migration';

const ttlIndexes = [
  ['email_verification_tokens', 'ttl_email_verification_tokens'],
  ['password_reset_tokens', 'ttl_password_reset_tokens'],
  ['auth_sessions', 'ttl_auth_sessions'],
] as const;

export const migration: Migration = {
  id: '003_create_ttl_indexes',
  description: 'Create TTL indexes for temporary authentication data',
  async up(db: Db): Promise<void> { for (const [collection, name] of ttlIndexes) await db.collection(collection).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0, name }); },
  async down(db: Db): Promise<void> { for (const [collection, name] of ttlIndexes) await db.collection(collection).dropIndex(name).catch(() => undefined); },
};
