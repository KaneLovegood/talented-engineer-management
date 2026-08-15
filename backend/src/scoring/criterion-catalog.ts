import type { RuleType } from './scoring.types';

export const CRITERION_CATEGORY_CODES = ['ACADEMIC', 'PERSONAL_ACHIEVEMENT'] as const;
export type CriterionCategoryCode = (typeof CRITERION_CATEGORY_CODES)[number];

export interface CriterionMetricDefinition {
  code: string;
  label: string;
  valueHint: string;
  allowedRuleTypes: RuleType[];
  defaultRuleType: RuleType;
}

export interface CriterionTypeDefinition {
  code: string;
  categoryCode: CriterionCategoryCode;
  label: string;
  description: string;
  allowedRuleTypes: RuleType[];
  defaultRuleType: RuleType;
  metrics: CriterionMetricDefinition[];
}

export interface CriterionCategoryDefinition {
  code: CriterionCategoryCode;
  label: string;
  criterionTypes: CriterionTypeDefinition[];
}

export const CRITERION_CATALOG: CriterionCategoryDefinition[] = [
  {
    code: 'ACADEMIC',
    label: 'Học lực',
    criterionTypes: [
      {
        code: 'GPA',
        categoryCode: 'ACADEMIC',
        label: 'GPA',
        description: 'Cấu hình khoảng GPA và điểm quy đổi tương ứng.',
        allowedRuleTypes: ['NUMERIC_RANGE'],
        defaultRuleType: 'NUMERIC_RANGE',
        metrics: [
          {
            code: 'GPA',
            label: 'GPA',
            valueHint: 'Giá trị GPA',
            allowedRuleTypes: ['NUMERIC_RANGE'],
            defaultRuleType: 'NUMERIC_RANGE',
          },
        ],
      },
      {
        code: 'CREDIT_REGULATION',
        categoryCode: 'ACADEMIC',
        label: 'Quy định về tín chỉ',
        description: 'Cấu hình điều kiện về số tín chỉ đạt hoặc số tín chỉ không đạt.',
        allowedRuleTypes: ['NUMERIC_RANGE', 'EXACT_VALUE'],
        defaultRuleType: 'NUMERIC_RANGE',
        metrics: [
          {
            code: 'CREDITS_PASSED',
            label: 'Số tín chỉ đạt',
            valueHint: 'Số tín chỉ',
            allowedRuleTypes: ['NUMERIC_RANGE', 'EXACT_VALUE'],
            defaultRuleType: 'NUMERIC_RANGE',
          },
          {
            code: 'CREDITS_FAILED',
            label: 'Số tín chỉ không đạt',
            valueHint: 'Số tín chỉ',
            allowedRuleTypes: ['NUMERIC_RANGE', 'EXACT_VALUE'],
            defaultRuleType: 'EXACT_VALUE',
          },
        ],
      },
      {
        code: 'CONDUCT_SCORE',
        categoryCode: 'ACADEMIC',
        label: 'Điểm rèn luyện',
        description: 'Cấu hình khoảng điểm rèn luyện và điểm quy đổi tương ứng.',
        allowedRuleTypes: ['NUMERIC_RANGE'],
        defaultRuleType: 'NUMERIC_RANGE',
        metrics: [
          {
            code: 'CONDUCT_SCORE',
            label: 'Điểm rèn luyện',
            valueHint: 'Điểm rèn luyện',
            allowedRuleTypes: ['NUMERIC_RANGE'],
            defaultRuleType: 'NUMERIC_RANGE',
          },
        ],
      },
    ],
  },
  {
    code: 'PERSONAL_ACHIEVEMENT',
    label: 'Thành tích cá nhân',
    criterionTypes: [
      {
        code: 'FOREIGN_LANGUAGE_CERTIFICATE',
        categoryCode: 'PERSONAL_ACHIEVEMENT',
        label: 'Chứng chỉ ngoại ngữ',
        description: 'Cấu hình loại chứng chỉ, mức hoặc khoảng điểm được công nhận.',
        allowedRuleTypes: ['NUMERIC_RANGE', 'CATEGORY_MATCH', 'EXACT_VALUE'],
        defaultRuleType: 'CATEGORY_MATCH',
        metrics: [
          {
            code: 'LANGUAGE_CERTIFICATE_LEVEL',
            label: 'Cấp độ chứng chỉ',
            valueHint: 'Ví dụ: B1, B2, C1',
            allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
          {
            code: 'LANGUAGE_CERTIFICATE_SCORE',
            label: 'Điểm chứng chỉ',
            valueHint: 'Điểm trên thang chứng chỉ',
            allowedRuleTypes: ['NUMERIC_RANGE'],
            defaultRuleType: 'NUMERIC_RANGE',
          },
          {
            code: 'LANGUAGE_CERTIFICATE_BONUS',
            label: 'Điểm thưởng thêm chứng chỉ',
            valueHint: 'Mốc điểm hoặc trình độ cao được thưởng thêm',
            allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
        ],
      },
      {
        code: 'SCIENTIFIC_PUBLICATION',
        categoryCode: 'PERSONAL_ACHIEVEMENT',
        label: 'Bài báo khoa học',
        description:
          'Cấu hình điểm cơ bản theo loại và trạng thái công bố, sau đó cộng điểm theo vai trò tác giả.',
        allowedRuleTypes: ['CATEGORY_MATCH'],
        defaultRuleType: 'CATEGORY_MATCH',
        metrics: [
          {
            code: 'PUBLICATION_TYPE_STATUS',
            label: 'Loại và trạng thái công bố',
            valueHint: 'Loại công bố và trạng thái',
            allowedRuleTypes: ['CATEGORY_MATCH'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
          {
            code: 'AUTHOR_ROLE',
            label: 'Vai trò tác giả',
            valueHint: 'Ví dụ: tác giả thứ nhất',
            allowedRuleTypes: ['CATEGORY_MATCH'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
        ],
      },
      {
        code: 'PROFESSIONAL_TRAINING',
        categoryCode: 'PERSONAL_ACHIEVEMENT',
        label: 'Bồi dưỡng chuyên môn',
        description: 'Cấu hình thời lượng hoặc loại hình bồi dưỡng chuyên môn.',
        allowedRuleTypes: ['NUMERIC_RANGE', 'CATEGORY_MATCH'],
        defaultRuleType: 'NUMERIC_RANGE',
        metrics: [
          {
            code: 'TRAINING_DURATION_HOURS',
            label: 'Thời lượng bồi dưỡng',
            valueHint: 'Số giờ',
            allowedRuleTypes: ['NUMERIC_RANGE'],
            defaultRuleType: 'NUMERIC_RANGE',
          },
          {
            code: 'TRAINING_TYPE',
            label: 'Loại hình bồi dưỡng',
            valueHint: 'Loại khóa học',
            allowedRuleTypes: ['CATEGORY_MATCH'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
        ],
      },
      {
        code: 'COMPETITION_AWARD',
        categoryCode: 'PERSONAL_ACHIEVEMENT',
        label: 'Giải thưởng cuộc thi',
        description: 'Cấu hình hạng giải hoặc huy chương và điểm quy đổi.',
        allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
        defaultRuleType: 'CATEGORY_MATCH',
        metrics: [
          {
            code: 'COMPETITION_AWARD_LEVEL',
            label: 'Hạng giải',
            valueHint: 'Ví dụ: giải nhất, huy chương vàng',
            allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
        ],
      },
      {
        code: 'EXTRACURRICULAR_ACTIVITY',
        categoryCode: 'PERSONAL_ACHIEVEMENT',
        label: 'Hoạt động ngoại khóa',
        description: 'Cấu hình loại hoặc cấp độ hoạt động ngoại khóa được công nhận.',
        allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
        defaultRuleType: 'CATEGORY_MATCH',
        metrics: [
          {
            code: 'EXTRACURRICULAR_ACTIVITY_TYPE',
            label: 'Loại hoạt động',
            valueHint: 'Loại hoặc cấp độ hoạt động',
            allowedRuleTypes: ['CATEGORY_MATCH', 'EXACT_VALUE'],
            defaultRuleType: 'CATEGORY_MATCH',
          },
        ],
      },
    ],
  },
];

export function findCriterionType(typeCode: string): CriterionTypeDefinition | undefined {
  return CRITERION_CATALOG.flatMap((category) => category.criterionTypes).find(
    (criterionType) => criterionType.code === typeCode.trim().toUpperCase(),
  );
}
