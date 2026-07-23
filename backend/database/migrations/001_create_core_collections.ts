import type { Db, Document } from 'mongodb';

import type { Migration } from './migration';

const collections = [
  'users', 'student_profiles', 'staff_profiles', 'email_verification_tokens',
  'password_reset_tokens', 'auth_sessions', 'roles', 'permissions',
  'role_permissions', 'role_assignments', 'organizational_units', 'majors',
  'academic_terms', 'student_term_results', 'programs', 'program_versions',
  'courses', 'program_courses', 'achievement_types', 'student_achievements',
  'files', 'achievement_files', 'scoring_rule_sets', 'scoring_rule_versions',
  'evaluation_criteria', 'scoring_rules', 'evaluation_cycles', 'applications',
  'application_achievements', 'application_achievement_revisions',
  'achievement_reviews', 'application_score_items', 'application_reviews',
  'application_status_history', 'program_enrollments',
  'enrollment_progression_history', 'notifications', 'audit_logs',
] as const;

const validators: Record<string, Document> = {
  users: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'institutional_code', 'institutional_email', 'password_hash', 'person_type', 'status', 'created_at', 'updated_at'],
      properties: {
        _id: { bsonType: 'string' },
        institutional_code: { bsonType: 'string', minLength: 1 },
        institutional_email: { bsonType: 'string', pattern: '^[^@]+@[^@]+$' },
        password_hash: { bsonType: 'string' },
        person_type: { enum: ['STUDENT', 'STAFF'] },
        status: { enum: ['PENDING_VERIFICATION', 'ACTIVE', 'LOCKED', 'DISABLED'] },
        email_verified_at: { bsonType: ['date', 'null'] },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' },
      },
    },
  },
  evaluation_cycles: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'code', 'cycle_type', 'workflow_status', 'program_id', 'scoring_rule_version_id', 'created_at', 'updated_at'],
      properties: {
        _id: { bsonType: 'string' }, code: { bsonType: 'string' },
        cycle_type: { enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'] },
        workflow_status: { enum: ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'UNDER_REVIEW', 'RESULT_READY', 'PUBLISHED', 'CANCELLED'] },
        program_id: { bsonType: 'string' }, scoring_rule_version_id: { bsonType: 'string' },
        created_at: { bsonType: 'date' }, updated_at: { bsonType: 'date' },
      },
    },
  },
  applications: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'application_no', 'evaluation_cycle_id', 'student_id', 'workflow_status', 'created_at', 'updated_at'],
      properties: {
        _id: { bsonType: 'string' }, application_no: { bsonType: 'string' },
        evaluation_cycle_id: { bsonType: 'string' }, student_id: { bsonType: 'string' },
        workflow_status: { enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEEDS_SUPPLEMENT', 'RESUBMITTED', 'SCORED', 'APPROVED', 'REJECTED', 'PUBLISHED', 'CANCELLED'] },
        student_profile_snapshot: { bsonType: ['object', 'null'] },
        created_at: { bsonType: 'date' }, updated_at: { bsonType: 'date' },
      },
    },
  },
  student_achievements: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'student_id', 'achievement_type_id', 'title', 'base_verification_status', 'created_at', 'updated_at'],
      properties: {
        _id: { bsonType: 'string' }, student_id: { bsonType: 'string' }, achievement_type_id: { bsonType: 'string' }, title: { bsonType: 'string' },
        base_verification_status: { enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'] },
        created_at: { bsonType: 'date' }, updated_at: { bsonType: 'date' },
      },
    },
  },
  application_achievement_revisions: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'application_achievement_id', 'revision_number', 'achievement_snapshot', 'created_at'],
      properties: {
        _id: { bsonType: 'string' }, application_achievement_id: { bsonType: 'string' }, revision_number: { bsonType: 'int', minimum: 1 },
        achievement_snapshot: { bsonType: 'object' }, evidence_snapshot: { bsonType: ['object', 'array', 'null'] }, created_at: { bsonType: 'date' },
      },
    },
  },
  application_score_items: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'application_id', 'criterion_id', 'score', 'created_at'],
      properties: {
        _id: { bsonType: 'string' }, application_id: { bsonType: 'string' }, criterion_id: { bsonType: 'string' },
        score: { bsonType: 'decimal' }, created_at: { bsonType: 'date' },
      },
    },
  },
  program_enrollments: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'student_id', 'program_version_id', 'current_kstn_year', 'status', 'created_at', 'updated_at'],
      properties: {
        _id: { bsonType: 'string' }, student_id: { bsonType: 'string' }, program_version_id: { bsonType: 'string' },
        current_kstn_year: { bsonType: 'int', minimum: 1 }, status: { enum: ['ACTIVE', 'PROBATION', 'SUSPENDED', 'REMOVED', 'COMPLETED', 'WITHDRAWN'] },
        created_at: { bsonType: 'date' }, updated_at: { bsonType: 'date' },
      },
    },
  },
  enrollment_progression_history: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'enrollment_id', 'evaluation_cycle_id', 'from_kstn_year', 'decision', 'effective_at', 'created_at'],
      properties: {
        _id: { bsonType: 'string' }, enrollment_id: { bsonType: 'string' }, evaluation_cycle_id: { bsonType: 'string' },
        from_kstn_year: { bsonType: 'int', minimum: 1 }, to_kstn_year: { bsonType: ['int', 'null'] }, decision: { bsonType: 'string' },
        effective_at: { bsonType: 'date' }, created_at: { bsonType: 'date' },
      },
    },
  },
};

export const migration: Migration = {
  id: '001_create_core_collections',
  description: 'Create KSTN collections and critical MongoDB validators',
  async up(db: Db): Promise<void> {
    for (const name of collections) {
      try {
        await db.createCollection(name, validators[name] ? { validator: validators[name], validationLevel: 'strict', validationAction: 'error' } : undefined);
      } catch (error: unknown) {
        if (!(error instanceof Error) || !error.message.includes('already exists')) throw error;
        if (validators[name]) await db.command({ collMod: name, validator: validators[name], validationLevel: 'strict', validationAction: 'error' });
      }
    }
  },
  async down(db: Db): Promise<void> {
    for (const name of [...collections].reverse()) await db.collection(name).drop().catch(() => undefined);
  },
};
