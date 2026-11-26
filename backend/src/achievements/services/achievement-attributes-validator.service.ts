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

  /**
   * Validate the administrator's field configuration itself
   */
  validateSchemaConfig(schema: AchievementAttributeField[]): void {
    const keys = new Set<string>();

    for (const field of schema) {
      if (!field.key?.trim()) {
        throw new BadRequestException({
          code: 'FIELD_KEY_REQUIRED',
          message: 'Khóa (key) của trường thông tin không được để trống.',
        });
      }
      field.key = field.key.trim().toUpperCase();
      if (keys.has(field.key)) {
        throw new BadRequestException({
          code: 'DUPLICATE_FIELD_KEY',
          message: `Khóa trường "${field.key}" bị trùng lặp.`,
        });
      }
      keys.add(field.key);

      const v = field.validation;
      if (!v) {
        continue;
      }

      if (field.type === 'number') {
        if (
          v.min !== undefined &&
          v.min !== null &&
          v.max !== undefined &&
          v.max !== null &&
          v.min > v.max
        ) {
          throw new BadRequestException({
            code: 'MIN_GREATER_THAN_MAX',
            message: `Giá trị tối thiểu (${v.min}) không thể lớn hơn giá trị tối đa (${v.max}) ở trường "${field.label}".`,
          });
        }
        if (v.step !== undefined && v.step !== null && v.step <= 0) {
          throw new BadRequestException({
            code: 'INVALID_STEP',
            message: `Bước nhảy (step) phải lớn hơn 0 ở trường "${field.label}".`,
          });
        }
        if (v.integer && v.step !== undefined && v.step !== null && !Number.isInteger(v.step)) {
          throw new BadRequestException({
            code: 'INVALID_STEP',
            message: `Bước nhảy (step) phải là số nguyên dương khi chọn số nguyên ở trường "${field.label}".`,
          });
        }
      } else {
        if (
          (v.min !== undefined && v.min !== null) ||
          (v.max !== undefined && v.max !== null) ||
          (v.step !== undefined && v.step !== null) ||
          v.integer !== undefined
        ) {
          throw new BadRequestException({
            code: 'INVALID_VALIDATION_FOR_TYPE',
            message: `Các ràng buộc min/max/step/integer chỉ áp dụng cho trường kiểu số ở "${field.label}".`,
          });
        }
        if (
          v.minLength !== undefined &&
          v.minLength !== null &&
          v.maxLength !== undefined &&
          v.maxLength !== null &&
          v.minLength > v.maxLength
        ) {
          throw new BadRequestException({
            code: 'MIN_LENGTH_GREATER_THAN_MAX',
            message: `Độ dài tối thiểu không thể lớn hơn độ dài tối đa ở trường "${field.label}".`,
          });
        }
      }
    }
  }

  /**
   * Validate student submission values against the field schema and validation rules
   */
  validate(schema: AchievementAttributeField[], attributes: Record<string, unknown>): void {
    const allowedKeys = new Set(schema.map((field) => field.key));
    for (const key of Object.keys(attributes)) {
      if (!allowedKeys.has(key)) {
        throw new BadRequestException(`Thuộc tính "${key}" không thuộc bộ tiêu chí.`);
      }
    }

    for (const field of schema) {
      const rawValue = attributes[field.key];
      if (field.type === 'file') {
        // Minh chứng là tệp tải lên qua endpoint riêng
        // (POST /achievements/upload-evidence), không nằm trong JSON attributes.
        // Bỏ qua kiểm tra bắt buộc ở đây để tránh 400 gây hiểu lầm
        // (`Vui lòng nhập "Tệp minh chứng".`) khi sinh viên đã chọn tệp
        // nhưng frontend tách tệp khỏi payload. Thiếu minh chứng được
        // chặn ở submit() bằng kiểm tra evidenceCount với thông báo riêng.
        if (rawValue === undefined || rawValue === null || rawValue === '') {
          continue;
        }
        const isFileReference =
          typeof rawValue === 'string' ||
          (Array.isArray(rawValue) && rawValue.every((v) => typeof v === 'string'));
        if (!isFileReference) {
          throw new BadRequestException(
            `"${field.label}" phải là định danh hoặc danh sách tệp minh chứng đã tải lên.`,
          );
        }
        continue;
      }
      if (field.required && (rawValue === undefined || rawValue === null || rawValue === '')) {
        throw new BadRequestException(`Vui lòng nhập "${field.label}".`);
      }
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        continue;
      }

      const v = field.validation;

      if (field.type === 'number') {
        const num = typeof rawValue === 'number' ? rawValue : Number(rawValue);
        if (isNaN(num) || !Number.isFinite(num)) {
          throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
        }

        if (v) {
          if (v.integer && !Number.isInteger(num)) {
            throw new BadRequestException({
              code: 'INVALID_INTEGER',
              message: `"${field.label}" phải là số nguyên.`,
            });
          }
          if (v.min !== undefined && v.min !== null && num < v.min) {
            throw new BadRequestException({
              code: 'MIN_VALUE_VIOLATION',
              message: `"${field.label}" không được nhỏ hơn ${v.min}.`,
            });
          }
          if (v.max !== undefined && v.max !== null && num > v.max) {
            throw new BadRequestException({
              code: 'MAX_VALUE_VIOLATION',
              message: `"${field.label}" không được lớn hơn ${v.max}.`,
            });
          }
          if (v.step !== undefined && v.step !== null && v.step > 0) {
            const base = v.min !== undefined && v.min !== null ? v.min : 0;
            const count = (num - base) / v.step;
            if (Math.abs(count - Math.round(count)) > 1e-4) {
              throw new BadRequestException({
                code: 'STEP_VIOLATION',
                message: `"${field.label}" phải chia hết cho bước nhảy ${v.step}.`,
              });
            }
          }
        }
      } else if (field.type === 'text' || field.type === 'textarea') {
        if (typeof rawValue !== 'string') {
          throw new BadRequestException(`"${field.label}" phải là chuỗi.`);
        }
        if (v) {
          if (v.minLength !== undefined && v.minLength !== null && rawValue.length < v.minLength) {
            throw new BadRequestException({
              code: 'MIN_LENGTH_VIOLATION',
              message: `"${field.label}" phải có ít nhất ${v.minLength} ký tự.`,
            });
          }
          if (v.maxLength !== undefined && v.maxLength !== null && rawValue.length > v.maxLength) {
            throw new BadRequestException({
              code: 'MAX_LENGTH_VIOLATION',
              message: `"${field.label}" không được vượt quá ${v.maxLength} ký tự.`,
            });
          }
        }
      } else if (field.type === 'select') {
        const isOtherAllowed = (val: unknown) =>
          Boolean(v?.allowOther) &&
          (String(val).startsWith('Khác') ||
            String(val).startsWith('Mục khác') ||
            String(val).trim().length > 0);

        if (Array.isArray(rawValue)) {
          if (v?.maxSelect !== undefined && v.maxSelect > 0 && rawValue.length > v.maxSelect) {
            throw new BadRequestException({
              code: 'MAX_SELECT_VIOLATION',
              message: `"${field.label}" chỉ được chọn tối đa ${v.maxSelect} lựa chọn.`,
            });
          }
          if (v?.minSelect !== undefined && rawValue.length < v.minSelect) {
            throw new BadRequestException({
              code: 'MIN_SELECT_VIOLATION',
              message: `"${field.label}" phải chọn tối thiểu ${v.minSelect} lựa chọn.`,
            });
          }
          if (Array.isArray(v?.exclusivePairs) && v.exclusivePairs.length > 0) {
            const selected = new Set(rawValue.map((item) => String(item)));
            for (const pair of v.exclusivePairs) {
              if (!Array.isArray(pair) || pair.length !== 2) {
                continue;
              }
              const [a, b] = pair.map((item) => String(item));
              if (a !== b && selected.has(a) && selected.has(b)) {
                throw new BadRequestException({
                  code: 'EXCLUSIVE_OPTIONS_VIOLATION',
                  message: `"${field.label}" không cho phép chọn "${a}" cùng với "${b}".`,
                });
              }
            }
          }

          for (const item of rawValue) {
            const itemStr = String(item);
            if (field.options && !field.options.includes(itemStr) && !isOtherAllowed(itemStr)) {
              throw new BadRequestException(`Giá trị của "${field.label}" không hợp lệ.`);
            }
          }
        } else {
          const valStr = String(rawValue);
          if (field.options && !field.options.includes(valStr) && !isOtherAllowed(valStr)) {
            throw new BadRequestException(`Giá trị của "${field.label}" không hợp lệ.`);
          }
        }
      }
    }
  }
}
