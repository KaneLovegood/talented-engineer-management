import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type {
  AchievementAttributeField,
  AttributeFieldValidation,
} from '../../achievements/achievement.types';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../../achievements/schemas/achievement-type.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { CriterionTypeDefinition } from '../criterion-catalog';
import type { CriterionDto, CriterionInputDefinitionDto } from '../dto/criterion.dto';
import { PublicationScope } from '../schemas/scoring-set.schema';
import type { ScoringReusableScope } from './scoring-reusable-scope';

export const SYSTEM_ACHIEVEMENT_TYPE_CODES: Record<string, string> = {
  COMPETITION_AWARD: 'COMPETITION_AWARD',
  CONDUCT_SCORE: 'CONDUCT_SCORE',
  CREDIT_REGULATION: 'ACADEMIC_TRANSCRIPT',
  EXTRACURRICULAR_ACTIVITY: 'EXTRACURRICULAR_ACTIVITY',
  FOREIGN_LANGUAGE_CERTIFICATE: 'FOREIGN_LANGUAGE_CERTIFICATE',
  GPA: 'ACADEMIC_TRANSCRIPT',
  PROFESSIONAL_TRAINING: 'PROFESSIONAL_TRAINING',
  SCIENTIFIC_PUBLICATION: 'SCIENTIFIC_PUBLICATION',
};

/** Biểu mẫu nhập liệu tiêu chí (schema + AchievementType), tách từ scoring.service.ts. */
export class CriterionInput {
  constructor(
    private readonly connection: Connection,
    private readonly reusableScope: ScoringReusableScope,
  ) {}

  achievementTypes(): Model<AchievementTypeDocument> {
    return this.connection.model<AchievementTypeDocument>(AchievementTypeEntity.name);
  }

  async resolveCriterionInput(
    user: AuthUser,
    dto: CriterionDto,
    definition: CriterionTypeDefinition | undefined,
    session: ClientSession,
    currentAchievementTypeId: string | null = null,
    currentSchema: AchievementAttributeField[] = [],
  ): Promise<{ achievementTypeId: string | null; schema: AchievementAttributeField[] }> {
    const input = dto.inputDefinition;
    if (!input) {
      if (!definition) {
        if (!currentAchievementTypeId || !currentSchema.length) {
          throw new BadRequestException('Tiêu chí riêng cần có biểu mẫu dữ liệu đầu vào.');
        }
        return { achievementTypeId: currentAchievementTypeId, schema: currentSchema };
      }
      const typeCode = SYSTEM_ACHIEVEMENT_TYPE_CODES[definition.code];
      const type = typeCode
        ? await this.achievementTypes().findOne({ code: typeCode }).session(session).lean().exec()
        : null;
      if (!type) {
        throw new ConflictException(`Chưa có biểu mẫu hệ thống cho tiêu chí ${definition.label}.`);
      }
      return {
        achievementTypeId: type._id,
        schema: this.systemInputSchema(definition.code, type.attributesSchema ?? []),
      };
    }

    const schema = this.normalizeInputSchema(input.fields);
    if (input.achievementTypeId) {
      const source = await this.achievementTypes()
        .findOne({
          _id: input.achievementTypeId,
          isCriterionDefinition: true,
          ...this.reusableScope.criterionDefinitionScopeFilter(user),
        })
        .session(session)
        .lean()
        .exec();
      if (!source) {
        throw new NotFoundException('Không tìm thấy định nghĩa tiêu chí trong phạm vi của bạn.');
      }
      if (this.sameInputSchema(schema, source.attributesSchema ?? [])) {
        return { achievementTypeId: source._id, schema };
      }
      return this.createCriterionInputType(user, dto, schema, session, false, null);
    }

    const publicationScope = input.publicationScope ?? PublicationScope.SECTOR;
    if (!definition && publicationScope === PublicationScope.SECTOR && !user.majorCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công ngành để tạo tiêu chí riêng.');
    }
    if (!definition && publicationScope === PublicationScope.DEPARTMENT && !user.facultyCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công khoa để chia sẻ tiêu chí riêng.');
    }
    return this.createCriterionInputType(user, dto, schema, session, !definition, publicationScope);
  }

  async createCriterionInputType(
    user: AuthUser,
    dto: CriterionDto,
    schema: AchievementAttributeField[],
    session: ClientSession,
    isCriterionDefinition: boolean,
    publicationScope: PublicationScope | null,
  ): Promise<{ achievementTypeId: string; schema: AchievementAttributeField[] }> {
    const achievementTypeId = uuidv7();
    await this.achievementTypes().create(
      [
        {
          _id: achievementTypeId,
          code: `CUSTOM_${achievementTypeId.replace(/-/g, '')}`,
          name: dto.name?.trim() || 'Tiêu chí riêng',
          description: dto.description.trim(),
          attributesSchema: schema,
          schemas: [{ version: 1, fields: schema }],
          currentSchemaVersion: 1,
          isCriterionDefinition,
          publicationScope,
          majorCode:
            isCriterionDefinition && publicationScope === PublicationScope.SECTOR
              ? user.majorCodes[0]
              : null,
          facultyCode:
            isCriterionDefinition && publicationScope === PublicationScope.DEPARTMENT
              ? user.facultyCodes[0]
              : null,
          createdByUserId: user.id,
        },
      ],
      { ordered: true, session },
    );
    return { achievementTypeId, schema };
  }

  sameInputSchema(left: AchievementAttributeField[], right: AchievementAttributeField[]): boolean {
    return JSON.stringify(left) === JSON.stringify(this.normalizeInputSchema(right));
  }

  async resolveLocalCriterionInput(
    user: AuthUser,
    dto: CriterionDto,
    session: ClientSession,
    currentAchievementTypeId: string | null = null,
    currentSchema: AchievementAttributeField[] = [],
  ): Promise<{ achievementTypeId: string; schema: AchievementAttributeField[] }> {
    const schema = this.normalizeInputSchema(dto.inputDefinition!.fields);
    if (currentAchievementTypeId && this.sameInputSchema(schema, currentSchema)) {
      return { achievementTypeId: currentAchievementTypeId, schema };
    }
    const achievementTypeId = uuidv7();
    await this.achievementTypes().create(
      [
        {
          _id: achievementTypeId,
          code: `CUSTOM_${achievementTypeId.replace(/-/g, '')}`,
          name: dto.name.trim(),
          description: dto.description.trim(),
          attributesSchema: schema,
          schemas: [{ version: 1, fields: schema }],
          currentSchemaVersion: 1,
          isCriterionLocal: true,
        },
      ],
      { ordered: true, session },
    );
    return { achievementTypeId, schema };
  }

  normalizeInputSchema(fields: CriterionInputDefinitionDto['fields']): AchievementAttributeField[] {
    if (!fields.length) {
      throw new BadRequestException('Vui lòng định nghĩa ít nhất một thông tin sinh viên cần nộp.');
    }
    const keys = new Set<string>();
    return fields.map((field) => {
      const key = field.key.trim().toUpperCase();
      if (!key || keys.has(key)) {
        throw new BadRequestException('Mã thông tin trong biểu mẫu bị trống hoặc trùng lặp.');
      }
      keys.add(key);
      if (field.type === 'select' && !field.options?.filter(Boolean).length) {
        throw new BadRequestException(`"${field.label}" cần có ít nhất một lựa chọn.`);
      }
      return {
        key,
        label: field.label.trim(),
        mapsTo: (field.mapsTo?.trim() || key).toUpperCase(),
        type: field.type,
        ...(field.required ? { required: true } : {}),
        ...(field.options?.length ? { options: field.options.filter(Boolean) } : {}),
        ...(field.placeholder?.trim() ? { placeholder: field.placeholder.trim() } : {}),
        ...(field.validation
          ? { validation: this.sanitizeFieldValidation(field.validation, field.options) }
          : {}),
      };
    });
  }

  sanitizeFieldValidation(
    validation: AttributeFieldValidation,
    options?: string[],
  ): AttributeFieldValidation {
    const rawPairs = validation.exclusivePairs;
    if (!Array.isArray(rawPairs) || rawPairs.length === 0) {
      return validation;
    }
    const allowed = options ? new Set(options.filter(Boolean)) : null;
    const seen = new Set<string>();
    const cleaned: string[][] = [];
    for (const pair of rawPairs) {
      if (!Array.isArray(pair) || pair.length !== 2) {
        continue;
      }
      const [a, b] = pair;
      if (typeof a !== 'string' || typeof b !== 'string') {
        continue;
      }
      const left = a.trim();
      const right = b.trim();
      if (!left || !right || left === right) {
        continue;
      }
      if (allowed && (!allowed.has(left) || !allowed.has(right))) {
        continue;
      }
      const key = [left, right].sort().join('|||');
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      cleaned.push([left, right].sort());
    }
    cleaned.sort((p1, p2) => p1.join('|||').localeCompare(p2.join('|||')));
    const next = { ...validation };
    if (cleaned.length > 0) {
      next.exclusivePairs = cleaned;
    } else {
      delete next.exclusivePairs;
    }
    return next;
  }

  systemInputSchema(
    criterionTypeCode: string,
    fields: AchievementAttributeField[],
  ): AchievementAttributeField[] {
    const mappings: Record<string, Record<string, string>> = {
      COMPETITION_AWARD: { awardRank: 'COMPETITION_AWARD_LEVEL' },
      CONDUCT_SCORE: { conductScore: 'CONDUCT_SCORE' },
      CREDIT_REGULATION: {
        creditsCompleted: 'CREDITS_PASSED',
        creditsFailedOrInProgress: 'CREDITS_FAILED',
      },
      EXTRACURRICULAR_ACTIVITY: { activityType: 'EXTRACURRICULAR_ACTIVITY_TYPE' },
      FOREIGN_LANGUAGE_CERTIFICATE: {
        certificateLevel: 'LANGUAGE_CERTIFICATE_LEVEL',
        score: 'LANGUAGE_CERTIFICATE_SCORE',
      },
      GPA: { gradePointAverage: 'GPA' },
      PROFESSIONAL_TRAINING: {
        durationHours: 'TRAINING_DURATION_HOURS',
        trainingType: 'TRAINING_TYPE',
      },
      SCIENTIFIC_PUBLICATION: {
        authorRole: 'AUTHOR_ROLE',
        publicationScope: 'PUBLICATION_TYPE_STATUS',
      },
    };
    const mapping = mappings[criterionTypeCode] ?? {};
    return fields.map((field) => ({ ...field, mapsTo: mapping[field.key] ?? field.mapsTo }));
  }
}
