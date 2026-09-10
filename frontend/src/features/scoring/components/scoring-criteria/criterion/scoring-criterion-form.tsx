'use client';

import { AlertTriangle, ArrowLeft, Eye, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createCriterionTemplate } from '@/features/scoring/api/scoring.api';
import { CriterionStudentFormPreview } from '@/features/scoring/components/scoring-criteria/criterion/criterion-student-form-preview';
import { CriterionTemplatePicker } from '@/features/scoring/components/scoring-criteria/criterion/criterion-template-picker';
import {
  CustomCriterionFieldsEditor,
  slugifyKey,
} from '@/features/scoring/components/scoring-criteria/criterion/custom-criterion-fields-editor';
import {
  Field,
  NumberInput,
  WeightField,
} from '@/features/scoring/components/shared/criterion-form-fields';
import type {
  CriterionInput,
  CriterionTemplateResponse,
  EvaluationCriterion,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';
import { theoreticalMaxScore } from '@/features/scoring/utils/criterion-scoring';
import { notification, notifyApiError } from '@/lib/notification';

function sanitizeLinearCap(rawCap?: unknown): number | undefined {
  if (rawCap === undefined || rawCap === null) {
    return undefined;
  }
  const text = String(rawCap).trim();
  if (!text) {
    return undefined;
  }
  const num = Number(text);
  if (Number.isNaN(num) || num <= 0) {
    return undefined;
  }
  return num;
}

export function ScoringCriterionForm({
  criterion,
  existingCriteria: _existingCriteria = [],
  ruleSetName,
  versionNumber,
  onClose,
  onSave,
}: {
  criterion?: EvaluationCriterion | null;
  existingCriteria?: EvaluationCriterion[];
  ruleSetName?: string;
  versionNumber?: number;
  onClose: () => void;
  onSave: (payload: CriterionInput, criterionId?: string) => Promise<void>;
}) {
  const { canCreate } = useRbac();
  const isEditing = Boolean(criterion);

  // Form State
  const [name, setName] = useState(criterion?.name ?? '');
  const [description, setDescription] = useState(criterion?.description ?? '');
  const [hasMaxScoreCap, setHasMaxScoreCap] = useState<boolean>(() => {
    if (!criterion) {
      return false;
    }
    const theoretical = theoreticalMaxScore({
      inputSchema: criterion.inputSchema ?? [],
      scoring: criterion.scoring ?? { groups: [] },
    });
    return theoretical === null;
  });
  const [maxScore, setMaxScore] = useState<number>(criterion?.maxScore ?? 10);
  const [weight, setWeight] = useState<number>(criterion?.weight ?? 1);
  const [isMandatory, setIsMandatory] = useState<boolean>(criterion?.isMandatory ?? false);
  const [allowMultipleEvidence, setAllowMultipleEvidence] = useState<boolean>(
    criterion?.allowMultipleEvidence ?? false,
  );
  const [templateCode, setTemplateCode] = useState<string | null>(criterion?.templateCode ?? null);

  const [fields, setFields] = useState<AchievementAttributeField[]>(
    () => criterion?.inputSchema ?? [],
  );
  const [scoringGroups, setScoringGroups] = useState<ScoringGroup[]>(
    () => criterion?.scoring?.groups ?? [],
  );

  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  // Real-time theoretical max score calculation
  const calculatedTheoreticalMax = useMemo(() => {
    return theoreticalMaxScore({
      inputSchema: fields,
      scoring: { groups: scoringGroups },
    });
  }, [fields, scoringGroups]);

  const effectiveMaxScore = useMemo(() => {
    if (hasMaxScoreCap) {
      return Number(maxScore) || 0;
    }
    return calculatedTheoreticalMax ?? 0;
  }, [hasMaxScoreCap, maxScore, calculatedTheoreticalMax]);

  // Handle template selection
  const handleSelectTemplate = (template: CriterionTemplateResponse) => {
    setName(template.name);
    setDescription(template.description || '');
    const templateTheoretical = theoreticalMaxScore({
      inputSchema: template.inputSchema ?? [],
      scoring: template.scoring ?? { groups: [] },
    });
    setHasMaxScoreCap(templateTheoretical === null);
    setMaxScore(template.maxScore);
    setWeight(template.weight ?? 1);
    setIsMandatory(template.isMandatory ?? false);
    setAllowMultipleEvidence(template.allowMultipleEvidence ?? false);
    setTemplateCode(template.code);
    setFields(template.inputSchema ? JSON.parse(JSON.stringify(template.inputSchema)) : []);
    setScoringGroups(
      template.scoring?.groups ? JSON.parse(JSON.stringify(template.scoring.groups)) : [],
    );
    notification.success(`Đã tải cấu hình từ mẫu "${template.name}".`);
  };

  // Scoring group mutations
  const handleScoringGroupChange = (updatedGroup: ScoringGroup) => {
    setScoringGroups((prev) => {
      const idx = prev.findIndex((g) => g.id === updatedGroup.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updatedGroup;
        return next;
      }
      return [...prev, updatedGroup];
    });
  };

  const handleScoringGroupRemove = (groupId: string) => {
    setScoringGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  // Save as Template
  const handleSaveAsTemplate = async () => {
    if (!name.trim()) {
      notification.error('Vui lòng nhập tên tiêu chí trước khi lưu thành mẫu.');
      return;
    }
    const finalMaxScore = hasMaxScoreCap
      ? Number(maxScore)
      : calculatedTheoreticalMax !== null && calculatedTheoreticalMax > 0
        ? calculatedTheoreticalMax
        : 0;

    const sanitizedGroups = scoringGroups.map((group) => {
      if (group.method === 'LINEAR' && group.linear) {
        return {
          ...group,
          linear: {
            ...group.linear,
            cap: sanitizeLinearCap(group.linear.cap),
          },
        };
      }
      return group;
    });

    try {
      setIsSavingTemplate(true);
      await createCriterionTemplate({
        code: slugifyKey(name.trim()),
        name: name.trim(),
        description: description.trim(),
        category: 'OTHER',
        maxScore: finalMaxScore,
        weight,
        fallbackScore: 0,
        isMandatory,
        allowMultipleEvidence,
        inputSchema: fields,
        scoring: { groups: sanitizedGroups },
      });
      notification.success(`Đã lưu tiêu chí "${name.trim()}" thành mẫu mới.`);
    } catch (err) {
      notifyApiError(err, { fallback: 'Không thể lưu mẫu tiêu chí.' });
    } finally {
      setIsSavingTemplate(false);
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      notification.error('Vui lòng nhập tên tiêu chí.');
      return;
    }
    if (hasMaxScoreCap && maxScore <= 0) {
      notification.error('Điểm tối đa giới hạn phải lớn hơn 0.');
      return;
    }
    if (fields.length === 0) {
      notification.error('Vui lòng thêm ít nhất một trường thông tin sinh viên cần nộp.');
      return;
    }

    // Validate scoring groups
    for (const group of scoringGroups) {
      if (group.method === 'LINEAR' && group.linear) {
        if (group.linear.unitSize <= 0) {
          notification.error('Quy tắc tuyến tính: bước tăng (unitSize) phải lớn hơn 0.');
          return;
        }
        const cap = sanitizeLinearCap(group.linear.cap);
        if (cap !== undefined && cap < group.linear.baseScore) {
          notification.error('Quy tắc tuyến tính: điểm trần phải lớn hơn hoặc bằng điểm cơ bản.');
          return;
        }
      }
      if (group.method === 'MATRIX') {
        if (!group.secondaryFieldKey) {
          notification.error('Quy tắc ma trận: vui lòng chọn trường thứ hai.');
          return;
        }
        if (!group.matrix || group.matrix.length === 0) {
          notification.error('Quy tắc ma trận: cần có ít nhất một ô điểm.');
          return;
        }
      }
    }

    const finalMaxScore = hasMaxScoreCap
      ? Number(maxScore)
      : calculatedTheoreticalMax !== null && calculatedTheoreticalMax > 0
        ? calculatedTheoreticalMax
        : 0;

    const sanitizedGroups = scoringGroups.map((group) => {
      if (group.method === 'LINEAR' && group.linear) {
        return {
          ...group,
          linear: {
            ...group.linear,
            cap: sanitizeLinearCap(group.linear.cap),
          },
        };
      }
      return group;
    });

    const payload: CriterionInput = {
      name: name.trim(),
      description: description.trim(),
      maxScore: finalMaxScore,
      weight: Number(weight) || 1,
      fallbackScore: 0,
      isMandatory,
      allowMultipleEvidence,
      templateCode,
      inputDefinition: { fields, allowMultipleEvidence },
      scoring: { groups: sanitizedGroups },
    };

    try {
      setIsSubmitting(true);
      await onSave(payload, criterion?.id);
    } catch (err) {
      notifyApiError(err, {
        fallback: isEditing ? 'Không thể cập nhật tiêu chí.' : 'Không thể tạo tiêu chí.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="mt-16 h-[calc(100dvh-4rem)] overflow-hidden bg-[#f7f9fc] text-[#191c1e] transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex h-full max-w-[1440px] flex-col px-4 pt-4 pb-3 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-3 flex shrink-0 flex-col gap-3 border-b border-[#e2e8f0] pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="-ml-2 h-8 px-2 text-xs text-[#395ca5] hover:bg-[#e9efff]/60 hover:text-[#002b6b]"
              >
                <ArrowLeft aria-hidden="true" className="mr-1 size-3.5" />
                {ruleSetName
                  ? `${ruleSetName}${versionNumber ? ` · Phiên bản ${versionNumber}` : ''}`
                  : 'Quay lại'}
              </Button>
            </div>
            <h1
              id="scoring-criterion-form-title"
              className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] text-[#191c1e] sm:text-[28px] sm:leading-9"
            >
              {isEditing ? `Chỉnh sửa tiêu chí: ${criterion?.name}` : 'Thiết lập tiêu chí đánh giá'}
            </h1>
            <p className="mt-1 text-xs text-[#434651]">
              Định nghĩa biểu mẫu sinh viên khai báo, các quy tắc tính điểm và thiết lập điểm trần.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowTemplatePicker(true)}
                className="h-9 gap-1.5 border-[#395ca5]/40 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]/60"
              >
                <Sparkles className="size-3.5 text-amber-500" /> Bắt đầu từ mẫu
              </Button>
            )}

            {canCreate('CRITERIA') && (
              <Button
                type="button"
                variant="outline"
                disabled={isSavingTemplate}
                onClick={handleSaveAsTemplate}
                className="h-9 text-xs text-[#434651] hover:bg-slate-100"
              >
                Lưu thành mẫu
              </Button>
            )}

            {/* Mobile preview toggle */}
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowMobilePreview(!showMobilePreview)}
              className="h-9 gap-1 text-xs lg:hidden"
            >
              <Eye className="size-3.5" /> Xem trước form
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-9 text-xs"
            >
              Hủy bỏ
            </Button>

            <Button
              type="button"
              onClick={(e) => void handleSubmit(e)}
              disabled={isSubmitting}
              className="h-9 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#002257]"
            >
              {isSubmitting ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo tiêu chí'}
            </Button>
          </div>
        </div>

        {/* Content Body: Two columns layout with independent scrollbars */}
        <form onSubmit={handleSubmit} className="min-h-0 flex-1">
          <div className="grid h-full min-h-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,420px)]">
            {/* Left Column: Form Info, Fields + Inline Scoring, Matrix */}
            <div className="h-full scrollbar-thin scrollbar-thumb-slate-200 space-y-6 overflow-y-auto pr-3 pb-12 hover:scrollbar-thumb-slate-300">
              {/* 1. General Info Card */}
              <section className="space-y-4 rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-3">
                  <span className="grid size-6 place-items-center rounded-full bg-[#e9efff] text-xs font-bold text-[#002b6b]">
                    1
                  </span>
                  <h3 className="text-sm font-bold text-[#191c1e]">Thông tin tiêu chí</h3>
                </div>

                <div>
                  <Field
                    label="TÊN TIÊU CHÍ *"
                    explanation="Tên hiển thị công khai cho sinh viên và hội đồng thẩm định."
                  >
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ví dụ: Điểm trung bình tích lũy (GPA)"
                      className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                    />
                  </Field>
                </div>

                <div>
                  <Field
                    label="MÔ TẢ VÀ HƯỚNG DẪN"
                    explanation="Giải thích chi tiết yêu cầu, tài liệu hoặc ghi chú cần thiết."
                  >
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Nhập hướng dẫn nộp minh chứng..."
                      className="w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                    />
                  </Field>
                </div>

                <div className="space-y-2.5 border-t border-slate-100 pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#191c1e]">
                    <input
                      type="checkbox"
                      checked={isMandatory}
                      onChange={(e) => setIsMandatory(e.target.checked)}
                      className="size-4 rounded border-[#c4c6d2] text-[#002b6b]"
                    />
                    <span>Đây là tiêu chí bắt buộc (sinh viên phải đạt để được xét tuyển)</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#191c1e]">
                    <input
                      type="checkbox"
                      checked={allowMultipleEvidence}
                      onChange={(e) => setAllowMultipleEvidence(e.target.checked)}
                      className="size-4 rounded border-[#c4c6d2] text-[#002b6b]"
                    />
                    <span>Cho phép sinh viên nộp nhiều file minh chứng</span>
                  </label>
                </div>
              </section>

              {/* 2. Student Form Fields + Inline Scoring Groups */}
              <section className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2 border-b border-[#f1f5f9] pb-3">
                  <span className="grid size-6 place-items-center rounded-full bg-[#e9efff] text-xs font-bold text-[#002b6b]">
                    2
                  </span>
                  <h3 className="text-sm font-bold text-[#191c1e]">
                    Thông tin sinh viên cần nộp & Quy tắc chấm điểm
                  </h3>
                </div>

                <CustomCriterionFieldsEditor
                  fields={fields}
                  onChange={setFields}
                  scoringGroups={scoringGroups}
                  onScoringGroupChange={handleScoringGroupChange}
                  onScoringGroupRemove={handleScoringGroupRemove}
                />
              </section>

              {/* 3. Scoring & Limit Configuration Card */}
              <section className="space-y-4 rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-3">
                  <span className="grid size-6 place-items-center rounded-full bg-[#e9efff] text-xs font-bold text-[#002b6b]">
                    3
                  </span>
                  <h3 className="text-sm font-bold text-[#191c1e]">Cấu hình điểm và trọng số</h3>
                </div>

                {/* Max Score Cap Option */}
                <div className="space-y-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#191c1e] sm:text-sm">
                    <input
                      type="checkbox"
                      checked={hasMaxScoreCap}
                      onChange={(e) => {
                        setHasMaxScoreCap(e.target.checked);
                        if (e.target.checked && (!maxScore || maxScore <= 0)) {
                          setMaxScore(
                            calculatedTheoreticalMax && calculatedTheoreticalMax > 0
                              ? calculatedTheoreticalMax
                              : 10,
                          );
                        }
                      }}
                      className="size-4 rounded border-[#c4c6d2] text-[#002b6b]"
                    />
                    <span>Giới hạn điểm tối đa cho tiêu chí này</span>
                  </label>

                  {hasMaxScoreCap ? (
                    <div className="pt-2">
                      <Field
                        label="ĐIỂM TỐI ĐA*"
                        explanation="Mức điểm tối đa cho tiêu chí này. Nếu tổng điểm các quy tắc vượt quá mức này, điểm thực tế sẽ bị giới hạn ở mức này."
                      >
                        <NumberInput
                          id="criterion-max-score"
                          value={maxScore}
                          onChange={(v) => setMaxScore(Number.isNaN(v) ? 0 : v)}
                          placeholder="10"
                        />
                      </Field>
                    </div>
                  ) : (
                    <p className="text-xs text-[#62656f]">
                      Không áp dụng điểm tối đa. Điểm tối đa sẽ được tính theo tổng điểm các quy tắc
                      chấm điểm (hiện tại:{' '}
                      <strong className="font-semibold text-[#002b6b]">
                        {calculatedTheoreticalMax === null
                          ? 'Chưa giới hạn'
                          : `${calculatedTheoreticalMax} đ`}
                      </strong>
                      ).
                    </p>
                  )}
                </div>

                {/* Weight */}
                <div className="max-w-xs pt-1">
                  <WeightField value={weight} onChange={setWeight} />
                </div>
              </section>

              {/* Bottom Inline Actions */}
              <div className="flex items-center justify-between rounded-xl border border-[#c4c6d2] bg-white p-4 shadow-xs">
                <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-[#002b6b] px-6 font-semibold text-white hover:bg-[#002257]"
                  >
                    {isSubmitting ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo tiêu chí'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Right Column: Sticky Preview */}
            <aside
              className={`h-full scrollbar-thin scrollbar-thumb-slate-200 space-y-3 overflow-y-auto pr-3 pb-12 hover:scrollbar-thumb-slate-300 ${
                showMobilePreview ? 'block' : 'hidden lg:block'
              }`}
            >
              {/* Compact Preview Header & Max Score */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c4c6d2] bg-white px-4 py-2.5 shadow-xs">
                <div className="flex items-center gap-2">
                  <Eye className="size-4 text-[#002b6b]" />
                  <span className="text-xs font-bold tracking-wide text-[#002b6b] uppercase">
                    Xem trước biểu mẫu sinh viên
                  </span>
                </div>
                <div className="text-xs text-[#434651]">
                  <span>Điểm tối đa của tiêu chí: </span>
                  <span className="font-bold text-[#002b6b]">
                    {hasMaxScoreCap
                      ? `${maxScore} đ`
                      : calculatedTheoreticalMax === null
                        ? 'Không giới hạn'
                        : `${calculatedTheoreticalMax} đ`}
                  </span>
                </div>
              </div>

              {/* Mismatch Warning (only when relevant) */}
              {hasMaxScoreCap &&
                calculatedTheoreticalMax !== null &&
                calculatedTheoreticalMax !== maxScore && (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
                    <span>
                      Tổng điểm quy tắc ({calculatedTheoreticalMax}đ) khác điểm trần ({maxScore}đ) —
                      điểm thực tế sẽ bị giới hạn ở mức {maxScore}đ.
                    </span>
                  </div>
                )}

              {/* Student Form Live Preview */}
              <CriterionStudentFormPreview
                criterionName={name || 'Tên tiêu chí'}
                criterionDescription={description}
                fields={fields}
                isMandatory={isMandatory}
                allowMultipleEvidence={allowMultipleEvidence}
                maxScore={effectiveMaxScore}
                weight={weight}
              />
            </aside>
          </div>
        </form>
      </div>

      {/* Template Picker Dialog */}
      <CriterionTemplatePicker
        isOpen={showTemplatePicker}
        onClose={() => setShowTemplatePicker(false)}
        onSelect={handleSelectTemplate}
      />
    </main>
  );
}
