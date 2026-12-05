'use client';

import { ArrowLeft, CheckCircle2, RotateCcw, Send, X } from 'lucide-react';
import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';
import { CriterionFormHeader } from '@/features/scoring/components/scoring-criteria/criterion/criterion-form-header';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import {
  type CriterionPreviewDraftData,
  subscribeCriterionPreviewModal,
} from '@/features/scoring/utils/criterion-preview';
import {
  scoreAchievement,
  type ScoringCriterionLike,
} from '@/features/scoring/utils/criterion-scoring';
import { notification } from '@/lib/notification';

function validatePreviewDraft(
  draft: CriterionPreviewDraftData,
  formValues: Record<string, unknown>,
  evidenceFiles: File[],
): string | null {
  const missingRequired = (draft.fields ?? []).filter((field) => {
    if (!field.required) {
      return false;
    }
    const val = formValues[field.key];
    if (field.type === 'file') {
      return !val || (Array.isArray(val) && val.length === 0);
    }
    return val === undefined || val === null || val === '';
  });

  if (missingRequired.length > 0) {
    return `Vui lòng điền đầy đủ các trường bắt buộc: ${missingRequired.map((f) => f.label || f.key).join(', ')}`;
  }

  let questionFileCount = 0;
  const fileIssues: string[] = [];

  for (const field of draft.fields ?? []) {
    if (field.type !== 'file') {
      continue;
    }
    const val = formValues[field.key];
    const files: File[] = Array.isArray(val)
      ? val.filter((v): v is File => v instanceof File)
      : val instanceof File
        ? [val]
        : [];
    questionFileCount += files.length;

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

  const totalEvidence = evidenceFiles.length + questionFileCount;
  const expectsEvidence = draft.hasEvidence ?? draft.allowMultipleEvidence !== undefined;
  if (expectsEvidence && draft.isMandatory && totalEvidence === 0) {
    return 'Tiêu chí này bắt buộc phải có ít nhất 1 tệp minh chứng đính kèm.';
  }

  for (const file of evidenceFiles) {
    const issue = validateEvidenceFile(file, {
      allowedFileTypes: ['pdf', 'image'],
      maxSizeMb: 10,
    });
    if (issue) {
      fileIssues.push(issue);
    }
  }

  return fileIssues.length > 0 ? fileIssues.join(' ') : null;
}

interface CriterionPreviewModalContentProps {
  draft: CriterionPreviewDraftData;
  onClose: () => void;
}

export function CriterionPreviewModalContent({
  draft,
  onClose,
}: CriterionPreviewModalContentProps) {
  const titleId = useId();
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    backButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isCompanionFullViewOverlayOpen()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  const criterionLike = useMemo<ScoringCriterionLike>(
    () => ({
      id: draft.id,
      code: draft.code ?? 'PREVIEW',
      name: draft.criterionName ?? 'Tiêu chí',
      maxScore: draft.maxScore ?? 100,
      weight: draft.weight ?? 1,
      inputSchema: draft.fields ?? [],
      scoring: draft.scoring ?? { groups: [] },
    }),
    [draft],
  );

  const hasScoringRules = (draft.scoring?.groups?.length ?? 0) > 0;

  const simulationResult = useMemo(() => {
    if (!hasScoringRules) {
      return null;
    }
    return scoreAchievement(criterionLike, {
      achievementSnapshot: { attributes: formValues },
    });
  }, [criterionLike, formValues, hasScoringRules]);

  const fieldScores = useMemo<Record<string, number | undefined>>(() => {
    const scores: Record<string, number> = {};
    if (!simulationResult?.details) {
      return scores;
    }
    for (const detail of simulationResult.details) {
      const fieldKey = detail.fieldKey as string | undefined;
      const score = detail.score as number | undefined;
      if (fieldKey && typeof score === 'number') {
        scores[fieldKey] = score;
      }
    }
    return scores;
  }, [simulationResult]);

  const handleFieldChange = (key: string, value: unknown) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetForm = () => {
    setFormValues({});
    setEvidenceFiles([]);
    setIsSubmitted(false);
    notification.info('Đã đặt lại các trường nhập liệu.');
  };

  const handleSimulateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const blockMessage = validatePreviewDraft(draft, formValues, evidenceFiles);
    if (blockMessage) {
      notification.error(blockMessage);
      return;
    }
    setIsSubmitted(true);
    notification.success('Gửi thử nghiệm thành công! (Dữ liệu không lưu vào cơ sở dữ liệu thật)');
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-companion-full-view=""
      className="bg-surface-2 dark:bg-bg animate-in fade-in fixed inset-0 z-[130] flex flex-col duration-150"
    >
      {/* Top app bar for mobile/standalone in-app preview */}
      <header className="border-line/70 bg-drive-surface/95 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur-sm sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            ref={backButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Quay lại"
            className="text-fg hover:bg-surface-2 focus-visible:ring-drive-blue/40 inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2"
          >
            <ArrowLeft className="size-4.5" aria-hidden="true" />
            <span>Quay lại</span>
          </button>
          <span className="bg-line/70 h-4 w-px shrink-0" aria-hidden="true" />
          <h2 id={titleId} className="text-fg-muted truncate pl-1 text-xs font-semibold sm:text-sm">
            Xem thử biểu mẫu
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="bg-drive-blue-container text-drive-blue-on-container hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex">
            Mô phỏng
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem thử biểu mẫu"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <X className="size-4.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Scrollable Preview Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-12 sm:px-6 sm:pt-6">
        <div className="mx-auto w-full max-w-3xl">
          {isSubmitted ? (
            <div className="border-line bg-drive-surface rounded-2xl border p-6 text-center shadow-2xs sm:p-8">
              <div className="bg-ok-soft text-ok mx-auto grid size-12 place-items-center rounded-full">
                <CheckCircle2 className="size-6" aria-hidden="true" />
              </div>
              <h3 className="text-fg mt-4 text-lg font-bold">
                {draft.criterionName || 'Tiêu chí đánh giá'}
              </h3>
              <p className="text-fg-muted mx-auto mt-1.5 max-w-md text-xs leading-relaxed sm:text-sm">
                Gửi thử nghiệm thành công. Đây là chế độ xem thử nên dữ liệu không lưu vào hệ thống.
              </p>
              <div className="mt-6 flex flex-col-reverse items-stretch justify-center gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  onClick={handleResetForm}
                  className="h-10 sm:h-9"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Thử nhập lại</span>
                </Button>
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  onClick={onClose}
                  className="h-10 sm:h-9"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  <span>Quay lại</span>
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSimulateSubmit} className="space-y-4">
              <CriterionFormHeader draft={draft} />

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
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-fg-muted hover:text-fg cursor-pointer text-xs font-medium transition-colors"
                >
                  Xóa hết câu trả lời
                </button>

                <Button
                  type="submit"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  className="h-10 px-5 text-sm sm:h-9 sm:text-xs"
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  <span>Gửi thử nghiệm</span>
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Host render modal xem thử biểu mẫu tiêu chí ngay trong app khi người dùng
 * bấm "Xem thử" trên mobile hoặc PWA standalone (không mở tab trình duyệt mới).
 */
export function CriterionPreviewModalHost() {
  const [draft, setDraft] = useState<CriterionPreviewDraftData | null>(null);

  useEffect(() => {
    return subscribeCriterionPreviewModal((nextDraft) => {
      setDraft(nextDraft);
    });
  }, []);

  if (!draft || typeof document === 'undefined') {
    return null;
  }

  return (
    <CriterionPreviewModalContent
      key={draft.timestamp ?? draft.id ?? 'criterion-preview'}
      draft={draft}
      onClose={() => setDraft(null)}
    />
  );
}
