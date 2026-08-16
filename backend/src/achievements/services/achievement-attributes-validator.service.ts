import { BadRequestException, Injectable } from '@nestjs/common';

import type { AchievementAttributeField } from '../achievement.types';
import type { AchievementTypeDocument } from '../schemas/achievement-type.schema';

@Injectable()
export class AchievementAttributesValidatorService {
  schemaFor(type: AchievementTypeDocument, version: number): AchievementAttributeField[] {
    if (!type.schemas?.length) {
      return type.attributesSchema ?? [];
    }
    const schema = type.schemas.find((item) => item.version === version);
    if (!schema) {
      throw new BadRequestException({
        code: 'ACHIEVEMENT_SCHEMA_VERSION_NOT_FOUND',
        message: 'Phiên bản cấu trúc dữ liệu của thành tích không còn tồn tại.',
      });
    }
    return schema.fields;
  }

  validate(schema: AchievementAttributeField[], attributes: Record<string, unknown>): void {
    const allowedKeys = new Set(schema.map((field) => field.key));
    for (const key of Object.keys(attributes)) {
      if (!allowedKeys.has(key)) {
        throw new BadRequestException(`Thuộc tính "${key}" không thuộc bộ tiêu chí.`);
      }
    }
    for (const field of schema) {
      const value = attributes[field.key];
      if (field.required && (value === undefined || value === null || value === '')) {
        throw new BadRequestException(`Vui lòng nhập "${field.label}".`);
      }
      if (value === undefined || value === null || value === '') {
        continue;
      }
      if (field.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
        throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
      }
      if (field.type !== 'number' && typeof value !== 'string') {
        throw new BadRequestException(`"${field.label}" phải là chuỗi.`);
      }
      if (field.type === 'select' && field.options && !field.options.includes(String(value))) {
        throw new BadRequestException(`Giá trị của "${field.label}" không hợp lệ.`);
      }
    }
  }
}
