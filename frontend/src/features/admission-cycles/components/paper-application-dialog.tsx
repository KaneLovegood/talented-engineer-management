'use client';

import { AlertCircle, FileUp, LoaderCircle, UserPlus, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { IconTile } from '@/components/ui/drive-surface';
import { usePaperApplicationForm } from '@/features/admission-cycles/components/paper-application/hooks/use-paper-application-form';
import { PaperApplicationSections } from '@/features/admission-cycles/components/paper-application/ui/paper-application-sections';

export interface PaperApplicationDialogProps {
  cycleId: string;
  cycleName: string;
  defaultCohortCode?: string;
  defaultFacultyName?: string;
  defaultMajorName?: string;
  initialStudentCode?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function PaperApplicationDialog({
  cycleId,
  cycleName,
  defaultCohortCode,
  defaultFacultyName,
  defaultMajorName,
  initialStudentCode = '',
  isOpen,
  onClose,
}: PaperApplicationDialogProps) {
  const formId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const isBusyRef = useRef(false);

  const vm = usePaperApplicationForm({
    cycleId,
    defaultCohortCode,
    defaultFacultyName,
    defaultMajorName,
    initialStudentCode,
    isOpen,
    onClose,
  });

  useEffect(() => {
    isBusyRef.current = vm.isBusy;
  }, [vm.isBusy]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusyRef.current) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !vm.isBusy) {
          onClose();
        }
      }}
      className="animate-in fade-in fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[1px] duration-150 sm:p-6"
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="border-line/80 bg-drive-surface animate-in zoom-in-95 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.16)] duration-150 outline-none sm:rounded-[28px]"
      >
        {/* Fixed Drive M3 Header */}
        <header className="border-line/70 bg-drive-surface flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-6 sm:py-4.5">
          <div className="flex min-w-0 items-start gap-3">
            <IconTile className="bg-drive-blue-container/70 size-10 rounded-2xl">
              <UserPlus className="size-5" />
            </IconTile>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-fg font-[family-name:var(--font-hanken)] text-lg leading-snug font-bold tracking-[-0.02em] sm:text-xl"
              >
                Tiếp nhận hồ sơ giấy
              </h2>
              <p
                id={descriptionId}
                className="text-fg-muted mt-0.5 truncate text-xs sm:text-[13px]"
                title={cycleName}
              >
                Nhập hộ hồ sơ nộp trực tiếp ·{' '}
                <span className="text-fg font-semibold">{cycleName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={vm.isBusy}
            onClick={onClose}
            aria-label="Đóng hộp thoại tiếp nhận hồ sơ giấy"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-45"
          >
            <X className="size-4.5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Form Body */}
        <form
          id={formId}
          noValidate
          onSubmit={vm.handleSubmit}
          className="bg-drive-surface min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
        >
          {vm.errorMessage ? (
            <DismissibleNotice
              role="alert"
              className="border-danger/30 bg-danger-soft text-danger flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs leading-relaxed sm:text-[13px]"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{vm.errorMessage}</span>
            </DismissibleNotice>
          ) : null}

          <PaperApplicationSections vm={vm} />
        </form>

        {/* Pinned Drive M3 Footer */}
        <footer className="border-line/70 bg-surface-2/45 flex shrink-0 flex-col-reverse gap-2.5 border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-fg-subtle hidden text-xs sm:block">
            <span className="text-danger font-semibold">*</span> Trường thông tin bắt buộc
          </p>

          <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:gap-2.5">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onClose}
              disabled={vm.isBusy}
              className="h-10 w-full px-5 text-sm sm:h-9 sm:w-auto sm:text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={vm.isBusy || !vm.values.studentCode.trim()}
              className="h-10 w-full px-5 text-sm sm:h-9 sm:w-auto sm:text-xs"
            >
              {vm.isSubmitting ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  <span>Đang ghi nhận...</span>
                </>
              ) : (
                <>
                  <FileUp className="size-4" aria-hidden="true" />
                  <span>Tiếp nhận hồ sơ</span>
                </>
              )}
            </Button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
