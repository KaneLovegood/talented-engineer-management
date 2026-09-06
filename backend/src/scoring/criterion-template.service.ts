import { ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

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
const select = (key: string, label: string, options: string[]) => ({
  key,
  label,
  type: 'select' as const,
  options,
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
    name: 'GPA',
    category: 'ACADEMIC' as const,
    maxScore: 4,
    inputSchema: [number('GPA', 'GPA', { min: 0, max: 4, step: 0.01 })],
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
    name: 'Conduct score',
    category: 'ACADEMIC' as const,
    maxScore: 2,
    inputSchema: [number('CONDUCT_SCORE', 'Conduct score', { min: 0, max: 100, integer: true })],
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
    name: 'Credit regulation',
    category: 'ACADEMIC' as const,
    maxScore: 2,
    inputSchema: [
      number('CREDITS_PASSED', 'Credits passed'),
      number('CREDITS_FAILED', 'Credits failed'),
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
    name: 'Professional training',
    category: 'ACADEMIC' as const,
    maxScore: 1,
    inputSchema: [
      number('TRAINING_HOURS', 'Training hours'),
      select('TRAINING_TYPE', 'Training type', ['ONLINE', 'OFFLINE']),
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
    name: 'Foreign language certificate',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 2,
    inputSchema: [
      select('CERTIFICATE_TYPE', 'Certificate', ['IELTS', 'TOEIC', 'TOEFL iBT', 'VSTEP']),
      number('CERTIFICATE_SCORE', 'Score'),
    ],
    scoring: {
      groups: [
        {
          id: 'language',
          method: 'MATRIX' as const,
          fieldKey: 'CERTIFICATE_TYPE',
          secondaryFieldKey: 'CERTIFICATE_SCORE',
          matrix: [
            {
              row: { optionValue: 'IELTS' },
              column: { min: 5.5, max: 6.5, maxInclusive: false },
              score: 1,
            },
            {
              row: { optionValue: 'IELTS' },
              column: { min: 6.5, max: 7.5, maxInclusive: false },
              score: 1.5,
            },
            { row: { optionValue: 'IELTS' }, column: { min: 7.5 }, score: 2 },
            {
              row: { optionValue: 'TOEIC' },
              column: { min: 600, max: 750, maxInclusive: false },
              score: 1,
            },
            { row: { optionValue: 'TOEIC' }, column: { min: 750 }, score: 2 },
            {
              row: { optionValue: 'TOEFL iBT' },
              column: { min: 60, max: 80, maxInclusive: false },
              score: 1,
            },
            { row: { optionValue: 'TOEFL iBT' }, column: { min: 80 }, score: 2 },
            {
              row: { optionValue: 'VSTEP' },
              column: { min: 5, max: 6, maxInclusive: false },
              score: 1,
            },
            { row: { optionValue: 'VSTEP' }, column: { min: 6 }, score: 2 },
          ],
        },
      ],
    },
  },
  {
    code: 'SCIENTIFIC_PUBLICATION',
    name: 'Scientific publication',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 3,
    inputSchema: [
      select('PUBLICATION_RANK', 'Publication rank', ['Q1', 'Q2', 'Q3', 'Q4', 'OTHER']),
      select('AUTHOR_ROLE', 'Author role', ['FIRST', 'CORRESPONDING', 'CO_AUTHOR']),
    ],
    scoring: {
      groups: [
        tiers('rank', 'PUBLICATION_RANK', [
          { optionValue: 'Q1', score: 2 },
          { optionValue: 'Q2', score: 1.5 },
          { optionValue: 'Q3', score: 1 },
          { optionValue: 'Q4', score: 0.75 },
          { optionValue: 'OTHER', score: 0.5 },
        ]),
        tiers('author', 'AUTHOR_ROLE', [
          { optionValue: 'FIRST', score: 1 },
          { optionValue: 'CORRESPONDING', score: 1 },
          { optionValue: 'CO_AUTHOR', score: 0.5 },
        ]),
      ],
    },
  },
  {
    code: 'COMPETITION_AWARD',
    name: 'Competition award',
    category: 'PERSONAL_ACHIEVEMENT' as const,
    maxScore: 3,
    inputSchema: [
      select('AWARD_LEVEL', 'Award level', ['INTERNATIONAL', 'NATIONAL', 'CITY', 'SCHOOL']),
      select('AWARD_RANK', 'Award rank', ['FIRST', 'SECOND', 'THIRD', 'CONSOLATION']),
    ],
    scoring: {
      groups: [
        {
          id: 'award',
          method: 'MATRIX' as const,
          fieldKey: 'AWARD_LEVEL',
          secondaryFieldKey: 'AWARD_RANK',
          matrix: ['INTERNATIONAL', 'NATIONAL', 'CITY', 'SCHOOL'].flatMap((level, row) =>
            ['FIRST', 'SECOND', 'THIRD', 'CONSOLATION'].map((rank, column) => ({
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
    name: 'Extracurricular activity',
    category: 'OTHER' as const,
    maxScore: 1,
    inputSchema: [
      select('ACTIVITY_TYPE', 'Activity type', ['CLUB', 'VOLUNTEER', 'OTHER']),
      select('ACTIVITY_LEVEL', 'Activity level', ['NATIONAL', 'CITY', 'SCHOOL']),
    ],
    scoring: {
      groups: [
        tiers('level', 'ACTIVITY_LEVEL', [
          { optionValue: 'NATIONAL', score: 1 },
          { optionValue: 'CITY', score: 0.5 },
          { optionValue: 'SCHOOL', score: 0.25 },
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
    await this.model.bulkWrite(
      SYSTEM_TEMPLATES.map((template) => ({
        updateOne: {
          filter: { code: template.code },
          update: {
            $setOnInsert: {
              ...template,
              description: '',
              fallbackScore: 0,
              isMandatory: false,
              isSystem: true,
              publicationScope: PublicationScope.SCHOOL_WIDE,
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
    const template = await this.model.create({
      ...dto,
      code: dto.code.toUpperCase(),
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
      fallbackScore: dto.fallbackScore ?? 0,
    });
    return this.map(template.toObject());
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
            code: dto.code.toUpperCase(),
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
    if (
      !user.roleCodes.some((role) =>
        [
          'MAJOR_HEAD',
          'KSTN_PROGRAM_COORDINATOR',
          'FACULTY_ADMINISTRATOR',
          'SYSTEM_ADMINISTRATOR',
        ].includes(role),
      )
    ) {
      throw new ForbiddenException('Bạn không có quyền xem mẫu tiêu chí.');
    }
  }
  private assertWriter(user: AuthUser): void {
    if (
      !user.roleCodes.some((role) =>
        ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(role),
      )
    ) {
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
      fallbackScore: template.fallbackScore,
      isMandatory: template.isMandatory,
      inputSchema: template.inputSchema,
      scoring: template.scoring,
      createdAt: new Date(template.createdAt).toISOString(),
      updatedAt: new Date(template.updatedAt).toISOString(),
    };
  }
}
