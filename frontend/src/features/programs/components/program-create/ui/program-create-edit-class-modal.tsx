'use client';

import { Lightbulb, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';

interface ProgramCreateEditClassModalProps {
  editingClassIndex: number | null;
  onClose: () => void;
  onSave: () => void;
  setTempClassCapacity: (value: string) => void;
  setTempClassCode: (value: string) => void;
  suggestedClassCode?: string;
  tempClassCapacity: string;
  tempClassCode: string;
}

/** Modal chỉnh sửa mã và sĩ số lớp học dự kiến khi tạo chương trình. */
export function ProgramCreateEditClassModal({
  editingClassIndex,
  onClose,
  onSave,
  setTempClassCapacity,
  setTempClassCode,
  suggestedClassCode,
  tempClassCapacity,
  tempClassCode,
}: ProgramCreateEditClassModalProps) {
  const isOpen = editingClassIndex !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-edit-class-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3
            id="create-edit-class-dialog-title"
            className="text-base font-bold text-slate-900 dark:text-slate-100"
          >
            Chỉnh sửa thông tin lớp {editingClassIndex + 1}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chỉnh sửa lớp"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <FormField label="MÃ LỚP" required>
              <Input
                value={tempClassCode}
                onChange={(e) =>
                  setTempClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))
                }
                placeholder="Ví dụ: DHKTPM21AKSTN"
                className="font-mono text-xs uppercase sm:text-sm"
                autoFocus
              />
            </FormField>
            {suggestedClassCode && tempClassCode !== suggestedClassCode && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                  <span className="truncate">
                    Gợi ý: <strong className="font-mono font-semibold">{suggestedClassCode}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTempClassCode(suggestedClassCode)}
                  className="bg-surface shrink-0 rounded-full border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                >
                  Áp dụng
                </button>
              </div>
            )}
          </div>

          <div>
            <FormField label="SĨ SỐ TỐI ĐA" required>
              <Input
                type="number"
                min="1"
                step="1"
                value={tempClassCapacity}
                onChange={(e) => setTempClassCapacity(e.target.value)}
                placeholder="20"
                className="text-xs sm:text-sm"
              />
            </FormField>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 rounded-full px-4 text-xs font-semibold sm:text-sm"
          >
            Hủy
          </Button>
          <Button
            variant="drive-primary"
            shape="pill"
            type="button"
            onClick={onSave}
            className="h-9 px-4.5 text-xs font-semibold sm:text-sm"
          >
            Lưu thay đổi
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
