/** Remove the verified legacy scope field from a mongodump BSON file. */
import {
  copyFileSync,
  existsSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';

import { BSON, type Document } from 'mongodb';

import { type PermissionScopes, planPermissionScopes } from './migrate-role-permission-scopes';

function readDocuments(bytes: Buffer): Array<Document & PermissionScopes> {
  const documents: Array<Document & PermissionScopes> = [];
  for (let offset = 0; offset < bytes.length;) {
    if (offset + 4 > bytes.length) {
      throw new Error(`Truncated BSON at offset ${offset}`);
    }
    const length = bytes.readInt32LE(offset);
    if (length < 5 || offset + length > bytes.length) {
      throw new Error(`Invalid BSON document length at offset ${offset}`);
    }
    const document = BSON.deserialize(bytes.subarray(offset, offset + length));
    if (document._id === undefined) {
      throw new Error(`BSON record at offset ${offset} has no _id`);
    }
    documents.push(document as Document & PermissionScopes);
    offset += length;
  }
  return documents;
}

const source = process.argv[2];
if (!source) {
  throw new Error(
    'Usage: tsx migrate-role-permission-dump.ts <role_permissions.bson> [--apply --backup <path>]',
  );
}
const original = readFileSync(source);
const rows = readDocuments(original);
const plan = planPermissionScopes(rows);
console.log(JSON.stringify({ total: rows.length, ...plan }));
if (plan.invalid.length) {
  throw new Error('Inconsistent scope data; dump was not modified.');
}
if (process.argv.includes('--apply')) {
  const backupIndex = process.argv.indexOf('--backup');
  const backup = process.argv[backupIndex + 1];
  if (backupIndex < 0 || !backup || backup.startsWith('--')) {
    throw new Error('--apply requires --backup <path>.');
  }
  if (existsSync(backup)) {
    throw new Error(`Backup already exists: ${backup}`);
  }
  const migrated = rows.map((row) => {
    const { scope, ...rest } = row;
    return { ...rest, scopes: row.scopes?.length ? row.scopes : [scope] };
  });
  const bytes = Buffer.concat(migrated.map((row) => BSON.serialize(row)));
  const roundTrip = readDocuments(bytes);
  if (
    roundTrip.length !== rows.length ||
    roundTrip.some(
      (row, index) => BSON.EJSON.stringify(row) !== BSON.EJSON.stringify(migrated[index]),
    )
  ) {
    throw new Error('BSON round-trip check failed; dump was not modified.');
  }
  copyFileSync(source, backup);
  const temporary = `${source}.migrating`;
  if (existsSync(temporary)) {
    throw new Error(`Temporary file already exists: ${temporary}`);
  }
  try {
    writeFileSync(temporary, bytes, { flag: 'wx' });
    renameSync(temporary, source);
  } finally {
    if (existsSync(temporary)) {
      unlinkSync(temporary);
    }
  }
  console.log(`Migrated ${rows.length} BSON rows; backup: ${backup}`);
} else {
  console.log('Dry run only; pass --apply --backup <path> to migrate the dump.');
}
