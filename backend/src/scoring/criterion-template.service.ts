import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CriterionTemplateDto } from './dto/criterion-template.dto';
import {
  type CriterionTemplateDocument,
  CriterionTemplateEntity,
} from './schemas/criterion-template.schema';
import { PublicationScope } from './schemas/scoring-set.schema';
import type { CriterionTemplateResponse } from './scoring.types';

const number = (key: string, label: string, validation?: Record<string, number | boolean>) => ({
  key,
  label,
  type: 'number' as const,
  validation,
});
const select = (
  key: string,
  label: string,
  options: string[],
  validation?: Record<string, unknown>,
) => ({
  key,
  label,
  type: 'select' as const,
  options,
  ...(validation ? { validation } : {}),
});
const tiers = (
  id: string,
  fieldKey: string,
  values: Array<{
    min?: number;
    max?: number;
    maxInclusive?: boolean;
    optionValue?: string;
    score: number;
  }>,
  disqualifyIfUnmatched = false,
) => ({
  id,
  method: 'TIERS' as const,
  fieldKey,
  tiers: values,
  ...(disqualifyIfUnmatched ? { disqualifyIfUnmatched } : {}),
});

const SYSTEM_TEMPLATES = [
  {
    code: 'GPA',
    name: 'Điểm trung bình tích lũy (GPA)',
    description: 'Điểm trung bình học tập tích lũy thang điểm 4 theo quy chế đào tạo.',
    category: 'ACADEMIC' as const,
    maxScore: 4,
    inputSchema: [number('GPA', 'Điểm GPA tích lũy', { min: 0, max: 4, step: 0.01 })],
    scoring: {
      groups: [
        {
          id: 'gpa',
          method: 'LINEAR' as const,
          fieldKey: 'GPA',
          linear: { threshold: 3.2, baseScore: 1, unitSize: 0.1, pointsPerUnit: 0.25, cap: 4 },
        },
      ],
    },
  },
  {
    code: 'CONDUCT_SCORE',
    name: 'Điểm rèn luyện',
    description: 'Điểm đánh giá kết quả rèn luyện của sinh viên (thang điểm 100).',
    category: 'ACADEMIC' as const,
    maxScore: 2,
    inputSchema: [number('CONDUCT_SCORE', 'Điểm rèn luyện', { min: 0, max: 100, integer: true })],
    scoring: {
      groups: [
        tiers('conduct', 'CONDUCT_SCORE', [
          { min: 90, max: 100, score: 2 },
          { min: 80, max: 90, maxInclusive: false, score: 1 },
          { min: 70, max: 80, maxInclusive: false, score: 0.5 },
        ]),
      ],
    },
  },
  {
    code: 'CREDIT_REGULATION',
    name: 'Quy định tín chỉ',
    description: 'Đánh giá tiến độ tích lũy tín chỉ và số tín chỉ còn nợ / không đạt.',
    category: 'ACADEMIC' as const,
    maxScore: 2,
    inputSchema: [
      number('CREDITS_PASSED', 'Số tín chỉ đạt (tích lũy)'),
      number('CREDITS_FAILED', 'Số tín chỉ nợ / không đạt'),
    ],
    scoring: {
      groups: [
        tiers('passed', 'CREDITS_PASSED', [
          { min: 30, max: 60, maxInclusive: false, score: 1 },
          { min: 60, score: 2 },
        ]),
        tiers(
          'failed',
          'CREDITS_FAILED',
          [
            { min: 0, max: 1, maxInclusive: false, score: 0 },
            { min: 1, max: 4, maxInclusive: false, score: -1 },
            { min: 4, score: -5 },
          ],
          true,
        ),
      ],
    },
  },
  {
    code: 'PROFESSIONAL_TRAINING',
    name: 'Bồi dưỡng chuyên môn',
    description: 'Thời lượng và hình thức tham gia các khóa đào tạo, bồi dưỡng chuyên môn.',
    category: 'ACADEMIC' as const,
    maxScore: 1,
    inputSchema: [
      number('TRAINING_HOURS', 'Thời lượng bồi dưỡng (giờ)'),
      select('TRAINING_TYPE', 'Hình thức bồi dưỡng', ['Trực tuyến', 'Trực tiếp']),
    ],
    scoring: {
      groups: [
        tiers('hours', 'TRAINING_HOURS', [
          { min: 30, max: 60, maxInclusive: false, score: 0.5 },
          { min: 60, score: 1 },
        ]),
      ],
    },
  },
  {
    code: 'FOREIGN_LANGUAGE_CERTIFICATE',
    name: 'Chứng chỉ tiếng Anh',
    description:
      'Chứng chỉ tiếng Anh quy đổi theo CEFR, yêu cầu đầu vào tối thiểu B2. B2: IELTS 5.5–6.5, TOEIC (L&R) 785–940, TOEFL iBT 72–94, VSTEP bậc 4; C1: IELTS 7.0–8.0, TOEIC (L&R) 945–990, TOEFL iBT 95–120, VSTEP bậc 5; C2: IELTS 8.5–9.0, VSTEP bậc 6.',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 2,
    inputSchema: [
      select('CERTIFICATE_TYPE', 'Loại chứng chỉ', ['IELTS', 'TOEIC', 'TOEFL iBT', 'VSTEP']),
      number('CERTIFICATE_SCORE', 'Điểm chứng chỉ / bậc VSTEP'),
    ],
    scoring: {
      groups: [
        {
          id: 'language',
          label: 'CEFR: B2 = 1 điểm, C1 = 1.5 điểm, C2 = 2 điểm',
          method: 'MATRIX' as const,
          fieldKey: 'CERTIFICATE_TYPE',
          secondaryFieldKey: 'CERTIFICATE_SCORE',
          disqualifyIfUnmatched: true,
          matrix: [
            {
              row: { optionValue: 'IELTS' },
              column: { min: 5.5, max: 6.5 },
              score: 1,
            },
            {
              row: { optionValue: 'IELTS' },
              column: { min: 7, max: 8 },
              score: 1.5,
            },
            { row: { optionValue: 'IELTS' }, column: { min: 8.5, max: 9 }, score: 2 },
            {
              row: { optionValue: 'TOEIC' },
              column: { min: 785, max: 940 },
              score: 1,
            },
            { row: { optionValue: 'TOEIC' }, column: { min: 945, max: 990 }, score: 1.5 },
            {
              row: { optionValue: 'TOEFL iBT' },
              column: { min: 72, max: 94 },
              score: 1,
            },
            { row: { optionValue: 'TOEFL iBT' }, column: { min: 95, max: 120 }, score: 1.5 },
            {
              row: { optionValue: 'VSTEP' },
              column: { min: 4, max: 4 },
              score: 1,
            },
            { row: { optionValue: 'VSTEP' }, column: { min: 5, max: 5 }, score: 1.5 },
            { row: { optionValue: 'VSTEP' }, column: { min: 6, max: 6 }, score: 2 },
          ],
        },
      ],
    },
  },
  {
    code: 'SCIENTIFIC_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Bài báo khoa học được công bố trên các tạp chí hoặc hội nghị chuyên ngành.',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 3,
    inputSchema: [
      select('PUBLICATION_RANK', 'Xếp hạng bài báo / tạp chí', ['Q1', 'Q2', 'Q3', 'Q4', 'Khác']),
      select(
        'AUTHOR_ROLE',
        'Vai trò tác giả',
        ['Tác giả chính', 'Tác giả liên hệ', 'Đồng tác giả'],
        { maxSelect: 2 },
      ),
    ],
    scoring: {
      groups: [
        tiers('rank', 'PUBLICATION_RANK', [
          { optionValue: 'Q1', score: 2 },
          { optionValue: 'Q2', score: 1.5 },
          { optionValue: 'Q3', score: 1 },
          { optionValue: 'Q4', score: 0.75 },
          { optionValue: 'Khác', score: 0.5 },
        ]),
        tiers('author', 'AUTHOR_ROLE', [
          { optionValue: 'Tác giả chính', score: 1 },
          { optionValue: 'Tác giả liên hệ', score: 1 },
          { optionValue: 'Đồng tác giả', score: 0.5 },
        ]),
      ],
    },
  },
  {
    code: 'COMPETITION_AWARD',
    name: 'Giải thưởng cuộc thi',
    description: 'Thành tích đạt giải tại các kỳ thi học thuật, chuyên môn hoặc sáng tạo kỹ thuật.',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 3,
    inputSchema: [
      select('AWARD_LEVEL', 'Cấp độ cuộc thi', [
        'Quốc tế',
        'Quốc gia',
        'Tỉnh / Thành phố',
        'Cấp Trường',
      ]),
      select('AWARD_RANK', 'Thứ hạng giải', [
        'Giải Nhất',
        'Giải Nhì',
        'Giải Ba',
        'Giải Khuyến khích',
      ]),
    ],
    scoring: {
      groups: [
        {
          id: 'award',
          method: 'MATRIX' as const,
          fieldKey: 'AWARD_LEVEL',
          secondaryFieldKey: 'AWARD_RANK',
          matrix: ['Quốc tế', 'Quốc gia', 'Tỉnh / Thành phố', 'Cấp Trường'].flatMap((level, row) =>
            ['Giải Nhất', 'Giải Nhì', 'Giải Ba', 'Giải Khuyến khích'].map((rank, column) => ({
              row: { optionValue: level },
              column: { optionValue: rank },
              score: [
                [3, 2.5, 2, 1.5],
                [2.5, 2, 1.5, 1],
                [1.5, 1, 0.75, 0.5],
                [0.75, 0.5, 0.25, 0.25],
              ][row][column],
            })),
          ),
        },
      ],
    },
  },
  {
    code: 'EXTRACURRICULAR_ACTIVITY',
    name: 'Hoạt động ngoại khóa',
    description:
      'Tham gia ban chủ nhiệm CLB, công tác xã hội, tình nguyện hoặc phong trào sinh viên.',
    category: 'OTHER' as const,
    maxScore: 1,
    inputSchema: [
      select('ACTIVITY_TYPE', 'Loại hình hoạt động', ['Câu lạc bộ', 'Tình nguyện', 'Khác']),
      select('ACTIVITY_LEVEL', 'Cấp độ tổ chức', [
        'Cấp Quốc gia',
        'Cấp Tỉnh / Thành phố',
        'Cấp Trường',
      ]),
    ],
    scoring: {
      groups: [
        tiers('level', 'ACTIVITY_LEVEL', [
          { optionValue: 'Cấp Quốc gia', score: 1 },
          { optionValue: 'Cấp Tỉnh / Thành phố', score: 0.5 },
          { optionValue: 'Cấp Trường', score: 0.25 },
        ]),
      ],
    },
  },
];

@Injectable()
export class CriterionTemplateService implements OnModuleInit {
  constructor(
    @InjectModel(CriterionTemplateEntity.name)
    private readonly model: Model<CriterionTemplateDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const collections = await this.model.db.listCollections();
      const hasOldColl = collections.some((c) => c.name === 'criterion_templates');
      if (hasOldColl) {
        const oldColl = this.model.db.collection('criterion_templates');
        const oldDocs = await oldColl.find({}).toArray();
        if (oldDocs.length > 0) {
          for (const doc of oldDocs) {
            const { _id, ...rest } = doc;
            await this.model.updateOne(
              { _id: String(_id) },
              { $setOnInsert: rest },
              { upsert: true },
            );
          }
        }
        await oldColl.drop().catch(() => {});
      }
    } catch {
      // Continue safely if legacy collection inspection or drop fails
    }

    await this.model.bulkWrite(
      SYSTEM_TEMPLATES.map((template) => ({
        updateOne: {
          filter: { code: template.code },
          update: {
            $set: {
              name: template.name,
              description: template.description,
              category: template.category,
              maxScore: template.maxScore,
              inputSchema: template.inputSchema,
              scoring: template.scoring,
              isSystem: true,
              publicationScope: PublicationScope.SCHOOL_WIDE,
            },
            $setOnInsert: {
              code: template.code,
              isMandatory: false,
              allowMultipleEvidence: false,
              weight: 1,
              ownerUserId: null,
              majorCode: null,
              facultyCode: null,
              createdByUserId: null,
            },
          },
          upsert: true,
        },
      })),
    );
  }

  async list(user: AuthUser): Promise<CriterionTemplateResponse[]> {
    this.assertReader(user);
    const templates = await this.model
      .find({
        deletedAt: null,
        $or: [
          { isSystem: true },
          { ownerUserId: user.id },
          { publicationScope: PublicationScope.SCHOOL_WIDE },
          { publicationScope: PublicationScope.SECTOR, majorCode: { $in: user.majorCodes } },
          {
            publicationScope: PublicationScope.DEPARTMENT,
            facultyCode: { $in: user.facultyCodes },
          },
        ],
      })
      .sort({ name: 1 })
      .lean()
      .exec();
    return templates.map((template) => this.map(template));
  }

  async get(user: AuthUser, id: string): Promise<CriterionTemplateResponse> {
    const template = await this.model
      .findOne({
        _id: id,
        deletedAt: null,
        $or: [
          { isSystem: true },
          { ownerUserId: user.id },
          { publicationScope: PublicationScope.SCHOOL_WIDE },
          { publicationScope: PublicationScope.SECTOR, majorCode: { $in: user.majorCodes } },
          {
            publicationScope: PublicationScope.DEPARTMENT,
            facultyCode: { $in: user.facultyCodes },
          },
        ],
      })
      .lean()
      .exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy mẫu tiêu chí.');
    }
    return this.map(template);
  }

  async create(user: AuthUser, dto: CriterionTemplateDto): Promise<CriterionTemplateResponse> {
    this.assertWriter(user);
    const isSystem = user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && dto.isSystem === true;

    const rawCode = (
      dto.code?.trim() ||
      dto.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '') ||
      'TEMPLATE'
    ).toUpperCase();
    const baseCode = /^[A-Za-z]/.test(rawCode) ? rawCode : `TPL_${rawCode}`;
    let finalCode = baseCode.slice(0, 80);

    const existing = await this.model.exists({ code: finalCode, deletedAt: null });
    if (existing) {
      finalCode = `${baseCode.slice(0, 68)}_${Date.now().toString(36).toUpperCase()}`;
    }

    try {
      const template = await this.model.create({
        ...dto,
        code: finalCode,
        category: dto.category ?? 'OTHER',
        name: dto.name.trim(),
        description: dto.description.trim(),
        isSystem,
        publicationScope: dto.publicationScope ?? PublicationScope.SECTOR,
        ownerUserId: user.id,
        majorCode:
          dto.publicationScope === PublicationScope.SECTOR ? (user.majorCodes[0] ?? null) : null,
        facultyCode:
          dto.publicationScope === PublicationScope.DEPARTMENT
            ? (user.facultyCodes[0] ?? null)
            : null,
        createdByUserId: user.id,
        weight: dto.weight ?? 1,
      });
      return this.map(template.toObject());
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new ConflictException('Mã mẫu tiêu chí đã tồn tại.');
      }
      throw err;
    }
  }

  async update(
    user: AuthUser,
    id: string,
    dto: CriterionTemplateDto,
  ): Promise<CriterionTemplateResponse> {
    this.assertWriter(user);
    const filter = user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
      ? { _id: id, deletedAt: null }
      : { _id: id, deletedAt: null, createdByUserId: user.id, isSystem: false };
    const template = await this.model
      .findOneAndUpdate(
        filter,
        {
          $set: {
            ...dto,
            ...(dto.code ? { code: dto.code.toUpperCase() } : {}),
            isSystem: user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
              ? dto.isSystem === true
              : false,
          },
        },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy mẫu tiêu chí.');
    }
    return this.map(template);
  }

  async remove(user: AuthUser, id: string): Promise<null> {
    this.assertWriter(user);
    const filter = user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
      ? { _id: id, deletedAt: null }
      : { _id: id, deletedAt: null, createdByUserId: user.id, isSystem: false };
    const result = await this.model.updateOne(filter, { $set: { deletedAt: new Date() } }).exec();
    if (!result.matchedCount) {
      throw new NotFoundException('Không tìm thấy mẫu tiêu chí.');
    }
    return null;
  }

  private assertReader(user: AuthUser): void {
    if (!user.roleCodes.some((role) => ADMIN_ROLE_CODES.includes(role))) {
      throw new ForbiddenException('Bạn không có quyền xem mẫu tiêu chí.');
    }
  }
  private assertWriter(user: AuthUser): void {
    const isAdminStaff = user.roleCodes.some((role) => ADMIN_ROLE_CODES.includes(role));
    const hasWritePermission = Array.isArray(user.permissions)
      ? user.permissions.some((perm) =>
          ['CRITERIA_CREATE', 'CRITERIA_UPDATE', 'CRITERIA_DELETE'].includes(perm),
        )
      : user.roleCodes.some((role) =>
          ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(role),
        );
    if (!isAdminStaff || !hasWritePermission) {
      throw new ForbiddenException('Bạn không có quyền quản lý mẫu tiêu chí.');
    }
  }
  private map(template: Record<string, any>): CriterionTemplateResponse {
    return {
      id: template._id,
      code: template.code,
      name: template.name,
      description: template.description,
      category: template.category,
      isSystem: template.isSystem,
      publicationScope: template.publicationScope,
      ownerUserId: template.ownerUserId,
      majorCode: template.majorCode,
      facultyCode: template.facultyCode,
      maxScore: template.maxScore,
      weight: template.weight,
      isMandatory: template.isMandatory,
      allowMultipleEvidence: template.allowMultipleEvidence ?? false,
      inputSchema: template.inputSchema,
      scoring: template.scoring,
      formLayout: template.formLayout ?? null,
      createdAt: new Date(template.createdAt).toISOString(),
      updatedAt: new Date(template.updatedAt).toISOString(),
    };
  }
}
