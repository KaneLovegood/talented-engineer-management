'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  Eye,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import {
  confirmAiAchievement,
  confirmAllAiAchievements,
  createAiAchievementBatch,
  getAchievementAttachmentBlob,
  getAiAchievementBatches,
  getAiAchievementBatch,
  retryAiExtractionJob,
} from '@/features/achievements/api/achievements.api';
import {
  candidateToAchievementInput,
  mergeAiReviewDrafts,
  shouldPollAiBatch,
  validateAchievementInput,
  type AchievementInputErrors,
} from '@/features/achievements/lib/ai-intake-state';
import type {
  AchievementInput,
  AchievementType,
  AiAchievementBatch,
  AiAchievementBatchItem,
  AiAchievementBatchStatus,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { notification, notifyApiError } from '@/lib/notification';

import { OcrOutputPanel } from './ocr-output-panel';

const MAX_BATCH_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const AI_BATCH_STORAGE_KEY = 'talent-achievements:last-ai-batch';
const ACTIVE_EXTRACTION_JOB_STATUSES = new Set<string>(['QUEUED', 'PROCESSING', 'RETRY_SCHEDULED']);
const extractionFieldToInputField: Record<string, string> = {
  achievement_title: 'title',
  certificate_name: 'title',
  issued_date: 'issuedDate',
  issuer: 'issuer',
  issuing_organization: 'issuer',
  level: 'level',
  numeric_value: 'numericValue',
  overall_score: 'numericValue',
  score: 'numericValue',
  text_value: 'textValue',
  title: 'title',
};
const inputClassName =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#5d5f68]';

const batchStatusLabels: Record<AiAchievementBatchStatus, string> = {
  PROCESSING: 'Đang trích xuất',
  READY_FOR_REVIEW: 'Sẵn sàng kiểm tra',
  PARTIAL_FAILED: 'Hoàn tất một phần',
  PARTIALLY_CONFIRMED: 'Đã xác nhận một phần',
  COMPLETED: 'Đã hoàn tất',
  FAILED: 'Xử lý thất bại',
};

interface AiAchievementIntakePanelProps {
  achievementTypes: AchievementType[];
  onAchievementsCreated: (achievements: StudentAchievement[]) => void;
  onClose: () => void;
  onManualFallback: (item: AiAchievementBatchItem, draft: AchievementInput) => void;
}

export function AiAchievementIntakePanel({
  achievementTypes,
  onAchievementsCreated,
  onClose,
  onManualFallback,
}: AiAchievementIntakePanelProps) {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, AchievementInput>>({});
  const [errors, setErrors] = useState<Record<string, AchievementInputErrors>>({});
  const [editingFields, setEditingFields] = useState<Record<string, Record<string, boolean>>>({});

  const batchQuery = useQuery({
    enabled: Boolean(batchId),
    queryKey: ['achievements', 'ai-batch', batchId],
    queryFn: () => getAiAchievementBatch(batchId!),
    refetchInterval: (query) => (shouldPollAiBatch(query.state.data?.status) ? 2_000 : false),
  });
  const batchesQuery = useQuery({
    enabled: !batchId,
    queryKey: ['achievements', 'ai-batches'],
    queryFn: getAiAchievementBatches,
  });
  const batch = batchQuery.data;

  useEffect(() => {
    try {
      const persistedBatchId = window.localStorage.getItem(AI_BATCH_STORAGE_KEY);
      if (persistedBatchId) setBatchId(persistedBatchId);
    } catch {
      // Storage can be disabled by the browser; the server-side recent list remains available.
    }
  }, []);

  useEffect(() => {
    if (!batch) return;
    setDrafts((current) => mergeAiReviewDrafts(current, batch.items));
    setEditingFields((current) => {
      const next = { ...current };
      for (const item of batch.items) {
        if (ACTIVE_EXTRACTION_JOB_STATUSES.has(item.status)) continue;
        if (next[item.id] === undefined) {
          const input = candidateToAchievementInput(item.candidate);
          const type = achievementTypes.find(
            (candidate) => candidate.id === input.achievementTypeId,
          );
          const validationKeys = Object.keys(validateAchievementInput(input, type));
          const lowConfidenceKeys = item.candidate.lowConfidenceFields.flatMap((key) => {
            const mapped = extractionFieldToInputField[key];
            return mapped ? [mapped] : [];
          });
          next[item.id] = Object.fromEntries(
            [...new Set([...validationKeys, ...lowConfidenceKeys])].map((key) => [key, true]),
          );
        }
      }
      return next;
    });
  }, [achievementTypes, batch]);

  const createMutation = useMutation({
    mutationFn: (selectedFiles: File[]) =>
      createAiAchievementBatch(selectedFiles, { onProgress: setUploadProgress }),
    onMutate: () => {
      setUploadProgress(0);
      notification.loading('Đang tải minh chứng và tạo lô trích xuất...', {
        id: 'create-ai-achievement-batch',
      });
    },
    onSuccess: (created) => {
      setBatchId(created.id);
      try {
        window.localStorage.setItem(AI_BATCH_STORAGE_KEY, created.id);
      } catch {
        // The persisted batch list can still restore this session.
      }
      queryClient.setQueryData(['achievements', 'ai-batch', created.id], created);
      setFiles([]);
      notification.success('Đã tạo lô. Worker sẽ xử lý từng tệp.', {
        id: 'create-ai-achievement-batch',
      });
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể tạo lô trích xuất. Vui lòng thử lại.',
        id: 'create-ai-achievement-batch',
      }),
  });

  const confirmMutation = useMutation({
    mutationFn: ({ input, jobId }: { input: AchievementInput; jobId: string }) =>
      confirmAiAchievement(jobId, input),
    onMutate: ({ jobId }) =>
      notification.loading('Đang xác nhận thành tích...', { id: `confirm-ai-${jobId}` }),
    onSuccess: (created, { jobId }) => {
      onAchievementsCreated([created]);
      void batchQuery.refetch();
      notification.success('Đã nộp thành tích để xét duyệt.', { id: `confirm-ai-${jobId}` });
    },
    onError: (error, { jobId }) =>
      notifyApiError(error, {
        fallback: 'Không thể xác nhận thành tích. Vui lòng kiểm tra dữ liệu.',
        id: `confirm-ai-${jobId}`,
      }),
  });

  const confirmAllMutation = useMutation({
    mutationFn: ({
      batchId: targetBatchId,
      items,
    }: {
      batchId: string;
      items: Array<{ jobId: string; achievement: AchievementInput }>;
    }) => confirmAllAiAchievements(targetBatchId, items),
    onMutate: () =>
      notification.loading('Đang xác nhận các thành tích...', { id: 'confirm-all-ai' }),
    onSuccess: (created) => {
      onAchievementsCreated(created);
      void batchQuery.refetch();
      notification.success(`Đã nộp ${created.length} thành tích để xét duyệt.`, {
        id: 'confirm-all-ai',
      });
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể xác nhận toàn bộ lô. Vui lòng kiểm tra từng mục.',
        id: 'confirm-all-ai',
      }),
  });

  const retryMutation = useMutation({
    mutationFn: retryAiExtractionJob,
    onMutate: (jobId) =>
      notification.loading('Đang xếp lại tác vụ...', { id: `retry-ai-${jobId}` }),
    onSuccess: (_, jobId) => {
      setDrafts((current) => {
        const next = { ...current };
        delete next[jobId];
        return next;
      });
      setErrors((current) => {
        const next = { ...current };
        delete next[jobId];
        return next;
      });
      setEditingFields((current) => {
        const next = { ...current };
        delete next[jobId];
        return next;
      });
      void batchQuery.refetch();
      notification.success('Đã xếp lại tác vụ cho worker.', { id: `retry-ai-${jobId}` });
    },
    onError: (error, jobId) =>
      notifyApiError(error, {
        fallback: 'Không thể thử lại tác vụ.',
        id: `retry-ai-${jobId}`,
      }),
  });

  const dropzone = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    disabled: createMutation.isPending,
    maxFiles: MAX_BATCH_FILES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
    onDrop: (accepted, rejected) => {
      if (rejected.length) {
        notification.error(
          'Một số tệp không đúng định dạng, quá 10 MB hoặc vượt giới hạn 10 tệp.',
          {
            id: 'ai-file-rejected',
          },
        );
      }
      setFiles((current) => {
        const keyed = new Map(current.map((file) => [`${file.name}:${file.size}`, file]));
        accepted.forEach((file) => keyed.set(`${file.name}:${file.size}`, file));
        return [...keyed.values()].slice(0, MAX_BATCH_FILES);
      });
    },
  });

  const readyItems = useMemo(
    () =>
      batch?.items.filter((item) => !item.confirmedAchievementId && item.status === 'COMPLETED') ??
      [],
    [batch],
  );

  function updateDraft(jobId: string, next: AchievementInput) {
    setDrafts((current) => ({ ...current, [jobId]: next }));
    setErrors((current) => ({ ...current, [jobId]: {} }));
  }

  function confirm(item: AiAchievementBatchItem) {
    const input = drafts[item.id];
    if (!input) return;
    const type = achievementTypes.find((candidate) => candidate.id === input.achievementTypeId);
    const validation = validateAchievementInput(input, type);
    setErrors((current) => ({ ...current, [item.id]: validation }));
    if (Object.keys(validation).length) {
      setEditingFields((current) => ({
        ...current,
        [item.id]: {
          ...current[item.id],
          ...Object.fromEntries(Object.keys(validation).map((key) => [key, true])),
        },
      }));
      return;
    }
    confirmMutation.mutate({ input, jobId: item.id });
  }

  function confirmAll() {
    if (!batch) return;
    const nextErrors: Record<string, AchievementInputErrors> = {};
    const items = readyItems.flatMap((item) => {
      const input = drafts[item.id];
      if (!input) return [];
      const type = achievementTypes.find((candidate) => candidate.id === input.achievementTypeId);
      const validation = validateAchievementInput(input, type);
      if (Object.keys(validation).length) nextErrors[item.id] = validation;
      return [{ achievement: input, jobId: item.id }];
    });
    setErrors((current) => ({ ...current, ...nextErrors }));
    if (Object.keys(nextErrors).length || items.length !== readyItems.length) {
      setEditingFields((current) => {
        const next = { ...current };
        for (const [jobId, validation] of Object.entries(nextErrors)) {
          next[jobId] = {
            ...next[jobId],
            ...Object.fromEntries(Object.keys(validation).map((key) => [key, true])),
          };
        }
        return next;
      });
      return;
    }
    confirmAllMutation.mutate({ batchId: batch.id, items });
  }

  function resetBatch() {
    setBatchId(null);
    setDrafts({});
    setErrors({});
    setEditingFields({});
    setFiles([]);
    setUploadProgress(0);
    try {
      window.localStorage.removeItem(AI_BATCH_STORAGE_KEY);
    } catch {
      // No-op when browser storage is unavailable.
    }
  }

  function resumeBatch(targetBatchId: string) {
    setBatchId(targetBatchId);
    try {
      window.localStorage.setItem(AI_BATCH_STORAGE_KEY, targetBatchId);
    } catch {
      // No-op when browser storage is unavailable.
    }
  }

  return (
    <section className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#395ca5]">
            <Sparkles aria-hidden="true" className="size-5" />
            <span className="text-[12px] font-semibold tracking-[0.05em]">AI HỖ TRỢ</span>
          </div>
          <h2 className="mt-1 font-[family-name:var(--font-hanken)] text-lg font-semibold">
            Tải nhiều minh chứng và trích xuất tự động
          </h2>
          <p className="mt-1 text-[13px] text-[#434651]">
            Mỗi tệp tương ứng một thành tích. Bạn luôn kiểm tra và xác nhận trước khi hệ thống tạo
            bản ghi.
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng luồng AI"
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[#747782] hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      {!batchId ? (
        <div className="mt-5">
          {(batchesQuery.data?.length ?? 0) > 0 && (
            <div className="mb-4 rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-4">
              <p className="text-sm font-semibold">Tiếp tục lô gần đây</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {batchesQuery.data?.slice(0, 4).map((recentBatch) => (
                  <button
                    key={recentBatch.id}
                    type="button"
                    onClick={() => resumeBatch(recentBatch.id)}
                    className="rounded-lg border border-[#c4c6d2] bg-white p-3 text-left text-sm hover:border-[#395ca5] focus-visible:ring-3 focus-visible:ring-[#395ca5]/25"
                  >
                    <span className="block font-semibold">
                      {batchStatusLabels[recentBatch.status]}
                    </span>
                    <span className="mt-1 block text-xs text-[#747782]">
                      {recentBatch.progress.total} tệp ·{' '}
                      {new Intl.DateTimeFormat('vi-VN').format(new Date(recentBatch.createdAt))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div
            {...dropzone.getRootProps()}
            className={`grid min-h-36 cursor-pointer place-items-center rounded-xl border border-dashed p-6 text-center transition outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/25 ${
              dropzone.isDragActive
                ? 'border-[#002b6b] bg-[#f4f7ff]'
                : 'border-[#747782] bg-[#f7f9fc] hover:bg-[#f2f4f7]'
            }`}
          >
            <input {...dropzone.getInputProps()} />
            <div>
              <UploadCloud aria-hidden="true" className="mx-auto size-8 text-[#395ca5]" />
              <p className="mt-3 font-semibold">Kéo thả tối đa 10 tệp vào đây</p>
              <p className="mt-1 text-sm text-[#434651]">
                PDF, PNG hoặc JPEG; tối đa 10 MB mỗi tệp
              </p>
            </div>
          </div>
          {files.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {files.map((file) => (
                <li
                  key={`${file.name}:${file.size}`}
                  className="flex items-center gap-2 rounded-lg bg-[#f2f4f7] px-3 py-2 text-sm"
                >
                  <FileText aria-hidden="true" className="size-4 shrink-0 text-[#395ca5]" />
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Bỏ ${file.name}`}
                    onClick={() => setFiles((current) => current.filter((item) => item !== file))}
                    className="rounded p-1 text-[#747782] hover:bg-[#e0e3e6] focus-visible:ring-2 focus-visible:ring-[#395ca5]/35"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {createMutation.isPending && (
            <div className="mt-4" aria-live="polite">
              <div className="flex justify-between text-xs text-[#434651]">
                <span>Đang tải lên</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                <div
                  className="h-full rounded-full bg-[#395ca5] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              disabled={!files.length || createMutation.isPending}
              onClick={() => createMutation.mutate(files)}
              className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              {createMutation.isPending ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              Bắt đầu trích xuất
            </Button>
          </div>
        </div>
      ) : batchQuery.isPending ? (
        <BatchSkeleton />
      ) : batchQuery.isError || !batch ? (
        <div role="alert" className="mt-5 rounded-lg bg-[#ffdad6] p-4 text-sm text-[#93000a]">
          <p className="font-semibold">Không thể tải trạng thái lô.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void batchQuery.refetch()}
            className="mt-3"
          >
            <RefreshCw aria-hidden="true" /> Thử lại
          </Button>
          <Button type="button" variant="ghost" onClick={resetBatch} className="mt-3 ml-2">
            Chọn lô khác
          </Button>
        </div>
      ) : (
        <div className="mt-5">
          <BatchProgress batch={batch} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {readyItems.length > 1 && (
              <Button
                type="button"
                disabled={confirmAllMutation.isPending || confirmMutation.isPending}
                onClick={confirmAll}
                className="h-9 bg-[#002b6b] px-3 text-white hover:bg-[#1a428a]"
              >
                {confirmAllMutation.isPending ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                Xác nhận tất cả ({readyItems.length})
              </Button>
            )}
            {!shouldPollAiBatch(batch.status) && (
              <Button type="button" variant="outline" onClick={resetBatch} className="h-9">
                <RotateCcw aria-hidden="true" /> Tạo lô mới
              </Button>
            )}
          </div>
          <div className="mt-4 grid gap-4">
            {batch.items.map((item, index) => (
              <ReviewItem
                key={item.id}
                index={index}
                item={item}
                achievementTypes={achievementTypes}
                draft={drafts[item.id]}
                editingFields={editingFields[item.id] ?? {}}
                errors={errors[item.id] ?? {}}
                busy={
                  (confirmMutation.isPending && confirmMutation.variables?.jobId === item.id) ||
                  (retryMutation.isPending && retryMutation.variables === item.id)
                }
                onChange={(next) => updateDraft(item.id, next)}
                onConfirm={() => confirm(item)}
                onEdit={(fieldKey) =>
                  setEditingFields((current) => ({
                    ...current,
                    [item.id]: { ...current[item.id], [fieldKey]: true },
                  }))
                }
                onManual={() => drafts[item.id] && onManualFallback(item, drafts[item.id])}
                onRetry={() => retryMutation.mutate(item.id)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function BatchProgress({ batch }: { batch: AiAchievementBatch }) {
  const finished = batch.progress.ready + batch.progress.failed + batch.progress.confirmed;
  const percentage = batch.progress.total ? Math.round((finished / batch.progress.total) * 100) : 0;
  return (
    <div className="rounded-xl bg-[#f2f4f7] p-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{batchStatusLabels[batch.status]}</p>
          <p className="mt-0.5 text-xs text-[#434651]">
            {batch.progress.confirmed} đã xác nhận · {batch.progress.ready} chờ kiểm tra ·{' '}
            {batch.progress.processing + batch.progress.queued} đang xử lý · {batch.progress.failed}{' '}
            thất bại
          </p>
        </div>
        <span className="rounded-full bg-[#d9e2ff] px-3 py-1 text-xs font-semibold text-[#1c448c]">
          {finished}/{batch.progress.total} tệp
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
        <div
          className="h-full rounded-full bg-[#395ca5] transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function ReviewItem({
  achievementTypes,
  busy,
  draft,
  editingFields,
  errors,
  index,
  item,
  onChange,
  onConfirm,
  onEdit,
  onManual,
  onRetry,
}: {
  achievementTypes: AchievementType[];
  busy: boolean;
  draft?: AchievementInput;
  editingFields: Record<string, boolean>;
  errors: AchievementInputErrors;
  index: number;
  item: AiAchievementBatchItem;
  onChange: (next: AchievementInput) => void;
  onConfirm: () => void;
  onEdit: (fieldKey: string) => void;
  onManual: () => void;
  onRetry: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const active = ACTIVE_EXTRACTION_JOB_STATUSES.has(item.status);
  const failed = item.status === 'FAILED' || item.status === 'CANCELLED';
  const confirmed = Boolean(item.confirmedAchievementId);
  const activeType = achievementTypes.find((type) => type.id === draft?.achievementTypeId);
  const hasEditableFields = Object.values(editingFields).some(Boolean);
  const lowConfidenceFields = new Set(
    item.candidate.lowConfidenceFields.flatMap((key) => {
      const mapped = extractionFieldToInputField[key];
      return mapped ? [mapped] : [];
    }),
  );

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function showPreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }
    setPreviewLoading(true);
    try {
      const blob = await getAchievementAttachmentBlob(item.file.id);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể mở bản xem trước minh chứng.',
        id: `preview-ai-${item.id}`,
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <article className="rounded-xl border border-[#c4c6d2] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#395ca5]">TỆP {index + 1}</p>
          <div className="mt-1 flex items-center gap-2">
            <FileText aria-hidden="true" className="size-4 shrink-0 text-[#747782]" />
            <h3 className="truncate font-semibold">{item.file.originalName}</h3>
          </div>
          <p className="mt-1 text-xs text-[#747782]">
            {(item.file.sizeBytes / 1024 / 1024).toFixed(2)} MB · Lần chạy {item.attemptCount}
          </p>
        </div>
        <JobStatus item={item} />
      </div>

      <div className="mt-3">
        <Button type="button" variant="outline" disabled={previewLoading} onClick={showPreview}>
          {previewLoading ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Eye aria-hidden="true" />
          )}
          {previewUrl ? 'Đóng bản xem trước' : 'Xem minh chứng'}
        </Button>
        {previewUrl && (
          <div className="mt-3 overflow-hidden rounded-lg border border-[#c4c6d2] bg-[#f2f4f7]">
            {item.file.mimeType === 'application/pdf' ? (
              <iframe
                src={previewUrl}
                title={`Minh chứng ${item.file.originalName}`}
                className="h-80 w-full bg-white"
              />
            ) : (
              // The blob URL is created only after the student explicitly requests this preview.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Minh chứng ${item.file.originalName}`}
                className="max-h-96 w-full object-contain"
              />
            )}
          </div>
        )}
      </div>

      {item.result && <OcrOutputPanel idPrefix={item.id} output={item.result.ocrOutput} />}

      {active ? (
        <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-3 rounded-lg bg-[#f2f4f7] p-4 text-sm text-[#434651]">
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-[#395ca5]" />
          <span>Worker đang đọc và phân loại tài liệu. Trang sẽ tự cập nhật.</span>
        </div>
      ) : failed ? (
        <div role="alert" className="mt-4 rounded-lg bg-[#ffdad6] p-4 text-sm text-[#93000a]">
          <p className="font-semibold">Không thể trích xuất tệp này</p>
          <p className="mt-1">
            {item.error?.safeMessage ?? 'Tác vụ đã kết thúc mà không có kết quả.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onRetry}>
              <RefreshCw aria-hidden="true" /> Thử lại
            </Button>
            <Button type="button" variant="ghost" onClick={onManual}>
              Khai báo thủ công
            </Button>
          </div>
        </div>
      ) : confirmed ? (
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-[#d7f5e5] p-4 text-sm text-[#0b6b3e]">
          <CheckCircle2 aria-hidden="true" className="size-5" />
          Thành tích đã được tạo và chuyển sang chờ xét duyệt.
        </div>
      ) : draft ? (
        <>
          {(item.candidate.lowConfidenceFields.length > 0 || item.status === 'NEEDS_REVIEW') && (
            <div className="mt-4 flex items-start gap-3 rounded-lg bg-[#fff3e0] p-3 text-sm text-[#735a00]">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">Cần kiểm tra kỹ dữ liệu trích xuất</p>
                {item.candidate.lowConfidenceFields.length > 0 && (
                  <p className="mt-0.5 text-xs">
                    Trường độ tin cậy thấp: {item.candidate.lowConfidenceFields.join(', ')}.
                  </p>
                )}
              </div>
            </div>
          )}
          <fieldset className="mt-4 grid gap-4 sm:grid-cols-2">
            <EditableReviewField
              controlId={`ai-${item.id}-achievement-type`}
              fieldKey="achievementTypeId"
              label="Loại thành tích"
              required
              error={errors.achievementTypeId}
              editing={Boolean(editingFields.achievementTypeId)}
              busy={busy}
              onEdit={onEdit}
              className="sm:col-span-2"
            >
              {(controlId, disabled) => (
                <select
                  id={controlId}
                  disabled={disabled}
                  value={draft.achievementTypeId}
                  onChange={(event) =>
                    onChange({ ...draft, achievementTypeId: event.target.value, attributes: {} })
                  }
                  className={inputClassName}
                >
                  <option value="">Chọn loại thành tích</option>
                  {achievementTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              )}
            </EditableReviewField>
            <EditableReviewField
              controlId={`ai-${item.id}-title`}
              fieldKey="title"
              label="Tên thành tích"
              required
              error={errors.title}
              lowConfidence={lowConfidenceFields.has('title')}
              editing={Boolean(editingFields.title)}
              busy={busy}
              onEdit={onEdit}
            >
              {(controlId, disabled) => (
                <Input
                  id={controlId}
                  disabled={disabled}
                  value={draft.title}
                  onChange={(event) => onChange({ ...draft, title: event.target.value })}
                  error={errors.title}
                />
              )}
            </EditableReviewField>
            <EditableReviewField
              controlId={`ai-${item.id}-issuer`}
              fieldKey="issuer"
              label="Đơn vị cấp / tổ chức"
              required
              error={errors.issuer}
              lowConfidence={lowConfidenceFields.has('issuer')}
              editing={Boolean(editingFields.issuer)}
              busy={busy}
              onEdit={onEdit}
            >
              {(controlId, disabled) => (
                <Input
                  id={controlId}
                  disabled={disabled}
                  value={draft.issuer}
                  onChange={(event) => onChange({ ...draft, issuer: event.target.value })}
                  error={errors.issuer}
                />
              )}
            </EditableReviewField>
            <EditableReviewField
              controlId={`ai-${item.id}-issued-date`}
              fieldKey="issuedDate"
              label="Ngày cấp"
              required
              error={errors.issuedDate}
              lowConfidence={lowConfidenceFields.has('issuedDate')}
              editing={Boolean(editingFields.issuedDate)}
              busy={busy}
              onEdit={onEdit}
            >
              {(controlId, disabled) => (
                <Input
                  id={controlId}
                  disabled={disabled}
                  type="date"
                  value={draft.issuedDate}
                  onChange={(event) => onChange({ ...draft, issuedDate: event.target.value })}
                  error={errors.issuedDate}
                />
              )}
            </EditableReviewField>
            {[
              { key: 'level', label: 'Cấp độ', value: draft.level ?? '' },
              {
                key: 'numericValue',
                label: 'Giá trị số',
                value: draft.numericValue ?? '',
              },
              { key: 'textValue', label: 'Giá trị mô tả', value: draft.textValue ?? '' },
            ].map((field) => (
              <EditableReviewField
                key={field.key}
                controlId={`ai-${item.id}-${field.key}`}
                fieldKey={field.key}
                label={field.label}
                lowConfidence={lowConfidenceFields.has(field.key)}
                editing={Boolean(editingFields[field.key])}
                busy={busy}
                onEdit={onEdit}
              >
                {(controlId, disabled) => (
                  <Input
                    id={controlId}
                    disabled={disabled}
                    type={field.key === 'numericValue' ? 'number' : 'text'}
                    step={field.key === 'numericValue' ? 'any' : undefined}
                    value={field.value}
                    onChange={(event) => {
                      if (field.key === 'level') {
                        onChange({ ...draft, level: event.target.value || undefined });
                      } else if (field.key === 'numericValue') {
                        onChange({
                          ...draft,
                          numericValue:
                            event.target.value === '' ? undefined : Number(event.target.value),
                        });
                      } else {
                        onChange({ ...draft, textValue: event.target.value || undefined });
                      }
                    }}
                  />
                )}
              </EditableReviewField>
            ))}
            {(activeType?.attributesSchema ?? []).map((field) => {
              const fieldKey = `attributes.${field.key}`;
              const controlId = `ai-${item.id}-attribute-${field.key}`;
              return (
                <EditableReviewField
                  key={field.key}
                  controlId={controlId}
                  fieldKey={fieldKey}
                  label={field.label}
                  required={field.required}
                  error={errors[fieldKey]}
                  editing={Boolean(editingFields[fieldKey])}
                  busy={busy}
                  onEdit={onEdit}
                >
                  {(inputId, disabled) =>
                    field.type === 'select' ? (
                      <select
                        id={inputId}
                        disabled={disabled}
                        value={String(draft.attributes[field.key] ?? '')}
                        onChange={(event) =>
                          onChange({
                            ...draft,
                            attributes: { ...draft.attributes, [field.key]: event.target.value },
                          })
                        }
                        className={inputClassName}
                      >
                        <option value="">Chọn giá trị</option>
                        {field.options?.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        id={inputId}
                        disabled={disabled}
                        rows={3}
                        value={String(draft.attributes[field.key] ?? '')}
                        onChange={(event) =>
                          onChange({
                            ...draft,
                            attributes: { ...draft.attributes, [field.key]: event.target.value },
                          })
                        }
                        className={`${inputClassName} h-auto min-h-20 py-2`}
                      />
                    ) : (
                      <Input
                        id={inputId}
                        disabled={disabled}
                        type={
                          field.type === 'number'
                            ? 'number'
                            : field.type === 'date'
                              ? 'date'
                              : 'text'
                        }
                        value={String(draft.attributes[field.key] ?? '')}
                        onChange={(event) =>
                          onChange({
                            ...draft,
                            attributes: {
                              ...draft.attributes,
                              [field.key]:
                                field.type === 'number' && event.target.value !== ''
                                  ? Number(event.target.value)
                                  : event.target.value,
                            },
                          })
                        }
                      />
                    )
                  }
                </EditableReviewField>
              );
            })}
          </fieldset>
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#e0e3e6] pt-4">
            {(item.status === 'NEEDS_REVIEW' || item.status === 'COMPLETED') && (
              <Button type="button" variant="outline" disabled={busy} onClick={onRetry}>
                {busy ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                Trích xuất lại
              </Button>
            )}
            <Button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : hasEditableFields ? (
                <Check aria-hidden="true" />
              ) : (
                <LockKeyhole aria-hidden="true" />
              )}
              {hasEditableFields ? 'Xác nhận thành tích' : 'Xác nhận dữ liệu'}
            </Button>
          </div>
        </>
      ) : null}
    </article>
  );
}

function EditableReviewField({
  busy,
  children,
  className,
  controlId,
  editing,
  error,
  fieldKey,
  label,
  lowConfidence = false,
  onEdit,
  required = false,
}: {
  busy: boolean;
  children: (controlId: string, disabled: boolean) => ReactNode;
  className?: string;
  controlId: string;
  editing: boolean;
  error?: string;
  fieldKey: string;
  label: string;
  lowConfidence?: boolean;
  onEdit: (fieldKey: string) => void;
  required?: boolean;
}) {
  return (
    <FormField
      htmlFor={controlId}
      label={label}
      required={required}
      error={error}
      className={`${className ?? ''} ${lowConfidence ? 'rounded-lg bg-[#fff3e0] p-2' : ''}`}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{children(controlId, busy || !editing)}</div>
        {!editing && (
          <button
            type="button"
            aria-label={`Chỉnh sửa ${label.toLowerCase()}`}
            onClick={() => onEdit(fieldKey)}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#c4c6d2] text-[#395ca5] hover:bg-[#f2f4f7] focus-visible:ring-3 focus-visible:ring-[#395ca5]/25"
          >
            <Pencil aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </FormField>
  );
}

function JobStatus({ item }: { item: AiAchievementBatchItem }) {
  if (item.confirmedAchievementId) {
    return (
      <span className="rounded-full bg-[#d7f5e5] px-2.5 py-1 text-xs font-semibold text-[#0b6b3e]">
        Đã xác nhận
      </span>
    );
  }
  const statuses = {
    QUEUED: ['Đang chờ', 'bg-[#eceef1] text-[#434651]'],
    PROCESSING: ['Đang xử lý', 'bg-[#d9e2ff] text-[#1c448c]'],
    RETRY_SCHEDULED: ['Chờ thử lại', 'bg-[#fff3e0] text-[#735a00]'],
    COMPLETED: ['Đã trích xuất', 'bg-[#d7f5e5] text-[#0b6b3e]'],
    NEEDS_REVIEW: ['Cần kiểm tra', 'bg-[#fff3e0] text-[#735a00]'],
    FAILED: ['Thất bại', 'bg-[#ffdad6] text-[#93000a]'],
    CANCELLED: ['Đã hủy', 'bg-[#ffdad6] text-[#93000a]'],
  } as const;
  const [label, className] = statuses[item.status];
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>{label}</span>
  );
}

function BatchSkeleton() {
  return (
    <div className="mt-5 space-y-4" aria-label="Đang tải trạng thái lô">
      <div className="h-24 animate-pulse rounded-xl bg-[#eceef1]" />
      {[0, 1].map((item) => (
        <div key={item} className="h-40 animate-pulse rounded-xl bg-[#f2f4f7]" />
      ))}
    </div>
  );
}
