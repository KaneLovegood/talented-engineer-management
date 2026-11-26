'use client';

import React, { useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createCriterionTemplate } from '@/features/scoring/api/scoring.api';
import { CriterionTemplatePicker } from '@/features/scoring/components/scoring-criteria/criterion/criterion-template-picker';
import { CriterionFormBuilder } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-builder';
import {
  createDefaultLayout,
  normalizeFormLayout,
  slugifyKey,
} from '@/features/scoring/components/scoring-criteria/criterion/form-builder/form-layout.adapter';
import type {
  CriterionFormLayout,
  CriterionInput,
  CriterionQuestionBlock,
  CriterionTemplateResponse,
  EvaluationCriterion,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';
import { theoreticalMaxScore } from '@/features/scoring/utils/criterion-scoring';
import { normalizeExclusivePairs } from '@/features/scoring/utils/exclusive-options';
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

function computeFinalMaxScore(
  hasCap: boolean,
  capScore: number,
  theoreticalMax: number | null,
): number {
  if (hasCap) {
    return Number(capScore);
  }
  if (theoreticalMax !== null && theoreticalMax > 0) {
    return theoreticalMax;
  }
  return 0;
}

const DEFAULT_FILE_FIELD: AchievementAttributeField = {
  key: 'FILE_EVIDENCE',
  label: 'Tệp minh chứng',
  type: 'file',
  required: true,
  validation: {
    maxFiles: 1,
    maxFileSizeMb: 10,
    allowedFileTypes: ['pdf', 'image'],
  },
};

function ensureDefaultFileField(
  existingFields?: AchievementAttributeField[],
): AchievementAttributeField[] {
  if (!existingFields || existingFields.length === 0) {
    return [{ ...DEFAULT_FILE_FIELD }];
  }
  const nonFiles = existingFields.filter((f) => f.type !== 'file');
  const fileFiles = existingFields.filter((f) => f.type === 'file');
  if (fileFiles.length === 0) {
    return [...nonFiles, { ...DEFAULT_FILE_FIELD }];
  }
  // "Tệp minh chứng" is a pinned system field and is always required.
  return [...nonFiles, { ...fileFiles[0], required: true }];
}

function forceFileFieldRequired(
  inputFields: AchievementAttributeField[],
): AchievementAttributeField[] {
  return inputFields.map((field) =>
    field.type === 'file' && !field.required ? { ...field, required: true } : field,
  );
}

function sanitizeExclusivePairs(
  inputFields: AchievementAttributeField[],
): AchievementAttributeField[] {
  return inputFields.map((field) => {
    if (field.type !== 'select') {
      return field;
    }
    const current = field.validation?.exclusivePairs;
    if (!current || current.length === 0) {
      return field;
    }
    const cleaned = normalizeExclusivePairs(current, field.options ?? []);
    return {
      ...field,
      validation: {
        ...field.validation,
        exclusivePairs: cleaned.length > 0 ? cleaned : undefined,
      },
    };
  });
}

function sanitizeFieldsForSubmit(
  inputFields: AchievementAttributeField[],
): AchievementAttributeField[] {
  return sanitizeExclusivePairs(forceFileFieldRequired(inputFields));
}

export function ScoringCriterionForm({
  criterion,
  existingCriteria: _existingCriteria = [],
  onClose,
  onSave,
  ruleSetName,
  versionNumber,
  onDelete,
}: {
  criterion?: EvaluationCriterion | null;
  existingCriteria?: EvaluationCriterion[];
  ruleSetName?: string;
  versionNumber?: number;
  onClose: () => void;
  onSave: (
    payload: CriterionInput,
    criterionId?: string,
    isPartial?: boolean,
    diff?: Partial<CriterionInput>,
  ) => Promise<void>;
  onDelete?: (criterionId: string) => Promise<void> | void;
}) {
  const { canCreate } = useRbac();
  const isEditing = Boolean(criterion);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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
  const [isMandatory, setIsMandatory] = useState<boolean>(criterion?.isMandatory ?? true);
  const [allowMultipleEvidence, setAllowMultipleEvidence] = useState<boolean>(
    criterion?.allowMultipleEvidence ?? false,
  );
  const [hasEvidence, setHasEvidence] = useState<boolean>(() =>
    Boolean(isEditing && criterion?.allowMultipleEvidence !== undefined),
  );
  const [templateCode, setTemplateCode] = useState<string | null>(criterion?.templateCode ?? null);

  const [fields, setFields] = useState<AchievementAttributeField[]>(() =>
    ensureDefaultFileField(criterion?.inputSchema),
  );
  const [scoringGroups, setScoringGroups] = useState<ScoringGroup[]>(
    () => criterion?.scoring?.groups ?? [],
  );
  const [formLayout, setFormLayout] = useState<CriterionFormLayout>(() => {
    const initialFields = ensureDefaultFileField(criterion?.inputSchema);
    return criterion?.formLayout
      ? normalizeFormLayout(criterion.formLayout, initialFields)
      : createDefaultLayout(initialFields);
  });

  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<CriterionTemplateResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  // Real-time theoretical max score calculation
  const calculatedTheoreticalMax = useMemo(() => {
    return theoreticalMaxScore({
      inputSchema: fields,
      scoring: { groups: scoringGroups },
    });
  }, [fields, scoringGroups]);

  // Baseline for dirty tracking
  const baseline = useMemo(() => {
    if (!criterion) {
      return null;
    }
    const initialFields = ensureDefaultFileField(criterion.inputSchema);
    const initialLayout = criterion.formLayout
      ? normalizeFormLayout(criterion.formLayout, initialFields)
      : createDefaultLayout(initialFields);
    return {
      name: (criterion.name ?? '').trim(),
      description: (criterion.description ?? '').trim(),
      maxScore: Number(criterion.maxScore) || 0,
      weight: Number(criterion.weight) || 1,
      isMandatory: Boolean(criterion.isMandatory),
      allowMultipleEvidence: Boolean(criterion.allowMultipleEvidence),
      templateCode: criterion.templateCode ?? null,
      fields: initialFields,
      scoringGroups: criterion.scoring?.groups ?? [],
      formLayout: initialLayout,
    };
  }, [criterion]);

  const sanitizedGroups = useMemo(() => {
    return scoringGroups.map((group) => {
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
  }, [scoringGroups]);

  const currentFinalMaxScore = useMemo(() => {
    return computeFinalMaxScore(hasMaxScoreCap, maxScore, calculatedTheoreticalMax);
  }, [hasMaxScoreCap, maxScore, calculatedTheoreticalMax]);

  const currentAllowMultipleEvidence = useMemo(() => {
    const hasAnyFile = fields.some((f) => f.type === 'file');
    const hasMultipleFile = fields.some(
      (f) => f.type === 'file' && (f.validation?.maxFiles ?? 1) > 1,
    );
    return hasAnyFile ? hasMultipleFile : undefined;
  }, [fields]);

  const currentNormalizedLayout = useMemo(() => {
    return normalizeFormLayout(formLayout, fields);
  }, [formLayout, fields]);

  // Track differences between current form and baseline
  const diff = useMemo(() => {
    if (!baseline) {
      return null;
    }
    const changes: Partial<CriterionInput> = {};

    if (name.trim() !== baseline.name) {
      changes.name = name.trim();
    }
    if (description.trim() !== baseline.description) {
      changes.description = description.trim();
    }
    if (currentFinalMaxScore !== baseline.maxScore) {
      changes.maxScore = currentFinalMaxScore;
    }
    if ((Number(weight) || 1) !== baseline.weight) {
      changes.weight = Number(weight) || 1;
    }
    if (isMandatory !== baseline.isMandatory) {
      changes.isMandatory = isMandatory;
    }
    if (Boolean(currentAllowMultipleEvidence) !== baseline.allowMultipleEvidence) {
      changes.allowMultipleEvidence = currentAllowMultipleEvidence;
    }
    if ((templateCode ?? null) !== baseline.templateCode) {
      changes.templateCode = templateCode;
    }
    if (JSON.stringify(fields) !== JSON.stringify(baseline.fields)) {
      changes.inputDefinition = {
        fields,
        allowMultipleEvidence: currentAllowMultipleEvidence,
      };
    }
    if (JSON.stringify(sanitizedGroups) !== JSON.stringify(baseline.scoringGroups)) {
      changes.scoring = { groups: sanitizedGroups };
    }
    if (JSON.stringify(currentNormalizedLayout) !== JSON.stringify(baseline.formLayout)) {
      changes.formLayout = currentNormalizedLayout;
    }

    return changes;
  }, [
    baseline,
    name,
    description,
    currentFinalMaxScore,
    weight,
    isMandatory,
    currentAllowMultipleEvidence,
    templateCode,
    fields,
    sanitizedGroups,
    currentNormalizedLayout,
  ]);

  const isDirty = useMemo(() => {
    if (!isEditing) {
      return true;
    }
    return diff !== null && Object.keys(diff).length > 0;
  }, [isEditing, diff]);

  // Apply template data to form
  const applyTemplate = (template: CriterionTemplateResponse) => {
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
    setHasEvidence(Boolean(template.allowMultipleEvidence !== undefined));
    setTemplateCode(template.code);
    const rawTemplateFields = template.inputSchema
      ? JSON.parse(JSON.stringify(template.inputSchema))
      : [];
    const newFields = ensureDefaultFileField(rawTemplateFields);
    setFields(newFields);
    setScoringGroups(
      template.scoring?.groups ? JSON.parse(JSON.stringify(template.scoring.groups)) : [],
    );
    setFormLayout(
      template.formLayout
        ? normalizeFormLayout(template.formLayout, newFields)
        : createDefaultLayout(newFields),
    );
    notification.success(`Đã áp dụng mẫu "${template.name}".`);
  };

  // Handle template selection
  const handleSelectTemplate = (template: CriterionTemplateResponse) => {
    if (isEditing || fields.some((f) => f.type !== 'file')) {
      setPendingTemplate(template);
    } else {
      applyTemplate(template);
    }
  };

  // Save as Template
  const handleSaveAsTemplate = async () => {
    if (!name.trim()) {
      notification.error('Vui lòng nhập tên tiêu chí trước khi lưu thành mẫu.');
      return;
    }
    const finalMaxScore = computeFinalMaxScore(hasMaxScoreCap, maxScore, calculatedTheoreticalMax);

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
      const templateFields = sanitizeFieldsForSubmit(fields);
      await createCriterionTemplate({
        code: slugifyKey(name.trim()),
        name: name.trim(),
        description: description.trim(),
        category: 'OTHER',
        maxScore: finalMaxScore,
        weight,
        isMandatory,
        allowMultipleEvidence,
        inputSchema: templateFields,
        scoring: { groups: sanitizedGroups },
        formLayout: normalizeFormLayout(formLayout, templateFields),
      });
      notification.success(`Đã lưu tiêu chí "${name.trim()}" thành mẫu mới.`);
    } catch (err) {
      notifyApiError(err, { fallback: 'Không thể lưu mẫu tiêu chí.' });
    } finally {
      setIsSavingTemplate(false);
    }
  };

  // Submit Handler
  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();

    if (!name.trim()) {
      notification.error('Vui lòng nhập tên tiêu chí.');
      return;
    }
    if (hasMaxScoreCap && maxScore <= 0) {
      notification.error('Điểm tối đa giới hạn phải lớn hơn 0.');
      return;
    }
    if (fields.length === 0) {
      notification.error('Vui lòng thêm ít nhất một quy tắc trong biểu mẫu.');
      return;
    }

    const fileFields = fields.filter((f) => f.type === 'file');
    if (fileFields.length === 0) {
      notification.error('Tiêu chí bắt buộc phải có 1 ô tải tệp minh chứng.');
      return;
    }
    if (fileFields.length > 1) {
      notification.error('Tiêu chí chỉ được phép có 1 ô tải tệp minh chứng.');
      return;
    }

    // Validate select options (max selectable answers must not exceed option count)
    const controlByFieldKey = new Map<string, CriterionQuestionBlock['control']>();
    for (const block of currentNormalizedLayout.blocks) {
      if (block.type === 'QUESTION') {
        controlByFieldKey.set(
          (block as CriterionQuestionBlock).fieldKey,
          (block as CriterionQuestionBlock).control ?? 'default',
        );
      }
    }
    for (const field of fields) {
      if (field.type === 'select' && (!field.options || field.options.length === 0)) {
        notification.error(`Quy tắc '${field.label}' cần có ít nhất một lựa chọn.`);
        return;
      }
      if (field.type === 'select') {
        const effectiveControl =
          controlByFieldKey.get(field.key) ?? (field.type === 'select' ? 'radio' : 'default');
        const maxSelect = field.validation?.maxSelect;
        const optionCount = field.options?.length ?? 0;
        if (
          effectiveControl === 'radio' &&
          typeof maxSelect === 'number' &&
          maxSelect > 1 &&
          maxSelect > optionCount
        ) {
          notification.error(
            `Quy tắc '${field.label}': số câu được chọn tối đa (${maxSelect}) vượt quá số đáp án hiện có (${optionCount}).`,
          );
          return;
        }
      }
    }

    // Validate scoring groups
    for (const group of scoringGroups) {
      if (group.method === 'LINEAR' && group.linear) {
        if (group.linear.unitSize <= 0) {
          notification.error('Quy tắc mức điểm tăng/giảm: bước tăng (unitSize) phải lớn hơn 0.');
          return;
        }
        const cap = sanitizeLinearCap(group.linear.cap);
        if (cap !== undefined && cap < group.linear.baseScore) {
          notification.error(
            'Quy tắc mức điểm tăng/giảm: điểm trần phải lớn hơn hoặc bằng điểm cơ bản.',
          );
          return;
        }
      }
      if (group.method === 'MATRIX') {
        if (!group.secondaryFieldKey) {
          notification.error('Quy tắc bảng tra 2 điều kiện: vui lòng chọn trường thứ hai.');
          return;
        }
        if (!group.matrix || group.matrix.length === 0) {
          notification.error('Quy tắc bảng tra 2 điều kiện: cần có ít nhất một ô điểm.');
          return;
        }
      }
    }

    const finalMaxScore = computeFinalMaxScore(hasMaxScoreCap, maxScore, calculatedTheoreticalMax);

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

    const hasAnyFileField = fields.some((f) => f.type === 'file');
    const hasMultipleFileField = fields.some(
      (f) => f.type === 'file' && (f.validation?.maxFiles ?? 1) > 1,
    );
    const finalAllowMultipleEvidence = hasAnyFileField ? hasMultipleFileField : undefined;

    if (isEditing && !isDirty) {
      notification.info('Hiện chưa có thay đổi nào.');
      return;
    }

    const submitFields = sanitizeFieldsForSubmit(fields);
    const payload: CriterionInput = {
      name: name.trim(),
      description: description.trim(),
      maxScore: finalMaxScore,
      weight: Number(weight) || 1,
      isMandatory,
      allowMultipleEvidence: finalAllowMultipleEvidence,
      templateCode,
      inputDefinition: { fields: submitFields, allowMultipleEvidence: finalAllowMultipleEvidence },
      scoring: { groups: sanitizedGroups },
      formLayout: normalizeFormLayout(formLayout, submitFields),
    };

    const isPartial = Boolean(
      isEditing && diff && Object.keys(diff).length > 0 && Object.keys(diff).length < 10,
    );
    const submitDiff =
      diff?.inputDefinition !== undefined && diff.inputDefinition !== null
        ? {
            ...diff,
            inputDefinition: {
              ...diff.inputDefinition,
              fields: sanitizeFieldsForSubmit(diff.inputDefinition.fields ?? submitFields),
            },
          }
        : diff;

    try {
      setIsSubmitting(true);
      await onSave(payload, criterion?.id, isPartial, submitDiff ?? undefined);
    } catch (err) {
      notifyApiError(err, {
        fallback: isEditing ? 'Không thể cập nhật tiêu chí.' : 'Không thể tạo tiêu chí.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      data-fullbleed-sheet=""
      className="bg-bg text-fg flex min-h-screen flex-col pt-16 transition-[padding-left] duration-200 lg:min-h-0 lg:pl-(--sidebar-width)"
    >
      <CriterionFormBuilder
        name={name}
        setName={setName}
        description={description}
        setDescription={setDescription}
        fields={fields}
        setFields={setFields}
        scoringGroups={scoringGroups}
        setScoringGroups={setScoringGroups}
        formLayout={formLayout}
        setFormLayout={setFormLayout}
        hasMaxScoreCap={hasMaxScoreCap}
        setHasMaxScoreCap={setHasMaxScoreCap}
        maxScore={maxScore}
        setMaxScore={setMaxScore}
        calculatedTheoreticalMax={calculatedTheoreticalMax}
        weight={weight}
        setWeight={setWeight}
        isMandatory={isMandatory}
        setIsMandatory={setIsMandatory}
        allowMultipleEvidence={allowMultipleEvidence}
        setAllowMultipleEvidence={setAllowMultipleEvidence}
        hasEvidence={hasEvidence}
        setHasEvidence={setHasEvidence}
        ruleSetName={ruleSetName}
        versionNumber={versionNumber}
        isEditing={isEditing}
        isDirty={isDirty}
        canCreateTemplate={canCreate('CRITERIA')}
        isSavingTemplate={isSavingTemplate}
        isSubmitting={isSubmitting}
        onOpenTemplatePicker={() => setShowTemplatePicker(true)}
        onSaveAsTemplate={handleSaveAsTemplate}
        onClose={onClose}
        onSubmit={(e) => void handleSubmit(e)}
        onDelete={criterion?.id && onDelete ? () => setShowDeleteConfirm(true) : undefined}
      />

      {/* Template Picker Dialog */}
      <CriterionTemplatePicker
        isOpen={showTemplatePicker}
        onClose={() => setShowTemplatePicker(false)}
        onSelect={handleSelectTemplate}
      />

      {/* Template Overwrite Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(pendingTemplate)}
        onClose={() => setPendingTemplate(null)}
        onConfirm={() => {
          if (pendingTemplate) {
            applyTemplate(pendingTemplate);
            setPendingTemplate(null);
          }
        }}
        variant="warning"
        title="Áp dụng mẫu tiêu chí"
        description={`Áp dụng mẫu "${pendingTemplate?.name ?? ''}" sẽ ghi đè các câu hỏi và cấu hình tính điểm hiện tại của tiêu chí này. Bạn có chắc chắn muốn tiếp tục không?`}
        confirmText="Áp dụng"
        cancelText="Hủy bỏ"
      />

      {/* Delete Criterion Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        variant="danger"
        title="Xác nhận xóa tiêu chí"
        description={`Xóa tiêu chí "${criterion?.name || name.trim()}" và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.`}
        confirmText="Xóa tiêu chí"
        cancelText="Hủy bỏ"
        isLoading={isDeleting}
        onConfirm={async () => {
          if (criterion?.id && onDelete) {
            try {
              setIsDeleting(true);
              await onDelete(criterion.id);
              setShowDeleteConfirm(false);
              onClose();
            } catch (err) {
              notifyApiError(err, { fallback: 'Không thể xóa tiêu chí.' });
            } finally {
              setIsDeleting(false);
            }
          }
        }}
      />
    </main>
  );
}
