// Run after connecting to the target database with mongosh:
// load("backend/src/database/mongosh-migrate-scoring-rule-set-soft-delete-index.js")

const collection = db.getCollection('scoring_rule_sets');
const indexName = 'ownerMajorHeadId_1_programId_1_name_1';
const indexKey = { ownerMajorHeadId: 1, programId: 1, name: 1 };
const partialFilterExpression = { deletedAt: null };

function hasMatchingKey(key) {
  return (
    Object.entries(indexKey).every(([field, direction]) => key[field] === direction) &&
    Object.keys(key).length === Object.keys(indexKey).length
  );
}

function hasMatchingPartialFilter(filter) {
  return filter?.deletedAt === null && Object.keys(filter).length === 1;
}

const matchingIndexes = collection
  .getIndexes()
  .filter((index) => index.name !== '_id_' && hasMatchingKey(index.key));
const hasRequiredIndex = matchingIndexes.some(
  (index) => index.unique === true && hasMatchingPartialFilter(index.partialFilterExpression),
);

if (hasRequiredIndex) {
  print(`Index ${indexName} already supports soft deletion.`);
} else {
  for (const index of matchingIndexes) {
    collection.dropIndex(index.name);
    print(`Dropped obsolete index ${index.name}.`);
  }

  try {
    collection.createIndex(indexKey, {
      name: indexName,
      partialFilterExpression,
      unique: true,
    });
    print(`Created ${indexName} with deletedAt: null partial uniqueness.`);
  } catch (error) {
    if (error.code === 11000) {
      print(
        'Cannot create the index because active rule sets already have duplicate owner, program, and name values.',
      );
    }
    throw error;
  }
}
