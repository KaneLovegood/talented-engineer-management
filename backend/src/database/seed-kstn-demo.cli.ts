import 'dotenv/config';

import { hash } from 'bcrypt';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Decimal128,
  type Document,
  type Db,
  type Filter,
  MongoClient,
  ObjectId,
} from 'mongodb';

import { BCRYPT_COST, DEMO_PASSWORD, DEMO_USERS } from '../auth/demo-users.data';
import {
  K18_ADMISSION_CRITERIA_PROFILE,
  YEAR_1_CRITERIA_PROFILE,
  YEAR_2_CRITERIA_PROFILE,
} from '../programs/criteria-profile.seed-data';

const DAY = 24 * 60 * 60 * 1_000;
const SEEDED_AT = new Date('2026-07-26T00:00:00.000Z');

const ids = {
  program: new ObjectId('67b000000000000000000001'),
  programVersion: new ObjectId('67b000000000000000000002'),
  year1CriteriaProfile: new ObjectId('67b000000000000000000003'),
  year2CriteriaProfile: new ObjectId('67b000000000000000000004'),
  k18AdmissionCriteriaProfile: new ObjectId('67b000000000000000000005'),
  scoringRuleSet: '00000000-0000-7000-8000-000000000001',
  scoringRuleSetVersion: '00000000-0000-7000-8000-000000000002',
  languageCriterion: '00000000-0000-7000-8000-000000000003',
  languageRuleToeic: '00000000-0000-7000-8000-000000000004',
  languageRuleIelts: '00000000-0000-7000-8000-000000000005',
  publishedCycle: '00000000-0000-7000-8000-000000000010',
  openCycle: '00000000-0000-7000-8000-000000000011',
  admissionSystemTemplate: '00000000-0000-7000-8000-000000000020',
  admissionSystemTemplateVersion: '00000000-0000-7000-8000-000000000021',
} as const;

const admissionTemplateCriteria = [
  {
    sourceId: '019fe0f3-469c-719c-9eda-e07b04b537c5',
    id: '00000000-0000-7000-8000-000000000022',
    code: 'CONDUCT_SCORE',
    categoryCode: 'ACADEMIC',
    criterionTypeCode: 'CONDUCT_SCORE',
    name: 'Điểm rèn luyện',
    description: 'Mẫu quy đổi điểm rèn luyện dùng cho xét tuyển đầu vào KSTN.',
    maxScore: '15',
  },
  {
    sourceId: '019fe0f3-8e20-721d-988f-c6b9e4fdf78e',
    id: '00000000-0000-7000-8000-000000000023',
    code: 'FOREIGN_LANGUAGE_CERTIFICATE',
    categoryCode: 'PERSONAL_ACHIEVEMENT',
    criterionTypeCode: 'FOREIGN_LANGUAGE_CERTIFICATE',
    name: 'Chứng chỉ ngoại ngữ',
    description: 'Mẫu quy đổi chứng chỉ ngoại ngữ và điểm thưởng theo cấp độ.',
    maxScore: '12',
  },
  {
    sourceId: '019fe0f4-221a-7121-9b9d-03c531fa4719',
    id: '00000000-0000-7000-8000-000000000024',
    code: 'SCIENTIFIC_PUBLICATION',
    categoryCode: 'PERSONAL_ACHIEVEMENT',
    criterionTypeCode: 'SCIENTIFIC_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Mẫu tính điểm theo loại công bố, trạng thái xuất bản và vai trò tác giả.',
    maxScore: '12',
  },
  {
    sourceId: '019fe0f5-ec71-752d-b8c4-e259b4a63bb7',
    id: '00000000-0000-7000-8000-000000000025',
    code: 'COMPETITION_AWARD',
    categoryCode: 'PERSONAL_ACHIEVEMENT',
    criterionTypeCode: 'COMPETITION_AWARD',
    name: 'Giải thưởng cuộc thi',
    description: 'Mẫu quy đổi giải thưởng theo cấp tổ chức và hạng giải hoặc huy chương.',
    maxScore: '25',
  },
  {
    sourceId: '019fe0f6-67ac-771b-903d-eb24687b2981',
    id: '00000000-0000-7000-8000-000000000026',
    code: 'EXTRACURRICULAR_ACTIVITY',
    categoryCode: 'PERSONAL_ACHIEVEMENT',
    criterionTypeCode: 'EXTRACURRICULAR_ACTIVITY',
    name: 'Hoạt động ngoại khóa',
    description: 'Mẫu cộng điểm cho các nhóm hoạt động ngoại khóa được công nhận.',
    maxScore: '25',
  },
] as const;

interface ExportedScoringRule {
  _id: string;
  evaluationCriterionId: string;
  ruleType: 'NUMERIC_RANGE' | 'CATEGORY_MATCH' | 'EXACT_VALUE';
  metricCode: string;
  minValue: { $numberDecimal: string } | null;
  minInclusive: boolean | null;
  maxValue: { $numberDecimal: string } | null;
  maxInclusive: boolean | null;
  categoryValue: string | null;
  convertedScore: { $numberDecimal: string };
}

function loadAdmissionTemplateRules(): SeedDocument[] {
  const exportPath = resolve(
    process.cwd(),
    '..',
    'database',
    'talented-engineer-management.scoring_rules.json',
  );
  const exported = JSON.parse(readFileSync(exportPath, 'utf8')) as ExportedScoringRule[];
  const targetCriterionIds = new Map<string, string>(
    admissionTemplateCriteria.map((criterion) => [criterion.sourceId, criterion.id]),
  );

  return exported.flatMap((rule, index) => {
    const evaluationCriterionId = targetCriterionIds.get(rule.evaluationCriterionId);
    if (!evaluationCriterionId) return [];
    return [{
      _id: `kstn-admission-template-v1-rule-${String(index + 1).padStart(3, '0')}`,
      evaluationCriterionId,
      ruleType: rule.ruleType,
      metricCode: rule.metricCode,
      minValue: rule.minValue
        ? Decimal128.fromString(rule.minValue.$numberDecimal)
        : null,
      minInclusive: rule.minInclusive,
      maxValue: rule.maxValue
        ? Decimal128.fromString(rule.maxValue.$numberDecimal)
        : null,
      maxInclusive: rule.maxInclusive,
      categoryValue: rule.categoryValue,
      convertedScore: Decimal128.fromString(rule.convertedScore.$numberDecimal),
      createdAt: SEEDED_AT,
      updatedAt: SEEDED_AT,
    }];
  });
}

const achievementTypeIds = {
  GPA: '00000000-0000-7000-8000-000000000101',
  SCIENTIFIC_PUBLICATION: '00000000-0000-7000-8000-000000000102',
  RESEARCH_PROJECT: '00000000-0000-7000-8000-000000000103',
  FOREIGN_LANGUAGE_CERTIFICATE: '00000000-0000-7000-8000-000000000104',
  ACADEMIC_AWARD: '00000000-0000-7000-8000-000000000105',
  COMPETITION_AWARD: '00000000-0000-7000-8000-000000000106',
  OTHER: '00000000-0000-7000-8000-000000000107',
} as const;

const achievementIds = {
  demoGpa: '00000000-0000-7000-8000-000000000201',
  demoEnglish: '00000000-0000-7000-8000-000000000202',
  student12Gpa: '00000000-0000-7000-8000-000000000203',
  student12Publication: '00000000-0000-7000-8000-000000000204',
  student13Gpa: '00000000-0000-7000-8000-000000000205',
  student13Research: '00000000-0000-7000-8000-000000000206',
  student14Gpa: '00000000-0000-7000-8000-000000000207',
  student15Competition: '00000000-0000-7000-8000-000000000208',
  student16English: '00000000-0000-7000-8000-000000000209',
} as const;

const applicationIds = {
  student12Admission: '00000000-0000-7000-8000-000000000301',
  student13Admission: '00000000-0000-7000-8000-000000000302',
  student14Admission: '00000000-0000-7000-8000-000000000303',
} as const;

const obsoleteCollections = [
  'application_snapshots',
  'batch_scoring_rules',
  'scoring_audits',
  'scoring_rule_versions',
] as const;

interface SeedDocument extends Document {
  _id: ObjectId | string;
}

async function upsertDocuments(
  database: Db,
  collectionName: string,
  documents: SeedDocument[],
  identityFields: string[] = ['_id'],
): Promise<void> {
  if (documents.length === 0) return;

  const collection = database.collection<SeedDocument>(collectionName);
  await collection.bulkWrite(
    documents.map(({ _id, ...fields }) => {
      const document = { _id, ...fields };
      const filter = Object.fromEntries(
        identityFields.map((field) => [field, document[field]]),
      ) as Filter<SeedDocument>;

      return {
        updateOne: {
          filter,
          update: { $set: fields, $setOnInsert: { _id } },
          upsert: true,
        },
      };
    }),
  );
}

function requireUserId(userIds: Map<string, string>, institutionalCode: string): string {
  const id = userIds.get(institutionalCode);
  if (!id) throw new Error(`Mock user ${institutionalCode} was not seeded.`);
  return id;
}

function achievement(
  id: string,
  studentId: string,
  achievementTypeId: string,
  title: string,
  fields: Record<string, unknown>,
): Document & { _id: string } {
  return {
    _id: id,
    studentId,
    achievementTypeId,
    title,
    issuer: 'Trường Đại học Công nghiệp TP.HCM',
    issuedDate: new Date('2026-04-15T00:00:00.000Z'),
    numericValue: null,
    textValue: null,
    level: null,
    attributes: {},
    status: 'APPROVED',
    reviewerId: null,
    reviewerComment: null,
    createdAt: SEEDED_AT,
    updatedAt: SEEDED_AT,
    ...fields,
  };
}

async function removeObsoleteCollections(database: Db): Promise<void> {
  const existing = new Set(
    (await database.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name),
  );

  for (const collectionName of obsoleteCollections) {
    if (existing.has(collectionName)) {
      await database.dropCollection(collectionName);
    }
  }
}

async function seedMongo(): Promise<void> {
  const connectionString = process.env.MONGODB_URI?.trim();
  const databaseName = process.env.MONGODB_DATABASE?.trim();

  if (!connectionString) throw new Error('MONGODB_URI must be configured.');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed mock data in production.');
  }

  const client = new MongoClient(connectionString, { serverSelectionTimeoutMS: 15_000 });
  await client.connect();

  try {
    const database = databaseName ? client.db(databaseName) : client.db();
    await removeObsoleteCollections(database);

    const users = database.collection('users');
    await Promise.all([
      users.createIndex({ institutionalCode: 1 }, { unique: true }),
      users.createIndex({ institutionalEmail: 1 }, { unique: true }),
    ]);

    const passwordHash = await hash(DEMO_PASSWORD, BCRYPT_COST);
    await users.bulkWrite(
      DEMO_USERS.map((user) => ({
        updateOne: {
          filter: { institutionalCode: user.institutionalCode },
          update: {
            $set: {
              ...user,
              facultyCodes: user.facultyCodes ?? [],
              majorCodes: user.majorCodes ?? [],
              programCodes: user.programCodes ?? [],
              passwordHash,
              status: 'ACTIVE',
              updatedAt: SEEDED_AT,
            },
            $setOnInsert: { createdAt: SEEDED_AT },
          },
          upsert: true,
        },
      })),
    );

    const userIds = new Map(
      (
        await users
          .find({ institutionalCode: { $in: DEMO_USERS.map(({ institutionalCode }) => institutionalCode) } })
          .project({ institutionalCode: 1 })
          .toArray()
      ).map((user) => [String(user.institutionalCode), String(user._id)]),
    );
    const adminId = requireUserId(userIds, 'admin.demo');
    const majorHeadId = requireUserId(userIds, 'major.demo');
    const coordinatorId = requireUserId(userIds, 'kstn-coordinator.demo');

    await upsertDocuments(database, 'organizational_units', [
      {
        _id: new ObjectId('67b000000000000000000011'),
        code: 'FIT',
        name: 'Khoa Công nghệ Thông tin',
        isActive: true,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: new ObjectId('67b000000000000000000012'),
        code: 'FEE',
        name: 'Khoa Công nghệ Điện',
        isActive: true,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['code']);

    await upsertDocuments(database, 'majors', [
      {
        _id: new ObjectId('67b000000000000000000021'),
        code: 'SE',
        facultyCode: 'FIT',
        name: 'Kỹ thuật phần mềm',
        isActive: true,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: new ObjectId('67b000000000000000000022'),
        code: 'IT',
        facultyCode: 'FIT',
        name: 'Công nghệ thông tin',
        isActive: true,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: new ObjectId('67b000000000000000000023'),
        code: 'EEE',
        facultyCode: 'FEE',
        name: 'Công nghệ kỹ thuật điện, điện tử',
        isActive: true,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['code']);

    await upsertDocuments(database, 'criteria_profiles', [
      {
        _id: ids.year1CriteriaProfile,
        ...YEAR_1_CRITERIA_PROFILE,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.year2CriteriaProfile,
        ...YEAR_2_CRITERIA_PROFILE,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.k18AdmissionCriteriaProfile,
        ...K18_ADMISSION_CRITERIA_PROFILE,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['code', 'versionCode']);

    await upsertDocuments(database, 'programs', [
      {
        _id: ids.program,
        code: 'KSTN-SE',
        name: 'Kỹ sư Tài năng - Kỹ thuật phần mềm',
        majorCode: 'SE',
        facultyCode: 'FIT',
        description: 'Chương trình KSTN dành cho sinh viên ngành Kỹ thuật phần mềm.',
        status: 'ACTIVE',
        currentVersionId: ids.programVersion,
        createdByUserId: adminId,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['code']);

    await upsertDocuments(database, 'program_versions', [
      {
        _id: ids.programVersion,
        programId: ids.program,
        versionCode: '1.0',
        cohortYear: 2024,
        totalKstnYears: 3,
        criteriaProfileIds: [
          ids.year1CriteriaProfile,
          ids.year2CriteriaProfile,
          ids.k18AdmissionCriteriaProfile,
        ],
        scoringRuleSetVersionIds: [ids.scoringRuleSetVersion],
        status: 'PUBLISHED',
        createdByUserId: adminId,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['programId', 'versionCode']);

    await upsertDocuments(database, 'scoring_rule_sets', [
      {
        _id: ids.scoringRuleSet,
        programId: String(ids.program),
        ownerMajorHeadId: majorHeadId,
        name: 'Quy đổi chứng chỉ ngoại ngữ KSTN',
        description: 'Bộ quy tắc mẫu đã công bố, không giả định các biên GPA còn chưa được xác nhận.',
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.admissionSystemTemplate,
        programId: 'SYSTEM',
        ownerMajorHeadId: 'SYSTEM',
        name: 'Bộ tiêu chí mẫu xét tuyển đầu vào KSTN',
        description:
          'Mẫu hệ thống được tổng hợp từ bộ tiêu chí xét tuyển K18 đã cấu hình; người dùng có thể tham khảo hoặc sao chép vào bản nháp.',
        isActive: true,
        isSystemTemplate: true,
        templateCode: 'KSTN_ADMISSION_DEFAULT',
        templateKind: 'ADMISSION',
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ]);

    await upsertDocuments(database, 'scoring_rule_set_versions', [
      {
        _id: ids.scoringRuleSetVersion,
        scoringRuleSetId: ids.scoringRuleSet,
        versionNumber: 1,
        status: 'PUBLISHED',
        publishedAt: SEEDED_AT,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.admissionSystemTemplateVersion,
        scoringRuleSetId: ids.admissionSystemTemplate,
        versionNumber: 1,
        status: 'PUBLISHED',
        publishedAt: SEEDED_AT,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
    ], ['scoringRuleSetId', 'versionNumber']);

    await upsertDocuments(database, 'evaluation_criteria', [
      {
        _id: ids.languageCriterion,
        scoringRuleSetVersionId: ids.scoringRuleSetVersion,
        code: 'FOREIGN_LANGUAGE_CERTIFICATE',
        name: 'Chứng chỉ ngoại ngữ',
        description: 'Quy đổi chứng chỉ theo mức đã được cấu hình.',
        maxScore: Decimal128.fromString('20'),
        weight: Decimal128.fromString('1'),
        fallbackScore: Decimal128.fromString('0'),
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      ...admissionTemplateCriteria.map((criterion) => ({
        _id: criterion.id,
        scoringRuleSetVersionId: ids.admissionSystemTemplateVersion,
        code: criterion.code,
        categoryCode: criterion.categoryCode,
        criterionTypeCode: criterion.criterionTypeCode,
        name: criterion.name,
        description: criterion.description,
        maxScore: Decimal128.fromString(criterion.maxScore),
        weight: Decimal128.fromString('1'),
        fallbackScore: Decimal128.fromString('0'),
        gpaConfig: null,
        creditConfig: null,
        professionalTrainingConfig: null,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      })),
    ], ['scoringRuleSetVersionId', 'code']);

    await upsertDocuments(database, 'scoring_rules', [
      {
        _id: ids.languageRuleToeic,
        evaluationCriterionId: ids.languageCriterion,
        ruleType: 'CATEGORY_MATCH',
        metricCode: 'FOREIGN_LANGUAGE_CERTIFICATE',
        minValue: null,
        minInclusive: null,
        maxValue: null,
        maxInclusive: null,
        categoryValue: 'TOEIC_450',
        convertedScore: Decimal128.fromString('20'),
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.languageRuleIelts,
        evaluationCriterionId: ids.languageCriterion,
        ruleType: 'CATEGORY_MATCH',
        metricCode: 'FOREIGN_LANGUAGE_CERTIFICATE',
        minValue: null,
        minInclusive: null,
        maxValue: null,
        maxInclusive: null,
        categoryValue: 'IELTS_6_0',
        convertedScore: Decimal128.fromString('20'),
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      ...loadAdmissionTemplateRules(),
    ]);

    const now = new Date();
    await upsertDocuments(database, 'evaluation_cycles', [
      {
        _id: ids.publishedCycle,
        programId: String(ids.program),
        academicYear: '2025-2026',
        name: 'Xét tuyển KSTN 2025-2026',
        type: 'ADMISSION',
        criteriaProfileId: ids.year1CriteriaProfile,
        scoringRuleSetVersionId: ids.scoringRuleSetVersion,
        eligibleUniversityYear: 2,
        sourceKstnYear: null,
        targetKstnYear: 1,
        quota: 3,
        applicationStartAt: new Date('2026-04-01T00:00:00.000Z'),
        applicationEndAt: new Date('2026-04-30T23:59:59.000Z'),
        reviewStartAt: new Date('2026-05-01T00:00:00.000Z'),
        reviewEndAt: new Date('2026-06-15T23:59:59.000Z'),
        status: 'PUBLISHED',
        publishedAt: new Date('2026-06-30T00:00:00.000Z'),
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      },
      {
        _id: ids.openCycle,
        programId: String(ids.program),
        academicYear: '2026-2027',
        name: 'Xét tuyển KSTN 2026-2027',
        type: 'ADMISSION',
        criteriaProfileId: ids.k18AdmissionCriteriaProfile,
        scoringRuleSetVersionId: ids.scoringRuleSetVersion,
        eligibleUniversityYear: 2,
        sourceKstnYear: null,
        targetKstnYear: 1,
        quota: 20,
        applicationStartAt: new Date(now.getTime() - 7 * DAY),
        applicationEndAt: new Date(now.getTime() + 30 * DAY),
        reviewStartAt: new Date(now.getTime() + 31 * DAY),
        reviewEndAt: new Date(now.getTime() + 60 * DAY),
        status: 'OPEN',
        publishedAt: null,
        createdAt: SEEDED_AT,
        updatedAt: now,
      },
    ], ['programId', 'academicYear', 'type']);

    const typeDefinitions = [
      ['GPA', 'Điểm trung bình tích lũy', []],
      ['SCIENTIFIC_PUBLICATION', 'Công bố khoa học', [
        { key: 'publicationType', label: 'Loại công bố', type: 'select', required: true, options: ['Bài báo tạp chí quốc tế có phản biện', 'Bài toàn văn tại hội nghị quốc tế', 'Bài báo tạp chí trong nước có phản biện', 'Bài toàn văn tại hội nghị trong nước', 'Bài trong kỷ yếu cấp trường hoặc cấp khoa', 'Poster hoặc extended abstract'] },
        { key: 'publicationStatus', label: 'Trạng thái công bố', type: 'select', required: true, options: ['Đã xuất bản', 'Đã có thư chấp nhận', 'Mới gửi bài'] },
        { key: 'authorRole', label: 'Vai trò của sinh viên', type: 'select', required: true, options: ['Tác giả chính / tác giả thứ nhất', 'Tác giả liên hệ', 'Đồng tác giả', 'Không xác định được vai trò'] },
      ]],
      ['RESEARCH_PROJECT', 'Đề tài nghiên cứu', [{ key: 'projectLevel', label: 'Cấp đề tài', type: 'select', required: true, options: ['SCHOOL_LEVEL', 'FACULTY_LEVEL'] }]],
      ['FOREIGN_LANGUAGE_CERTIFICATE', 'Chứng chỉ ngoại ngữ', [{ key: 'certificateType', label: 'Loại chứng chỉ', type: 'text', required: true }]],
      ['ACADEMIC_AWARD', 'Giải thưởng học thuật', []],
      ['COMPETITION_AWARD', 'Giải thưởng cuộc thi', []],
      ['OTHER', 'Thành tích khác', []],
    ] as const;
    await upsertDocuments(
      database,
      'achievement_types',
      typeDefinitions.map(([code, name, attributesSchema]) => ({
        _id: achievementTypeIds[code],
        code,
        name,
        description: `${name} được sinh viên khai báo và gửi duyệt.`,
        attributesSchema,
        createdAt: SEEDED_AT,
        updatedAt: SEEDED_AT,
      })),
      ['code'],
    );

    const demoStudentId = requireUserId(userIds, 'student.demo');
    const student12Id = requireUserId(userIds, '23456712');
    const student13Id = requireUserId(userIds, '23456713');
    const student14Id = requireUserId(userIds, '23456714');
    const student15Id = requireUserId(userIds, '23456715');
    const student16Id = requireUserId(userIds, '23456716');

    await upsertDocuments(database, 'student_achievements', [
      achievement(achievementIds.demoGpa, demoStudentId, achievementTypeIds.GPA, 'GPA năm học 2025-2026', { numericValue: 3.62 }),
      achievement(achievementIds.demoEnglish, demoStudentId, achievementTypeIds.FOREIGN_LANGUAGE_CERTIFICATE, 'Chứng chỉ TOEIC 780', {
        issuer: 'IIG Việt Nam',
        numericValue: 780,
        level: 'TOEIC_780',
        attributes: { certificateType: 'TOEIC' },
        status: 'DRAFT',
      }),
      achievement(achievementIds.student12Gpa, student12Id, achievementTypeIds.GPA, 'GPA năm 1', { numericValue: 3.6, reviewerId: coordinatorId, reviewerComment: 'Đã đối chiếu dữ liệu học tập.' }),
      achievement(achievementIds.student12Publication, student12Id, achievementTypeIds.SCIENTIFIC_PUBLICATION, 'Bài báo hội nghị quốc tế về AI', { issuer: 'International Conference on AI', level: 'INTERNATIONAL_CONFERENCE', attributes: { publicationType: 'Bài toàn văn tại hội nghị quốc tế', publicationStatus: 'Đã xuất bản', authorRole: 'Tác giả chính / tác giả thứ nhất' }, reviewerId: coordinatorId }),
      achievement(achievementIds.student13Gpa, student13Id, achievementTypeIds.GPA, 'GPA năm 1', { numericValue: 3.7, reviewerId: coordinatorId }),
      achievement(achievementIds.student13Research, student13Id, achievementTypeIds.RESEARCH_PROJECT, 'Đề tài IoT thông minh', { level: 'SCHOOL_LEVEL', attributes: { projectLevel: 'SCHOOL_LEVEL' }, reviewerId: coordinatorId }),
      achievement(achievementIds.student14Gpa, student14Id, achievementTypeIds.GPA, 'GPA năm 1', { numericValue: 3.25, status: 'NEEDS_SUPPLEMENT', reviewerId: coordinatorId, reviewerComment: 'Cần bổ sung bảng điểm có xác nhận.' }),
      achievement(achievementIds.student15Competition, student15Id, achievementTypeIds.COMPETITION_AWARD, 'Cuộc thi lập trình sinh viên', { status: 'REJECTED', reviewerId: coordinatorId, reviewerComment: 'Minh chứng chưa thể hiện hạng giải.' }),
      achievement(achievementIds.student16English, student16Id, achievementTypeIds.FOREIGN_LANGUAGE_CERTIFICATE, 'Chứng chỉ IELTS 7.0', { issuer: 'British Council', numericValue: 7, level: 'IELTS_7_0', attributes: { certificateType: 'IELTS' }, status: 'PENDING' }),
    ]);

    const publishedApplications = [
      {
        _id: applicationIds.student12Admission,
        studentId: student12Id,
        totalScore: '18',
        rank: 1,
        result: 'ADMITTED',
      },
      {
        _id: applicationIds.student13Admission,
        studentId: student13Id,
        totalScore: '15',
        rank: 2,
        result: 'ADMITTED',
      },
      {
        _id: applicationIds.student14Admission,
        studentId: student14Id,
        totalScore: '0',
        rank: null,
        result: 'DISQUALIFIED',
      },
    ];
    await upsertDocuments(
      database,
      'applications',
      publishedApplications.map((application, index) => ({
        _id: application._id,
        studentId: application.studentId,
        evaluationCycleId: ids.publishedCycle,
        status: index < 2 ? 'PUBLISHED' : 'REJECTED',
        totalScore: Decimal128.fromString(application.totalScore),
        rank: application.rank,
        result: application.result,
        studentProfileSnapshot: {
          universityYear: 2,
          kstnYear: null,
          majorCode: 'SE',
        },
        scoringRuleSetVersionId: ids.scoringRuleSetVersion,
        scoreBreakdown: index === 0
          ? [
            { criterionCode: 'GPA', recognizedValue: 3.6, awardedScore: 10 },
            { criterionCode: 'SCIENTIFIC_PUBLICATION', recognizedValue: 'INTERNATIONAL_CONFERENCE', awardedScore: 8 },
          ]
          : [],
        submittedAt: new Date('2026-04-20T08:00:00.000Z'),
        publishedAt: index < 2 ? new Date('2026-06-30T00:00:00.000Z') : null,
        createdAt: new Date('2026-04-15T00:00:00.000Z'),
        updatedAt: new Date('2026-06-30T00:00:00.000Z'),
      })),
      ['evaluationCycleId', 'studentId'],
    );

    await upsertDocuments(database, 'application_achievements', [
      {
        _id: '00000000-0000-7000-8000-000000000401',
        applicationId: applicationIds.student12Admission,
        sourceAchievementId: achievementIds.student12Gpa,
        criterionCode: 'Y1_GPA',
        achievementSnapshot: {
          title: 'GPA năm 1',
          numericValue: 3.6,
          status: 'APPROVED',
          files: [],
        },
        reviewStatus: 'APPROVED',
        createdAt: new Date('2026-04-20T08:00:00.000Z'),
      },
      {
        _id: '00000000-0000-7000-8000-000000000402',
        applicationId: applicationIds.student12Admission,
        sourceAchievementId: achievementIds.student12Publication,
        criterionCode: 'Y1_RESEARCH',
        achievementSnapshot: {
          title: 'Bài báo hội nghị quốc tế về AI',
          level: 'INTERNATIONAL_CONFERENCE',
          status: 'APPROVED',
          files: [],
        },
        reviewStatus: 'APPROVED',
        createdAt: new Date('2026-04-20T08:00:00.000Z'),
      },
    ], ['applicationId', 'criterionCode', 'sourceAchievementId']);

    await upsertDocuments(database, 'achievement_histories', [
      {
        _id: '00000000-0000-7000-8000-000000000501',
        achievementId: achievementIds.student14Gpa,
        actorId: coordinatorId,
        action: 'REVIEW',
        previousStatus: 'PENDING',
        newStatus: 'NEEDS_SUPPLEMENT',
        reason: 'Cần bổ sung bảng điểm có xác nhận.',
        timestamp: new Date('2026-05-20T08:00:00.000Z'),
      },
    ]);

    await upsertDocuments(database, 'audit_logs', [
      {
        _id: '00000000-0000-7000-8000-000000000601',
        actorUserId: majorHeadId,
        actorRole: 'MAJOR_HEAD',
        action: 'PUBLISH_RESULTS',
        entityType: 'EVALUATION_CYCLE',
        entityId: ids.publishedCycle,
        beforeState: { status: 'RESULT_READY' },
        afterState: { status: 'PUBLISHED' },
        reason: 'Công bố kết quả xét tuyển sau khi hoàn tất phê duyệt.',
        metadata: { admittedCount: 2 },
        createdAt: new Date('2026-06-30T00:00:00.000Z'),
      },
      {
        _id: '00000000-0000-7000-8000-000000000602',
        actorUserId: coordinatorId,
        actorRole: 'KSTN_PROGRAM_COORDINATOR',
        action: 'REQUEST_SUPPLEMENT',
        entityType: 'STUDENT_ACHIEVEMENT',
        entityId: achievementIds.student14Gpa,
        beforeState: { status: 'PENDING' },
        afterState: { status: 'NEEDS_SUPPLEMENT' },
        reason: 'Cần bổ sung bảng điểm có xác nhận.',
        metadata: {},
        createdAt: new Date('2026-05-20T08:00:00.000Z'),
      },
    ]);

    await Promise.all([
      database.collection('organizational_units').createIndex({ code: 1 }, { unique: true }),
      database.collection('majors').createIndex({ code: 1 }, { unique: true }),
      database.collection('programs').createIndex({ code: 1 }, { unique: true }),
      database.collection('program_versions').createIndex({ programId: 1, versionCode: 1 }, { unique: true }),
      database.collection('criteria_profiles').createIndex({ code: 1, versionCode: 1 }, { unique: true }),
      database.collection('scoring_rule_sets').createIndex({ ownerMajorHeadId: 1, programId: 1, name: 1 }, { unique: true }),
      database.collection('scoring_rule_sets').createIndex(
        { templateCode: 1 },
        { unique: true, partialFilterExpression: { isSystemTemplate: true } },
      ),
      database.collection('scoring_rule_set_versions').createIndex({ scoringRuleSetId: 1, versionNumber: 1 }, { unique: true }),
      database.collection('evaluation_criteria').createIndex({ scoringRuleSetVersionId: 1, code: 1 }, { unique: true }),
      database.collection('achievement_types').createIndex({ code: 1 }, { unique: true }),
      database.collection('student_achievements').createIndex({ studentId: 1, status: 1 }),
      database.collection('applications').createIndex({ evaluationCycleId: 1, studentId: 1 }, { unique: true }),
      database.collection('application_achievements').createIndex({ applicationId: 1, criterionCode: 1, sourceAchievementId: 1 }, { unique: true }),
      database.collection('audit_logs').createIndex({ entityType: 1, entityId: 1, createdAt: -1 }),
    ]);

    console.log(
      `MongoDB mock data seeded: ${DEMO_USERS.length} users, 1 program, 2 cycles, 9 achievements, 3 applications.`,
    );
    console.log(`Removed obsolete collections when present: ${obsoleteCollections.join(', ')}.`);
  } finally {
    await client.close();
  }
}

seedMongo().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
