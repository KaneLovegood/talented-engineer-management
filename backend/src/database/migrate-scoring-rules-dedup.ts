import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { MongoClient } from 'mongodb';

interface CriterionDoc {
  _id: string;
  scoringRuleSetVersionId: string;
  code: string;
  categoryCode?: string | null;
  criterionTypeCode?: string | null;
  name: string;
  description?: string;
  maxScore: any;
  weight: any;
  fallbackScore: any;
  gpaConfig?: any;
  creditConfig?: any;
  professionalTrainingConfig?: any;
  rulesContentHash?: string | null;
  rulesSourceCriterionId?: string | null;
  createdAt?: any;
  updatedAt?: any;
}

interface RuleDoc {
  _id: string;
  evaluationCriterionId: string;
  ruleType: string;
  metricCode: string;
  minValue?: any;
  minInclusive?: boolean | null;
  maxValue?: any;
  maxInclusive?: boolean | null;
  categoryValue?: string | null;
  convertedScore: any;
  createdAt?: any;
  updatedAt?: any;
}

function extractValue(val: any): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'object' && '$numberDecimal' in val) {
    return String(val.$numberDecimal).trim();
  }
  return String(val).trim();
}

function computeRulesHash(rules: RuleDoc[]): string | null {
  if (!rules || rules.length === 0) return null;
  const normalized = rules.map((r) => ({
    ruleType: String(r.ruleType).trim().toUpperCase(),
    metricCode: String(r.metricCode).trim().toUpperCase(),
    minValue: extractValue(r.minValue),
    minInclusive: r.minInclusive ?? null,
    maxValue: extractValue(r.maxValue),
    maxInclusive: r.maxInclusive ?? null,
    categoryValue: r.categoryValue ? String(r.categoryValue).trim() : null,
    convertedScore: extractValue(r.convertedScore) ?? '0',
  }));

  normalized.sort((a, b) => {
    const kA = `${a.metricCode}::${a.ruleType}::${a.categoryValue ?? ''}::${a.minValue ?? ''}::${a.maxValue ?? ''}::${a.convertedScore}`;
    const kB = `${b.metricCode}::${b.ruleType}::${b.categoryValue ?? ''}::${b.minValue ?? ''}::${b.maxValue ?? ''}::${b.convertedScore}`;
    return kA.localeCompare(kB, 'vi');
  });

  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export async function migrateJsonFiles(): Promise<{
  criteriaUpdated: number;
  rulesRemoved: number;
}> {
  const dbDir = path.resolve(__dirname, '../../../database');
  const criteriaPath = path.join(dbDir, 'talented-engineer-management.evaluation_criteria.json');
  const rulesPath = path.join(dbDir, 'talented-engineer-management.scoring_rules.json');

  if (!fs.existsSync(criteriaPath) || !fs.existsSync(rulesPath)) {
    console.log('JSON files not found at', dbDir);
    return { criteriaUpdated: 0, rulesRemoved: 0 };
  }

  const criteria: CriterionDoc[] = JSON.parse(fs.readFileSync(criteriaPath, 'utf8'));
  const rules: RuleDoc[] = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));

  const rulesByCriterionId = new Map<string, RuleDoc[]>();
  for (const rule of rules) {
    const list = rulesByCriterionId.get(rule.evaluationCriterionId) ?? [];
    list.push(rule);
    rulesByCriterionId.set(rule.evaluationCriterionId, list);
  }

  const hashToSourceId = new Map<string, string>();
  const rulesToRemoveCriterionIds = new Set<string>();

  for (const criterion of criteria) {
    const criterionRules = rulesByCriterionId.get(criterion._id) ?? [];
    const hash = computeRulesHash(criterionRules);
    criterion.rulesContentHash = hash;

    if (hash) {
      if (hashToSourceId.has(hash)) {
        const sourceId = hashToSourceId.get(hash)!;
        criterion.rulesSourceCriterionId = sourceId;
        rulesToRemoveCriterionIds.add(criterion._id);
      } else {
        hashToSourceId.set(hash, criterion._id);
        criterion.rulesSourceCriterionId = null;
      }
    } else {
      criterion.rulesSourceCriterionId = null;
    }
  }

  const newRules = rules.filter((r) => !rulesToRemoveCriterionIds.has(r.evaluationCriterionId));

  fs.writeFileSync(criteriaPath, JSON.stringify(criteria, null, 2), 'utf8');
  fs.writeFileSync(rulesPath, JSON.stringify(newRules, null, 2), 'utf8');

  console.log(
    `Updated ${criteria.length} criteria in JSON, removed ${rules.length - newRules.length} duplicated rules (remaining: ${newRules.length}).`,
  );
  return {
    criteriaUpdated: criteria.length,
    rulesRemoved: rules.length - newRules.length,
  };
}

export async function migrateMongo(uri: string): Promise<void> {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db();
    const criteriaCol = db.collection<CriterionDoc>('evaluation_criteria');
    const rulesCol = db.collection<RuleDoc>('scoring_rules');

    const criteria = await criteriaCol.find().toArray();
    const rules = await rulesCol.find().toArray();

    const rulesByCriterionId = new Map<string, RuleDoc[]>();
    for (const rule of rules) {
      const list = rulesByCriterionId.get(rule.evaluationCriterionId) ?? [];
      list.push(rule);
      rulesByCriterionId.set(rule.evaluationCriterionId, list);
    }

    const hashToSourceId = new Map<string, string>();
    const rulesToRemoveCriterionIds = new Set<string>();

    for (const criterion of criteria) {
      const criterionRules = rulesByCriterionId.get(criterion._id) ?? [];
      const hash = computeRulesHash(criterionRules);

      let sourceId: string | null = null;
      if (hash) {
        if (hashToSourceId.has(hash)) {
          sourceId = hashToSourceId.get(hash)!;
          rulesToRemoveCriterionIds.add(criterion._id);
        } else {
          hashToSourceId.set(hash, criterion._id);
        }
      }

      await criteriaCol.updateOne(
        { _id: criterion._id },
        {
          $set: {
            rulesContentHash: hash,
            rulesSourceCriterionId: sourceId,
          },
        },
      );
    }

    if (rulesToRemoveCriterionIds.size > 0) {
      const deleteResult = await rulesCol.deleteMany({
        evaluationCriterionId: { $in: Array.from(rulesToRemoveCriterionIds) },
      });
      console.log(`Deleted ${deleteResult.deletedCount} duplicated rules from MongoDB.`);
    }

    await criteriaCol.createIndex({ rulesContentHash: 1 });
    await criteriaCol.createIndex({ rulesSourceCriterionId: 1 });

    console.log('MongoDB migration completed.');
  } catch (err) {
    console.warn('MongoDB migration skipped or failed (MongoDB might not be running locally):', err);
  } finally {
    await client.close();
  }
}

async function run() {
  await migrateJsonFiles();
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/talented-engineer-management';
  await migrateMongo(mongoUri);
}

if (require.main === module) {
  run().catch(console.error);
}
