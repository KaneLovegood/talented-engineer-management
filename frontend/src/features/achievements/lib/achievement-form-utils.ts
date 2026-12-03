import { z } from 'zod';

import { getFieldLabel } from '@/features/achievements/components/achievement-detail-modal';
import type {
  AchievementAttributeField,
  AchievementInput,
  AchievementType,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import {
  getAchievementScoreValue,
  getCriterionFailedCreditsRule,
  getCriterionFloorRule,
  isFailedCreditsField,
} from '@/features/achievements/utils/criterion-floor';
import { findExclusiveViolation } from '@/features/scoring/utils/exclusive-options';

export interface AchievementFormValues {
  achievementTypeId: string;
  attributes: Record<string, unknown>;
}

export interface AchievementEvidenceConstraints {
  allowedFileTypes: string[];
  label: string;
  maxFiles: number;
  maxSizeMb: number;
  required: boolean;
}

/**
 * Resolves schema fields following backend priority:
 * criterion schema -> achievement declaration schema -> versioned type schema -> fallback attributes.
 */
export function resolveAchievementSchemaFields(input: {
  achievement?: StudentAchievement | null;
  achievementTypes: AchievementType[];
  criterion?: Partial<ActiveCycleCriterion> | null;
  synthesizeFallback?: boolean;
  typeId?: string;
}): AchievementAttributeField[] {
  const { achievement, achievementTypes, criterion, synthesizeFallback = true, typeId } = input;
  const resolvedTypeId = typeId || achievement?.achievementType?.id || '';
  const type =
    achievementTypes.find((item) => item.id === resolvedTypeId) ??
    (achievement?.achievementType?.id === resolvedTypeId ? achievement.achievementType : null) ??
    achievement?.achievementType ??
    null;

  let fields: AchievementAttributeField[];
  if (criterion?.inputSchema && criterion.inputSchema.length > 0) {
    fields = criterion.inputSchema;
  } else if (achievement?.declarationInputSchema && achievement.declarationInputSchema.length > 0) {
    fields = achievement.declarationInputSchema;
  } else {
    fields = type?.attributesSchema ?? [];
    const version = achievement?.attributesSchemaVersion ?? type?.currentSchemaVersion;
    if (version && type?.schemas && type.schemas.length > 0) {
      const matched = type.schemas.find((s) => s.version === version);
      if (matched?.fields?.length) {
        fields = matched.fields;
      }
    }
  }

  if (
    fields.length === 0 &&
    synthesizeFallback &&
    achievement?.attributes &&
    Object.keys(achievement.attributes).length > 0
  ) {
    fields = Object.entries(achievement.attributes).map(([key, val]) => ({
      key,
      label: getFieldLabel(key, type ?? undefined),
      required: false,
      type: typeof val === 'number' ? 'number' : 'text',
    }));
  }

  if (!criterion || fields.length === 0) {
    return fields;
  }

  const floorRule = getCriterionFloorRule(criterion);
  const failedCreditsRule = getCriterionFailedCreditsRule(criterion);

  return fields.map((f) => {
    if (f.type === 'number' && isFailedCreditsField(f)) {
      const maxAllowed = failedCreditsRule
        ? failedCreditsRule.maxAllowed
        : f.validation?.max !== undefined && f.validation?.max !== null
          ? f.validation.max
          : 0;
      return {
        ...f,
        placeholder: maxAllowed === 0 ? 'Tối đa 0 (Không nợ tín chỉ)' : `Tối đa ${maxAllowed}`,
        validation: {
          ...f.validation,
          integer: true,
          max: maxAllowed,
          min: 0,
        },
      };
    }

    if (floorRule && f.type === 'number' && !isFailedCreditsField(f)) {
      const isFloorField =
        f.key === floorRule.fieldKey ||
        f.mapsTo === floorRule.fieldKey ||
        /gpa|score|diem|passed|completed/i.test(f.key) ||
        f.key === 'creditsCompleted' ||
        /tích lũy|hoàn thành/i.test(f.label);
      if (isFloorField) {
        const currentMin = f.validation?.min;
        const enforcedMin =
          currentMin !== undefined && currentMin > 0
            ? Math.max(currentMin, floorRule.floor)
            : floorRule.floor;
        return {
          ...f,
          placeholder: f.placeholder || `Tối thiểu ${floorRule.floor}`,
          validation: {
            ...f.validation,
            min: enforcedMin,
          },
        };
      }
    }

    return f;
  });
}

/** Maps raw achievement attributes onto active schema keys (including case/snake/camel aliases). */
export function bridgeAchievementAttributes(
  rawAttrs: Record<string, unknown> | undefined | null,
  fields: AchievementAttributeField[],
): Record<string, unknown> {
  const source = rawAttrs ?? {};
  const merged: Record<string, unknown> = {};
  const fileKeys = new Set(fields.filter((f) => f.type === 'file').map((f) => f.key));

  for (const [k, v] of Object.entries(source)) {
    if (!fileKeys.has(k)) {
      merged[k] = v;
    }
  }

  for (const f of fields) {
    if (f.type === 'file' || merged[f.key] !== undefined) {
      continue;
    }
    const normalizedKey = f.key.replace(/_/g, '').toLowerCase();
    const found = Object.entries(source).find(
      ([k]) =>
        k.toLowerCase() === f.key.toLowerCase() ||
        k.replace(/_/g, '').toLowerCase() === normalizedKey,
    );
    if (found && found[1] !== undefined) {
      merged[f.key] = found[1];
    }
  }
  return merged;
}

function fieldSchema(field: AchievementAttributeField): z.ZodType {
  const v = field.validation;

  if (field.type === 'number') {
    let numSchema = z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) {
          return undefined;
        }
        const num = Number(val);
        return isNaN(num) ? val : num;
      },
      z.number({ message: `${field.label} phải là số hợp lệ.` }).optional(),
    );

    if (v) {
      if (v.integer) {
        numSchema = numSchema.refine((val) => val === undefined || Number.isInteger(val), {
          message: `${field.label} phải là số nguyên.`,
        });
      }
      if (v.min !== undefined && v.min !== null) {
        numSchema = numSchema.refine((val) => val === undefined || val >= v.min!, {
          message: `${field.label} không được nhỏ hơn ${v.min}.`,
        });
      }
      if (v.max !== undefined && v.max !== null) {
        numSchema = numSchema.refine((val) => val === undefined || val <= v.max!, {
          message:
            v.max === 0
              ? `${field.label} không được vượt quá tối đa 0 (không được nợ tín chỉ).`
              : `${field.label} không được vượt quá tối đa ${v.max}.`,
        });
      }
      if (v.step !== undefined && v.step !== null && v.step > 0) {
        const step = v.step;
        const base = v.min !== undefined && v.min !== null ? v.min : 0;
        numSchema = numSchema.refine(
          (val) => {
            if (val === undefined) {
              return true;
            }
            const count = (val - base) / step;
            return Math.abs(count - Math.round(count)) < 1e-4;
          },
          { message: `${field.label} phải chia hết cho bước nhảy ${step}.` },
        );
      }
    }

    if (field.required) {
      return numSchema.refine((val) => val !== undefined, {
        message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
      });
    }
    return numSchema.optional().nullable();
  }

  let strSchema = z.preprocess(
    (val) => (val === null || val === undefined ? '' : String(val).trim()),
    z.string(),
  );

  if (v) {
    if (v.minLength !== undefined) {
      strSchema = strSchema.refine((val) => !val || val.length >= v.minLength!, {
        message: `${field.label} phải có tối thiểu ${v.minLength} ký tự.`,
      });
    }
    if (v.maxLength !== undefined) {
      strSchema = strSchema.refine((val) => !val || val.length <= v.maxLength!, {
        message: `${field.label} tối đa ${v.maxLength} ký tự.`,
      });
    }
  }

  if (field.type === 'select') {
    const isMulti = Boolean(v?.maxSelect && (v.maxSelect > 1 || v.maxSelect === 0));
    if (isMulti) {
      let arrSchema = z.array(z.string());
      if (v?.maxSelect && v.maxSelect > 0) {
        arrSchema = arrSchema.refine((items) => items.length <= v.maxSelect!, {
          message: `${field.label} chỉ được chọn tối đa ${v.maxSelect} lựa chọn.`,
        });
      }
      if (v?.minSelect && v.minSelect > 0) {
        arrSchema = arrSchema.refine((items) => items.length >= v.minSelect!, {
          message: `${field.label} phải chọn tối thiểu ${v.minSelect} lựa chọn.`,
        });
      }
      if (v?.exclusivePairs && v.exclusivePairs.length > 0) {
        arrSchema = arrSchema.refine(
          (items) => findExclusiveViolation(items, v.exclusivePairs) === null,
          {
            message: `${field.label} có đáp án không được chọn cùng nhau. Vui lòng kiểm tra lại.`,
          },
        );
      }
      if (field.required) {
        return arrSchema.refine((items) => items.length > 0, {
          message: `Vui lòng chọn ${field.label.toLowerCase()}.`,
        });
      }
      return arrSchema.optional().nullable();
    }

    if (field.options?.length && !v?.allowOther) {
      strSchema = strSchema.refine((val) => !val || field.options?.includes(val), {
        message: `${field.label} không hợp lệ.`,
      });
    }
    if (field.required) {
      return strSchema.refine((val) => val !== '', {
        message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
      });
    }
    return strSchema.optional().nullable();
  }

  if (field.required) {
    return strSchema.refine((val) => val !== '', {
      message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
    });
  }

  return strSchema.optional().nullable();
}

export function buildAchievementFormSchema(fields: AchievementAttributeField[]) {
  try {
    if (!Array.isArray(fields)) {
      throw new Error('attributesSchema must be an array');
    }
    const attributeShape: Record<string, z.ZodType> = {};
    for (const field of fields) {
      if (!field?.key || !field.label || !field.type || field.type === 'file') {
        continue;
      }
      attributeShape[field.key] = fieldSchema(field);
    }
    return z.object({
      achievementTypeId: z.string().min(1, 'Vui lòng chọn loại thành tích.'),
      attributes: z.object(attributeShape).passthrough(),
    });
  } catch (error) {
    console.error('Invalid achievement attributes schema', error);
    return z.object({
      achievementTypeId: z.string().min(1),
      attributes: z.object({}).passthrough(),
    });
  }
}

export function validateFloorAndFailedCredits(
  attrs: Record<string, unknown>,
  fields: AchievementAttributeField[],
  criterion?: Partial<ActiveCycleCriterion> | null,
): { blockingMessage: string | null; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  let blockingMessage: string | null = null;

  const floorRule = getCriterionFloorRule(criterion);
  if (floorRule) {
    let targetKey = floorRule.fieldKey;
    if (!targetKey || attrs[targetKey] === undefined) {
      const matchedField = fields.find(
        (f) =>
          !isFailedCreditsField(f) &&
          (f.key === floorRule.fieldKey ||
            f.mapsTo === floorRule.fieldKey ||
            (f.type === 'number' && /gpa|score|diem|credit/i.test(f.key))),
      );
      if (matchedField) {
        targetKey = matchedField.key;
      }
    }

    const scoreVal =
      targetKey &&
      attrs[targetKey] !== undefined &&
      attrs[targetKey] !== null &&
      attrs[targetKey] !== ''
        ? Number(attrs[targetKey])
        : getAchievementScoreValue({ attributes: attrs } as any, floorRule.fieldKey);

    if (scoreVal !== null && !isNaN(scoreVal) && scoreVal < floorRule.floor) {
      const label = (targetKey && fields.find((f) => f.key === targetKey)?.label) || 'Điểm số';
      const msg = `${label} không được nhỏ hơn điểm sàn tối thiểu (${floorRule.floor}).`;
      if (targetKey) {
        fieldErrors[targetKey] = msg;
      }
      blockingMessage = `Điểm số (${scoreVal}) không đạt điểm sàn tối thiểu (${floorRule.floor}) theo quy định của tiêu chí "${criterion?.name || ''}". Không thể nộp xét duyệt.`;
    }
  }

  const failedCreditsRule = getCriterionFailedCreditsRule(criterion);
  const failedField = fields.find((f) => isFailedCreditsField(f) && f.type === 'number');
  if (failedField) {
    const maxAllowed = failedCreditsRule
      ? failedCreditsRule.maxAllowed
      : failedField.validation?.max !== undefined && failedField.validation?.max !== null
        ? failedField.validation.max
        : 0;
    const rawVal = attrs[failedField.key];
    if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
      const numVal = Number(rawVal);
      if (!isNaN(numVal) && numVal > maxAllowed) {
        fieldErrors[failedField.key] =
          maxAllowed === 0
            ? `${failedField.label} vượt quá giới hạn tối đa 0 (không được nợ tín chỉ).`
            : `${failedField.label} không được vượt quá tối đa ${maxAllowed} tín chỉ.`;
        if (!blockingMessage) {
          blockingMessage = `${failedField.label} (${numVal}) vượt quá giới hạn tối đa cho phép (${maxAllowed} tín chỉ) của tiêu chí "${criterion?.name || ''}". Không thể nộp xét duyệt.`;
        }
      }
    }
  }

  return { blockingMessage, fieldErrors };
}

export function resolveEvidenceConstraints(
  fields: AchievementAttributeField[],
  criterion?: Partial<ActiveCycleCriterion> | null,
): AchievementEvidenceConstraints {
  const fileField = fields.find((f) => f.type === 'file');
  return {
    allowedFileTypes: fileField?.validation?.allowedFileTypes?.length
      ? fileField.validation.allowedFileTypes
      : ['pdf', 'image'],
    label: fileField?.label || 'Tệp minh chứng đính kèm',
    maxFiles:
      fileField?.validation?.maxFiles ?? (criterion?.allowMultipleEvidence === false ? 1 : 5),
    maxSizeMb: fileField?.validation?.maxFileSizeMb ?? 10,
    required: Boolean(fileField?.required || criterion),
  };
}

export function buildAchievementPayload(input: {
  achievement?: StudentAchievement | null;
  activeSchema: AchievementAttributeField[];
  activeType?: AchievementType | null;
  criterion?: Partial<ActiveCycleCriterion> | null;
  currentStudentKstnYear?: number | null;
  fallbackTypeId: string;
  initialInput?: AchievementInput | null;
  values: AchievementFormValues;
}): AchievementInput {
  const {
    achievement,
    activeSchema,
    activeType,
    criterion,
    currentStudentKstnYear,
    fallbackTypeId,
    initialInput,
    values,
  } = input;
  const attrs = values.attributes || {};
  const typeCode = activeType?.code?.toUpperCase() || '';
  const floorRule = getCriterionFloorRule(criterion);

  let title = achievement?.title || initialInput?.title || activeType?.name || 'Thành tích';
  let issuer = achievement?.issuer || initialInput?.issuer || '';
  let numericValue = achievement?.numericValue ?? initialInput?.numericValue ?? undefined;
  let level = achievement?.level || initialInput?.level || undefined;

  if (typeCode === 'LANGUAGE_CERTIFICATE' || typeCode === 'FOREIGN_LANGUAGE_CERTIFICATE') {
    title =
      String(attrs.certificate || attrs.certificateName || attrs.title || '').trim() ||
      activeType?.name ||
      'Chứng chỉ ngoại ngữ';
    issuer = String(attrs.issuer || attrs.organization || '').trim() || 'Đơn vị cấp chứng chỉ';
    const rawScore = attrs.score ?? attrs.numericValue;
    if (rawScore !== undefined && rawScore !== null && !isNaN(Number(rawScore))) {
      numericValue = Number(rawScore);
    }
    level =
      String(
        attrs.certificateLevel || attrs.level || attrs.targetLevel || attrs.rank || '',
      ).trim() || undefined;
  } else if (typeCode === 'COMPETITION_AWARD') {
    const awardRank = attrs.AWARD_RANK || attrs.awardRank;
    const awardLevel = attrs.AWARD_LEVEL || attrs.awardLevel || attrs.competitionScope;
    title =
      String(attrs.competitionName || '').trim() ||
      (awardRank
        ? `${awardRank} - Giải thưởng cuộc thi`
        : criterion?.name || activeType?.name || 'Giải thưởng cuộc thi');
    issuer = String(awardLevel || '').trim() || 'Ban tổ chức cuộc thi';
    level = String(awardRank || '').trim() || undefined;
  } else if (typeCode === 'SCIENTIFIC_PUBLICATION') {
    const pubRank = attrs.PUBLICATION_RANK || attrs.publicationRank;
    const role = Array.isArray(attrs.AUTHOR_ROLE)
      ? attrs.AUTHOR_ROLE.join(', ')
      : attrs.AUTHOR_ROLE || attrs.authorRole;
    title =
      String(attrs.publicationName || attrs.TEN_BAI_BAO || '').trim() ||
      criterion?.name ||
      activeType?.name ||
      'Bài báo khoa học';
    issuer = 'Hội đồng khoa học';
    level = String(pubRank || role || '').trim() || undefined;
  } else if (typeCode === 'ACADEMIC_TRANSCRIPT') {
    title = criterion?.name || activeType?.name || 'Bảng điểm học tập';
    const rawGpa =
      attrs.GPA ?? attrs.gpa ?? attrs.SCORE_AVG_4 ?? attrs.gradePointAverage ?? attrs.score;
    if (rawGpa !== undefined && rawGpa !== null && !isNaN(Number(rawGpa))) {
      numericValue = Number(rawGpa);
    }
    level =
      String(attrs.SEMESTER_ACADEMIC_PERFORMANCE || attrs.academicClassification || '').trim() ||
      undefined;
  } else if (typeCode === 'CONDUCT_SCORE') {
    title = criterion?.name || activeType?.name || 'Điểm rèn luyện';
    const rawConduct = attrs.CONDUCT_SCORE ?? attrs.conductScore ?? attrs.score;
    if (rawConduct !== undefined && rawConduct !== null && !isNaN(Number(rawConduct))) {
      numericValue = Number(rawConduct);
    }
    level = String(attrs.conductClassification || '').trim() || undefined;
  } else if (typeCode === 'PROFESSIONAL_TRAINING') {
    title = String(attrs.trainingName || '').trim() || activeType?.name || 'Bồi dưỡng chuyên môn';
    issuer = String(attrs.organizer || '').trim() || 'Đơn vị đào tạo';
    const rawHours = attrs.TRAINING_HOURS ?? attrs.durationHours;
    if (rawHours !== undefined && rawHours !== null && !isNaN(Number(rawHours))) {
      numericValue = Number(rawHours);
    }
    level = String(attrs.TRAINING_TYPE || attrs.trainingType || '').trim() || undefined;
  } else if (typeCode === 'EXTRACURRICULAR_ACTIVITY') {
    title =
      String(attrs.activityName || attrs.ACTIVITY_TYPE || '').trim() ||
      activeType?.name ||
      'Hoạt động ngoại khóa';
    issuer = String(attrs.organization || '').trim() || 'Đơn vị tổ chức';
    level = String(attrs.ACTIVITY_LEVEL || attrs.role || '').trim() || undefined;
  } else {
    const titleKey = Object.keys(attrs).find(
      (k) => /title|name|topic|ten/i.test(k) && !/scope|org/i.test(k),
    );
    if (titleKey && attrs[titleKey]) {
      title = String(attrs[titleKey]).trim();
    }
    const numKey = Object.keys(attrs).find((k) => /score|point|value|diem|gpa/i.test(k));
    if (numKey && !isNaN(Number(attrs[numKey]))) {
      numericValue = Number(attrs[numKey]);
    }
    const levelKey = Object.keys(attrs).find((k) => /level|rank|capdo|hang/i.test(k));
    if (levelKey && attrs[levelKey]) {
      level = String(attrs[levelKey]).trim();
    }
  }

  if (numericValue === undefined || numericValue === null) {
    const extracted = getAchievementScoreValue({ attributes: attrs } as any, floorRule?.fieldKey);
    if (extracted !== null) {
      numericValue = extracted;
    }
  }

  if (!title || title === 'Thành tích' || title === activeType?.name) {
    title = criterion?.name || activeType?.name || 'Thành tích';
  }

  if (!issuer) {
    const issuerKey = Object.keys(attrs).find((k) =>
      /issuer|organization|organizer|donvi|noicap/i.test(k),
    );
    if (issuerKey && attrs[issuerKey]) {
      issuer = String(attrs[issuerKey]).trim();
    }
  }

  const dateField = activeSchema.find((f) => f.type === 'date');
  let rawDateVal = dateField && attrs[dateField.key] ? String(attrs[dateField.key]).trim() : '';
  if (!rawDateVal) {
    const dateKey = Object.keys(attrs).find(
      (k) => !/name/i.test(k) && /(^date|date$|_date|issued_?date|expiry_?date|ngay)/i.test(k),
    );
    if (dateKey && attrs[dateKey]) {
      rawDateVal = String(attrs[dateKey]).trim();
    }
  }
  const issuedDate =
    (rawDateVal && !isNaN(Date.parse(rawDateVal)) ? rawDateVal.slice(0, 10) : '') ||
    achievement?.issuedDate?.slice(0, 10) ||
    initialInput?.issuedDate ||
    new Date().toISOString().slice(0, 10);

  const allowedKeys = new Set(activeSchema.filter((f) => f.type !== 'file').map((f) => f.key));
  const cleanAttributes: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (allowedKeys.has(k) && v !== undefined && v !== null && v !== '') {
      cleanAttributes[k] = v;
    }
  }

  const achievementYear =
    achievement?.achievementYear && achievement.achievementYear <= 10
      ? achievement.achievementYear
      : currentStudentKstnYear || 1;

  return {
    achievementTypeId:
      values.achievementTypeId ||
      achievement?.achievementType?.id ||
      criterion?.achievementTypeId ||
      fallbackTypeId,
    achievementYear,
    attributes: cleanAttributes,
    issuedDate,
    issuer: issuer.trim() || 'Chưa cập nhật',
    level,
    numericValue,
    textValue: attrs.level || attrs.textValue ? String(attrs.level || attrs.textValue) : undefined,
    title,
  };
}
