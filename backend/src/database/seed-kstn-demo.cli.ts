import 'dotenv/config';

import { hash } from 'bcrypt';
import { createAdminClient } from '@supabase/server/core';
import { MongoClient, ObjectId } from 'mongodb';

import { BCRYPT_COST, DEMO_PASSWORD } from '../auth/demo-users.data';
import {
  ACHIEVEMENT_OBJECT_IDS,
  DEMO_ACCOUNTS,
  DEMO_APPLICATIONS,
  DEMO_STUDENTS,
} from './kstn-demo.data';

type SupabaseAdmin = {
  from: (table: string) => {
    upsert: (rows: unknown[], options: { onConflict: string }) => Promise<{ error: unknown }>;
    select: (
      columns: string,
      options?: { count?: 'exact'; head?: boolean },
    ) => {
      eq: (
        column: string,
        value: unknown,
      ) => Promise<{ data: { code: string; id: number }[] | null; error: unknown }>;
    };
  };
};

const roleNames: Record<(typeof DEMO_ACCOUNTS)[number]['role'], string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban lãnh đạo nhà trường',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Đại diện phòng đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Điều phối chương trình KSTN',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Đại diện lãnh đạo khoa',
  FACULTY_ADMINISTRATOR: 'Quản trị khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

const roleCodes = Object.keys(roleNames) as (keyof typeof roleNames)[];
const adminId = DEMO_ACCOUNTS[0].id;
const facultyAdminId = DEMO_ACCOUNTS[1].id;
const majorHeadId = DEMO_ACCOUNTS[2].id;
const coordinatorId = DEMO_ACCOUNTS[3].id;
const eeeFacultyAdminId = DEMO_ACCOUNTS[7].id;

async function upsert(
  supabase: SupabaseAdmin,
  table: string,
  rows: unknown[],
  onConflict: string,
): Promise<void> {
  const { error } = await supabase.from(table).upsert(rows, { onConflict });

  if (error) {
    throw new Error(`Unable to seed ${table}: ${String(error)}`);
  }
}

async function seedSupabase(): Promise<void> {
  const supabase = createAdminClient() as unknown as SupabaseAdmin;
  const passwordHash = await hash(DEMO_PASSWORD, BCRYPT_COST);

  await upsert(
    supabase,
    'users',
    DEMO_ACCOUNTS.map((account) => ({
      id: account.id,
      username: account.username,
      password_hash: passwordHash,
      email_edu: account.email,
      email_verified: true,
      status: 'ACTIVE',
      created_at: '2025-08-01T00:00:00.000Z',
    })),
    'id',
  );
  await upsert(
    supabase,
    'roles',
    roleCodes.map((code) => ({ code, name: roleNames[code] })),
    'code',
  );

  const roleIds = new Map<string, number>();
  for (const code of roleCodes) {
    const { data, error } = await supabase.from('roles').select('id,code').eq('code', code);
    const role = data?.[0];
    if (error || !role) {
      throw new Error(`Unable to resolve role ${code}.`);
    }
    roleIds.set(role.code, role.id);
  }

  await upsert(
    supabase,
    'user_roles',
    DEMO_ACCOUNTS.map((account) => ({
      user_id: account.id,
      role_id: roleIds.get(account.role),
    })),
    'user_id,role_id',
  );
  await upsert(
    supabase,
    'faculties',
    [
      { id: 1001, name: 'Khoa Công nghệ Thông tin', admin_id: facultyAdminId },
      { id: 1002, name: 'Khoa Công nghệ Điện', admin_id: eeeFacultyAdminId },
    ],
    'id',
  );
  await upsert(
    supabase,
    'majors',
    [
      { id: 2001, name: 'Kỹ thuật phần mềm', faculty_id: 1001 },
      { id: 2002, name: 'Công nghệ thông tin', faculty_id: 1001 },
      { id: 2003, name: 'Công nghệ kỹ thuật điện, điện tử', faculty_id: 1002 },
    ],
    'id',
  );
  await upsert(
    supabase,
    'talented_programs',
    [
      { id: 3001, major_id: 2001, name: 'KSTN Kỹ thuật phần mềm', cohort: 2024, total_kstn_years: 3 },
      { id: 3002, major_id: 2002, name: 'KSTN Công nghệ thông tin', cohort: 2025, total_kstn_years: 3 },
      { id: 3003, major_id: 2003, name: 'KSTN Điện - Điện tử', cohort: 2025, total_kstn_years: 3 },
    ],
    'id',
  );
  await upsert(
    supabase,
    'program_reviewers',
    [
      { id: 1, program_id: 3001, user_id: majorHeadId, status: 'ACTIVE', assigned_at: '2025-08-01T00:00:00.000Z', ended_at: null },
      { id: 2, program_id: 3001, user_id: coordinatorId, status: 'ACTIVE', assigned_at: '2025-08-01T00:00:00.000Z', ended_at: null },
    ],
    'id',
  );
  await upsert(
    supabase,
    'students',
    DEMO_STUDENTS.map((student) => ({
      user_id: student.userId,
      student_code: DEMO_ACCOUNTS.find((account) => account.id === student.userId)?.username,
      major_id: student.majorId,
      current_uni_year: student.currentUniversityYear,
    })),
    'user_id',
  );
  await upsert(
    supabase,
    'kstn_enrollments',
    [
      { id: '20000000-0000-4000-8000-000000000001', student_id: DEMO_STUDENTS[0].userId, program_id: 3001, current_kstn_year: 1, status: 'ACTIVE', enrolled_at: '2026-06-30T00:00:00.000Z', ended_at: null },
      { id: '20000000-0000-4000-8000-000000000002', student_id: DEMO_STUDENTS[1].userId, program_id: 3001, current_kstn_year: 1, status: 'ACTIVE', enrolled_at: '2026-06-30T00:00:00.000Z', ended_at: null },
      { id: '20000000-0000-4000-8000-000000000003', student_id: DEMO_STUDENTS[2].userId, program_id: 3001, current_kstn_year: 1, status: 'ACTIVE', enrolled_at: '2026-06-30T00:00:00.000Z', ended_at: null },
      { id: '20000000-0000-4000-8000-000000000004', student_id: DEMO_STUDENTS[5].userId, program_id: 3001, current_kstn_year: 3, status: 'COMPLETED', enrolled_at: '2023-09-01T00:00:00.000Z', ended_at: '2026-06-30T00:00:00.000Z' },
    ],
    'id',
  );
  await upsert(
    supabase,
    'achievement_types',
    [
      { id: 1, code: 'GPA', name: 'Điểm trung bình tích lũy', is_active: true },
      { id: 2, code: 'SCIENTIFIC_PUBLICATION', name: 'Công bố khoa học', is_active: true },
      { id: 3, code: 'RESEARCH_PROJECT', name: 'Đề tài nghiên cứu', is_active: true },
      { id: 4, code: 'FOREIGN_LANGUAGE_CERTIFICATE', name: 'Chứng chỉ ngoại ngữ', is_active: true },
      { id: 5, code: 'ACADEMIC_AWARD', name: 'Giải thưởng học thuật', is_active: true },
      { id: 6, code: 'COMPETITION_AWARD', name: 'Giải thưởng cuộc thi', is_active: true },
      { id: 7, code: 'OTHER', name: 'Thành tích khác', is_active: true },
    ],
    'id',
  );
  await upsert(
    supabase,
    'evaluation_batches',
    [
      { id: 4001, program_id: 3001, name: 'Tuyển sinh KSTN 2025-2026', batch_type: 'ADMISSION', target_quota: 3, req_uni_year: 2, req_current_kstn_year: null, target_kstn_year: 1, status: 'CLOSED', registration_start_at: '2026-04-01T00:00:00.000Z', registration_end_at: '2026-04-30T00:00:00.000Z', review_start_at: '2026-05-01T00:00:00.000Z', review_end_at: '2026-06-15T00:00:00.000Z' },
      { id: 4002, program_id: 3001, name: 'Xét chuyển năm KSTN 2026-2027', batch_type: 'PROMOTION', target_quota: 3, req_uni_year: 3, req_current_kstn_year: 1, target_kstn_year: 2, status: 'REVIEWING', registration_start_at: '2026-07-01T00:00:00.000Z', registration_end_at: '2026-07-20T00:00:00.000Z', review_start_at: '2026-07-21T00:00:00.000Z', review_end_at: '2026-08-20T00:00:00.000Z' },
      { id: 4003, program_id: 3002, name: 'Tuyển sinh KSTN 2026-2027', batch_type: 'ADMISSION', target_quota: 20, req_uni_year: 2, req_current_kstn_year: null, target_kstn_year: 1, status: 'OPEN', registration_start_at: '2026-07-15T00:00:00.000Z', registration_end_at: '2026-08-15T00:00:00.000Z', review_start_at: '2026-08-16T00:00:00.000Z', review_end_at: '2026-09-15T00:00:00.000Z' },
      { id: 4004, program_id: 3001, name: 'Hoàn thành KSTN 2025-2026', batch_type: 'COMPLETION', target_quota: null, req_uni_year: 4, req_current_kstn_year: 3, target_kstn_year: null, status: 'CLOSED', registration_start_at: '2026-04-01T00:00:00.000Z', registration_end_at: '2026-04-30T00:00:00.000Z', review_start_at: '2026-05-01T00:00:00.000Z', review_end_at: '2026-06-15T00:00:00.000Z' },
    ],
    'id',
  );
  await upsert(
    supabase,
    'applications',
    DEMO_APPLICATIONS.map((application) => ({
      id: application.id,
      student_id: application.studentId,
      batch_id: application.batchId,
      status: application.status,
      result: application.result,
      total_score: application.totalScore,
      rank: application.rank,
      snapshot_uni_year: application.universityYear,
      snapshot_kstn_year: application.kstnYear,
    })),
    'id',
  );
  await upsert(
    supabase,
    'audit_logs',
    [
      { id: 5001, target_type: 'APPLICATION', target_id: DEMO_APPLICATIONS[0].id, reviewer_id: coordinatorId, action: 'APPROVE', old_value: 'UNDER_REVIEW', new_value: 'SCORED', reason_comment: 'Hồ sơ và minh chứng hợp lệ.', created_at: '2026-05-20T08:00:00.000Z' },
      { id: 5002, target_type: 'APPLICATION', target_id: DEMO_APPLICATIONS[0].id, reviewer_id: majorHeadId, action: 'OVERRIDE_SCORE', old_value: '16', new_value: '18', reason_comment: 'Xác nhận cộng điểm công bố quốc tế theo minh chứng đã duyệt.', created_at: '2026-05-25T08:00:00.000Z' },
      { id: 5003, target_type: 'APPLICATION', target_id: DEMO_APPLICATIONS[4].id, reviewer_id: majorHeadId, action: 'REJECT', old_value: 'UNDER_REVIEW', new_value: 'REJECTED', reason_comment: 'Minh chứng GPA không hợp lệ và quá thời hạn bổ sung.', created_at: '2026-05-26T08:00:00.000Z' },
      { id: 5004, target_type: 'ACHIEVEMENT', target_id: ACHIEVEMENT_OBJECT_IDS.student105Language, reviewer_id: coordinatorId, action: 'REJECT', old_value: 'PENDING', new_value: 'NEEDS_SUPPLEMENT', reason_comment: 'Vui lòng bổ sung bản sao chứng chỉ còn hiệu lực.', created_at: '2026-07-24T08:00:00.000Z' },
    ],
    'id',
  );
  await upsert(
    supabase,
    'outbox_events',
    DEMO_APPLICATIONS.filter((application) => application.status !== 'DRAFT').map((application, index) => ({
      id: 6001 + index,
      aggregate_type: 'APPLICATION_SNAPSHOT',
      aggregate_id: application.id,
      payload: { application_id: application.id, batch_id: application.batchId },
      status: 'PROCESSED',
      created_at: '2026-07-26T00:00:00.000Z',
    })),
    'id',
  );
}

function achievement(
  id: string,
  studentId: string,
  achievementType: string,
  name: string,
  valueOrLevel: string | number,
  status: string,
  reviewerComment?: string,
) {
  return {
    _id: new ObjectId(id),
    student_id: studentId,
    achievement_type: achievementType,
    name,
    value_or_level: valueOrLevel,
    evidence_url: `https://demo-files.example.edu.vn/kstn/${id}.pdf`,
    attained_date: new Date('2026-04-15T00:00:00.000Z'),
    status,
    reviewer_id: status === 'DRAFT' ? null : coordinatorId,
    reviewer_comment: reviewerComment ?? null,
    reviewed_at: status === 'DRAFT' || status === 'PENDING' ? null : new Date('2026-05-20T00:00:00.000Z'),
    version_history:
      status === 'NEEDS_SUPPLEMENT'
        ? [{ updated_at: new Date('2026-07-24T00:00:00.000Z'), updated_by: coordinatorId, old_status: 'PENDING', new_status: 'NEEDS_SUPPLEMENT', old_evidence_url: null, new_evidence_url: `https://demo-files.example.edu.vn/kstn/${id}.pdf` }]
        : [],
  };
}

async function seedMongo(): Promise<void> {
  const mongoUrl = process.env.MONGODB_URI;
  if (!mongoUrl) throw new Error('MONGODB_URI must be configured.');

  const client = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 15_000 });
  await client.connect();
  try {
    const db = client.db(process.env.MONGODB_DATABASE);
    const users = db.collection('users');
    const achievements = db.collection('student_achievements');
    const rules = db.collection('batch_scoring_rules');
    const snapshots = db.collection('application_snapshots');
    const passwordHash = await hash(DEMO_PASSWORD, BCRYPT_COST);
    const now = new Date();

    await Promise.all([
      users.createIndex({ institutionalCode: 1 }, { unique: true }),
      users.createIndex({ institutionalEmail: 1 }, { unique: true }),
      achievements.createIndex({ student_id: 1, status: 1 }),
      rules.createIndex({ batch_id: 1 }, { unique: true }),
      snapshots.createIndex({ application_id: 1 }, { unique: true }),
    ]);
    await users.bulkWrite(
      DEMO_ACCOUNTS.map((account) => ({
        updateOne: {
          filter: { institutionalCode: account.username },
          update: { $set: { institutionalCode: account.username, institutionalEmail: account.email, name: account.name, role: account.role, relationalUserId: account.id, passwordHash, status: 'ACTIVE', updatedAt: now }, $setOnInsert: { createdAt: now } },
          upsert: true,
        },
      })),
    );
    const documents = [
      achievement(ACHIEVEMENT_OBJECT_IDS.student101Gpa, DEMO_STUDENTS[0].userId, 'GPA', 'Điểm trung bình tích lũy', 3.6, 'APPROVED', 'Đủ điều kiện quy đổi điểm.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student101Publication, DEMO_STUDENTS[0].userId, 'SCIENTIFIC_PUBLICATION', 'Bài báo hội nghị quốc tế về AI', 'INTERNATIONAL_CONFERENCE', 'APPROVED', 'Minh chứng công bố hợp lệ.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student101Language, DEMO_STUDENTS[0].userId, 'FOREIGN_LANGUAGE_CERTIFICATE', 'IELTS 7.0', 'IELTS_7_0', 'PENDING'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student102Gpa, DEMO_STUDENTS[1].userId, 'GPA', 'Điểm trung bình tích lũy', 3.7, 'APPROVED', 'Đủ điều kiện quy đổi điểm.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student102Research, DEMO_STUDENTS[1].userId, 'RESEARCH_PROJECT', 'Đề tài IoT thông minh', 'SCHOOL_LEVEL', 'APPROVED', 'Quyết định nghiệm thu hợp lệ.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student103Gpa, DEMO_STUDENTS[2].userId, 'GPA', 'Điểm trung bình tích lũy', 3.8, 'APPROVED', 'Đủ điều kiện quy đổi điểm.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student103Award, DEMO_STUDENTS[2].userId, 'ACADEMIC_AWARD', 'Giải ba Olympic Tin học', 'THIRD_PRIZE', 'APPROVED', 'Giấy chứng nhận hợp lệ.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student104Gpa, DEMO_STUDENTS[3].userId, 'GPA', 'Điểm trung bình tích lũy', 3.4, 'APPROVED', 'Đủ điều kiện quy đổi điểm.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student104Competition, DEMO_STUDENTS[3].userId, 'COMPETITION_AWARD', 'Cuộc thi lập trình sinh viên', 'PARTICIPATION', 'REJECTED', 'Chưa có minh chứng cấp giải.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student105Gpa, DEMO_STUDENTS[4].userId, 'GPA', 'Điểm trung bình tích lũy', 3.25, 'PENDING'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student105Language, DEMO_STUDENTS[4].userId, 'FOREIGN_LANGUAGE_CERTIFICATE', 'TOEIC 800', 'TOEIC_800', 'NEEDS_SUPPLEMENT', 'Bổ sung chứng chỉ còn hiệu lực.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student106Gpa, DEMO_STUDENTS[5].userId, 'GPA', 'Điểm trung bình tích lũy', 3.9, 'APPROVED', 'Đủ điều kiện quy đổi điểm.'),
      achievement(ACHIEVEMENT_OBJECT_IDS.student106Publication, DEMO_STUDENTS[5].userId, 'SCIENTIFIC_PUBLICATION', 'Bài báo Scopus Q1', 'SCOPUS_Q1', 'APPROVED', 'Xác thực Scopus thành công.'),
    ];
    await achievements.bulkWrite(documents.map(({ _id, ...document }) => ({ updateOne: { filter: { _id }, update: { $set: document }, upsert: true } })));
    await rules.bulkWrite([4001, 4002, 4003, 4004].map((batchId) => ({ updateOne: { filter: { batch_id: batchId }, update: { $set: { batch_id: batchId, version: 'v1.0-demo', validation_status: 'INCOMPLETE_GPA_3_5_BOUNDARY', rules_list: [{ achievement_type: 'GPA', data_type: 'numeric_range', scoring_rules: [{ min: 3.2, max: 3.3, min_inclusive: true, max_inclusive: true, points: 5 }, { min: 3.3, max: 3.5, min_inclusive: false, max_inclusive: false, points: 8 }, { min: 3.5, max: 4, min_inclusive: false, max_inclusive: true, points: 10 }] }, { achievement_type: 'SCIENTIFIC_PUBLICATION', data_type: 'categorical', scoring_rules: [{ category: 'SCOPUS_Q1', points: 15 }, { category: 'INTERNATIONAL_CONFERENCE', points: 8 }, { category: 'NATIONAL_PUBLICATION', points: 5 }] }], compound_rules: [], business_note: 'GPA exactly 3.5 is deliberately unresolved per KSTN_Agent_Spec_EN.md.' } }, upsert: true } })));
    await snapshots.bulkWrite(
      DEMO_APPLICATIONS.filter((application) => application.status !== 'DRAFT').map((application) => ({
        updateOne: {
          filter: { application_id: application.id },
          update: { $set: { application_id: application.id, batch_id: application.batchId, rule_version_used: 'v1.0-demo', student_snapshot: { current_uni_year: application.universityYear, current_kstn_year: application.kstnYear }, submitted_achievements: [], calculated_scores: { total: application.totalScore, breakdown: [] }, immutable: ['PUBLISHED', 'REJECTED'].includes(application.status), seeded_at: now } },
          upsert: true,
        },
      })),
    );
  } finally {
    await client.close();
  }
}

async function main(): Promise<void> {
  const target = process.argv.slice(2).find((argument) => argument !== '--') ?? 'all';
  if (!['all', 'mongo', 'supabase'].includes(target)) {
    throw new Error('Usage: seed-kstn-demo.cli.ts [all|mongo|supabase]');
  }
  if (target === 'all' || target === 'supabase') await seedSupabase();
  if (target === 'all' || target === 'mongo') await seedMongo();
  console.log(`KSTN demo seed completed for ${target}.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
