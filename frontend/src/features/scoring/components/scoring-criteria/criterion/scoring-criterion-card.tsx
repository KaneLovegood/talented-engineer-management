'use client';

import {
  AlertCircle,
  Calculator,
  Eye,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionPreviewDialog } from '../dialogs/criterion-preview-dialog';
import { CriterionConfigurationDetails } from '@/features/scoring/components/scoring-rules/inspectors/metric-inspectors';
import {
  getConductScoreConfig,
  validateConductScoreConfig,
  withConductScoreConfig,
} from '@/features/scoring/components/scoring-rules/metrics/academic/academic-conduct-score';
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
  getMetricDraft,
  getMetricKind,
  ScoringRuleInspector,
} from '@/features/scoring/components/scoring-rules/scoring-rule-dispatcher';
import type { CriterionInput, EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { validateCriterion } from '@/features/scoring/utils/scoring-validator';

export function ScoringCriterionCard({
  categoryLabel,
  criterion,
  criterionTypeLabel,
  existingCriteria,
  isBusy,
  isDraft,
  isEditing,
  onCancelEdit,
  onEdit,
  onPreview,
  onRemove,
  onSave,
}: {
  categoryLabel?: string;
  criterion: EvaluationCriterion;
  criterionTypeLabel?: string;
  existingCriteria: EvaluationCriterion[];
  isBusy: boolean;
  isDraft: boolean;
  isEditing: boolean;
  onCancelEdit: () => void;
  onEdit: () => void;
  onPreview: () => void;
  onRemove: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const { canDelete, canUpdate } = useRbac();
  const [draft, setDraft] = useState<CriterionInput>(() => getMetricDraft(criterion).value);
  const [error, setError] = useState<string | null>(null);
  const [showStudentPreview, setShowStudentPreview] = useState(false);

  // Sync draft whenever criterion changes or edit mode is entered
  useEffect(() => {
    if (isEditing) {
      setDraft(getMetricDraft(criterion).value);
      setError(null);
    }
  }, [criterion, isEditing]);

  const kind = useMemo(() => getMetricKind(criterion), [criterion]);

  const isDerivedMaxScore =
    kind === 'GPA' ||
    kind === 'CONDUCT_SCORE' ||
    kind === 'CREDIT_REGULATION' ||
    kind === 'PROFESSIONAL_TRAINING';

  const derivedMaxScore = useMemo(() => {
    if (kind === 'GPA') {
      const calc = calculateGpaConfig(draft.gpaConfig);
      return 'maximumScore' in calc ? calc.maximumScore : draft.maxScore;
    }
    if (kind === 'CONDUCT_SCORE') {
      const conduct = getConductScoreConfig(draft);
      const hasBonus =
        Number.isFinite(conduct.bonusThreshold) && Number.isFinite(conduct.additionalBonus);
      return hasBonus ? conduct.bonusScore + conduct.additionalBonus : conduct.bonusScore;
    }
    if (kind === 'CREDIT_REGULATION' && draft.creditConfig) {
      const credit = draft.creditConfig;
      const hasBonus =
        Number.isFinite(credit.bonusCreditThreshold) &&
        Number.isFinite(credit.additionalBonusScore);
      return hasBonus
        ? credit.baseBonusScore + (credit.additionalBonusScore ?? 0)
        : credit.baseBonusScore;
    }
    if (kind === 'PROFESSIONAL_TRAINING' && draft.professionalTrainingConfig) {
      const training = draft.professionalTrainingConfig;
      const hasBonus =
        Number.isFinite(training.additionalBonusDurationHours) &&
        Number.isFinite(training.additionalBonusScore);
      return hasBonus
        ? training.baseBonusScore + (training.additionalBonusScore ?? 0)
        : training.baseBonusScore;
    }
    return draft.maxScore;
  }, [draft, kind]);

  const handleSave = async () => {
    let finalInput: CriterionInput = { ...draft };

    if (kind === 'GPA') {
      const calc = calculateGpaConfig(finalInput.gpaConfig);
      if ('error' in calc) {
        setError(calc.error);
        return;
      }
      finalInput = {
        ...finalInput,
        maxScore: calc.maximumScore,
        fallbackScore: 0,
        rules: [],
      };
    } else if (kind === 'CONDUCT_SCORE') {
      const conductConfig = getConductScoreConfig(finalInput);
      const hasBonus =
        Number.isFinite(conductConfig.bonusThreshold) &&
        Number.isFinite(conductConfig.additionalBonus);
      finalInput = {
        ...finalInput,
        maxScore: hasBonus
          ? conductConfig.bonusScore + conductConfig.additionalBonus
          : conductConfig.bonusScore,
        fallbackScore: 0,
      };
    } else if (kind === 'CREDIT_REGULATION') {
      const credit = finalInput.creditConfig;
      if (credit) {
        const hasBonus =
          Number.isFinite(credit.bonusCreditThreshold) &&
          Number.isFinite(credit.additionalBonusScore);
        finalInput = {
          ...finalInput,
          maxScore: hasBonus
            ? credit.baseBonusScore + (credit.additionalBonusScore ?? 0)
            : credit.baseBonusScore,
          fallbackScore: 0,
          rules: [],
        };
      }
    } else if (kind === 'PROFESSIONAL_TRAINING') {
      const training = finalInput.professionalTrainingConfig;
      if (training) {
        const hasBonus =
          Number.isFinite(training.additionalBonusDurationHours) &&
          Number.isFinite(training.additionalBonusScore);
        finalInput = {
          ...finalInput,
          maxScore: hasBonus
            ? training.baseBonusScore + (training.additionalBonusScore ?? 0)
            : training.baseBonusScore,
          fallbackScore: 0,
          rules: [],
        };
      }
    } else if (kind === 'SCIENTIFIC_PUBLICATION') {
      finalInput = withScientificPublicationConfig(finalInput);
    }

    // Run validator issues
    const validationIssues = validateCriterion(finalInput);
    if (kind === 'CONDUCT_SCORE') {
      validateConductScoreConfig(finalInput).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'CREDIT_REGULATION') {
      validateCreditConfig(finalInput.creditConfig).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'PROFESSIONAL_TRAINING') {
      validateProfessionalTrainingConfig(finalInput.professionalTrainingConfig).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'COMPETITION_AWARD') {
      validateCompetitionAwardConfig(finalInput).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'EXTRACURRICULAR') {
      validateExtracurricularConfig(finalInput).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'SCIENTIFIC_PUBLICATION') {
      validateScientificPublicationConfig(finalInput).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    } else if (kind === 'FOREIGN_LANGUAGE') {
      validateForeignLanguageConfig(finalInput).forEach((msg) =>
        validationIssues.push({ ruleIndexes: [], type: 'INVALID', message: msg }),
      );
    }

    if (validationIssues.length > 0) {
      setError(validationIssues[0].message);
      return;
    }

    setError(null);
    try {
      await onSave(
        {
          ...finalInput,
          weight: Number.isFinite(finalInput.weight) ? finalInput.weight : 1,
        },
        criterion.id,
      );
      onCancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thay đổi.');
    }
  };

  return (
    <article
      className={`overflow-hidden rounded-xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)] transition-all ${
        isEditing ? 'border-[#002b6b] ring-2 ring-[#002b6b]/15' : 'border-[#c4c6d2]'
      }`}
    >
      <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {categoryLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 font-medium text-[#434651]">
                Nhóm {categoryLabel}
              </span>
            ) : null}
            {criterionTypeLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 font-medium text-[#434651]">
                Loại {criterionTypeLabel}
              </span>
            ) : null}

            {isEditing ? (
              <>
                <label
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    draft.isMandatory
                      ? 'bg-[#ffdad6] text-[#93000a]'
                      : 'bg-[#f2f4f7] text-[#5d5f68] hover:bg-[#e4e7ec]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={draft.isMandatory}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, isMandatory: e.target.checked }))
                    }
                    className="size-3.5 accent-[#93000a]"
                  />
                  Bắt buộc
                </label>

                <span className="flex items-center gap-1.5 rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                  Điểm tối đa:{' '}
                  {isDerivedMaxScore ? (
                    <span>{Number.isFinite(derivedMaxScore) ? derivedMaxScore : '—'}</span>
                  ) : (
                    <input
                      type="number"
                      min="0"
                      value={Number.isNaN(draft.maxScore) ? '' : draft.maxScore}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          maxScore: e.target.value === '' ? Number.NaN : Number(e.target.value),
                        }))
                      }
                      className="w-14 rounded border border-[#93c5fd] bg-white px-1.5 py-0.5 text-right text-xs font-bold text-[#1d4ed8] outline-none focus:ring-1 focus:ring-[#1d4ed8]"
                    />
                  )}
                </span>

                <span className="flex items-center gap-1.5 rounded-full border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                  Trọng số:
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={Number.isNaN(draft.weight) ? '' : draft.weight}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        weight: e.target.value === '' ? Number.NaN : Number(e.target.value),
                      }))
                    }
                    className="w-12 rounded border border-[#cbd5e1] bg-white px-1.5 py-0.5 text-right text-xs font-bold text-[#475569] outline-none focus:ring-1 focus:ring-[#475569]"
                  />
                </span>
              </>
            ) : (
              <>
                {criterion.isMandatory ? (
                  <span className="rounded-full bg-[#ffdad6] px-2.5 py-1 font-semibold text-[#93000a]">
                    Bắt buộc
                  </span>
                ) : null}
                <span className="rounded-full bg-[#eff6ff] px-2.5 py-1 font-semibold text-[#1d4ed8]">
                  Điểm tối đa: {criterion.maxScore}
                </span>
                {criterion.weight !== 1 ? (
                  <span className="rounded-full border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 font-semibold text-[#475569]">
                    Trọng số: {criterion.weight}
                  </span>
                ) : null}
                <span className="rounded-full bg-[#f1f5f9] px-2.5 py-1 font-semibold text-[#475569]">
                  {criterion.inputSchema?.length ?? 0} ô thông tin
                </span>
              </>
            )}
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <h3 className="text-xl font-semibold text-[#191c1e]">{criterion.name}</h3>
            {isEditing ? (
              <span className="text-xs font-medium text-[#002b6b]">(Đang chỉnh sửa)</span>
            ) : null}
          </div>

          {!isEditing && criterion.description ? (
            <p className="mt-1 text-[13px] text-[#62656f]">{criterion.description}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {isEditing ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={onCancelEdit}
                className="h-9 px-3.5 text-[#5d5f68]"
              >
                <X aria-hidden="true" className="size-4" /> Hủy
              </Button>
              <Button
                type="button"
                disabled={isBusy}
                onClick={handleSave}
                className="h-9 bg-[#002b6b] px-3.5 text-white hover:bg-[#1a428a]"
              >
                {isBusy ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Save aria-hidden="true" className="size-4" />
                )}
                Lưu thay đổi
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowStudentPreview(true)}
                className="h-9 px-3 text-[#002b6b] hover:bg-[#e9efff]"
              >
                <Eye aria-hidden="true" className="size-4" /> Xem form sinh viên
              </Button>
              <Button type="button" variant="outline" onClick={onPreview} className="h-9 px-3">
                <Calculator aria-hidden="true" className="size-4" /> Thử tính điểm
              </Button>
              {isDraft && canUpdate('CRITERIA') ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={onEdit}
                  className="h-9 px-3 text-[#002b6b] hover:bg-[#f0f4ff]"
                >
                  <Pencil aria-hidden="true" className="size-4" /> Chỉnh sửa
                </Button>
              ) : null}
              {isDraft && canDelete('CRITERIA') ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={onRemove}
                  className="h-9 px-3 text-[#ba1a1a]"
                >
                  <Trash2 aria-hidden="true" className="size-4" /> Xóa
                </Button>
              ) : null}
              {!isDraft ? (
                <span className="flex items-center gap-1 self-center text-xs text-[#62656f]">
                  <LockKeyhole aria-hidden="true" className="size-3.5" /> Đã phát hành
                </span>
              ) : null}
            </>
          )}
        </div>
      </header>

      <div className="p-5">
        {isEditing ? (
          <div className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-xs font-medium text-[#93000a]"
              >
                <AlertCircle className="size-4 shrink-0" />
                {error}
              </div>
            ) : null}

            <CriterionConfigurationDetails
              criterion={criterion}
              competitionAwardDraft={kind === 'COMPETITION_AWARD' ? { value: draft } : null}
              conductDraft={
                kind === 'CONDUCT_SCORE'
                  ? { config: getConductScoreConfig(draft), weight: draft.weight }
                  : null
              }
              creditDraft={
                kind === 'CREDIT_REGULATION' && draft.creditConfig
                  ? { config: draft.creditConfig, weight: draft.weight }
                  : null
              }
              extracurricularActivityDraft={kind === 'EXTRACURRICULAR' ? { value: draft } : null}
              foreignLanguageDraft={kind === 'FOREIGN_LANGUAGE' ? { value: draft } : null}
              gpaDraft={
                kind === 'GPA' && draft.gpaConfig
                  ? { config: draft.gpaConfig, weight: draft.weight }
                  : null
              }
              inlineError={null}
              professionalTrainingDraft={
                kind === 'PROFESSIONAL_TRAINING' && draft.professionalTrainingConfig
                  ? { config: draft.professionalTrainingConfig, weight: draft.weight }
                  : null
              }
              scientificPublicationDraft={
                kind === 'SCIENTIFIC_PUBLICATION' ? { value: draft } : null
              }
              standardDraft={kind === 'STANDARD' ? { value: draft } : null}
              onCompetitionAwardChange={(val) => setDraft(val)}
              onConductChange={(patch) => setDraft(withConductScoreConfig(draft, patch))}
              onCreditChange={(patch) =>
                setDraft((prev) => ({
                  ...prev,
                  creditConfig: { ...(prev.creditConfig ?? emptyCreditConfig()), ...patch },
                }))
              }
              onExtracurricularActivityChange={(val) => setDraft(val)}
              onForeignLanguageChange={(val) => setDraft(val)}
              onGpaChange={(patch) =>
                setDraft((prev) => ({
                  ...prev,
                  gpaConfig: { ...(prev.gpaConfig ?? emptyGpaConfig()), ...patch },
                }))
              }
              onProfessionalTrainingChange={(patch) =>
                setDraft((prev) => ({
                  ...prev,
                  professionalTrainingConfig: {
                    ...(prev.professionalTrainingConfig ?? emptyProfessionalTrainingConfig()),
                    ...patch,
                  },
                }))
              }
              onScientificPublicationChange={(val) => setDraft(val)}
              onStandardChange={(val) => setDraft(val)}
            />

            <div className="border-t border-[#e0e3e6] pt-3">
              <label className="mb-1 block text-[11px] font-semibold tracking-wider text-[#434651] uppercase">
                Ghi chú áp dụng (Tùy chọn)
              </label>
              <input
                type="text"
                value={draft.description}
                onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Nhập ghi chú áp dụng nếu có..."
                className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs text-[#191c1e] transition-colors outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
              />
            </div>
          </div>
        ) : (
          <ScoringRuleInspector criterion={criterion} />
        )}
      </div>

      {showStudentPreview && (
        <CriterionPreviewDialog
          criterion={criterion}
          onClose={() => setShowStudentPreview(false)}
        />
      )}
    </article>
  );
}
