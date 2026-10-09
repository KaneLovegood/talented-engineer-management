/** Read-only audit of potentially duplicated fields in a mongodump BSON directory. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BSON, type Document } from 'mongodb';

// Compare only fields that would represent the same value. Identity codes and
// ObjectIds are different representations and are reported without comparing.
const CANDIDATES: ReadonlyArray<readonly [string, string]> = [
  ['accountId', 'userId'],
  ['institutionalEmail', 'email'],
  ['name', 'fullName'],
  ['status', 'confirmationStatus'],
  ['entryCycleId', 'admissionCycleId'],
  ['actorId', 'actorUserId'],
  ['decidedBy', 'decidedByUserId'],
  ['revisedBy', 'revisedByUserId'],
  ['targetFramework', 'targetFrameworkCode'],
  ['managingDepartment', 'managingDepartmentCode'],
];
const RELATED_FIELDS: ReadonlyArray<readonly [string, string]> = [
  ['scope', 'scopes'],
  ['languageId', 'languageCode'],
  ['certificateId', 'certificateCode'],
  ['schemeId', 'schemeCode'],
  ['majorId', 'majorCode'],
  ['avatarStorageKey', 'avatarUrl'],
  ['isActive', 'deletedAt'],
];

interface PairCount {
  left: number;
  right: number;
  both: number;
  equal: number;
  conflicting: number;
  multiScope?: number;
  scopeNotInList?: number;
}

function readBsonDocuments(path: string): Document[] {
  const bytes = readFileSync(path);
  const documents: Document[] = [];
  for (let offset = 0; offset < bytes.length;) {
    if (offset + 4 > bytes.length) {
      throw new Error(`Truncated BSON length at offset ${offset} in ${path}`);
    }
    const length = bytes.readInt32LE(offset);
    if (length < 5 || offset + length > bytes.length) {
      throw new Error(`Invalid BSON document length at offset ${offset} in ${path}`);
    }
    documents.push(BSON.deserialize(bytes.subarray(offset, offset + length)));
    offset += length;
  }
  return documents;
}

function auditBsonFile(documents: Document[]): {
  documents: number;
  pairs: Map<string, PairCount>;
} {
  const pairs = new Map<string, PairCount>(
    [...CANDIDATES, ...RELATED_FIELDS].map(([left, right]) => [
      `${left}/${right}`,
      { left: 0, right: 0, both: 0, equal: 0, conflicting: 0 },
    ]),
  );
  for (const document of documents) {
    for (const [left, right] of [...CANDIDATES, ...RELATED_FIELDS]) {
      const count = pairs.get(`${left}/${right}`)!;
      const hasLeft = document[left] !== undefined && document[left] !== null;
      const hasRight = document[right] !== undefined && document[right] !== null;
      if (hasLeft) {
        count.left++;
      }
      if (hasRight) {
        count.right++;
      }
      if (hasLeft && hasRight) {
        count.both++;
        if (left === 'scope' && right === 'scopes' && Array.isArray(document.scopes)) {
          if (document.scopes.length > 1) {
            count.multiScope = (count.multiScope ?? 0) + 1;
          }
          if (document.scopes.length && !document.scopes.includes(document.scope)) {
            count.scopeNotInList = (count.scopeNotInList ?? 0) + 1;
          }
        }
        if (CANDIDATES.some(([a, b]) => a === left && b === right)) {
          if (BSON.EJSON.stringify(document[left]) === BSON.EJSON.stringify(document[right])) {
            count.equal++;
          } else {
            count.conflicting++;
          }
        }
      }
    }
  }
  return { documents: documents.length, pairs };
}

const directory = process.argv[2];
if (!directory) {
  throw new Error('Usage: tsx src/migrations/audit-dump-fields.ts <mongodump-directory>');
}
const collections = new Map(
  readdirSync(directory)
    .filter((file) => file.endsWith('.bson'))
    .sort()
    .map((filename) => [filename.slice(0, -5), readBsonDocuments(join(directory, filename))]),
);
for (const [collection, rows] of collections) {
  const { documents, pairs } = auditBsonFile(rows);
  const relevant = [...pairs.entries()].filter(([, count]) => count.left || count.right);
  console.log(`${collection}.bson: ${documents} documents`);
  for (const [fields, count] of relevant) {
    if (count.right || count.both) {
      const related = RELATED_FIELDS.some(([left, right]) => `${left}/${right}` === fields);
      console.log(
        `  ${fields}${related ? ' (different representations)' : ''}: ${JSON.stringify(count)}`,
      );
    }
  }
}

for (const [source, target, idField, codeField] of [
  ['language_certificates', 'languages', 'languageId', 'languageCode'],
  ['language_certificate_schemes', 'language_certificates', 'certificateId', 'certificateCode'],
  ['language_normalization_rules', 'language_certificate_schemes', 'schemeId', 'schemeCode'],
] as const) {
  const targetById = new Map((collections.get(target) ?? []).map((row) => [String(row._id), row]));
  const rows = (collections.get(source) ?? []).filter((row) => row[idField] && row[codeField]);
  const unresolved = rows.filter((row) => !targetById.has(String(row[idField]))).length;
  const mismatched = rows.filter((row) => {
    const referenced = targetById.get(String(row[idField]));
    return referenced && referenced.code !== row[codeField];
  }).length;
  console.log(
    `${source}: ${rows.length} paired references, ${unresolved} unresolved IDs, ${mismatched} code mismatches`,
  );
}
