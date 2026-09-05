'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronRight, LoaderCircle, Plus, Save, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  Eye,
  LoaderCircle,
  Plus,
  Save,
  Sliders,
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
import {
  getSystemProtectedKeys,
  SYSTEM_CRITERION_DEFAULT_FIELDS,
} from '@/features/scoring/utils/system-criterion-fields';
import { validateCriterion } from '@/features/scoring/utils/scoring-validator';
import { notification } from '@/lib/notification';

import { CustomDefinitionLibraryModal } from '../dialogs/custom-definition-library-modal';
import {
  CustomCriterionFieldsEditor,
  slugifyKey,
} from './custom-criterion-fields-editor';
import { CustomCriterionRulesEditor } from './custom-criterion-rules-editor';
import { CriterionStudentFormPreview } from './criterion-student-form-preview';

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

  // Tab: Form Configuration vs Student Form Preview
  const [activeTab, setActiveTab] = useState<'CONFIG' | 'PREVIEW'>('CONFIG');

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
    if (!criterion && (!submittedValue.categoryCode || !submittedValue.criterionTypeCode)) {
      setSubmitError('Vui lòng chọn nhóm tiêu chí và loại tiêu chí.');
      return;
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

    if (issues.length) {
      setShowValidation(true);
      setSubmitError('Hãy xử lý các nội dung cần điều chỉnh trước khi lưu.');
      return;
    }
    setSubmitError(null);

    try {
      await onSave(
        {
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
        },
        criterion?.id,
      );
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
      {/* Header */}
      <header
        className={`flex items-start justify-between gap-4 rounded-t-xl border-b border-[#e0e3e6] bg-white px-5 py-4 ${embedded ? '' : 'sticky top-0 z-10'}`}
        className={`flex flex-col gap-3 rounded-t-xl border-b border-[#e0e3e6] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
          embedded ? '' : 'sticky top-0 z-10'
        }`}
      >
        <div>
          <h2 className="text-lg font-semibold">
          <h2 className="text-lg font-semibold text-[#191c1e]">
            {criterion ? 'Chỉnh sửa tiêu chí' : 'Thêm tiêu chí đánh giá'}
          </h2>
          <p className="mt-1 text-[13px] text-[#434651]">
            Khai báo dữ liệu đầu vào và các mức điểm. Hệ thống sẽ kiểm tra khoảng trống, chồng lấn
            và giá trị trùng.
          <p className="mt-0.5 text-[13px] text-[#434651]">
            Định nghĩa cấu hình chấm điểm, biểu mẫu dữ liệu sinh viên nộp và xem trước trực tiếp.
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
      </header>

      <div className="space-y-6 p-5">
        <HierarchyTrail
          categoryLabel={selectedCategory?.label}
          criterionLabel={
            selectedType?.label ?? (criterion?.criterionTypeCode ? criterion.name : undefined)
          }
        />

        <section aria-labelledby="criterion-general-title">
          <div>
            <h3 id="criterion-general-title" className="font-semibold">
              1. Chọn nhóm và loại tiêu chí
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Tên và mã tiêu chí được quản lý bởi hệ thống để dữ liệu luôn nhất quán.
            </p>
        <div className="flex items-center gap-2">
          {/* Tab buttons: Config vs Preview */}
          <div className="flex rounded-lg border border-[#c4c6d2] bg-[#f2f4f7] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('CONFIG')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                activeTab === 'CONFIG'
                  ? 'bg-white text-[#002b6b] shadow-xs'
                  : 'text-[#62656f] hover:text-[#191c1e]'
              }`}
            >
              <Sliders className="size-3.5" /> Cấu hình
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PREVIEW')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                activeTab === 'PREVIEW'
                  ? 'bg-white text-[#002b6b] shadow-xs'
                  : 'text-[#62656f] hover:text-[#191c1e]'
              }`}
            >
              <Eye className="size-3.5" /> Xem form sinh viên
            </button>
          </div>

          {criterion && !criterion.criterionTypeCode ? (
            <div className="mt-4 rounded-lg border border-[#e7c76b] bg-[#fff9e8] p-4">
              <p className="text-sm font-semibold text-[#604600]">Tiêu chí dữ liệu cũ</p>
              <p className="mt-1 text-[13px] text-[#66572d]">
                {criterion.name} chưa được liên kết với danh mục hệ thống. Bạn vẫn có thể chỉnh sửa
                quy định hiện có.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field
                label="NHÓM TIÊU CHÍ (Bắt buộc)"
                explanation="Nhóm tiêu chí xác định tập các loại tiêu chí có thể cấu hình."
                helper="Chọn nhóm trước để lọc đúng loại tiêu chí."
              >
                {catalogQuery.isPending ? (
                  <div role="status">
                    <span className="sr-only">Đang tải danh mục tiêu chí</span>
                    <Skeleton className="h-10 w-full" />
                  </div>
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

          {catalogQuery.isError ? (
            <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">
              Không thể tải danh mục tiêu chí hệ thống. Vui lòng thử lại.
            </p>
          ) : null}

          {selectedType || (criterion && !criterion.criterionTypeCode) ? (
            <div className="mt-4 space-y-4">
              <Field
                label="GHI CHÚ ÁP DỤNG (Tuỳ chọn)"
                explanation="Ghi rõ phạm vi, giới hạn hoặc quy định riêng khi áp dụng tiêu chí này."
              >
                <textarea
                  value={value.description}
                  onChange={(event) => setValue({ ...value, description: event.target.value })}
                  rows={2}
                  placeholder="Ghi chú phạm vi, giới hạn hoặc quy định áp dụng cho bộ tiêu chí này"
                  className={`${fieldClass} h-auto py-2`}
                />
              </Field>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] p-4 transition-colors focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20 hover:bg-[#f2f4f7]">
                <input
                  type="checkbox"
                  checked={value.isMandatory ?? false}
                  onChange={(event) => setValue({ ...value, isMandatory: event.target.checked })}
                  className="mt-0.5 size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#191c1e]">
                    Tiêu chí bắt buộc
                  </span>
                  <span className="mt-1 block text-[13px] leading-[18px] text-[#62656f]">
                    Sinh viên không đáp ứng điều kiện của tiêu chí này sẽ trượt và không tiếp tục
                    được đánh giá ở các tiêu chí sau.
                  </span>
                </span>
              </label>
            </div>
          ) : null}
        </section>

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
        (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
          <section
            aria-labelledby="criterion-score-title"
            className="border-t border-[#e0e3e6] pt-5"
          <button
            type="button"
            aria-label="Đóng biểu mẫu"
            onClick={onCancel}
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <div>
              <h3 id="criterion-score-title" className="font-semibold">
                2. Quy định chi tiết
              </h3>
              <p className="mt-1 text-[13px] text-[#62656f]">
                Thiết lập giới hạn và phương pháp tổng hợp cho loại tiêu chí đã chọn.
              </p>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field
                label="ĐIỂM TỐI ĐA (Bắt buộc)"
                explanation="Giới hạn tổng điểm quy đổi cao nhất mà tiêu chí này có thể nhận."
                helper="Giới hạn cao nhất của một quy tắc."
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
                label="ĐIỂM KHI KHÔNG KHỚP (Bắt buộc)"
                explanation="Điểm được dùng khi dữ liệu đầu vào không phù hợp với bất kỳ quy tắc quy đổi nào."
                helper="Áp dụng khi không có quy tắc nào bên dưới khớp."
              >
                <NumberInput
                  value={value.fallbackScore}
                  onChange={(fallbackScore) => setValue({ ...value, fallbackScore })}
                  placeholder="Ví dụ: 0"
                />
              </Field>
            </div>
          </section>
        ) : null}
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      </header>

        {!isGpaCriterion &&
        !isConductScoreCriterion &&
        !isCreditRegulationCriterion &&
        !isProfessionalTrainingCriterion &&
        !isCompetitionAwardCriterion &&
        !isExtracurricularActivityCriterion &&
        !isScientificPublicationCriterion &&
        !isForeignLanguageCriterion &&
        (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
          <section
            aria-labelledby="criterion-rules-title"
            className="border-t border-[#e0e3e6] pt-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 id="criterion-rules-title" className="font-semibold">
                  Quy tắc quy đổi
                </h3>
                <p className="mt-1 text-[13px] text-[#62656f]">
                  Mỗi quy tắc xác định một giá trị hoặc khoảng dữ liệu và số điểm tương ứng.
                </p>
              </div>
      {/* Main Form Content */}
      <div className="p-5">
        {activeTab === 'PREVIEW' ? (
          <div className="space-y-4">
            <CriterionStudentFormPreview
              criterionName={value.name || 'Tiêu chí chưa đặt tên'}
              criterionDescription={value.description}
              isMandatory={value.isMandatory}
              maxScore={value.maxScore}
              fields={activeFieldsForPreview}
            />
            <div className="flex justify-end">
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
                className="shrink-0"
                onClick={() => setActiveTab('CONFIG')}
                className="h-9 px-4 text-xs font-semibold text-[#002b6b]"
              >
                <Plus aria-hidden="true" /> Thêm mức điểm
                Quay lại chỉnh sửa cấu hình
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Mode Switcher (only when creating new criterion) */}
            {!criterion && (
              <div className="rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-3.5">
                <span className="mb-2 block text-xs font-bold text-[#434651]">
                  NGUỒN TIÊU CHÍ
                </span>
                <div className="grid grid-cols-2 gap-2 sm:max-w-md">
                  <button
                    type="button"
                    onClick={() => {
                      setCriterionBranch('SYSTEM');
                      setShowValidation(false);
                      setSubmitError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-bold transition ${
                      criterionBranch === 'SYSTEM'
                        ? 'border-[#002b6b] bg-white text-[#002b6b] shadow-xs'
                        : 'border-transparent bg-transparent text-[#62656f] hover:bg-white/60'
                    }`}
                  >
                    Hệ thống định nghĩa sẵn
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
                    className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-bold transition ${
                      criterionBranch === 'CUSTOM'
                        ? 'border-[#002b6b] bg-white text-[#002b6b] shadow-xs'
                        : 'border-transparent bg-transparent text-[#62656f] hover:bg-white/60'
                    }`}
                  >
                    <Sparkles className="size-3.5 text-[#d97706]" /> Tự định nghĩa
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-3">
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
            {criterionBranch === 'SYSTEM' ? (
              /* SYSTEM BRANCH */
              <>
                <HierarchyTrail
                  categoryLabel={selectedCategory?.label}
                  criterionLabel={
                    selectedType?.label ??
                    (criterion?.criterionTypeCode ? criterion.name : undefined)
                  }
                />
              ))}
            </div>

                <section aria-labelledby="criterion-general-title">
                  <div>
                    <h3 id="criterion-general-title" className="font-semibold text-sm text-[#191c1e]">
                      1. Chọn nhóm và loại tiêu chí hệ thống
                    </h3>
                    <p className="mt-1 text-xs text-[#62656f]">
                      Tập hợp các chuẩn đánh giá chuẩn hóa của Nhà trường (GPA, Ngoại ngữ, NCKH...).
                    </p>
                  </div>

                  {criterion && !criterion.criterionTypeCode ? (
                    <div className="mt-4 rounded-lg border border-[#e7c76b] bg-[#fff9e8] p-4">
                      <p className="text-sm font-semibold text-[#604600]">Tiêu chí tự định nghĩa</p>
                      <p className="mt-1 text-xs text-[#66572d]">
                        {criterion.name} là tiêu chí tự định nghĩa, không liên kết danh mục hệ thống.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <Field
                        label="NHÓM TIÊU CHÍ (Bắt buộc)"
                        explanation="Nhóm tiêu chí xác định tập các loại tiêu chí có thể cấu hình."
                        helper="Chọn nhóm trước để lọc đúng loại tiêu chí."
                      >
                        {catalogQuery.isPending ? (
                          <div role="status">
                            <span className="sr-only">Đang tải danh mục tiêu chí</span>
                            <Skeleton className="h-10 w-full" />
                          </div>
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
                    <div className="mt-4 space-y-4">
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
                      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] p-4 transition-colors focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20 hover:bg-[#f2f4f7]">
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
                </section>

                {/* System Generated Form Fields Configuration */}
                {selectedType ? (
                  <section className="border-t border-[#e0e3e6] pt-5">
                    <CustomCriterionFieldsEditor
                      isSystemMode
                      fields={systemFields}
                      onChange={setSystemFields}
                      protectedKeys={getSystemProtectedKeys(selectedType.code)}
                    />
                  </section>
                ) : null}

                {/* Scoring Rule Dispatcher for System types */}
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
                (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
                  <section
                    aria-labelledby="criterion-score-title"
                    className="border-t border-[#e0e3e6] pt-5"
                  >
                    <div>
                      <h3 id="criterion-score-title" className="font-semibold text-sm">
                        2. Quy định chi tiết
                      </h3>
                      <p className="mt-1 text-xs text-[#62656f]">
                        Thiết lập giới hạn và phương pháp tổng hợp cho loại tiêu chí đã chọn.
                      </p>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      <Field
                        label="ĐIỂM TỐI ĐA (Bắt buộc)"
                        explanation="Giới hạn tổng điểm quy đổi cao nhất mà tiêu chí này có thể nhận."
                        helper="Giới hạn cao nhất của một quy tắc."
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
                        label="ĐIỂM KHI KHÔNG KHỚP (Bắt buộc)"
                        explanation="Điểm được dùng khi dữ liệu đầu vào không phù hợp với bất kỳ quy tắc quy đổi nào."
                        helper="Áp dụng khi không có quy tắc nào bên dưới khớp."
                      >
                        <NumberInput
                          value={value.fallbackScore}
                          onChange={(fallbackScore) => setValue({ ...value, fallbackScore })}
                          placeholder="Ví dụ: 0"
                        />
                      </Field>
                    </div>
                  </section>
                ) : null}

                {!isGpaCriterion &&
                !isConductScoreCriterion &&
                !isCreditRegulationCriterion &&
                !isProfessionalTrainingCriterion &&
                !isCompetitionAwardCriterion &&
                !isExtracurricularActivityCriterion &&
                !isScientificPublicationCriterion &&
                !isForeignLanguageCriterion &&
                (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
                  <section
                    aria-labelledby="criterion-rules-title"
                    className="border-t border-[#e0e3e6] pt-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 id="criterion-rules-title" className="font-semibold text-sm">
                          Quy tắc quy đổi
                        </h3>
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

                    <div className="mt-4 grid gap-3">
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
                  </section>
                ) : null}

                {!isGpaCriterion &&
                !isConductScoreCriterion &&
                !isProfessionalTrainingCriterion &&
                !isCompetitionAwardCriterion &&
                !isExtracurricularActivityCriterion &&
                !isScientificPublicationCriterion &&
                !isForeignLanguageCriterion &&
                (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
                  <RulePreview value={value} />
                ) : null}
              </>
            ) : (
              /* CUSTOM BRANCH */
              <>
                <div className="flex flex-col gap-3 rounded-xl border border-[#395ca5]/30 bg-[#e9efff]/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#002b6b]">
                      Định nghĩa tiêu chí riêng & Chia sẻ
                    </h3>
                    <p className="mt-0.5 text-xs text-[#434651]">
                      Tiêu chí sẽ được lưu vào bộ tiêu chí này và đồng thời chia sẻ lên thư viện
                      dùng chung.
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

                {/* Basic info */}
                <div className="space-y-4">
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

                {/* Custom Fields Editor */}
                <section className="border-t border-[#e0e3e6] pt-5">
                  <CustomCriterionFieldsEditor
                    fields={customFields}
                    onChange={setCustomFields}
                    scoringMetricCodes={scoringMetricCodes}
                    onToggleScoringField={handleToggleScoringField}
                  />
                </section>

                {/* Custom Rules Editor */}
                <section className="border-t border-[#e0e3e6] pt-5">
                  <CustomCriterionRulesEditor
                    fields={customFields}
                    rules={value.rules}
                    onChange={(nextRules) => setValue({ ...value, rules: nextRules })}
                    scoringMetricCodes={scoringMetricCodes}
                  />
                </section>
              </>
            )}

            {/* Validation errors */}
            {showValidation && issues.length > 0 ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#93000a]"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertCircle aria-hidden="true" className="size-4" /> Cần điều chỉnh
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {issues.map((issue, index) => (
                    <li key={`${issue.type}-${index}`}>{issue.message}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}

        {!isGpaCriterion &&
        !isConductScoreCriterion &&
        !isProfessionalTrainingCriterion &&
        !isCompetitionAwardCriterion &&
        !isExtracurricularActivityCriterion &&
        !isScientificPublicationCriterion &&
        !isForeignLanguageCriterion &&
        (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
          <RulePreview value={value} />
        ) : null}

        {(isGpaCriterion ||
          isConductScoreCriterion ||
          isProfessionalTrainingCriterion ||
          isCompetitionAwardCriterion ||
          isExtracurricularActivityCriterion ||
          isScientificPublicationCriterion ||
          isForeignLanguageCriterion) &&
        showValidation &&
        issues.length > 0 ? (
          <div
            role="alert"
            className="rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#93000a]"
          >
            <p className="flex items-center gap-2 font-semibold">
              <AlertCircle aria-hidden="true" className="size-4" /> Cần điều chỉnh
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {issues.map((issue, index) => (
                <li key={`${issue.type}-${index}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        ) : null}
        )}
      </div>

      {/* Footer */}
      <footer className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-xl border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-5">
          {submitError ? (
            <p role="alert" className="text-sm text-[#ba1a1a]">
            <p role="alert" className="text-xs text-[#ba1a1a]">
              {submitError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4">
          <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4 text-xs">
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]"
          >
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
              <LoaderCircle aria-hidden="true" className="mr-1.5 size-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" />
              <Save aria-hidden="true" className="mr-1.5 size-4" />
            )}
            {isSaving ? 'Đang lưu...' : 'Lưu tiêu chí'}
          </Button>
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
    'Quy định chi tiết',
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
