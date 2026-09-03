import 'dotenv/config';

import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { MongoClient } from 'mongodb';
import { v7 as uuidv7 } from 'uuid';

interface CriterionDoc {
  _id: string;
  scoringRuleSetVersionId: string;
  code: string;
  name: string;
  rulesContentHash?: string | null;
  rulesSourceCriterionId?: string | null;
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

interface MigrationResult {
  criteriaUpdated: number;
  rulesCloned: number;
  unresolvedCriteria: number;
}

function extractValue(value: any): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'object' && '$numberDecimal' in value) {
    return String(value.$numberDecimal).trim();
  }
  return String(value).trim();
}

function computeRulesHash(rules: RuleDoc[]): string | null {
  if (rules.length === 0) {
    return null;
  }
  const normalized = rules.map((rule) => ({
    ruleType: String(rule.ruleType).trim().toUpperCase(),
    metricCode: String(rule.metricCode).trim().toUpperCase(),
    minValue: extractValue(rule.minValue),
    minInclusive: rule.minInclusive ?? null,
    maxValue: extractValue(rule.maxValue),
    maxInclusive: rule.maxInclusive ?? null,
    categoryValue: rule.categoryValue ? String(rule.categoryValue).trim() : null,
    convertedScore: extractValue(rule.convertedScore) ?? '0',
  }));

  normalized.sort((a, b) => {
    const keyA = `${a.metricCode}::${a.ruleType}::${a.categoryValue ?? ''}::${a.minValue ?? ''}::${a.maxValue ?? ''}::${a.convertedScore}`;
    const keyB = `${b.metricCode}::${b.ruleType}::${b.categoryValue ?? ''}::${b.minValue ?? ''}::${b.maxValue ?? ''}::${b.convertedScore}`;
    return keyA.localeCompare(keyB, 'vi');
  });

  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function cloneRules(rules: RuleDoc[], criterionId: string, now: Date): RuleDoc[] {
  return rules.map((rule) => ({
    ...rule,
    _id: uuidv7(),
    evaluationCriterionId: criterionId,
    createdAt: now,
    updatedAt: now,
  }));
}

function groupRulesByCriterion(rules: RuleDoc[]): Map<string, RuleDoc[]> {
  const grouped = new Map<string, RuleDoc[]>();
  for (const rule of rules) {
    const criterionRules = grouped.get(rule.evaluationCriterionId) ?? [];
    criterionRules.push(rule);
    grouped.set(rule.evaluationCriterionId, criterionRules);
  }
  return grouped;
}

/**
 * This migration used to deduplicate rules by making multiple versioned criteria
 * point at one mutable owner. That breaks immutable scoring snapshots: removing the
 * owner version can also remove rules still needed by newer versions.
 *
 * Keep the filename for compatibility with existing deployment commands, but make
 * the operation idempotently expand legacy links into independently owned snapshots.
 */
export async function migrateJsonFiles(): Promise<MigrationResult> {
  const dbDir = path.resolve(__dirname, '../../../database');
  const criteriaPath = path.join(dbDir, 'talented-engineer-management.evaluation_criteria.json');
  const rulesPath = path.join(dbDir, 'talented-engineer-management.scoring_rules.json');

  if (!fs.existsSync(criteriaPath) || !fs.existsSync(rulesPath)) {
    console.log('JSON files not found at', dbDir);
    return { criteriaUpdated: 0, rulesCloned: 0, unresolvedCriteria: 0 };
  }

  const criteria: CriterionDoc[] = JSON.parse(fs.readFileSync(criteriaPath, 'utf8'));
  const rules: RuleDoc[] = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
  const rulesByCriterionId = groupRulesByCriterion(rules);
  let criteriaUpdated = 0;
  let rulesCloned = 0;
  let unresolvedCriteria = 0;

  for (const criterion of criteria) {
    const ownRules = rulesByCriterionId.get(criterion._id) ?? [];
    if (!criterion.rulesSourceCriterionId) {
      if (ownRules.length > 0) {
        criterion.rulesContentHash = computeRulesHash(ownRules);
      } else if (criterion.rulesContentHash) {
        unresolvedCriteria += 1;
        console.warn(
          `Cannot recover rules for criterion ${criterion._id} (${criterion.name}): owned rules are missing.`,
        );
      }
      continue;
    }

    // Prefer already cloned own rules so rerunning after a partial migration is safe.
    const sourceRules =
      ownRules.length > 0
        ? ownRules
        : (rulesByCriterionId.get(criterion.rulesSourceCriterionId) ?? []);
    if (sourceRules.length === 0) {
      unresolvedCriteria += 1;
      console.warn(
        `Cannot recover rules for criterion ${criterion._id} (${criterion.name}): source ${criterion.rulesSourceCriterionId} has no rules.`,
      );
      continue;
    }

    if (ownRules.length === 0) {
      const clonedRules = cloneRules(sourceRules, criterion._id, new Date());
      rules.push(...clonedRules);
      rulesByCriterionId.set(criterion._id, clonedRules);
      rulesCloned += clonedRules.length;
    }
    criterion.rulesContentHash = computeRulesHash(sourceRules);
    criterion.rulesSourceCriterionId = null;
    criteriaUpdated += 1;
  }

  fs.writeFileSync(criteriaPath, JSON.stringify(criteria, null, 2), 'utf8');
  fs.writeFileSync(rulesPath, JSON.stringify(rules, null, 2), 'utf8');

  console.log(
    `Expanded JSON snapshots: ${criteriaUpdated} criteria detached, ${rulesCloned} rules cloned, ${unresolvedCriteria} criteria unresolved.`,
  );
  return { criteriaUpdated, rulesCloned, unresolvedCriteria };
}

export async function migrateMongo(uri: string): Promise<MigrationResult> {
  const client = new MongoClient(uri);
  let criteriaUpdated = 0;
  let rulesCloned = 0;
  let unresolvedCriteria = 0;
  try {
    await client.connect();
    const db = client.db();
    const criteriaCollection = db.collection<CriterionDoc>('evaluation_criteria');
    const rulesCollection = db.collection<RuleDoc>('scoring_rules');
    const criteria = await criteriaCollection.find().toArray();
    const rules = await rulesCollection.find().toArray();
    const rulesByCriterionId = groupRulesByCriterion(rules);

    for (const criterion of criteria) {
      const ownRules = rulesByCriterionId.get(criterion._id) ?? [];
      if (!criterion.rulesSourceCriterionId) {
        if (ownRules.length > 0) {
          await criteriaCollection.updateOne(
            { _id: criterion._id },
            { $set: { rulesContentHash: computeRulesHash(ownRules) } },
          );
        } else if (criterion.rulesContentHash) {
          unresolvedCriteria += 1;
          console.warn(
            `Cannot recover rules for criterion ${criterion._id} (${criterion.name}): owned rules are missing.`,
          );
        }
        continue;
      }

      // Prefer already cloned own rules so a rerun never creates duplicates.
      const sourceRules =
        ownRules.length > 0
          ? ownRules
          : (rulesByCriterionId.get(criterion.rulesSourceCriterionId) ?? []);
      if (sourceRules.length === 0) {
        unresolvedCriteria += 1;
        console.warn(
          `Cannot recover rules for criterion ${criterion._id} (${criterion.name}): source ${criterion.rulesSourceCriterionId} has no rules.`,
        );
        continue;
      }

      if (ownRules.length === 0) {
        const clonedRules = cloneRules(sourceRules, criterion._id, new Date());
        await rulesCollection.insertMany(clonedRules);
        rulesByCriterionId.set(criterion._id, clonedRules);
        rulesCloned += clonedRules.length;
      }
      await criteriaCollection.updateOne(
        { _id: criterion._id },
        {
          $set: {
            rulesContentHash: computeRulesHash(sourceRules),
            rulesSourceCriterionId: null,
          },
        },
      );
      criteriaUpdated += 1;
    }

    await criteriaCollection.createIndex({ rulesContentHash: 1 });
    await criteriaCollection.createIndex({ rulesSourceCriterionId: 1 });
    console.log(
      `Expanded MongoDB snapshots: ${criteriaUpdated} criteria detached, ${rulesCloned} rules cloned, ${unresolvedCriteria} criteria unresolved.`,
    );
  } catch (error) {
    console.error('MongoDB snapshot migration failed:', error);
    throw error;
  } finally {
    await client.close();
  }
  return { criteriaUpdated, rulesCloned, unresolvedCriteria };
}

async function run() {
  if (process.argv.includes('--json')) {
    await migrateJsonFiles();
  }
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27017/talented-engineer-management';
  await migrateMongo(mongoUri);
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
