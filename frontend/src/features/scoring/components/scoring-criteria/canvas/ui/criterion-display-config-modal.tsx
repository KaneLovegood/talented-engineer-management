'use client';

import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { MaterialCloseIcon } from '@/components/ui/material-icons';
import { ApplicationFormCriterionList } from '@/features/admission-cycles/components/application-form-criterion-list';
import {
  buildCriterionPreviewItem,
  type CriterionPreviewItem,
} from '@/features/admission-cycles/lib/application-form-criterion-preview';
import type {
  CanvasDocumentBlock,
  CriterionFieldSeparator,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { getBlockLabel } from '@/features/scoring/components/scoring-criteria/canvas/ui/editable-block-label';
import { cn } from '@/lib/utils';

export interface CriterionDisplayConfigModalProps {
  block: CanvasDocumentBlock;
  criterion: AssignableCriterionOption;
  keepPaperWhite?: boolean;
  onApply: (config: { hiddenFieldKeys: string[]; separator: CriterionFieldSeparator }) => void;
  onClose: () => void;
}

const SEPARATOR_OPTIONS: ReadonlyArray<{
  example: string;
  key: CriterionFieldSeparator;
  label: string;
}> = [
  { example: ',', key: 'comma', label: 'Dấu phẩy' },
  { example: '␣', key: 'space', label: 'Khoảng trắng' },
  { example: '-', key: 'dash', label: 'Gạch nối' },
  { example: '/', key: 'slash', label: 'Gạch chéo' },
];

function resolveBlockSectionLabel(block: CanvasDocumentBlock): string {
  switch (block.type) {
    case 'ACHIEVEMENT_ACADEMIC':
      return getBlockLabel(block, 'academicResult', 'Kết quả học tập');
    case 'ACHIEVEMENT_LANGUAGE':
      return getBlockLabel(block, 'languageResult', 'Chứng chỉ ngoại ngữ');
    case 'ACHIEVEMENT_TRAINING':
      return getBlockLabel(block, 'trainingResult', 'Kết quả rèn luyện sinh viên');
    case 'ACHIEVEMENT_RESEARCH':
      return getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu');
    case 'ACHIEVEMENT_CUSTOM':
    default:
      return (
        block.content
          ?.replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '')
          .replace(/<[^>]+>/g, '')
          .trim() || 'Tiêu chí / Thành tích bổ sung'
      );
  }
}

/**
 * Cửa sổ nhỏ xuất hiện khi gán (hoặc nhấp lại) 1 tiêu chí lên tờ đơn A4:
 * cho phép xem trước đúng dữ liệu sẽ hiển thị, bật/tắt nhãn phụ của từng trường
 * và chọn ký tự ngăn cách (ví dụ: `IELTS 6.5` thay vì `Loại chứng chỉ: IELTS, Điểm chứng chỉ: 6.5`).
 */
export function CriterionDisplayConfigModal({
  block,
  criterion,
  keepPaperWhite = false,
  onApply,
  onClose,
}: CriterionDisplayConfigModalProps) {
  const normalizedCode = criterion.code.toUpperCase();
  const displayFields = useMemo(() => {
    const sampled = buildCriterionPreviewItem(criterion);
    const sampledByKey = new Map(sampled.fields.map((field) => [field.key, field.value]));
    return (criterion.inputSchema ?? [])
      .filter((field) => field.type !== 'file')
      .map((field) => ({
        key: field.key,
        label: field.label?.trim() || field.key,
        type: field.type,
        value: sampledByKey.get(field.key) ?? 'Giá trị mẫu',
      }));
  }, [criterion]);

  const [hiddenKeys, setHiddenKeys] = useState<string[]>(
    () => block.hiddenFieldLabels?.[normalizedCode] ?? [],
  );
  const [separator, setSeparator] = useState<CriterionFieldSeparator>(
    () => block.fieldSeparators?.[normalizedCode] ?? 'comma',
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const sectionLabel = resolveBlockSectionLabel(block);
  const allHidden =
    displayFields.length > 0 && displayFields.every((field) => hiddenKeys.includes(field.key));

  const previewItem: CriterionPreviewItem = {
    code: criterion.code,
    fields: displayFields,
    name: criterion.name,
  };

  const toggleFieldLabel = (fieldKey: string) => {
    setHiddenKeys((prev) =>
      prev.includes(fieldKey) ? prev.filter((key) => key !== fieldKey) : [...prev, fieldKey],
    );
  };

  const handleToggleAllLabels = () => {
    if (allHidden) {
      setHiddenKeys([]);
    } else {
      setHiddenKeys(displayFields.map((field) => field.key));
    }
  };

  const handleApply = () => {
    onApply({ hiddenFieldKeys: hiddenKeys, separator });
  };

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[160] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4 dark:bg-black/60 print:hidden"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="criterion-display-config-title"
        className="border-line/80 bg-drive-surface text-fg flex max-h-[88dvh] w-full max-w-[468px] flex-col overflow-hidden rounded-t-[24px] border-t pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl sm:border sm:pb-0"
      >
        {/* Header */}
        <header className="border-line/70 flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="bg-drive-blue-container text-drive-blue-on-container grid size-9 shrink-0 place-items-center rounded-xl">
              <SlidersHorizontal className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="criterion-display-config-title"
                className="text-fg text-[15px] leading-snug font-semibold"
              >
                Hiển thị dữ liệu tiêu chí
              </h2>
              <p className="text-fg-muted mt-0.5 truncate text-xs">{criterion.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng (Esc)"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <MaterialCloseIcon className="size-4.5" />
          </button>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
          {/* 1. Xem trước trực tiếp đúng kiểu tờ giấy A4 */}
          <div>
            <p className="text-fg-muted mb-2 text-xs font-medium">
              Dữ liệu sẽ hiển thị trên tờ đơn như thế này
            </p>
            <div
              className={cn(
                'border-line/80 rounded-xl border bg-white px-4 py-3.5 text-[13.5px] leading-relaxed text-slate-900 shadow-2xs',
                keepPaperWhite && 'kstn-paper-light',
              )}
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
            >
              <ApplicationFormCriterionList
                sectionLabel={sectionLabel}
                items={[previewItem]}
                showItemTitles={false}
                hiddenFieldLabels={{ [normalizedCode]: hiddenKeys }}
                fieldSeparators={{ [normalizedCode]: separator }}
              />
            </div>
          </div>

          {/* 2. Bật / tắt nhãn phụ của từng trường */}
          {displayFields.length > 0 ? (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-fg-subtle text-[11px] font-semibold tracking-[0.05em] uppercase">
                  Nhãn phụ của các trường
                </p>
                <button
                  type="button"
                  onClick={handleToggleAllLabels}
                  className="text-drive-blue cursor-pointer text-xs font-semibold hover:underline"
                >
                  {allHidden ? 'Hiện tất cả nhãn' : 'Ẩn tất cả nhãn'}
                </button>
              </div>

              <div className="bg-surface-2/75 divide-line/55 divide-y rounded-xl">
                {displayFields.map((field) => {
                  const isLabelVisible = !hiddenKeys.includes(field.key);
                  return (
                    <div
                      key={field.key}
                      onClick={() => toggleFieldLabel(field.key)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-fg text-[13px] font-medium">{field.label}</p>
                        <p className="text-fg-muted mt-0.5 truncate text-[11.5px]">
                          {isLabelVisible ? (
                            <>
                              {field.label}:{' '}
                              <span className="text-fg font-semibold">{field.value}</span>
                            </>
                          ) : (
                            <>
                              Chỉ hiện giá trị:{' '}
                              <span className="text-fg font-semibold">{field.value}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isLabelVisible}
                        aria-label={`Hiện nhãn ${field.label}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleFieldLabel(field.key);
                        }}
                        className={cn(
                          'focus-visible:ring-accent/40 relative inline-flex h-5.5 w-9.5 shrink-0 cursor-pointer items-center rounded-full transition-colors outline-none focus-visible:ring-2',
                          isLabelVisible ? 'bg-drive-blue' : 'bg-surface-3',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'inline-block size-4 rounded-full bg-white shadow-xs transition-transform',
                            isLabelVisible ? 'translate-x-4.5' : 'translate-x-1',
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 3. Chọn ký tự ngăn cách khi tiêu chí có từ 2 trường trở lên */}
          {displayFields.length >= 2 ? (
            <div>
              <p className="text-fg-subtle mb-2 text-[11px] font-semibold tracking-[0.05em] uppercase">
                Ngăn cách giữa các giá trị
              </p>
              <div className="bg-surface-2 grid grid-cols-4 gap-1 rounded-xl p-1">
                {SEPARATOR_OPTIONS.map((option) => {
                  const isActive = separator === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSeparator(option.key)}
                      className={cn(
                        'focus-visible:ring-accent/40 flex cursor-pointer flex-col items-center justify-center rounded-lg px-2 py-2 text-center transition-colors outline-none focus-visible:ring-2',
                        isActive
                          ? 'bg-drive-surface text-drive-blue shadow-2xs'
                          : 'text-fg-muted hover:text-fg',
                      )}
                    >
                      <span className="font-mono text-xs font-bold">{option.example}</span>
                      <span className="mt-0.5 text-[11px] font-medium">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <footer className="border-line/70 flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="border-line/80 bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full border px-4 text-xs font-medium transition-colors outline-none focus-visible:ring-2 sm:h-8.5 sm:flex-none"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on focus-visible:ring-accent/40 inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full px-4 text-xs font-semibold shadow-xs transition-colors outline-none focus-visible:ring-2 sm:h-8.5 sm:flex-none"
          >
            Áp dụng
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
