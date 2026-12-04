'use client';

import { FileSpreadsheet, LoaderCircle, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import type { Major } from '@/features/departments/types/departments.types';

interface ImportResultSummary {
  errors: string[];
  importedCount: number;
  totalRows: number;
}

interface MajorStudentImportModalProps {
  defaultMajorCode: string;
  isOpen: boolean;
  isPending: boolean;
  manageableMajors: Major[];
  onClose: () => void;
  onImport: (majorCode: string, file: File) => Promise<ImportResultSummary>;
}

export function MajorStudentImportModal({
  defaultMajorCode,
  isOpen,
  isPending,
  manageableMajors,
  onClose,
  onImport,
}: MajorStudentImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [majorCode, setMajorCode] = useState(defaultMajorCode || manageableMajors[0]?.code || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResultSummary | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isPending, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const targetMajor = majorCode || manageableMajors[0]?.code || '';

  const handleSubmit = async () => {
    if (!selectedFile || !targetMajor) {
      return;
    }
    try {
      const summary = await onImport(targetMajor, selectedFile);
      setResult(summary);
      if (summary.errors.length === 0) {
        onClose();
      }
    } catch {
      // Error toast already handled by mutation
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!isPending) {
          onClose();
        }
      }}
      className="animate-in fade-in fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-xs duration-150 sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="animate-in slide-in-from-bottom sm:zoom-in-95 sm:slide-in-from-bottom-0 w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-6 dark:bg-[#1e1f20] dark:ring-neutral-800"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-neutral-700" />
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-neutral-800">
          <h3 className="text-fg text-base font-bold sm:text-lg">Nhập danh sách sinh viên Excel</h3>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            aria-label="Đóng hộp thoại nhập Excel"
            className="text-fg-muted hover:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-full transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {manageableMajors.length > 1 ? (
            <div>
              <label htmlFor="import-major-select" className="text-fg block text-xs font-semibold">
                Nhập vào ngành <span className="text-rose-600">*</span>
              </label>
              <select
                id="import-major-select"
                value={targetMajor}
                onChange={(e) => setMajorCode(e.target.value)}
                className="border-line/90 text-fg focus:border-accent mt-1 h-10 w-full rounded-xl border bg-white px-3 text-sm outline-none dark:border-neutral-700 dark:bg-neutral-800"
              >
                {manageableMajors.map((major) => (
                  <option key={major.code} value={major.code}>
                    {major.name} ({major.code})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className="bg-drive-card/65 hover:bg-drive-card flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center transition-colors dark:border-neutral-700 dark:bg-neutral-800/50"
          >
            <FileSpreadsheet className="text-accent size-8" aria-hidden="true" />
            <p className="text-fg mt-2 text-sm font-semibold">
              {selectedFile ? selectedFile.name : 'Chọn tệp Excel (.xlsx)'}
            </p>
            <p className="text-fg-muted mt-1 text-xs">
              Cột hỗ trợ: MSSV, Họ tên, Lớp, Ngày sinh, Giới tính, Quê quán, Số điện thoại
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] ?? null);
                setResult(null);
              }}
            />
          </div>

          {result && result.errors.length > 0 ? (
            <div className="max-h-36 overflow-y-auto rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-semibold">
                Đã nhập {result.importedCount}/{result.totalRows} dòng. Chi tiết lỗi:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {result.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-1 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="ghost"
              shape="pill"
              disabled={isPending}
              onClick={onClose}
              className="h-10 px-5 text-sm font-semibold"
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              disabled={isPending || !selectedFile || !targetMajor}
              onClick={() => void handleSubmit()}
              className="h-10 px-5 text-sm font-semibold shadow-xs"
            >
              {isPending ? (
                <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="mr-1.5 size-4" aria-hidden="true" />
              )}
              <span>{isPending ? 'Đang nhập...' : 'Nhập danh sách'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
