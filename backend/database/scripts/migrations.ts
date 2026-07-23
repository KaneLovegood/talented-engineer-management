import { createHash } from 'node:crypto';

import { migration as coreCollections } from '../migrations/001_create_core_collections';
import { migration as indexes } from '../migrations/002_create_indexes';
import { migration as ttlIndexes } from '../migrations/003_create_ttl_indexes';
import type { Migration } from '../migrations/migration';

export const migrations: Migration[] = [coreCollections, indexes, ttlIndexes];

export function migrationChecksum(migration: Migration): string {
  return createHash('sha256').update(`${migration.id}:${migration.description}`).digest('hex');
}
