'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  LoaderCircle,
  Plus,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useController, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { validateConductScoreConfig } from '@/features/scoring/components/scoring-rules/metrics/academic/academic-conduct-score';
import {
  emptyCreditConfig,
  validateCreditConfig,
} from '@/features/scoring/components/scoring-rules/metrics/academic/academic-credit-regulation';
import {
  calculateGpaConfig,
  emptyGpaConfig,
} from '@/features/scoring/components/scoring-rules/metrics/academic/academic-gpa';
import {
  emptyProfessionalTrainingConfig,
  validateProfessionalTrainingConfig,
} from '@/features/scoring/components/scoring-rules/metrics/academic/academic-professional-training';
import { validateCompetitionAwardConfig } from '@/features/scoring/components/scoring-rules/metrics/achievement/competition-award-metric';
import { validateExtracurricularConfig } from '@/features/scoring/components/scoring-rules/metrics/achievement/extracurricular-metric';
import { validateForeignLanguageConfig } from '@/features/scoring/components/scoring-rules/metrics/achievement/foreign-language-metric';
import {
  validateScientificPublicationConfig,
  withScientificPublicationConfig,
} from '@/features/scoring/components/scoring-rules/metrics/achievement/scientific-publication-metric';
import {
  emptyRule,
  RulePreview,
  RuleRow,
} from '@/features/scoring/components/scoring-rules/metrics/standard/standard-rule-metric';
import { ScoringRuleEditor } from '@/features/scoring/components/scoring-rules/scoring-rule-dispatcher';
import {
  Field,
  fieldClass,
  NumberInput,
  WeightField,
} from '@/features/scoring/components/scoring-rules/shared/scoring-rule-fields';
import { criterionCatalogQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type {
  CriterionDefinition,
  CriterionInput,
  EvaluationCriterion,
  PublicationScope,
  ScoringRuleInput,
} from '@/features/scoring/types/scoring.types';
import { validateCriterion } from '@/features/scoring/utils/scoring-validator';
import {
  getSystemProtectedKeys,
  SYSTEM_CRITERION_DEFAULT_FIELDS,
} from '@/features/scoring/utils/system-criterion-fields';
import { notification } from '@/lib/notification';

import { CustomDefinitionLibraryModal } from '../dialogs/custom-definition-library-modal';
import { CriterionStudentFormPreview } from './criterion-student-form-preview';
import {
  CustomCriterionFieldsEditor,
  slugifyKey,
} from './custom-criterion-fields-editor';
import { CustomCriterionRulesEditor } from './custom-criterion-rules-editor';

type StepNumber = 1 | 2 | 3 | 4;

interface StepDef {
  description: string;
  step: StepNumber;
  title: string;
}

const STEPS: StepDef[] = [
  { description: 'Chọn mẫu hệ thống hoặc tự tạo tiêu chí', step: 1, title: '1. Chọn tiêu chí' },
  { description: 'Cấu hình các trường dữ liệu sinh viên nộp', step: 2, title: '2. Thông tin cần nhập' },
  { description: 'Quy tắc tính điểm tự động hoặc chấm tay', step: 3, title: '3. Cách chấm điểm' },
  { description: 'Xem trước và thử nghiệm trực tiếp', step: 4, title: '4. Kiểm tra & thử form' },
];

function initialValue(criterion: EvaluationCriterion | null): CriterionInput {
  if (!criterion) {
    return {
      categoryCode: undefined,
      criterionTypeCode: undefined,
      code: '',
      name: '',
      description: '',
      maxScore: Number.NaN,
      weight: Number.NaN,
      fallbackScore: Number.NaN,
      isMandatory: false,
      gpaConfig: undefined,
      rules: [],
    };
  }
  return {
    categoryCode: criterion.categoryCode ?? undefined,
    criterionTypeCode: criterion.criterionTypeCode ?? undefined,
    code: criterion.code,
    name: criterion.name,
    description: criterion.description,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    fallbackScore: criterion.fallbackScore,
    isMandatory: criterion.isMandatory,
    gpaConfig: criterion.gpaConfig
      ? {
          ...criterion.gpaConfig,
          scale: criterion.gpaConfig.scale ?? (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4),
        }
      : undefined,
    creditConfig: criterion.creditConfig ? { ...criterion.creditConfig } : undefined,
    professionalTrainingConfig: criterion.professionalTrainingConfig
      ? { ...criterion.professionalTrainingConfig }
      : undefined,
    rules: criterion.rules.map((rule) => ({
      ruleType: rule.ruleType,
      metricCode: rule.metricCode,
      minValue: rule.minValue ?? undefined,
      minInclusive: rule.minInclusive ?? undefined,
      maxValue: rule.maxValue ?? undefined,
      maxInclusive: rule.maxInclusive ?? undefined,
      categoryValue: rule.categoryValue ?? undefined,
      convertedScore: rule.convertedScore,
    })),
  };
}

export function ScoringCriterionForm({
  criterion,
  embedded = false,
  existingCriteria,
  onCancel,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  embedded?: boolean;
  existingCriteria: EvaluationCriterion[];
  onCancel: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const catalogQuery = useQuery(criterionCatalogQueryOptions());
  const {
    control,
    formState: { isSubmitting: isSaving },
    handleSubmit,
  } = useForm<{ criterion: CriterionInput }>({
    defaultValues: { criterion: initialValue(criterion) },
  });
  const {
    field: { onChange: setControlledValue, value },
  } = useController({ control, name: 'criterion' });

  // Mode: System vs Custom
  const [criterionBranch, setCriterionBranch] = useState<'SYSTEM' | 'CUSTOM'>(() => {
    if (criterion) {
      return criterion.criterionTypeCode ? 'SYSTEM' : 'CUSTOM';
    }
    return 'SYSTEM';
  });

  // 4-step wizard
  const [currentStep, setCurrentStep] = useState<StepNumber>(1);

  // Custom branch specific states
  const [customFields, setCustomFields] = useState<AchievementAttributeField[]>(() => {
    return criterion?.inputSchema ?? [];
  });
  const [publicationScope, setPublicationScope] = useState<PublicationScope>('SECTOR');
  const [reusedAchievementTypeId, setReusedAchievementTypeId] = useState<string | undefined>(
    criterion?.achievementTypeId ?? undefined,
  );
  const [scoringMetricCodes, setScoringMetricCodes] = useState<Set<string>>(() => {
    return new Set(criterion?.rules.map((r) => r.metricCode) ?? []);
  });
  const [showLibraryModal, setShowLibraryModal] = useState(false);

  // System branch fields customization
  const [systemFields, setSystemFields] = useState<AchievementAttributeField[]>(() => {
    return criterion?.inputSchema ?? [];
  });

  const [showValidation, setShowValidation] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const catalog = catalogQuery.data ?? [];
  const selectedCategory = catalog.find((category) => category.code === value.categoryCode);
  const selectedType = selectedCategory?.criterionTypes.find(
    (criterionType) => criterionType.code === value.criterionTypeCode,
  );

  const isGpaCriterion = selectedType?.code === 'GPA';
  const isConductScoreCriterion = selectedType?.code === 'CONDUCT_SCORE';
  const isCreditRegulationCriterion = selectedType?.code === 'CREDIT_REGULATION';
  const isProfessionalTrainingCriterion = selectedType?.code === 'PROFESSIONAL_TRAINING';
  const isCompetitionAwardCriterion = selectedType?.code === 'COMPETITION_AWARD';
  const isExtracurricularActivityCriterion = selectedType?.code === 'EXTRACURRICULAR_ACTIVITY';
  const isScientificPublicationCriterion = selectedType?.code === 'SCIENTIFIC_PUBLICATION';
  const isForeignLanguageCriterion = selectedType?.code === 'FOREIGN_LANGUAGE_CERTIFICATE';

  // Update default system fields when system criterion type changes
  useEffect(() => {
    if (criterionBranch === 'SYSTEM' && selectedType) {
      if (!criterion || criterion.criterionTypeCode !== selectedType.code) {
        const defaults = SYSTEM_CRITERION_DEFAULT_FIELDS[selectedType.code] ?? [];
        setSystemFields(defaults);
      }
    }
  }, [criterionBranch, selectedType, criterion]);

  const gpaCalculation = useMemo(() => calculateGpaConfig(value.gpaConfig), [value.gpaConfig]);

  const criterionForValidation = useMemo(() => {
    if (criterionBranch === 'CUSTOM') {
      return value;
    }
    if (isCreditRegulationCriterion) {
      const config = value.creditConfig ?? emptyCreditConfig();
      const additionalBonus = config.additionalBonusScore ?? 0;
      const maxScore = Number.isFinite(config.baseBonusScore)
        ? config.baseBonusScore + (Number.isFinite(additionalBonus) ? additionalBonus : 0)
        : Number.NaN;
      return { ...value, maxScore, fallbackScore: 0, rules: [] };
    }
    if (isProfessionalTrainingCriterion) {
      const config = value.professionalTrainingConfig ?? emptyProfessionalTrainingConfig();
      const additionalBonus = config.additionalBonusScore ?? 0;
      const maxScore = Number.isFinite(config.baseBonusScore)
        ? config.baseBonusScore + (Number.isFinite(additionalBonus) ? additionalBonus : 0)
        : Number.NaN;
      return { ...value, maxScore, fallbackScore: 0, rules: [] };
    }
    if (isScientificPublicationCriterion) {
      return withScientificPublicationConfig(value);
    }
    if (!isGpaCriterion || 'error' in gpaCalculation) {
      return value;
    }
    return {
      ...value,
      maxScore: gpaCalculation.maximumScore,
      fallbackScore: 0,
      rules: [],
    };
  }, [
    criterionBranch,
    gpaCalculation,
    isCreditRegulationCriterion,
    isGpaCriterion,
    isProfessionalTrainingCriterion,
    isScientificPublicationCriterion,
    value,
  ]);

  const issues = useMemo(() => {
    if (criterionBranch === 'CUSTOM') {
      const customIssues = [];
      if (!value.name.trim()) {
        customIssues.push({ ruleIndexes: [], type: 'INVALID' as const, message: 'Vui lòng nhập tên tiêu chí.' });
      }
      if (isNaN(value.maxScore) || value.maxScore <= 0) {
        customIssues.push({ ruleIndexes: [], type: 'INVALID' as const, message: 'Điểm tối đa phải lớn hơn 0.' });
      }
      if (customFields.length === 0) {
        customIssues.push({ ruleIndexes: [], type: 'INVALID' as const, message: 'Vui lòng thêm ít nhất một ô thông tin cần thu thập.' });
      }
      return customIssues;
    }

    const validationIssues = validateCriterion(criterionForValidation);
    if (isGpaCriterion && 'error' in gpaCalculation) {
      validationIssues.push({
        ruleIndexes: [],
        type: 'INVALID',
        message: gpaCalculation.error,
      });
    }
    if (isConductScoreCriterion) {
      validateConductScoreConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isCreditRegulationCriterion) {
      validateCreditConfig(value.creditConfig).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isProfessionalTrainingCriterion) {
      validateProfessionalTrainingConfig(value.professionalTrainingConfig).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isCompetitionAwardCriterion) {
      validateCompetitionAwardConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isExtracurricularActivityCriterion) {
      validateExtracurricularConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isScientificPublicationCriterion) {
      validateScientificPublicationConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    if (isForeignLanguageCriterion) {
      validateForeignLanguageConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message });
      });
    }
    return validationIssues;
  }, [
    criterionBranch,
    criterionForValidation,
    customFields.length,
    gpaCalculation,
    isConductScoreCriterion,
    isCreditRegulationCriterion,
    isGpaCriterion,
    isProfessionalTrainingCriterion,
    isCompetitionAwardCriterion,
    isExtracurricularActivityCriterion,
    isScientificPublicationCriterion,
    isForeignLanguageCriterion,
    value,
  ]);

  const usedTypeCodes = useMemo(
    () =>
      new Set(
        existingCriteria
          .filter((item) => item.id !== criterion?.id)
          .map((item) => item.criterionTypeCode ?? item.code)
          .filter((code): code is string => Boolean(code)),
      ),
    [criterion?.id, existingCriteria],
  );

  const invalidRows = showValidation
    ? new Set(issues.flatMap((issue) => issue.ruleIndexes))
    : new Set<number>();

  function setValue(nextValue: CriterionInput | ((current: CriterionInput) => CriterionInput)) {
    setControlledValue(typeof nextValue === 'function' ? nextValue(value) : nextValue);
  }

  function selectCategory(categoryCode: string) {
    setShowValidation(false);
    setSubmitError(null);
    setValue((current) => ({
      ...current,
      categoryCode: categoryCode || undefined,
      criterionTypeCode: undefined,
      code: '',
      name: '',
      rules: [],
      gpaConfig: undefined,
      creditConfig: undefined,
      professionalTrainingConfig: undefined,
    }));
  }

  function selectCriterionType(typeCode: string) {
    const definition = selectedCategory?.criterionTypes.find((item) => item.code === typeCode);
    if (!definition) {
      return;
    }
    const firstMetric = definition.metrics[0];
    setShowValidation(false);
    setSubmitError(null);
    setValue((current) => ({
      ...current,
      criterionTypeCode: definition.code,
      code: definition.code,
      name: definition.label,
      maxScore:
        definition.code === 'GPA' ||
        definition.code === 'CONDUCT_SCORE' ||
        definition.code === 'CREDIT_REGULATION' ||
        definition.code === 'PROFESSIONAL_TRAINING' ||
        definition.code === 'EXTRACURRICULAR_ACTIVITY' ||
        definition.code === 'SCIENTIFIC_PUBLICATION' ||
        definition.code === 'FOREIGN_LANGUAGE_CERTIFICATE'
          ? Number.NaN
          : current.maxScore,
      fallbackScore:
        definition.code === 'GPA' ||
        definition.code === 'CONDUCT_SCORE' ||
        definition.code === 'CREDIT_REGULATION' ||
        definition.code === 'PROFESSIONAL_TRAINING' ||
        definition.code === 'EXTRACURRICULAR_ACTIVITY' ||
        definition.code === 'SCIENTIFIC_PUBLICATION' ||
        definition.code === 'FOREIGN_LANGUAGE_CERTIFICATE'
          ? 0
          : current.fallbackScore,
      gpaConfig: definition.code === 'GPA' ? emptyGpaConfig() : undefined,
      creditConfig: definition.code === 'CREDIT_REGULATION' ? emptyCreditConfig() : undefined,
      professionalTrainingConfig:
        definition.code === 'PROFESSIONAL_TRAINING' ? emptyProfessionalTrainingConfig() : undefined,
      rules:
        definition.code === 'GPA'
          ? []
          : definition.code === 'CONDUCT_SCORE'
            ? [emptyRule('CONDUCT_SCORE')]
            : definition.code === 'CREDIT_REGULATION' ||
                definition.code === 'PROFESSIONAL_TRAINING' ||
                definition.code === 'COMPETITION_AWARD' ||
                definition.code === 'EXTRACURRICULAR_ACTIVITY' ||
                definition.code === 'SCIENTIFIC_PUBLICATION' ||
                definition.code === 'FOREIGN_LANGUAGE_CERTIFICATE'
              ? []
              : [
                  emptyRule(
                    firstMetric?.code ?? '',
                    firstMetric?.defaultRuleType ?? definition.defaultRuleType,
                  ),
                ],
    }));
  }

  function patchRule(index: number, patch: Partial<ScoringRuleInput>) {
    setValue((current) => ({
      ...current,
      rules: current.rules.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    }));
  }

  const handleToggleScoringField = (metricCode: string, enabled: boolean) => {
    setScoringMetricCodes((prev) => {
      const next = new Set(prev);
      if (enabled) {
        next.add(metricCode);
      } else {
        next.delete(metricCode);
        // Remove rules bound to this metric
        setValue((current) => ({
          ...current,
          rules: current.rules.filter((r) => r.metricCode !== metricCode),
        }));
      }
      return next;
    });
  };

  const handleSelectDefinitionFromLibrary = (def: CriterionDefinition) => {
    setValue((current) => ({
      ...current,
      name: def.name,
      description: def.description || '',
    }));
    setCustomFields(def.attributesSchema ?? []);
    setPublicationScope(def.publicationScope);
    setReusedAchievementTypeId(def.id);
    setShowLibraryModal(false);
    notification.success(`Đã tải định nghĩa "${def.name}" từ thư viện.`);
  };

  const submit = handleSubmit(async ({ criterion: submittedValue }) => {
    if (criterionBranch === 'SYSTEM') {
      if (!criterion && (!submittedValue.categoryCode || !submittedValue.criterionTypeCode)) {
        setSubmitError('Vui lòng chọn nhóm tiêu chí và loại tiêu chí.');
        return;
      }
      if (!submittedValue.name.trim()) {
        setSubmitError('Vui lòng nhập tên tiêu chí.');
        return;
      }
      if (!submittedValue.code.trim()) {
        setSubmitError('Chưa có mã tiêu chí hợp lệ. Hãy nhập tên hoặc tạo lại mã.');
        return;
      }
      if (
        submittedValue.criterionTypeCode !== 'GPA' &&
        submittedValue.criterionTypeCode !== 'CREDIT_REGULATION' &&
        submittedValue.criterionTypeCode !== 'PROFESSIONAL_TRAINING' &&
        submittedValue.criterionTypeCode !== 'EXTRACURRICULAR_ACTIVITY' &&
        submittedValue.criterionTypeCode !== 'SCIENTIFIC_PUBLICATION' &&
        submittedValue.criterionTypeCode !== 'FOREIGN_LANGUAGE_CERTIFICATE' &&
        submittedValue.rules.length === 0
      ) {
        setSubmitError('Vui lòng thêm ít nhất một mức điểm quy đổi.');
        return;
      }
    } else {
      // CUSTOM branch validation
      if (!submittedValue.name.trim()) {
        setSubmitError('Vui lòng nhập tên tiêu chí riêng.');
        return;
      }
      if (customFields.length === 0) {
        setSubmitError('Vui lòng định nghĩa ít nhất một ô thông tin cần thu thập.');
        return;
      }
      if (isNaN(submittedValue.maxScore) || submittedValue.maxScore <= 0) {
        setSubmitError('Vui lòng nhập điểm tối đa hợp lệ (> 0).');
        return;
      }
    }

    if (issues.length) {
      setShowValidation(true);
      setSubmitError('Hãy xử lý các nội dung cần điều chỉnh trước khi lưu.');
      return;
    }
    setSubmitError(null);

    try {
      if (criterionBranch === 'SYSTEM') {
        const payload: CriterionInput = {
          ...criterionForValidation,
          code: submittedValue.code.trim(),
          name: submittedValue.name.trim(),
          description: submittedValue.description.trim(),
          weight: Number.isFinite(submittedValue.weight) ? submittedValue.weight : 1,
          inputDefinition: systemFields.length > 0 ? { fields: systemFields } : undefined,
          rules: submittedValue.rules.map((rule) => ({
            ...rule,
            metricCode: rule.metricCode.trim(),
            categoryValue: rule.categoryValue?.trim(),
          })),
        };
        await onSave(payload, criterion?.id);
      } else {
        // CUSTOM payload
        const generatedCode =
          submittedValue.code?.trim() || `CUSTOM_${slugifyKey(submittedValue.name)}`;
        const payload: CriterionInput = {
          code: generatedCode,
          name: submittedValue.name.trim(),
          description: submittedValue.description.trim(),
          maxScore: submittedValue.maxScore,
          weight: Number.isFinite(submittedValue.weight) ? submittedValue.weight : 1,
          fallbackScore: Number.isFinite(submittedValue.fallbackScore)
            ? submittedValue.fallbackScore
            : 0,
          isMandatory: Boolean(submittedValue.isMandatory),
          inputDefinition: {
            achievementTypeId: reusedAchievementTypeId,
            publicationScope,
            fields: customFields,
          },
          rules: submittedValue.rules.map((rule) => ({
            metricCode: rule.metricCode.trim(),
            ruleType: rule.ruleType,
            minValue: rule.minValue,
            minInclusive: rule.minInclusive,
            maxValue: rule.maxValue,
            maxInclusive: rule.maxInclusive,
            categoryValue: rule.categoryValue?.trim(),
            convertedScore: rule.convertedScore,
          })),
        };
        await onSave(payload, criterion?.id);
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Không thể lưu tiêu chí.');
    }
  });

  const activeFieldsForPreview =
    criterionBranch === 'SYSTEM' ? systemFields : customFields;

  const validateStep = (step: StepNumber): boolean => {
    if (step === 1) {
      if (criterionBranch === 'SYSTEM') {
        if (!value.categoryCode || !value.criterionTypeCode) {
          notification.error('Vui lòng chọn nhóm và loại tiêu chí hệ thống.');
          return false;
        }
      }
      if (!value.name?.trim()) {
        notification.error('Vui lòng nhập tên tiêu chí.');
        return false;
      }
      if (Number.isNaN(value.maxScore) || value.maxScore <= 0) {
        notification.error('Vui lòng nhập điểm tối đa hợp lệ lớn hơn 0.');
        return false;
      }
    }
    if (step === 2) {
      if (activeFieldsForPreview.length === 0) {
        notification.error('Tiêu chí cần có ít nhất một trường dữ liệu.');
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(currentStep)) {
      return;
    }
    setCurrentStep((s) => Math.min(s + 1, 4) as StepNumber);
  };

  const handlePrevStep = () => {
    setCurrentStep((s) => Math.max(s - 1, 1) as StepNumber);
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (
          event.key === 'Enter' &&
          (event.target as HTMLElement).tagName !== 'TEXTAREA' &&
          (event.target as HTMLElement).tagName !== 'BUTTON'
        ) {
          event.preventDefault();
        }
      }}
      className={
        embedded
          ? 'rounded-xl border border-[#c4c6d2] bg-white'
          : 'rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]'
      }
    >
      {/* Header with Step Indicator */}
      <header
        className={`flex flex-col gap-3 rounded-t-xl border-b border-[#e0e3e6] bg-white px-5 py-4 ${
          embedded ? '' : 'sticky top-0 z-10'
        }`}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#191c1e]">
              {criterion ? 'Chỉnh sửa tiêu chí' : 'Thêm tiêu chí đánh giá'}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#434651]">
              {STEPS[currentStep - 1]?.description}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng biểu mẫu"
            onClick={onCancel}
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        {/* Step Navigation Indicator */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((s) => {
            const isActive = currentStep === s.step;
            const isDone = s.step < currentStep;

            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  if (s.step < currentStep || validateStep(currentStep)) {
                    setCurrentStep(s.step);
                  }
                }}
                className={`flex items-center gap-2 rounded-lg border p-2 text-left transition ${
                  isActive
                    ? 'border-[#002b6b] bg-[#002b6b] text-white shadow-xs'
                    : isDone
                    ? 'border-[#395ca5]/30 bg-[#e9efff]/60 text-[#002b6b] hover:bg-[#d9e2ff]'
                    : 'border-[#e0e3e6] bg-[#f7f9fc] text-[#747782] hover:bg-[#eceef1]'
                }`}
              >
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isActive
                      ? 'bg-white text-[#002b6b]'
                      : isDone
                      ? 'bg-[#002b6b] text-white'
                      : 'bg-[#c4c6d2] text-[#434651]'
                  }`}
                >
                  {isDone ? <Check className="size-3" /> : s.step}
                </span>
                <span className="truncate text-xs font-semibold">{s.title}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Form Content */}
      <div className="p-5">
        {/* STEP 1: CHỌN TIÊU CHÍ */}
        {currentStep === 1 && (
          <div className="space-y-6">
            {!criterion && (
              <div className="rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-4">
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#434651]">
                  NGUỒN TIÊU CHÍ
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCriterionBranch('SYSTEM');
                      setShowValidation(false);
                      setSubmitError(null);
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                      criterionBranch === 'SYSTEM'
                        ? 'border-[#002b6b] bg-white text-[#002b6b] shadow-xs'
                        : 'border-[#e0e3e6] bg-white/70 text-[#62656f] hover:border-[#395ca5]/40'
                    }`}
                  >
                    <span className="text-xs font-bold">Dùng mẫu hệ thống</span>
                    <span className="mt-1 text-[11px] text-[#62656f]">
                      Chọn từ danh mục chuẩn hóa của Nhà trường (GPA, Ngoại ngữ, NCKH, Rèn luyện...).
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCriterionBranch('CUSTOM');
                      setShowValidation(false);
                      setSubmitError(null);
                      if (!value.name) {
                        setValue((c) => ({
                          ...c,
                          categoryCode: undefined,
                          criterionTypeCode: undefined,
                        }));
                      }
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                      criterionBranch === 'CUSTOM'
                        ? 'border-[#002b6b] bg-white text-[#002b6b] shadow-xs'
                        : 'border-[#e0e3e6] bg-white/70 text-[#62656f] hover:border-[#395ca5]/40'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <Sparkles className="size-3.5 text-[#d97706]" /> Tự tạo tiêu chí
                    </span>
                    <span className="mt-1 text-[11px] text-[#62656f]">
                      Tự định nghĩa tiêu chí hoàn toàn mới theo yêu cầu riêng của đợt tuyển sinh.
                    </span>
                  </button>
                </div>
              </div>
            )}

            {criterionBranch === 'SYSTEM' ? (
              <div className="space-y-4">
                <HierarchyTrail
                  categoryLabel={selectedCategory?.label}
                  criterionLabel={
                    selectedType?.label ??
                    (criterion?.criterionTypeCode ? criterion.name : undefined)
                  }
                />

                {criterion && !criterion.criterionTypeCode ? (
                  <div className="rounded-lg border border-[#e7c76b] bg-[#fff9e8] p-4">
                    <p className="text-sm font-semibold text-[#604600]">Tiêu chí tự định nghĩa</p>
                    <p className="mt-1 text-xs text-[#66572d]">
                      {criterion.name} là tiêu chí tự định nghĩa, không liên kết danh mục hệ thống.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      label="NHÓM TIÊU CHÍ (Bắt buộc)"
                      explanation="Nhóm tiêu chí xác định tập các loại tiêu chí có thể cấu hình."
                      helper="Chọn nhóm trước để lọc đúng loại tiêu chí."
                    >
                      {catalogQuery.isPending ? (
                        <Skeleton className="h-10 w-full" />
                      ) : (
                        <select
                          autoFocus={!criterion}
                          value={value.categoryCode ?? ''}
                          onChange={(event) => selectCategory(event.target.value)}
                          disabled={Boolean(criterion)}
                          className={fieldClass}
                        >
                          <option value="">Chọn nhóm tiêu chí</option>
                          {catalog.map((category) => (
                            <option key={category.code} value={category.code}>
                              {category.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>

                    <Field
                      label="LOẠI TIÊU CHÍ (Bắt buộc)"
                      explanation="Loại tiêu chí xác định dữ liệu đầu vào và các cách quy đổi điểm hợp lệ."
                      helper={
                        selectedCategory
                          ? 'Chỉ hiển thị các loại thuộc nhóm đã chọn.'
                          : 'Vui lòng chọn nhóm tiêu chí trước.'
                      }
                    >
                      <select
                        value={value.criterionTypeCode ?? ''}
                        onChange={(event) => selectCriterionType(event.target.value)}
                        disabled={Boolean(criterion) || !selectedCategory}
                        className={fieldClass}
                      >
                        <option value="">Chọn loại tiêu chí</option>
                        {selectedCategory?.criterionTypes.map((criterionType) => (
                          <option
                            key={criterionType.code}
                            value={criterionType.code}
                            disabled={usedTypeCodes.has(criterionType.code)}
                          >
                            {criterionType.label}
                            {usedTypeCodes.has(criterionType.code) ? ' — Đã thêm' : ''}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}

                {selectedType || (criterion && !criterion.criterionTypeCode) ? (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field
                        label="ĐIỂM TỐI ĐA (Bắt buộc)"
                        explanation="Giới hạn tổng điểm quy đổi cao nhất mà tiêu chí này có thể nhận."
                      >
                        <NumberInput
                          value={value.maxScore}
                          onChange={(maxScore) => setValue({ ...value, maxScore })}
                          placeholder="Ví dụ: 10"
                        />
                      </Field>
                      <WeightField
                        value={value.weight}
                        onChange={(weight) => setValue({ ...value, weight })}
                      />
                      <Field
                        label="ĐIỂM KHI KHÔNG KHỚP"
                        explanation="Điểm khi sinh viên nộp minh chứng nhưng không khớp mức nào."
                      >
                        <NumberInput
                          value={value.fallbackScore}
                          onChange={(fallbackScore) => setValue({ ...value, fallbackScore })}
                          placeholder="0"
                        />
                      </Field>
                    </div>

                    <Field
                      label="GHI CHÚ ÁP DỤNG (Tuỳ chọn)"
                      explanation="Ghi rõ phạm vi, giới hạn hoặc quy định riêng khi áp dụng tiêu chí này."
                    >
                      <textarea
                        value={value.description}
                        onChange={(event) =>
                          setValue({ ...value, description: event.target.value })
                        }
                        rows={2}
                        placeholder="Ghi chú phạm vi, giới hạn hoặc quy định áp dụng cho bộ tiêu chí này"
                        className={`${fieldClass} h-auto py-2`}
                      />
                    </Field>

                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] p-4 transition hover:bg-[#f2f4f7]">
                      <input
                        type="checkbox"
                        checked={value.isMandatory ?? false}
                        onChange={(event) =>
                          setValue({ ...value, isMandatory: event.target.checked })
                        }
                        className="mt-0.5 size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-[#191c1e]">
                          Tiêu chí bắt buộc
                        </span>
                        <span className="mt-1 block text-[13px] leading-[18px] text-[#62656f]">
                          Sinh viên không đáp ứng điều kiện của tiêu chí này sẽ trượt và không
                          tiếp tục được đánh giá ở các tiêu chí sau.
                        </span>
                      </span>
                    </label>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-[#395ca5]/30 bg-[#e9efff]/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#002b6b]">
                      Định nghĩa tiêu chí riêng & Chia sẻ
                    </h3>
                    <p className="mt-0.5 text-xs text-[#434651]">
                      Tiêu chí sẽ được lưu vào bộ tiêu chí này và đồng thời chia sẻ lên thư viện dùng chung.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowLibraryModal(true)}
                    className="h-9 shrink-0 border-[#002b6b] bg-white text-xs font-bold text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <BookOpen className="mr-1.5 size-3.5" /> Chọn từ thư viện chia sẻ
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#191c1e]">
                      TÊN TIÊU CHÍ (BẮT BUỘC) <span className="text-[#ba1a1a]">*</span>
                    </label>
                    <input
                      type="text"
                      value={value.name}
                      onChange={(e) => setValue({ ...value, name: e.target.value })}
                      placeholder="Ví dụ: Hoạt động tình nguyện, Kỹ năng mềm..."
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#191c1e]">
                      PHẠM VI CHIA SẺ TIÊU CHÍ
                    </label>
                    <select
                      value={publicationScope}
                      onChange={(e) => setPublicationScope(e.target.value as PublicationScope)}
                      className={fieldClass}
                    >
                      <option value="SECTOR">Cấp Ngành (Mặc định trong ngành đào tạo)</option>
                      <option value="DEPARTMENT">Cấp Khoa (Chia sẻ cho toàn bộ khoa)</option>
                      <option value="SCHOOL_WIDE">Toàn trường (Chia sẻ cho tất cả ngành)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#191c1e]">
                    MÔ TẢ / HƯỚNG DẪN ÁP DỤNG
                  </label>
                  <textarea
                    rows={2}
                    value={value.description}
                    onChange={(e) => setValue({ ...value, description: e.target.value })}
                    placeholder="Ghi rõ điều kiện và yêu cầu đối với sinh viên khi nộp tiêu chí này"
                    className={`${fieldClass} h-auto py-2`}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#191c1e]">
                      ĐIỂM TỐI ĐA <span className="text-[#ba1a1a]">*</span>
                    </label>
                    <NumberInput
                      value={value.maxScore}
                      onChange={(maxScore) => setValue({ ...value, maxScore })}
                      placeholder="Ví dụ: 10"
                    />
                  </div>
                  <WeightField
                    value={value.weight}
                    onChange={(weight) => setValue({ ...value, weight })}
                  />
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#191c1e]">
                      ĐIỂM KHI KHÔNG KHỚP
                    </label>
                    <NumberInput
                      value={value.fallbackScore}
                      onChange={(fallbackScore) => setValue({ ...value, fallbackScore })}
                      placeholder="0"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#191c1e]">
                  <input
                    type="checkbox"
                    checked={Boolean(value.isMandatory)}
                    onChange={(e) => setValue({ ...value, isMandatory: e.target.checked })}
                    className="size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                  />
                  Tiêu chí bắt buộc (Sinh viên không đạt tiêu chí này sẽ trượt đợt tuyển)
                </label>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: THÔNG TIN CẦN NHẬP */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <CustomCriterionFieldsEditor
              fields={criterionBranch === 'SYSTEM' ? systemFields : customFields}
              isSystemMode={criterionBranch === 'SYSTEM'}
              onChange={criterionBranch === 'SYSTEM' ? setSystemFields : setCustomFields}
              protectedKeys={
                criterionBranch === 'SYSTEM' && selectedType
                  ? getSystemProtectedKeys(selectedType.code)
                  : undefined
              }
              scoringMetricCodes={scoringMetricCodes}
              onToggleScoringField={handleToggleScoringField}
            />
          </div>
        )}

        {/* STEP 3: CÁCH CHẤM ĐIỂM */}
        {currentStep === 3 && (
          <div className="space-y-6">
            {criterionBranch === 'SYSTEM' ? (
              <div className="space-y-4">
                <ScoringRuleEditor
                  criterionTypeCode={selectedType?.code ?? value.criterionTypeCode}
                  value={value}
                  onChange={setValue}
                />
                {!isGpaCriterion &&
                  !isConductScoreCriterion &&
                  !isCreditRegulationCriterion &&
                  !isProfessionalTrainingCriterion &&
                  !isCompetitionAwardCriterion &&
                  !isExtracurricularActivityCriterion &&
                  !isScientificPublicationCriterion &&
                  !isForeignLanguageCriterion &&
                  (selectedType || (criterion && !criterion.criterionTypeCode)) && (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="text-sm font-semibold">Quy tắc quy đổi</h3>
                          <p className="mt-1 text-xs text-[#62656f]">
                            Mỗi quy tắc xác định một giá trị hoặc khoảng dữ liệu và số điểm tương ứng.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            const lastMetricCode =
                              value.rules.at(-1)?.metricCode ?? selectedType?.metrics[0]?.code ?? '';
                            const metricDefinition = selectedType?.metrics.find(
                              (metric) => metric.code === lastMetricCode,
                            );
                            setValue({
                              ...value,
                              rules: [
                                ...value.rules,
                                emptyRule(
                                  lastMetricCode,
                                  metricDefinition?.defaultRuleType ?? selectedType?.defaultRuleType,
                                ),
                              ],
                            });
                          }}
                          className="shrink-0 text-xs"
                        >
                          <Plus aria-hidden="true" className="size-3.5" /> Thêm mức điểm
                        </Button>
                      </div>

                      <div className="grid gap-3">
                        {value.rules.map((rule, index) => (
                          <RuleRow
                            key={index}
                            index={index}
                            invalid={invalidRows.has(index)}
                            rule={rule}
                            definition={selectedType}
                            onChange={(patch) => patchRule(index, patch)}
                            onDelete={() =>
                              setValue({
                                ...value,
                                rules: value.rules.filter((_, ruleIndex) => ruleIndex !== index),
                              })
                            }
                          />
                        ))}
                      </div>
                      <RulePreview value={value} />
                    </div>
                  )}
              </div>
            ) : (
              <CustomCriterionRulesEditor
                fields={customFields}
                rules={value.rules}
                onChange={(nextRules) => setValue({ ...value, rules: nextRules })}
                scoringMetricCodes={scoringMetricCodes}
              />
            )}
          </div>
        )}

        {/* STEP 4: KIỂM TRA & THỬ FORM */}
        {currentStep === 4 && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-4 text-xs text-[#434651]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0e3e6] pb-3">
                <span className="text-sm font-bold text-[#002b6b]">
                  {value.name || 'Tiêu chí chưa đặt tên'}
                </span>
                <span className="rounded bg-white px-2 py-1 font-bold shadow-3xs text-[#191c1e]">
                  Điểm tối đa: {Number.isFinite(value.maxScore) && value.maxScore > 0 ? value.maxScore : 'Chưa có'} điểm
                </span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <div>
                  <span className="text-[11px] text-[#747782]">Hình thức:</span>{' '}
                  <strong>{criterionBranch === 'SYSTEM' ? 'Mẫu hệ thống' : 'Tự tạo tiêu chí'}</strong>
                </div>
                <div>
                  <span className="text-[11px] text-[#747782]">Số trường thu thập:</span>{' '}
                  <strong>{activeFieldsForPreview.length} trường</strong>
                </div>
                <div>
                  <span className="text-[11px] text-[#747782]">Bắt buộc đạt:</span>{' '}
                  <strong>{value.isMandatory ? 'Bắt buộc' : 'Tùy chọn'}</strong>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#434651]">
                Xem trước & Điền thử form nộp hồ sơ của sinh viên
              </h4>
              <CriterionStudentFormPreview
                criterionName={value.name || 'Tiêu chí chưa đặt tên'}
                criterionDescription={value.description}
                isMandatory={value.isMandatory}
                maxScore={value.maxScore}
                fields={activeFieldsForPreview}
              />
            </div>
          </div>
        )}

        {showValidation && issues.length > 0 && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#ba1a1a]"
          >
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertCircle aria-hidden="true" className="size-4" /> Cần điều chỉnh
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {issues.map((issue, index) => (
                <li key={`${issue.type}-${index}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <footer className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-xl border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-5 text-xs text-[#ba1a1a]">
          {submitError || ''}
        </div>

        <div className="flex items-center gap-2 justify-end">
          {currentStep === 1 ? (
            <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4 text-xs">
              Hủy
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevStep}
              className="h-10 px-4 text-xs font-semibold"
            >
              <ArrowLeft className="mr-1.5 size-3.5" /> Quay lại
            </Button>
          )}

          {currentStep < 4 ? (
            <Button
              type="button"
              onClick={handleNextStep}
              className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]"
            >
              Tiếp tục <ArrowRight className="ml-1.5 size-3.5" />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={isSaving}
              className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]"
            >
              {isSaving ? (
                <LoaderCircle aria-hidden="true" className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="mr-1.5 size-4" />
              )}
              {isSaving ? 'Đang lưu...' : 'Lưu tiêu chí'}
            </Button>
          )}
        </div>
      </footer>

      {/* Shared Definition Library Modal */}
      {showLibraryModal && (
        <CustomDefinitionLibraryModal
          onClose={() => setShowLibraryModal(false)}
          onCreateNew={() => setShowLibraryModal(false)}
          onSelect={handleSelectDefinitionFromLibrary}
        />
      )}
    </form>
  );
}

function HierarchyTrail({
  categoryLabel,
  criterionLabel,
}: {
  categoryLabel?: string;
  criterionLabel?: string;
}) {
  const items = [
    categoryLabel ?? 'Nhóm tiêu chí',
    criterionLabel ?? 'Loại tiêu chí',
    'Thông tin thu thập',
    'Điểm quy đổi',
  ];
  return (
    <nav
      aria-label="Trình tự cấu hình tiêu chí"
      className="overflow-x-auto rounded-lg bg-[#f2f4f7] px-3 py-2.5"
    >
      <ol className="flex min-w-max items-center gap-1 text-xs font-medium text-[#62656f]">
        {items.map((item, index) => (
          <li key={item} className="flex items-center gap-1">
            <span
              className={
                index < 2 && ((index === 0 && categoryLabel) || (index === 1 && criterionLabel))
                  ? 'text-[#002b6b]'
                  : ''
              }
            >
              {item}
            </span>
            {index < items.length - 1 ? (
              <ChevronRight aria-hidden="true" className="size-3.5 text-[#9a9da7]" />
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}
