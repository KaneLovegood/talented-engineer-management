import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import type { AchievementTypeResponse } from '../achievement.types';
import { DEFAULT_ACHIEVEMENT_TYPES } from '../constants/default-achievement-types';
import { CreateAchievementTypeDto } from '../dto/create-achievement-type.dto';
import { UpdateAchievementTypeDto } from '../dto/update-achievement-type.dto';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { AchievementAttributesValidatorService } from './achievement-attributes-validator.service';

/**
 * Quản lý danh mục loại thành tích (achievement types): CRUD, publish schema
 * version, seed dữ liệu mặc định và mapping response. Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền toàn bộ API
 * quản lý danh mục.
 */
@Injectable()
export class AchievementTypeService {
  constructor(
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    private readonly attributesValidator: AchievementAttributesValidatorService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedDefaultTypes();
  }

  /** Seed các loại thành tích mặc định (upsert theo code). Gọi từ onModuleInit. */
  async seedDefaultTypes(): Promise<void> {
    await this.achievementTypeModel.bulkWrite(
      DEFAULT_ACHIEVEMENT_TYPES.map(({ classificationAliases, ...type }) => ({
        updateOne: {
          filter: { code: type.code },
          update: {
            $addToSet: {
              classificationAliases: { $each: classificationAliases },
            },
            $setOnInsert: {
              ...type,
              _id: uuidv7(),
              currentSchemaVersion: 1,
              schemas: [{ version: 1, fields: type.attributesSchema }],
            },
          },
          upsert: true,
        },
      })),
    );
  }

  private assertAdminOrMajorHead(user: AuthUser): void {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền quản lý danh mục thành tích.');
    }
  }

  async requireType(id: string): Promise<AchievementTypeDocument> {
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new BadRequestException('Loại thành tích không tồn tại.');
    }
    return type;
  }

  mapType(type: Record<string, any>): AchievementTypeResponse {
    return {
      id: String(type._id),
      code: type.code,
      name: type.name,
      description: type.description,
      configurationType:
        type.configurationType ||
        (type.code === 'FOREIGN_LANGUAGE_CERTIFICATE' || type.code === 'LANGUAGE_CERTIFICATE'
          ? 'LANGUAGE_CERTIFICATE'
          : 'STANDARD'),
      attributesSchema: type.attributesSchema ?? [],
      schemas: type.schemas ?? [],
      currentSchemaVersion: type.currentSchemaVersion ?? 1,
    };
  }

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    void user;
    const types = await this.achievementTypeModel
      .find({ isCriterionLocal: { $ne: true } })
      .sort({ name: 1 })
      .lean()
      .exec();
    return types.map((type) => this.mapType(type));
  }

  async getTypeById(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    void user;
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }
    return this.mapType(type);
  }

  async createType(
    user: AuthUser,
    dto: CreateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const existing = await this.achievementTypeModel
      .findOne({ code: dto.code.trim().toUpperCase() })
      .exec();
    if (existing) {
      throw new ConflictException('Mã loại thành tích đã tồn tại.');
    }
    const attributesSchema = dto.attributesSchema ?? [];
    if (attributesSchema.length) {
      this.attributesValidator.validateSchemaConfig(attributesSchema);
    }
    const type = await this.achievementTypeModel.create({
      _id: uuidv7(),
      code: dto.code.trim().toUpperCase(),
      name: dto.name.trim(),
      description: dto.description?.trim() ?? '',
      configurationType:
        dto.configurationType ||
        (dto.code.trim().toUpperCase() === 'LANGUAGE_CERTIFICATE'
          ? 'LANGUAGE_CERTIFICATE'
          : 'STANDARD'),
      classificationAliases: dto.classificationAliases ?? [],
      attributesSchema,
      schemas: [{ version: 1, fields: attributesSchema }],
      currentSchemaVersion: 1,
    });
    return this.mapType(type);
  }

  async updateType(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    if (dto.attributesSchema !== undefined) {
      this.attributesValidator.validateSchemaConfig(dto.attributesSchema);
      type.attributesSchema = dto.attributesSchema;
    }
    if (dto.name !== undefined) {
      type.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      type.description = dto.description.trim();
    }
    if (dto.configurationType !== undefined) {
      type.configurationType = dto.configurationType;
    }
    if (dto.classificationAliases !== undefined) {
      type.classificationAliases = dto.classificationAliases;
    }

    await type.save();
    return this.mapType(type);
  }

  async publishTypeSchema(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    const nextVersion = type.currentSchemaVersion + 1;
    type.schemas.push({ version: nextVersion, fields: type.attributesSchema });
    type.currentSchemaVersion = nextVersion;

    await type.save();
    return this.mapType(type);
  }

  async deleteType(user: AuthUser, id: string): Promise<{ success: boolean; message: string }> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    const inUse = await this.studentAchievementModel.exists({ achievementTypeId: id }).exec();
    if (inUse) {
      throw new ConflictException(
        'Không thể xóa loại thành tích này do đã có minh chứng/thành tích của sinh viên sử dụng.',
      );
    }

    await this.achievementTypeModel.deleteOne({ _id: id }).exec();
    return { success: true, message: 'Đã xóa loại thành tích thành công.' };
  }
}
