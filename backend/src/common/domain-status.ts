import type { ApplicationStatus as ApplicationSchemaStatus } from '../achievements/schemas/application.schema';
import type { EvaluationCycleEntity } from '../achievements/schemas/program-cycle.schema';
import type { AuthUserEntity } from '../auth/schemas/auth-user.schema';
import type { DelegationEntity } from '../auth/schemas/delegation.schema';
import type { RoleEntity } from '../auth/schemas/role.schema';
import type { ProgramEnrollmentStatus } from '../enrollments/enrollments.types';
import type { ExtractionJobStatus } from '../extraction/extraction.types';
import type { ProgramStatus as ProgramSchemaStatus } from '../programs/schemas/program.schema';
import type { RuleSetVersionStatus } from '../scoring/scoring.types';

/**
 * Canonical domain status aliases (backward-compatible).
 *
 * Every alias re-exports the value set already enforced by its owning schema —
 * no enum values are changed here, so legacy Mongo records keep loading.
 * New code should import statuses from this module instead of scattering
 * inline `'ACTIVE' | ...` unions.
 */

/** Application lifecycle (applications collection). */
export type ApplicationStatus = ApplicationSchemaStatus;

/** Roster enrollment lifecycle (program_enrollments collection). */
export type EnrollmentStatus = ProgramEnrollmentStatus;

/** Evaluation cycle lifecycle (program_cycles collection). */
export type CycleStatus = EvaluationCycleEntity['status'];

/** Extraction pipeline job lifecycle (extraction_jobs collection). */
export type JobStatus = ExtractionJobStatus;

/** Scoring rule-set version lifecycle (scoring_set_versions collection). */
export type VersionStatus = RuleSetVersionStatus;

/** Training program lifecycle (programs collection). */
export type ProgramStatus = ProgramSchemaStatus;

/** User account lifecycle (users collection). */
export type AccountStatus = AuthUserEntity['status'];

/** Role lifecycle (roles collection). */
export type RoleStatus = RoleEntity['status'];

/** Delegation lifecycle (delegations collection). */
export type DelegationStatus = DelegationEntity['status'];
