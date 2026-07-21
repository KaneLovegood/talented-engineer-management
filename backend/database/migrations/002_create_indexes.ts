import type { Db, IndexSpecification } from 'mongodb';

import type { Migration } from './migration';

type IndexDefinition = { collection: string; key: IndexSpecification; options: Record<string, unknown> };

const indexes: IndexDefinition[] = [
  { collection: 'users', key: { institutional_code: 1 }, options: { unique: true, name: 'uq_users_institutional_code' } },
  { collection: 'users', key: { institutional_email: 1 }, options: { unique: true, name: 'uq_users_institutional_email' } },
  { collection: 'student_profiles', key: { user_id: 1 }, options: { unique: true, name: 'uq_student_profiles_user_id' } },
  { collection: 'staff_profiles', key: { user_id: 1 }, options: { unique: true, name: 'uq_staff_profiles_user_id' } },
  { collection: 'organizational_units', key: { code: 1 }, options: { unique: true, name: 'uq_organizational_units_code' } },
  { collection: 'majors', key: { code: 1 }, options: { unique: true, name: 'uq_majors_code' } },
  { collection: 'programs', key: { code: 1 }, options: { unique: true, name: 'uq_programs_code' } },
  { collection: 'program_versions', key: { program_id: 1, version_code: 1 }, options: { unique: true, name: 'uq_program_versions_program_version' } },
  { collection: 'courses', key: { code: 1 }, options: { unique: true, name: 'uq_courses_code' } },
  { collection: 'program_courses', key: { program_version_id: 1, course_id: 1 }, options: { unique: true, name: 'uq_program_courses_version_course' } },
  { collection: 'scoring_rule_sets', key: { program_id: 1, code: 1 }, options: { unique: true, name: 'uq_scoring_rule_sets_program_code' } },
  { collection: 'scoring_rule_versions', key: { rule_set_id: 1, version_number: 1 }, options: { unique: true, name: 'uq_scoring_rule_versions_version' } },
  { collection: 'evaluation_criteria', key: { scoring_rule_version_id: 1, code: 1 }, options: { unique: true, name: 'uq_evaluation_criteria_version_code' } },
  { collection: 'evaluation_cycles', key: { code: 1 }, options: { unique: true, name: 'uq_evaluation_cycles_code' } },
  { collection: 'applications', key: { application_no: 1 }, options: { unique: true, name: 'uq_applications_application_no' } },
  { collection: 'applications', key: { evaluation_cycle_id: 1, student_id: 1 }, options: { unique: true, name: 'uq_applications_cycle_student' } },
  { collection: 'application_achievements', key: { application_id: 1, source_achievement_id: 1 }, options: { unique: true, name: 'uq_application_achievements_source' } },
  { collection: 'application_achievement_revisions', key: { application_achievement_id: 1, revision_number: 1 }, options: { unique: true, name: 'uq_application_achievement_revisions_revision' } },
  { collection: 'student_term_results', key: { student_id: 1, academic_term_id: 1 }, options: { unique: true, name: 'uq_student_term_results_student_term' } },
  { collection: 'program_enrollments', key: { student_id: 1, program_version_id: 1 }, options: { unique: true, partialFilterExpression: { status: { $in: ['ACTIVE', 'PROBATION', 'SUSPENDED'] } }, name: 'uq_program_enrollments_active' } },
  { collection: 'applications', key: { evaluation_cycle_id: 1, workflow_status: 1 }, options: { name: 'ix_applications_cycle_status' } },
  { collection: 'applications', key: { evaluation_cycle_id: 1, total_final_score: -1 }, options: { name: 'ix_applications_cycle_score' } },
  { collection: 'applications', key: { student_id: 1, created_at: -1 }, options: { name: 'ix_applications_student_created' } },
  { collection: 'student_achievements', key: { student_id: 1, achievement_type_id: 1, base_verification_status: 1 }, options: { name: 'ix_student_achievements_student_type_status' } },
  { collection: 'application_achievements', key: { application_id: 1, current_review_status: 1 }, options: { name: 'ix_application_achievements_review_status' } },
  { collection: 'achievement_reviews', key: { reviewer_user_id: 1, reviewed_at: -1 }, options: { name: 'ix_achievement_reviews_reviewer' } },
  { collection: 'notifications', key: { user_id: 1, is_read: 1, created_at: -1 }, options: { name: 'ix_notifications_user_read_created' } },
  { collection: 'audit_logs', key: { entity_type: 1, entity_id: 1, created_at: -1 }, options: { name: 'ix_audit_logs_entity_created' } },
  { collection: 'role_assignments', key: { user_id: 1, role_id: 1, status: 1 }, options: { name: 'ix_role_assignments_user_role_status' } },
];

export const migration: Migration = {
  id: '002_create_indexes',
  description: 'Create KSTN unique and performance indexes',
  async up(db: Db): Promise<void> { for (const index of indexes) await db.collection(index.collection).createIndex(index.key, index.options); },
  async down(db: Db): Promise<void> { for (const index of [...indexes].reverse()) await db.collection(index.collection).dropIndex(index.options.name as string).catch(() => undefined); },
};
