'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  createCriterionDeclaration,
  getCriterionDeclarationForm,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { warehouseQueryKeys } from '@/features/achievements/hooks/achievement-warehouse.queries';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import { getCriterionDeclarationBlock } from '@/features/achievements/lib/criterion-declaration-limit';
import type { StudentAchievement } from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import type { CriterionOfficialSubmission } from '@/features/scoring/utils/criterion-preview';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

interface UseCriterionOfficialSubmitArgs {
  draft: any;
  evidenceFiles: File[];
  formValues: Record<string, unknown>;
  official: CriterionOfficialSubmission | null;
  onSuccess: () => void;
}

export function useCriterionOfficialSubmit({
  draft,
  evidenceFiles,
  formValues,
  official,
  onSuccess,
}: UseCriterionOfficialSubmitArgs) {
  const queryClient = useQueryClient();
  const [isSubmittingOfficial, setIsSubmittingOfficial] = useState(false);
  const [officialNote, setOfficialNote] = useState<string | null>(null);
  const [serverFileErrors, setServerFileErrors] = useState<Record<string, string>>({});
  const [saveToWarehouse, setSaveToWarehouse] = useState(false);

  const collectQuestionFiles = (): Array<{ fieldKey: string; file: File }> => {
    const list: Array<{ fieldKey: string; file: File }> = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const val = formValues[field.key];
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item instanceof File) {
            list.push({ fieldKey: field.key, file: item });
          }
        }
      } else if (val instanceof File) {
        list.push({ fieldKey: field.key, file: val });
      }
    }
    return list;
  };

  const validateBeforeSubmit = (): string | null => {
    if (draft?.fields) {
      const missingRequired = draft.fields.filter((f: any) => {
        if (!f.required) {
          return false;
        }
        const val = formValues[f.key];
        if (f.type === 'file') {
          return !val || (Array.isArray(val) && val.length === 0);
        }
        return val === undefined || val === null || val === '';
      });
      if (missingRequired.length > 0) {
        return `Vui lòng điền đầy đủ các trường bắt buộc: ${missingRequired.map((f: any) => f.label || f.key).join(', ')}`;
      }
    }

    const questionFiles = collectQuestionFiles();
    const totalEvidence = evidenceFiles.length + questionFiles.length;
    const expectsEvidence = draft?.hasEvidence ?? draft?.allowMultipleEvidence !== undefined;
    if (expectsEvidence && draft?.isMandatory && totalEvidence === 0) {
      return 'Tiêu chí này bắt buộc phải có ít nhất 1 tệp minh chứng đính kèm.';
    }

    const fileIssues: string[] = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const val = formValues[field.key];
      const files: File[] = Array.isArray(val)
        ? val.filter((v): v is File => v instanceof File)
        : val instanceof File
          ? [val]
          : [];
      const maxFiles = field.validation?.maxFiles;
      if (maxFiles !== undefined && maxFiles !== null && files.length > maxFiles) {
        fileIssues.push(`"${field.label || field.key}" chỉ cho phép tối đa ${maxFiles} tệp.`);
      }
      for (const file of files) {
        const issue = validateEvidenceFile(file, {
          allowedFileTypes: field.validation?.allowedFileTypes,
          maxSizeMb: field.validation?.maxFileSizeMb ?? 10,
        });
        if (issue) {
          fileIssues.push(issue);
        }
      }
    }

    for (const file of evidenceFiles) {
      const issue = validateEvidenceFile(file, {
        maxSizeMb: 10,
        allowedFileTypes: ['pdf', 'image'],
      });
      if (issue) {
        fileIssues.push(issue);
      }
    }

    if (fileIssues.length > 0) {
      return fileIssues.join(' ');
    }
    return null;
  };

  const submitOfficialDeclaration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!official || isSubmittingOfficial) {
      return;
    }

    const blockMsg = validateBeforeSubmit();
    if (blockMsg) {
      notification.error(blockMsg);
      return;
    }

    setIsSubmittingOfficial(true);
    try {
      const declarationBlock = await getCriterionDeclarationBlock(
        official.cycleId,
        official.criterionCode,
      );
      if (declarationBlock) {
        notification.error(declarationBlock);
        return;
      }

      // 1. Upload files and collect bindings
      const questionFiles = collectQuestionFiles();
      const allFilesToUpload = [
        ...questionFiles.map((q) => ({ fieldKey: q.fieldKey, file: q.file })),
        ...evidenceFiles.map((f) => ({ fieldKey: '', file: f })),
      ];

      const uploadedIds: string[] = [];
      const fileBindings: Record<string, string[]> = {};

      // Seed with existing prefilled file bindings if any
      if (official.prefill?.fileBindings) {
        for (const [k, v] of Object.entries(official.prefill.fileBindings)) {
          fileBindings[k] = [...v];
          uploadedIds.push(...v);
        }
      }

      for (const item of allFilesToUpload) {
        try {
          const res = await uploadAchievementAttachment(item.file);
          uploadedIds.push(res.id);
          if (item.fieldKey) {
            fileBindings[item.fieldKey] = [...(fileBindings[item.fieldKey] ?? []), res.id];
          }
        } catch (uploadError) {
          const errTxt = getApiErrorMessage(uploadError, {
            fallback: `Tệp "${item.file.name}" không hợp lệ hoặc tải lên thất bại.`,
          });
          setServerFileErrors((prev) => ({ ...prev, [item.file.name]: errTxt }));
          throw uploadError;
        }
      }

      // 2. Resolve version id
      let criteriaVersionId = official.criteriaVersionId;
      if (!criteriaVersionId) {
        const formConfig = await getCriterionDeclarationForm(
          official.cycleId,
          official.criterionCode,
        );
        criteriaVersionId = formConfig.criteriaVersionId;
      }

      // 3. Extract non-file attributes
      const attrs: Record<string, unknown> = {};
      for (const field of draft?.fields ?? []) {
        if (field.type === 'file') {
          continue;
        }
        const val = formValues[field.key];
        if (val !== undefined && val !== null && val !== '') {
          attrs[field.key] = val;
        }
      }

      const dateField = (draft?.fields ?? []).find((f: any) => f.type === 'date');
      const rawDate = dateField && attrs[dateField.key] ? String(attrs[dateField.key]).trim() : '';
      const issuedDate =
        (rawDate && !Number.isNaN(Date.parse(rawDate)) ? rawDate.slice(0, 10) : '') ||
        new Date().toISOString().slice(0, 10);

      // 4. Call createCriterionDeclaration
      const uniqueFileIds = [...new Set(uploadedIds)];
      const created: StudentAchievement = await createCriterionDeclaration(
        official.cycleId,
        official.criterionCode,
        {
          expectedCriteriaVersionId: criteriaVersionId,
          sourceAchievementId: official.sourceAchievementId ?? undefined,
          attributes: attrs,
          fileIds: uniqueFileIds.length > 0 ? uniqueFileIds : undefined,
          fileBindings: Object.keys(fileBindings).length > 0 ? fileBindings : undefined,
          saveToWarehouse,
          title: draft?.criterionName || 'Minh chứng tiêu chí',
          issuer: 'Trường Đại học Công nghiệp TP.HCM',
          issuedDate,
        },
      );

      // 5. Update draft selections
      if (created?.id) {
        const floorCheck = isAchievementBelowFloor(created, {
          code: official.criterionCode,
          name: draft?.criterionName ?? '',
          scoring: official.floorSource?.scoring,
          inputSchema: official.floorSource?.inputSchema,
          gpaConfig: official.floorSource?.gpaConfig,
          creditConfig: official.floorSource?.creditConfig,
          professionalTrainingConfig: official.floorSource?.professionalTrainingConfig,
        });

        if (!floorCheck.isBelow) {
          await appendAchievementsToDraftSelections(official.cycleId, official.criterionCode, [
            created.id,
          ]);
          notification.success('Đã khai báo minh chứng cho tiêu chí thành công!');
        } else {
          setOfficialNote(
            `Minh chứng đã lưu nhưng điểm (${floorCheck.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}). Hãy quay lại hồ sơ để kiểm tra.`,
          );
          notification.warning(`Đã lưu minh chứng nhưng dưới điểm sàn (${floorCheck.floor}).`);
        }
      }

      void queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.all });
      onSuccess();
    } catch (error) {
      notifyApiError(error, { fallback: 'Không thể gửi minh chứng. Vui lòng thử lại.' });
    } finally {
      setIsSubmittingOfficial(false);
    }
  };

  return {
    isSubmittingOfficial,
    officialNote,
    saveToWarehouse,
    serverFileErrors,
    setSaveToWarehouse,
    setServerFileErrors,
    submitOfficialDeclaration,
    validateBeforeSubmit,
  };
}
