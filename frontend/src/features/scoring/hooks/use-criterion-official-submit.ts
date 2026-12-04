'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  createCriterionDeclaration,
  getCriterionDeclarationForm,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { warehouseQueryKeys } from '@/features/achievements/hooks/achievement-warehouse.queries';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import { getCriterionDeclarationBlock } from '@/features/achievements/lib/criterion-declaration-limit';
import type {
  StudentAchievement,
  WarehouseReuseSaveMode,
} from '@/features/achievements/types/achievement.types';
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
  retainedUnboundFileIds: string[];
  onSuccess: () => void;
}

export function useCriterionOfficialSubmit({
  draft,
  evidenceFiles,
  formValues,
  official,
  retainedUnboundFileIds,
  onSuccess,
}: UseCriterionOfficialSubmitArgs) {
  const queryClient = useQueryClient();
  const [isSubmittingOfficial, setIsSubmittingOfficial] = useState(false);
  const [officialNote, setOfficialNote] = useState<string | null>(null);
  const [serverFileErrors, setServerFileErrors] = useState<Record<string, string>>({});
  const [saveMode, setWarehouseSaveMode] = useState<WarehouseReuseSaveMode | 'none' | null>(null);
  const warehouseSaveMode = saveMode ?? official?.warehouseSaveMode ?? 'none';

  const collectQuestionFiles = (): Array<{ fieldKey: string; file: File | string }> => {
    const list: Array<{ fieldKey: string; file: File | string }> = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const val = formValues[field.key];
      for (const item of Array.isArray(val) ? val : [val]) {
        if (
          item instanceof File ||
          (typeof item === 'string' && official?.prefill?.fileBindings?.[field.key]?.includes(item))
        ) {
          list.push({ fieldKey: field.key, file: item });
        }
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
    const totalEvidence =
      evidenceFiles.length + questionFiles.length + retainedUnboundFileIds.length;
    const expectsEvidence = draft?.hasEvidence ?? draft?.allowMultipleEvidence !== undefined;
    if (expectsEvidence && draft?.isMandatory && totalEvidence === 0) {
      return 'Tiêu chí này bắt buộc phải có ít nhất 1 tệp minh chứng đính kèm.';
    }
    if (totalEvidence > 5) {
      return 'Mỗi bản khai nhận tối đa 5 tệp minh chứng.';
    }

    const fileIssues: string[] = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const files = questionFiles
        .filter(({ fieldKey }) => fieldKey === field.key)
        .map(({ file }) => file);
      const maxFiles = field.validation?.maxFiles;
      if (maxFiles !== undefined && maxFiles !== null && files.length > maxFiles) {
        fileIssues.push(`"${field.label || field.key}" chỉ cho phép tối đa ${maxFiles} tệp.`);
      }
      for (const file of files) {
        if (typeof file === 'string') {
          continue;
        }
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

      const uploadedIds = [...retainedUnboundFileIds];
      const fileBindings: Record<string, string[]> = {};

      for (const item of allFilesToUpload) {
        if (typeof item.file === 'string') {
          uploadedIds.push(item.file);
          (fileBindings[item.fieldKey] ??= []).push(item.file);
          continue;
        }
        const fileToUpload = item.file;
        try {
          const res = await uploadAchievementAttachment(fileToUpload);
          uploadedIds.push(res.id);
          if (item.fieldKey) {
            fileBindings[item.fieldKey] = [...(fileBindings[item.fieldKey] ?? []), res.id];
          }
        } catch (uploadError) {
          const errTxt = getApiErrorMessage(uploadError, {
            fallback: `Tệp "${fileToUpload.name}" không hợp lệ hoặc tải lên thất bại.`,
          });
          setServerFileErrors((prev) => ({ ...prev, [fileToUpload.name]: errTxt }));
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
        official.prefill?.issuedDate ||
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
          fileIds: uniqueFileIds,
          fileBindings:
            official.prefill || Object.keys(fileBindings).length ? fileBindings : undefined,
          saveToWarehouse: warehouseSaveMode === 'add',
          replaceSourceInWarehouse: warehouseSaveMode === 'replace' || undefined,
          title: official.prefill?.title ?? (draft?.criterionName || 'Minh chứng tiêu chí'),
          issuer: official.prefill?.issuer ?? 'Trường Đại học Công nghiệp TP.HCM',
          issuedDate,
        },
      );
      void queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });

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
          try {
            await appendAchievementsToDraftSelections(official.cycleId, official.criterionCode, [
              created.id,
            ]);
            notification.success('Đã lưu minh chứng. Kiểm tra và nộp hồ sơ khi bạn đã sẵn sàng.');
          } catch (error) {
            setOfficialNote('Đã lưu bản khai. Hãy quay lại hồ sơ để kiểm tra lựa chọn.');
            notifyApiError(error, { fallback: 'Chưa lưu được lựa chọn vào hồ sơ.' });
          }
        } else {
          setOfficialNote(
            `Minh chứng đã lưu nhưng điểm (${floorCheck.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}). Hãy quay lại hồ sơ để kiểm tra.`,
          );
          notification.warning(`Đã lưu minh chứng nhưng dưới điểm sàn (${floorCheck.floor}).`);
        }
      }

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
    warehouseSaveMode,
    serverFileErrors,
    setWarehouseSaveMode,
    setServerFileErrors,
    submitOfficialDeclaration,
    validateBeforeSubmit,
  };
}
