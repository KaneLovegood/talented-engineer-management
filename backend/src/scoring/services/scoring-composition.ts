import type { Connection, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { AuditLogDocument } from '../../database/schemas/audit-log.schema';
import type { FacultyDocument } from '../../programs/schemas/faculty.schema';
import type { MajorDocument } from '../../programs/schemas/major.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import type { ScoringRuleDocument } from '../schemas/scoring-rule.schema';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { ScoringValidatorService } from '../scoring-validator.service';
import { ScoringAccess } from './scoring-access';
import { ScoringAccessScope } from './scoring-access-scope';
import { ScoringAudit } from './scoring-audit';
import { ScoringCoordinators } from './scoring-coordinators';
import { CriteriaWrite } from './scoring-criteria-write';
import { CriterionInput } from './scoring-criterion-input';
import { CriterionSnapshot } from './scoring-criterion-snapshot';
import { ScoringReusable } from './scoring-reusable';
import { ScoringReusableScope } from './scoring-reusable-scope';
import { RuleSetsLifecycle } from './scoring-rule-sets-lifecycle';
import { RuleSetsRead } from './scoring-rule-sets-read';
import { RuleSetsWrite } from './scoring-rule-sets-write';
import { ScoringTemplates } from './scoring-templates';
import { ScoringValidationRules } from './scoring-validation-rules';
import { VersionRemoval } from './scoring-version-removal';
import { VersionUsage } from './scoring-version-usage';
import { ScoringVersions } from './scoring-versions';

export interface ScoringCollaboratorsInput {
  applicationModel: Model<ApplicationDocument>;
  auditModel: Model<AuditLogDocument>;
  authUserModel: Model<AuthUserDocument>;
  connection: Connection;
  criterionModel: Model<EvaluationCriterionDocument>;
  evaluationCycleModel: Model<EvaluationCycleDocument>;
  facultyModel: Model<FacultyDocument>;
  majorModel: Model<MajorDocument>;
  programModel: Model<ProgramDocument>;
  requireOwnedRuleSet: (user: AuthUser, id: string) => Promise<ScoringRuleSetDocument>;
  ruleModel: Model<ScoringRuleDocument>;
  ruleSetModel: Model<ScoringRuleSetDocument>;
  validator: ScoringValidatorService;
  versionModel: Model<ScoringRuleSetVersionDocument>;
}

export interface ScoringCollaborators {
  accessScope: ScoringAccessScope;
  coordinators: ScoringCoordinators;
  criteriaWrite: CriteriaWrite;
  criterionInput: CriterionInput;
  reusable: ScoringReusable;
  reusableScope: ScoringReusableScope;
  ruleSetsLifecycle: RuleSetsLifecycle;
  ruleSetsRead: RuleSetsRead;
  ruleSetsWrite: RuleSetsWrite;
  scoringAccess: ScoringAccess;
  scoringAudit: ScoringAudit;
  snapshot: CriterionSnapshot;
  templates: ScoringTemplates;
  validationRules: ScoringValidationRules;
  versionRemoval: VersionRemoval;
  versionUsage: VersionUsage;
  versions: ScoringVersions;
}

/**
 * Composition root của ScoringService: dựng toàn bộ service con theo đúng thứ
 * tự phụ thuộc. Facade chỉ gán vào fields để giữ file dưới 500 dòng.
 */
export function createScoringCollaborators(deps: ScoringCollaboratorsInput): ScoringCollaborators {
  const {
    applicationModel,
    auditModel,
    authUserModel,
    connection,
    criterionModel,
    evaluationCycleModel,
    facultyModel,
    majorModel,
    programModel,
    requireOwnedRuleSet,
    ruleModel,
    ruleSetModel,
    validator,
    versionModel,
  } = deps;

  const scoringAccess = new ScoringAccess();
  const scoringAudit = new ScoringAudit(auditModel);
  const versionUsage = new VersionUsage(criterionModel, evaluationCycleModel, applicationModel);
  const snapshot = new CriterionSnapshot(criterionModel, ruleModel);
  const accessScope = new ScoringAccessScope(
    ruleSetModel,
    versionModel,
    criterionModel,
    programModel,
    facultyModel,
    majorModel,
    evaluationCycleModel,
    applicationModel,
    authUserModel,
    scoringAccess,
    versionUsage,
  );
  const reusableScope = new ScoringReusableScope(
    ruleSetModel,
    versionModel,
    criterionModel,
    facultyModel,
    majorModel,
    scoringAccess,
    accessScope,
  );
  const ruleSetsRead = new RuleSetsRead(
    ruleSetModel,
    versionModel,
    criterionModel,
    scoringAccess,
    accessScope,
    versionUsage,
  );
  const validationRules = new ScoringValidationRules(criterionModel);
  const versionRemoval = new VersionRemoval(
    connection,
    versionModel,
    criterionModel,
    ruleSetModel,
    ruleModel,
    programModel,
    evaluationCycleModel,
    applicationModel,
    scoringAccess,
    accessScope,
    scoringAudit,
    versionUsage,
  );
  const ruleSetsWrite = new RuleSetsWrite(
    connection,
    ruleSetModel,
    versionModel,
    criterionModel,
    scoringAccess,
    reusableScope,
    snapshot,
    scoringAudit,
    ruleSetsRead,
    requireOwnedRuleSet,
  );
  const ruleSetsLifecycle = new RuleSetsLifecycle(
    connection,
    ruleSetModel,
    versionModel,
    criterionModel,
    ruleModel,
    evaluationCycleModel,
    applicationModel,
    scoringAccess,
    accessScope,
    scoringAudit,
    ruleSetsRead,
  );
  const coordinators = new ScoringCoordinators(
    connection,
    ruleSetModel,
    authUserModel,
    scoringAccess,
    accessScope,
    scoringAudit,
    ruleSetsRead,
  );
  const versions = new ScoringVersions(
    connection,
    versionModel,
    criterionModel,
    ruleSetModel,
    ruleModel,
    programModel,
    evaluationCycleModel,
    applicationModel,
    scoringAccess,
    accessScope,
    scoringAudit,
    versionUsage,
    snapshot,
    validator,
    validationRules,
    versionRemoval,
  );
  const criterionInput = new CriterionInput(connection, reusableScope);
  const criteriaWrite = new CriteriaWrite(
    connection,
    criterionModel,
    accessScope,
    validator,
    criterionInput,
    reusableScope,
    snapshot,
    scoringAudit,
    versions,
    ruleSetModel,
  );
  const templates = new ScoringTemplates(
    connection,
    ruleSetModel,
    versionModel,
    criterionModel,
    scoringAccess,
    scoringAudit,
    versionUsage,
    ruleSetsRead,
  );
  const reusable = new ScoringReusable(
    ruleSetModel,
    versionModel,
    criterionModel,
    ruleModel,
    programModel,
    scoringAccess,
    accessScope,
    reusableScope,
    criterionInput,
  );

  return {
    accessScope,
    coordinators,
    criteriaWrite,
    criterionInput,
    reusable,
    reusableScope,
    ruleSetsLifecycle,
    ruleSetsRead,
    ruleSetsWrite,
    scoringAccess,
    scoringAudit,
    snapshot,
    templates,
    validationRules,
    versionRemoval,
    versionUsage,
    versions,
  };
}
