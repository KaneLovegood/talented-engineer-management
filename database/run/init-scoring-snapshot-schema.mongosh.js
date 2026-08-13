/*
 * KSTN scoring snapshot schema — MongoDB Playground / mongosh.
 *
 * Run this ONLY against a new, empty database after selecting that database.
 * It creates the four collections used by the scoring module and their indexes:
 *   scoring_rule_sets -> scoring_rule_set_versions -> evaluation_criteria -> scoring_rules
 *
 * Ownership rule in this new structure:
 *   Every scoring_rules document belongs to exactly one evaluation_criteria document.
 *   Each criterion belongs to one immutable rule-set version.
 *   rulesSourceCriterionId is kept only as a null compatibility field; sharing rules
 *   between criteria or versions is not allowed.
 *
 * MongoDB validators cannot enforce cross-collection foreign keys. The backend
 * service must still validate that the parent criterion/version exists and that a
 * published version is immutable.
 */

const COLLECTIONS = {
  ruleSets: 'scoring_rule_sets',
  versions: 'scoring_rule_set_versions',
  criteria: 'evaluation_criteria',
  rules: 'scoring_rules',
};

const commonStringId = { bsonType: 'string', description: 'UUID string identifier' };
const nullableString = { bsonType: ['string', 'null'] };
const nullableDate = { bsonType: ['date', 'null'] };
const nullableDecimal = { bsonType: ['decimal', 'null'] };

const validators = {
  [COLLECTIONS.ruleSets]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        '_id', 'programId', 'ownerMajorHeadId', 'name', 'description',
        'publicationScope', 'isActive', 'isSystemTemplate', 'deletedAt',
        'templateCode', 'templateKind', 'createdAt', 'updatedAt',
      ],
      properties: {
        _id: commonStringId,
        programId: { bsonType: 'string' },
        ownerMajorHeadId: { bsonType: 'string' },
        name: { bsonType: 'string' },
        description: { bsonType: 'string' },
        publicationScope: { enum: ['SECTOR', 'DEPARTMENT', 'SCHOOL_WIDE'] },
        managingDepartment: nullableString,
        majorName: nullableString,
        majorCode: nullableString,
        isActive: { bsonType: 'bool' },
        deletedAt: nullableDate,
        isSystemTemplate: { bsonType: 'bool' },
        templateCode: nullableString,
        templateKind: { bsonType: ['string', 'null'], enum: ['ADMISSION', 'PROMOTION', 'COMPLETION', null] },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.versions]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        '_id', 'scoringRuleSetId', 'versionNumber', 'status', 'publishedAt',
        'archivedAt', 'createdAt', 'updatedAt',
      ],
      properties: {
        _id: commonStringId,
        scoringRuleSetId: commonStringId,
        versionNumber: { bsonType: ['int', 'long', 'double', 'decimal'], minimum: 1 },
        status: { enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] },
        publishedAt: nullableDate,
        archivedAt: nullableDate,
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.criteria]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        '_id', 'scoringRuleSetVersionId', 'code', 'categoryCode',
        'criterionTypeCode', 'name', 'description', 'maxScore', 'weight',
        'fallbackScore', 'isMandatory', 'gpaConfig', 'creditConfig',
        'professionalTrainingConfig', 'rulesContentHash',
        'rulesSourceCriterionId', 'createdAt', 'updatedAt',
      ],
      properties: {
        _id: commonStringId,
        scoringRuleSetVersionId: commonStringId,
        code: { bsonType: 'string' },
        categoryCode: nullableString,
        criterionTypeCode: nullableString,
        name: { bsonType: 'string' },
        description: { bsonType: 'string' },
        maxScore: { bsonType: 'decimal' },
        weight: { bsonType: 'decimal' },
        fallbackScore: { bsonType: 'decimal' },
        isMandatory: { bsonType: 'bool' },
        gpaConfig: { bsonType: ['object', 'null'] },
        creditConfig: { bsonType: ['object', 'null'] },
        professionalTrainingConfig: { bsonType: ['object', 'null'] },
        rulesContentHash: nullableString,
        // New snapshots own their rules. A non-null value is only legacy data.
        rulesSourceCriterionId: { bsonType: 'null' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.rules]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        '_id', 'evaluationCriterionId', 'ruleType', 'metricCode', 'minValue',
        'minInclusive', 'maxValue', 'maxInclusive', 'categoryValue',
        'convertedScore', 'createdAt', 'updatedAt',
      ],
      properties: {
        _id: commonStringId,
        evaluationCriterionId: commonStringId,
        ruleType: { enum: ['NUMERIC_RANGE', 'CATEGORY_MATCH', 'EXACT_VALUE'] },
        metricCode: { bsonType: 'string' },
        minValue: nullableDecimal,
        minInclusive: { bsonType: ['bool', 'null'] },
        maxValue: nullableDecimal,
        maxInclusive: { bsonType: ['bool', 'null'] },
        categoryValue: nullableString,
        convertedScore: { bsonType: 'decimal' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },
};

function createOrUpdateCollection(name, validator) {
  if (db.getCollectionInfos({ name }).length === 0) {
    db.createCollection(name, {
      validator,
      validationAction: 'error',
      validationLevel: 'strict',
    });
    print(`Created collection: ${name}`);
    return;
  }

  db.runCommand({
    collMod: name,
    validator,
    validationAction: 'error',
    validationLevel: 'strict',
  });
  print(`Updated validator: ${name}`);
}

Object.entries(validators).forEach(([name, validator]) => createOrUpdateCollection(name, validator));

db.getCollection(COLLECTIONS.ruleSets).createIndex(
  { ownerMajorHeadId: 1, programId: 1, name: 1 },
  { name: 'uq_owner_program_name', unique: true },
);
db.getCollection(COLLECTIONS.ruleSets).createIndex(
  { templateCode: 1 },
  {
    name: 'uq_system_template_code',
    unique: true,
    partialFilterExpression: { isSystemTemplate: true },
  },
);
db.getCollection(COLLECTIONS.ruleSets).createIndex(
  { publicationScope: 1, managingDepartment: 1, majorCode: 1 },
  { name: 'idx_publication_scope' },
);
db.getCollection(COLLECTIONS.ruleSets).createIndex(
  { deletedAt: 1, isActive: 1 },
  { name: 'idx_active_not_deleted' },
);

db.getCollection(COLLECTIONS.versions).createIndex(
  { scoringRuleSetId: 1, versionNumber: 1 },
  { name: 'uq_rule_set_version', unique: true },
);
db.getCollection(COLLECTIONS.versions).createIndex(
  { scoringRuleSetId: 1, status: 1, versionNumber: -1 },
  { name: 'idx_version_lookup' },
);

db.getCollection(COLLECTIONS.criteria).createIndex(
  { scoringRuleSetVersionId: 1, code: 1 },
  { name: 'uq_version_criterion_code', unique: true },
);
db.getCollection(COLLECTIONS.criteria).createIndex(
  { scoringRuleSetVersionId: 1, criterionTypeCode: 1 },
  {
    name: 'uq_version_criterion_type',
    unique: true,
    partialFilterExpression: { criterionTypeCode: { $type: 'string' } },
  },
);

db.getCollection(COLLECTIONS.rules).createIndex(
  { evaluationCriterionId: 1, metricCode: 1 },
  { name: 'idx_criterion_metric' },
);

printjson({
  message: 'KSTN scoring snapshot schema is ready.',
  collections: Object.values(COLLECTIONS),
  invariant: 'Each criterion owns independent rules; criteria/versions are archived instead of hard-deleted.',
});
