/*
 * Manual MongoDB repair for legacy shared scoring rules.
 *
 * How to use
 * 1. Back up the Atlas database.
 * 2. Open a MongoDB Playground / mongosh session connected to the target database.
 * 3. Paste this entire file and run it.
 * 4. Read the printed UNRESOLVED list. Those criteria have already lost their
 *    source rules and must be configured again through the application.
 *
 * This script is idempotent:
 * - It copies rules to a criterion only while rulesSourceCriterionId is present.
 * - A successful rerun sees the detached criterion and does not create duplicates.
 * - It never deletes rules or criteria.
 */

const criteria = db.getCollection('evaluation_criteria');
const rules = db.getCollection('scoring_rules');

function newStringId() {
  return 'xxxxxxxx-xxxx-7xxx-8xxx-xxxxxxxxxxxx'.replace(/[x]/g, () => {
    return Math.floor(Math.random() * 16).toString(16);
  });
}

function hasRulesHash(criterion) {
  return typeof criterion.rulesContentHash === 'string' && criterion.rulesContentHash.length > 0;
}

const summary = {
  detachedConfigOnly: 0,
  detachedExistingSnapshot: 0,
  rulesCloned: 0,
  unresolved: [],
};

criteria.find({ rulesSourceCriterionId: { $type: 'string', $ne: '' } }).forEach((criterion) => {
  const ownRules = rules.find({ evaluationCriterionId: criterion._id }).toArray();
  const sourceRules = ownRules.length > 0
    ? ownRules
    : rules.find({ evaluationCriterionId: criterion.rulesSourceCriterionId }).toArray();

  if (sourceRules.length > 0) {
    if (ownRules.length === 0) {
      const now = new Date();
      rules.insertMany(sourceRules.map((sourceRule) => ({
        ...sourceRule,
        _id: newStringId(),
        evaluationCriterionId: criterion._id,
        createdAt: now,
        updatedAt: now,
      })));
      summary.rulesCloned += sourceRules.length;
    } else {
      summary.detachedExistingSnapshot += 1;
    }

    criteria.updateOne(
      { _id: criterion._id },
      { $set: { rulesSourceCriterionId: null } },
    );
    return;
  }

  // GPA, credit and professional-training criteria are configuration-driven;
  // they validly have no scoring_rules records, so only detach the stale link.
  if (!hasRulesHash(criterion)) {
    criteria.updateOne(
      { _id: criterion._id },
      { $set: { rulesSourceCriterionId: null } },
    );
    summary.detachedConfigOnly += 1;
    return;
  }

  // Do not destroy evidence of the broken legacy link. The rule definitions
  // cannot be reconstructed from a hash, so this criterion must be reconfigured.
  summary.unresolved.push({
    criterionId: criterion._id,
    criterionName: criterion.name,
    criterionCode: criterion.code,
    versionId: criterion.scoringRuleSetVersionId,
    missingSourceCriterionId: criterion.rulesSourceCriterionId,
  });
});

printjson({
  message: 'Legacy scoring-rule snapshot repair completed.',
  ...summary,
});

if (summary.unresolved.length > 0) {
  print('\nThe criteria below have no recoverable source rules. Reconfigure and save each one in the UI:');
  printjson(summary.unresolved);
}
