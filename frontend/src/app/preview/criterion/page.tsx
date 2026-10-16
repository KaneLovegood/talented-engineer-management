'use client';

import { CheckCircle2, Eye, Send, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  createAchievement,
  uploadAchievementEvidence,
} from '@/features/achievements/api/achievements.api';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import { getCriterionDeclarationBlock } from '@/features/achievements/lib/criterion-declaration-limit';
import type { AchievementInput } from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import {
  CRITERION_PREVIEW_STORAGE_KEY,
  type CriterionPreviewDraftData,
} from '@/features/scoring/utils/criterion-preview';
import {
  scoreAchievement,
  type ScoringCriterionLike,
} from '@/features/scoring/utils/criterion-scoring';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

export default function CriterionPreviewPage() {
  const [draft, setDraft] = useState<CriterionPreviewDraftData | null>(() => {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      const raw = localStorage.getItem(CRITERION_PREVIEW_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CriterionPreviewDraftData) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(() => typeof window === 'undefined');
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmittingOfficial, setIsSubmittingOfficial] = useState(false);
  const [officialNote, setOfficialNote] = useState<string | null>(null);
  const [serverFileErrors, setServerFileErrors] = useState<Record<string, string>>({});

  const official = draft?.official ?? null;

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(CRITERION_PREVIEW_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CriterionPreviewDraftData;
        setDraft(parsed);
      } else {
        setDraft(null);
      }
    } catch {
      setDraft(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && isLoading) {
      loadDraft();
    }

    // Listen for cross-tab updates if builder updates the draft
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CRITERION_PREVIEW_STORAGE_KEY) {
        loadDraft();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [isLoading]);

  const handleFieldChange = (key: string, val: unknown) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleResetForm = () => {
    if (official && isSubmitted) {
      return;
    }
    setFormValues({});
    setEvidenceFiles([]);
    setIsSubmitted(false);
    setOfficialNote(null);
    setServerFileErrors({});
    notification.info('Đã đặt lại các trường nhập liệu.');
  };

  const criterionLike = useMemo<ScoringCriterionLike>(() => {
    return {
      id: draft?.id,
      code: draft?.code ?? 'PREVIEW',
      name: draft?.criterionName ?? 'Tiêu chí',
      maxScore: draft?.maxScore ?? 100,
      weight: draft?.weight ?? 1,
      inputSchema: draft?.fields ?? [],
      scoring: draft?.scoring ?? { groups: [] },
    };
  }, [draft]);

  const scoringGroups = draft?.scoring?.groups ?? [];
  const hasScoringRules = scoringGroups.length > 0;

  const simulationResult = useMemo(() => {
    if (!hasScoringRules) {
      return null;
    }
    return scoreAchievement(criterionLike, {
      achievementSnapshot: { attributes: formValues },
    });
  }, [criterionLike, hasScoringRules, formValues]);

  const fieldScores = useMemo<Record<string, number | undefined>>(() => {
    const scores: Record<string, number> = {};
    if (!simulationResult?.details) {
      return scores;
    }
    for (const dt of simulationResult.details) {
      const fieldKey = dt.fieldKey as string | undefined;
      const score = dt.score as number | undefined;
      if (fieldKey && typeof score === 'number') {
        scores[fieldKey] = score;
      }
    }
    return scores;
  }, [simulationResult]);

  /** Tệp từ các câu hỏi loại file (nằm trong formValues, không phải khối upload chung). */
  const collectQuestionFiles = (): File[] => {
    const files: File[] = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const value = formValues[field.key];
      if (Array.isArray(value)) {
        files.push(...value.filter((v): v is File => v instanceof File));
      } else if (value instanceof File) {
        files.push(value);
      }
    }
    return files;
  };

  // Bỏ đánh dấu đỏ các tệp đã bị xóa khỏi form sau lần nộp lỗi.
  useEffect(() => {
    const present = new Set([...collectQuestionFiles(), ...evidenceFiles].map((f) => f.name));
    setServerFileErrors((prev) => {
      const kept = Object.keys(prev).filter((name) => present.has(name));
      if (kept.length === Object.keys(prev).length) {
        return prev;
      }
      return Object.fromEntries(kept.map((name) => [name, prev[name]]));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formValues, evidenceFiles]);

  const validateBeforeSubmit = (): string | null => {
    // Check required fields
    if (draft?.fields) {
      const missingRequired = draft.fields.filter((f) => {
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
        return `Vui lòng điền đầy đủ các trường bắt buộc: ${missingRequired.map((f) => f.label).join(', ')}`;
      }
    }

    // Tệp minh chứng nằm ở 2 nơi: khối upload chung (evidenceFiles) và các câu
    // hỏi loại file (formValues[field.key]). Cả 2 đều được tính.
    const questionFiles = collectQuestionFiles();
    const totalEvidence = evidenceFiles.length + questionFiles.length;
    const expectsEvidence = draft?.hasEvidence ?? draft?.allowMultipleEvidence !== undefined;
    if (expectsEvidence && draft?.isMandatory && totalEvidence === 0) {
      return 'Tiêu chí này bắt buộc phải có ít nhất 1 tệp minh chứng đính kèm.';
    }

    // Kiểm tra từng tệp theo đúng cấu hình GV (số lượng / dung lượng / định dạng).
    const fileIssues: string[] = [];
    for (const field of draft?.fields ?? []) {
      if (field.type !== 'file') {
        continue;
      }
      const value = formValues[field.key];
      const files: File[] = Array.isArray(value)
        ? value.filter((v): v is File => v instanceof File)
        : value instanceof File
          ? [value]
          : [];
      const maxFiles = field.validation?.maxFiles;
      if (maxFiles !== undefined && maxFiles !== null && files.length > maxFiles) {
        fileIssues.push(`"${field.label}" chỉ cho phép tối đa ${maxFiles} tệp.`);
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
      // Khối upload chung chỉ chấp nhận PDF/PNG/JPEG (khớp accept của input
      // và kiểm tra mime phía backend), nên chặn sớm ở client với tên tệp.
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

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const blockMessage = validateBeforeSubmit();
    if (blockMessage) {
      notification.error(blockMessage);
      return;
    }

    setIsSubmitted(true);
    notification.success('Gửi thử nghiệm thành công! (Dữ liệu không lưu vào cơ sở dữ liệu thật)');
  };

  const handleOfficialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!official || isSubmittingOfficial) {
      return;
    }

    const blockMessage = validateBeforeSubmit();
    if (blockMessage) {
      notification.error(blockMessage);
      return;
    }
    if (!official.achievementTypeId) {
      notification.error(
        'Tiêu chí chưa gắn loại thành tích, không thể nộp. Vui lòng liên hệ Khoa.',
      );
      return;
    }

    setIsSubmittingOfficial(true);
    try {
      // Mỗi tiêu chí chỉ 1 thành tích: chặn nộp thêm khi đã có minh chứng
      // (trừ tiêu chí được yêu cầu bổ sung => nộp mới để thay minh chứng cũ).
      const declarationBlock = await getCriterionDeclarationBlock(
        official.cycleId,
        official.criterionCode,
      );
      if (declarationBlock) {
        notification.error(declarationBlock);
        return;
      }

      // Dựng input đúng quy ước của AchievementForm: tiêu đề theo tiêu chí,
      // đơn vị mặc định IUH, ngày lấy từ trường date (nếu có) hoặc hôm nay.
      // Giá trị File trong attributes bị loại (minh chứng đi đường upload riêng).
      const attrs: Record<string, unknown> = {};
      for (const field of draft?.fields ?? []) {
        const value = formValues[field.key];
        if (value === undefined || value === null || value === '') {
          continue;
        }
        if (
          value instanceof File ||
          (Array.isArray(value) && value.some((v) => v instanceof File))
        ) {
          continue;
        }
        attrs[field.key] = value;
      }
      const dateField = (draft?.fields ?? []).find((f) => f.type === 'date');
      const rawDate = dateField && attrs[dateField.key] ? String(attrs[dateField.key]).trim() : '';
      const issuedDate =
        (rawDate && !Number.isNaN(Date.parse(rawDate)) ? rawDate.slice(0, 10) : '') ||
        new Date().toISOString().slice(0, 10);
      const input: AchievementInput = {
        achievementTypeId: official.achievementTypeId,
        issuedDate,
        issuer: 'Trường Đại học Công nghiệp TP.HCM',
        title: draft?.criterionName || 'Minh chứng tiêu chí',
        attributes: attrs,
      };

      // Tạo thành tích ở trạng thái nháp (chưa gửi duyệt), rồi đính kèm TOÀN BỘ
      // tệp (cả câu hỏi file lẫn khối upload chung). Hồ sơ tổng gửi ở Bước 4.
      const created = await createAchievement(input);
      const allFiles = [...collectQuestionFiles(), ...evidenceFiles];
      if (allFiles.length > 0) {
        const results = await Promise.allSettled(
          allFiles.map((file) => uploadAchievementEvidence(created.id, file)),
        );
        const failures = results.filter((r) => r.status === 'rejected');
        const succeeded = results.length - failures.length;
        // Ghi lại lỗi từng tệp để viền đỏ đúng dòng tệp trong form.
        const uploadErrors: Record<string, string> = {};
        results.forEach((r, idx) => {
          if (r.status === 'rejected') {
            uploadErrors[allFiles[idx]!.name] = getApiErrorMessage(r.reason, {
              fallback: `Tệp "${allFiles[idx]!.name}" không hợp lệ và chưa được tải lên.`,
            });
          }
        });
        setServerFileErrors(uploadErrors);
        if (succeeded === 0) {
          // Ném lỗi gốc của backend (kèm tên tệp, ví dụ 415) thay vì lỗi
          // chung chung, để toast hiển thị đúng ngữ cảnh tệp nào vì sao rớt.
          const firstRejected = results.find(
            (r): r is PromiseRejectedResult => r.status === 'rejected',
          );
          throw firstRejected ? firstRejected.reason : new Error('UPLOAD_FAILED');
        }
        if (succeeded < allFiles.length) {
          const failedNames = results
            .map((r, idx) => (r.status === 'rejected' ? `"${allFiles[idx]!.name}"` : null))
            .filter((n): n is string => n !== null);
          notification.warning(
            `Đã tải lên ${succeeded}/${allFiles.length} tệp minh chứng.${failedNames.length ? ` Các tệp lỗi: ${failedNames.join(', ')}.` : ''} Các tệp lỗi có thể bổ sung sau trong Kho thành tích.`,
          );
        }
      }

      // Tự check vào đúng tiêu chí của nháp + đánh dấu cho trang hồ sơ gộp vào.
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
          notification.success('Đã gửi minh chứng thành công!');
        } else {
          setOfficialNote(
            `Minh chứng đã lưu nhưng điểm (${floorCheck.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}). Hãy quay lại hồ sơ để kiểm tra.`,
          );
          notification.warning(`Đã lưu minh chứng nhưng dưới điểm sàn (${floorCheck.floor}).`);
        }
      }
      setIsSubmitted(true);
    } catch (error) {
      notifyApiError(error, { fallback: 'Không thể gửi minh chứng. Vui lòng thử lại.' });
    } finally {
      setIsSubmittingOfficial(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <div className="border-accent size-5 animate-spin rounded-full border-2 border-t-transparent" />
          <span>Đang tải dữ liệu xem trước...</span>
        </div>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="border-line w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-lg">
          <div className="bg-accent/10 text-accent mx-auto flex size-12 items-center justify-center rounded-full">
            <Eye className="size-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            Không tìm thấy dữ liệu xem trước
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Phiên xem trước chưa có dữ liệu hoặc đã bị xóa. Vui lòng quay lại màn hình tạo tiêu chí
            và bấm nút <strong>Xem thử</strong>.
          </p>
          <button
            type="button"
            onClick={() => window.close()}
            className="bg-accent hover:bg-accent-strong mt-6 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-98"
          >
            <X className="size-4" />
            <span>Đóng tab này</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="selection:bg-accent/20 min-h-screen bg-slate-100/90 pb-20 font-sans text-slate-900">
      {/* Main Form Canvas */}
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:pt-8">
        {isSubmitted ? (
          /* Submission Confirmation Card */
          <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
            {official ? (
              <div className="text-center">
                <div className="bg-ok-soft text-ok mx-auto grid size-12 place-items-center rounded-full">
                  <CheckCircle2 className="size-6" />
                </div>
                <h1 className="mt-4 text-xl font-bold text-slate-900">
                  Đã gửi minh chứng thành công!
                </h1>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600">
                  Tiêu chí &ldquo;{draft.criterionName}&rdquo; đã được đánh dấu đã khai báo, dữ liệu
                  vừa nhập đã được lưu lại. Hồ sơ tổng sẽ được gửi đi khi bạn nhấn nộp ở Bước 4.
                </p>
                {officialNote && (
                  <p className="mx-auto mt-2 max-w-md rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                    {officialNote}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => window.close()}
                  className="bg-accent hover:bg-accent-strong mt-6 inline-flex items-center gap-1.5 rounded-lg px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-98"
                >
                  <X className="size-4" />
                  <span>Đóng tab và quay lại hồ sơ</span>
                </button>
              </div>
            ) : (
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {draft.criterionName || 'Tiêu chí đánh giá'}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Câu trả lời của bạn đã được gửi đi. Cảm ơn bạn đã phản hồi!
                </p>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={official ? handleOfficialSubmit : handleSimulateSubmit}
            className="space-y-4"
          >
            {/* Top Form Header Card */}
            <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {draft.criterionName || 'Tiêu chí chưa đặt tên'}
                </h1>
                <div className="flex flex-wrap items-center gap-1.5">
                  {draft.isMandatory && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 uppercase">
                      Bắt buộc
                    </span>
                  )}
                  {draft.weight !== undefined && draft.weight > 0 && (
                    <SimpleTooltip
                      content={
                        <span>
                          Hệ số nhân <strong>x{draft.weight}</strong>: Điểm đạt được của tiêu chí
                          này sẽ được nhân với hệ số {draft.weight} khi tính điểm xét tuyển tổng
                          kết.
                        </span>
                      }
                    >
                      <span className="cursor-help rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-200/80">
                        Trọng số: {draft.weight}
                      </span>
                    </SimpleTooltip>
                  )}
                </div>
              </div>

              {draft.criterionDescription && (
                <p className="mt-3 text-xs leading-relaxed whitespace-pre-line text-slate-600 sm:text-sm">
                  {draft.criterionDescription}
                </p>
              )}

              <div className="border-line mt-4 border-t pt-3 text-[11px] text-rose-600">
                * Biểu thị câu hỏi bắt buộc
              </div>
            </div>

            {/* Questions Canvas */}
            <CriterionFormRenderer
              fields={draft.fields}
              layout={draft.layout}
              mode="preview"
              showHeader={false}
              values={formValues}
              onChange={handleFieldChange}
              allowMultipleEvidence={draft.allowMultipleEvidence}
              showEvidenceUpload={draft.hasEvidence ?? draft.allowMultipleEvidence !== undefined}
              evidenceFiles={evidenceFiles}
              onEvidenceFilesChange={setEvidenceFiles}
              fieldScores={fieldScores}
              scoringConfig={draft.scoring}
              serverFileErrors={serverFileErrors}
            />

            {/* Submit & Reset Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <button
                type="submit"
                disabled={isSubmittingOfficial}
                className="bg-accent hover:bg-accent-strong flex items-center justify-center gap-1.5 rounded-lg px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-98 disabled:opacity-60"
              >
                {isSubmittingOfficial ? (
                  <>
                    <span className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span>Đang gửi...</span>
                  </>
                ) : (
                  <>
                    <Send className="size-3.5" />
                    <span>Gửi minh chứng</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-medium text-slate-500 transition hover:text-slate-800"
              >
                Xóa hết câu trả lời
              </button>
            </div>
          </form>
        )}

        {/* Footer info */}
        <footer className="mt-12 text-center text-[11px] text-slate-400">
          <p>Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM</p>
        </footer>
      </main>
    </div>
  );
}
