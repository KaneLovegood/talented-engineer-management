'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Check, LoaderCircle, Save, Send } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import { downloadAchievementEvidence } from '@/features/achievements/api/achievements.api';
import { formatKstnYear } from '@/features/achievements/components/achievement-detail-modal';
import { AchievementGoogleFormEvidenceCard } from '@/features/achievements/components/achievement-google-form-evidence';
import {
  type AchievementFormValues,
  bridgeAchievementAttributes,
  buildAchievementFormSchema,
  buildAchievementPayload,
  resolveAchievementSchemaFields,
  resolveEvidenceConstraints,
  validateFloorAndFailedCredits,
} from '@/features/achievements/lib/achievement-form-utils';
import type {
  AchievementEvidence,
  AchievementInput,
  AchievementType,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  myClassQueryOptions,
  myProfileQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

export interface AchievementGoogleFormSubmitData {
  input: AchievementInput;
  newFiles: File[];
  removedEvidence: AchievementEvidence[];
}

interface AchievementGoogleFormProps {
  achievement?: StudentAchievement | null;
  achievementTypes: AchievementType[];
  criterion?:
    | (Partial<ActiveCycleCriterion> & {
        formLayout?: CriterionFormLayout | null;
      })
    | null;
  initialInput?: AchievementInput | null;
  isSubmittingExternal?: boolean;
  mode: 'create' | 'edit';
  onCancel: () => void;
  onSubmitData: (data: AchievementGoogleFormSubmitData) => Promise<void>;
}

export function AchievementGoogleForm({
  achievement = null,
  achievementTypes,
  criterion = null,
  initialInput = null,
  isSubmittingExternal = false,
  mode,
  onCancel,
  onSubmitData,
}: AchievementGoogleFormProps) {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const classQuery = useQuery(myClassQueryOptions(isStudent));
  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const currentStudentKstnYear =
    classQuery.data?.currentKstnYear ?? profileQuery.data?.currentKstnYear ?? 1;

  const allAvailableTypes = useMemo(() => {
    const list = [...achievementTypes];
    if (
      achievement?.achievementType &&
      !list.some((t) => t.id === achievement.achievementType.id)
    ) {
      list.unshift(achievement.achievementType);
    }
    return list;
  }, [achievement?.achievementType, achievementTypes]);

  const selectedInitialType =
    achievement?.achievementType?.id ??
    criterion?.achievementTypeId ??
    initialInput?.achievementTypeId ??
    (criterion ? '' : (allAvailableTypes[0]?.id ?? ''));

  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [removedEvidenceIds, setRemovedEvidenceIds] = useState<Set<string>>(() => new Set());
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    originalName: string;
    sizeBytes: number;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const getFieldsForType = useCallback(
    (typeId: string) =>
      resolveAchievementSchemaFields({
        achievement,
        achievementTypes: allAvailableTypes,
        criterion,
        typeId,
      }),
    [achievement, allAvailableTypes, criterion],
  );

  const dynamicResolver: Resolver<AchievementFormValues> = useCallback(
    async (values, context, options) => {
      try {
        const safeValues: AchievementFormValues = {
          achievementTypeId: values?.achievementTypeId || selectedInitialType || '',
          attributes:
            values?.attributes && typeof values.attributes === 'object' ? values.attributes : {},
        };
        const fields = getFieldsForType(safeValues.achievementTypeId);
        const schema = buildAchievementFormSchema(fields);
        const resolver = zodResolver(schema as never) as Resolver<AchievementFormValues>;
        const result = (await resolver(safeValues, context, options)) as any;

        const { fieldErrors } = validateFloorAndFailedCredits(
          safeValues.attributes,
          fields,
          criterion,
        );
        if (Object.keys(fieldErrors).length > 0) {
          result.errors = result.errors || {};
          result.errors.attributes = result.errors.attributes || {};
          for (const [key, message] of Object.entries(fieldErrors)) {
            result.errors.attributes[key] = { message, type: 'manual' };
          }
        }
        return result;
      } catch (err) {
        console.error('AchievementGoogleForm dynamicResolver error:', err);
        return {
          errors: {},
          values: values || { achievementTypeId: '', attributes: {} },
        };
      }
    },
    [criterion, getFieldsForType, selectedInitialType],
  );

  const initialAttributes = useMemo(() => {
    const rawAttrs = (achievement?.attributes ?? initialInput?.attributes ?? {}) as Record<
      string,
      unknown
    >;
    const currentFields = getFieldsForType(selectedInitialType);
    return bridgeAchievementAttributes(rawAttrs, currentFields);
  }, [achievement?.attributes, getFieldsForType, initialInput?.attributes, selectedInitialType]);

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
    watch,
  } = useForm<AchievementFormValues>({
    defaultValues: {
      achievementTypeId: selectedInitialType,
      attributes: initialAttributes,
    },
    mode: 'onChange',
    resolver: dynamicResolver,
  });

  const selectedTypeId = watch('achievementTypeId');
  const activeType = useMemo(
    () =>
      allAvailableTypes.find((type) => type.id === selectedTypeId) ??
      (achievement?.achievementType?.id === selectedTypeId ? achievement.achievementType : null) ??
      achievement?.achievementType ??
      null,
    [allAvailableTypes, selectedTypeId, achievement?.achievementType],
  );

  const prevTypeIdRef = useRef(selectedTypeId);
  useEffect(() => {
    if (prevTypeIdRef.current !== selectedTypeId) {
      prevTypeIdRef.current = selectedTypeId;
      if (mode === 'create') {
        setValue('attributes', {});
        setFileError(null);
      }
    }
  }, [mode, selectedTypeId, setValue]);

  const activeSchema = useMemo(
    () => getFieldsForType(selectedTypeId),
    [getFieldsForType, selectedTypeId],
  );

  const initializedEntityKeyRef = useRef<string | null>(null);
  const currentEntityKey = achievement?.id ?? (criterion ? `criterion-${criterion.code}` : 'new');

  useEffect(() => {
    if (initializedEntityKeyRef.current !== currentEntityKey) {
      initializedEntityKeyRef.current = currentEntityKey;
      reset({
        achievementTypeId: selectedInitialType,
        attributes: initialAttributes,
      });
      setNewFiles([]);
      setRemovedEvidenceIds(new Set());
      setFileError(null);
    }
  }, [currentEntityKey, initialAttributes, reset, selectedInitialType]);

  const evidenceConstraints = useMemo(
    () => resolveEvidenceConstraints(activeSchema, criterion),
    [activeSchema, criterion],
  );

  const existingEvidence = achievement?.evidence ?? [];
  const keptExistingEvidence = useMemo(
    () => existingEvidence.filter((ev) => !removedEvidenceIds.has(ev.fileId)),
    [existingEvidence, removedEvidenceIds],
  );
  const removedEvidence = useMemo(
    () => existingEvidence.filter((ev) => removedEvidenceIds.has(ev.fileId)),
    [existingEvidence, removedEvidenceIds],
  );

  const handleAddFiles = (files: File[]) => {
    setFileError(null);
    const remainingSlots = Math.max(
      0,
      evidenceConstraints.maxFiles - keptExistingEvidence.length - newFiles.length,
    );
    if (evidenceConstraints.maxFiles === 1) {
      setNewFiles([files[0]]);
      if (keptExistingEvidence.length > 0) {
        setRemovedEvidenceIds(new Set(existingEvidence.map((ev) => ev.fileId)));
      }
      return;
    }
    const appended = files.slice(0, remainingSlots);
    if (appended.length > 0) {
      setNewFiles((prev) => [...prev, ...appended]);
    }
    if (files.length > remainingSlots) {
      notification.warning(`Chỉ có thể đính kèm tối đa ${evidenceConstraints.maxFiles} tệp.`);
    }
  };

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, idx) => idx !== index));
    setFileError(null);
  };

  const handleRemoveExisting = (evidence: AchievementEvidence) => {
    setRemovedEvidenceIds((prev) => {
      const next = new Set(prev);
      next.add(evidence.fileId);
      return next;
    });
    setFileError(null);
  };

  const handlePreviewExisting = async (evidence: AchievementEvidence) => {
    try {
      setLoadingPreviewId(evidence.fileId);
      const response = await apiClient.get<Blob>(
        `/achievement-evidence/${evidence.fileId}/download`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        originalName: evidence.originalName,
        sizeBytes: evidence.sizeBytes,
        url,
      });
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải bản xem trước minh chứng. Vui lòng thử lại.',
        id: 'preview-achievement-evidence-error',
      });
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const handleDownloadExisting = async (evidence: AchievementEvidence) => {
    try {
      await downloadAchievementEvidence(evidence.fileId, evidence.originalName);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải tệp minh chứng xuống.',
        id: 'download-achievement-evidence-error',
      });
    }
  };

  const handleResetAnswers = () => {
    setValue('attributes', {});
    setNewFiles([]);
    setFileError(null);
    notification.info('Đã xóa hết câu trả lời.');
  };

  const busy = isSubmitting || isSubmittingExternal;
  const isTypeLocked = mode === 'edit' || Boolean(criterion);

  async function onFormSubmit(values: AchievementFormValues) {
    const invalidMsg = newFiles
      .map((file) =>
        validateEvidenceFile(file, {
          allowedFileTypes: evidenceConstraints.allowedFileTypes,
          maxSizeMb: evidenceConstraints.maxSizeMb,
        }),
      )
      .find((msg): msg is string => Boolean(msg));

    if (invalidMsg) {
      setFileError(invalidMsg);
      notification.error(invalidMsg);
      return;
    }

    const totalActiveFiles = keptExistingEvidence.length + newFiles.length;
    if (evidenceConstraints.required && totalActiveFiles === 0) {
      const msg = 'Vui lòng đính kèm ít nhất 1 tệp minh chứng.';
      setFileError(msg);
      notification.error(msg);
      return;
    }

    if (totalActiveFiles > evidenceConstraints.maxFiles) {
      const msg = `Chỉ cho phép tối đa ${evidenceConstraints.maxFiles} tệp minh chứng.`;
      setFileError(msg);
      notification.error(msg);
      return;
    }

    const { blockingMessage } = validateFloorAndFailedCredits(
      values.attributes || {},
      activeSchema,
      criterion,
    );
    if (blockingMessage) {
      notification.error(blockingMessage);
      return;
    }

    const payload = buildAchievementPayload({
      achievement,
      activeSchema,
      activeType,
      criterion,
      currentStudentKstnYear,
      fallbackTypeId: selectedInitialType,
      initialInput,
      values,
    });

    await onSubmitData({
      input: payload,
      newFiles,
      removedEvidence,
    });
  }

  const headerTitle =
    mode === 'edit'
      ? 'Chỉnh sửa thành tích'
      : criterion
        ? criterion.name || 'Nộp minh chứng tiêu chí'
        : 'Khai báo thành tích mới';

  const headerDescription =
    criterion?.description ||
    criterion?.condition ||
    activeType?.description ||
    'Điền đầy đủ thông tin bên dưới và đính kèm tệp minh chứng.';

  const submitLabel =
    mode === 'edit' ? 'Lưu thay đổi' : criterion ? 'Nộp xét duyệt' : 'Lưu thành tích';

  return (
    <>
      <form
        onSubmit={handleSubmit(onFormSubmit, () => {
          notification.error('Vui lòng kiểm tra lại các trường thông tin bắt buộc.');
        })}
        className="space-y-4"
      >
        {/* Thẻ tiêu đề biểu mẫu chuẩn Google Forms */}
        <section className="overflow-hidden rounded-xl border border-[#dadce0] bg-white shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
          <div className="bg-drive-blue h-2.5 w-full" aria-hidden="true" />
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {isTypeLocked && activeType?.name && (
                <span className="bg-drive-blue-container/70 text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {activeType.name}
                </span>
              )}
              {criterion?.isMandatory && (
                <span className="inline-flex items-center rounded-full border border-rose-200/90 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  Bắt buộc
                </span>
              )}
              {mode === 'edit' && achievement && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {formatKstnYear(achievement.achievementYear)}
                </span>
              )}
            </div>

            <h1 className="mt-2 font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-neutral-100">
              {headerTitle}
            </h1>

            {headerDescription && (
              <p className="mt-2 text-xs leading-relaxed whitespace-pre-line text-slate-600 sm:text-sm dark:text-neutral-400">
                {headerDescription}
              </p>
            )}

            <div className="border-line mt-4 border-t pt-3 text-xs text-rose-600">
              * Biểu thị câu hỏi bắt buộc
            </div>
          </div>
        </section>

        {/* Thẻ chọn loại thành tích khi khai báo tự do vào kho */}
        {mode === 'create' && !criterion ? (
          <div className="rounded-xl border border-[#dadce0] bg-white p-5 shadow-2xs sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
            <label
              htmlFor="achievement-type-select"
              className="block text-sm font-semibold text-slate-900 dark:text-neutral-100"
            >
              Loại thành tích <span className="text-rose-500">*</span>
            </label>
            <select
              id="achievement-type-select"
              {...register('achievementTypeId')}
              disabled={busy}
              className="border-line focus:border-accent focus:ring-accent/15 mt-2.5 h-10 w-full rounded-md border bg-white px-3 text-sm text-slate-900 transition outline-none focus:ring-1 disabled:bg-slate-100"
            >
              {allAvailableTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
            {activeType?.description && (
              <p className="mt-1.5 text-xs text-slate-500">{activeType.description}</p>
            )}
          </div>
        ) : (
          <input type="hidden" {...register('achievementTypeId')} value={selectedInitialType} />
        )}

        {/* Các thẻ câu hỏi biểu mẫu chuẩn Google Form */}
        {activeSchema.length > 0 && (
          <CriterionFormRenderer
            fields={activeSchema}
            layout={criterion?.formLayout}
            mode="submission"
            showHeader={false}
            hideFileQuestions={true}
            showEvidenceUpload={false}
            register={register}
            setValue={setValue}
            watch={watch}
            errors={errors}
          />
        )}

        {/* Thẻ minh chứng đính kèm */}
        <AchievementGoogleFormEvidenceCard
          mode="editable"
          constraints={evidenceConstraints}
          disabled={busy}
          error={fileError}
          existingEvidence={keptExistingEvidence}
          loadingPreviewId={loadingPreviewId}
          newFiles={newFiles}
          onAddFiles={handleAddFiles}
          onDownloadExisting={handleDownloadExisting}
          onPreviewExisting={handlePreviewExisting}
          onRemoveExistingEvidence={handleRemoveExisting}
          onRemoveNewFile={handleRemoveNewFile}
        />

        {/* Thanh hành động đáy kiểu Google Form */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {mode === 'create' ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetAnswers}
              className="cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-800 disabled:opacity-50"
            >
              Xóa hết câu trả lời
            </button>
          ) : (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              disabled={busy}
              onClick={onCancel}
            >
              Hủy bỏ
            </Button>
          )}

          <div className="ml-auto flex items-center gap-2.5">
            {mode === 'create' && (
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                disabled={busy}
                onClick={onCancel}
              >
                Hủy
              </Button>
            )}
            <Button
              type="submit"
              variant="drive-primary"
              shape="pill"
              disabled={busy}
              className="px-6 font-semibold shadow-xs"
            >
              {busy ? (
                <>
                  <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
                  <span>Đang lưu...</span>
                </>
              ) : mode === 'edit' ? (
                <>
                  <Save className="mr-1.5 size-4" aria-hidden="true" />
                  <span>{submitLabel}</span>
                </>
              ) : criterion ? (
                <>
                  <Send className="mr-1.5 size-4" aria-hidden="true" />
                  <span>{submitLabel}</span>
                </>
              ) : (
                <>
                  <Check className="mr-1.5 size-4" aria-hidden="true" />
                  <span>{submitLabel}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

      <FilePreviewModal file={previewFile} onClose={closePreview} />
    </>
  );
}
