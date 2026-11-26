'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type KstnBenchmarkTone = 'entry' | 'recommended' | 'max';

export interface EnglishBenchmarkRow {
  cefr: string;
  shortLabel: string;
  ielts: string;
  toeic: string;
  toeflIbt: string;
  vstep: string;
  levelDescription?: string;
  isRecommendedKstn?: boolean;
  kstnSuggestedScore?: string;
  kstnBadgeLabel?: string;
  kstnTone?: KstnBenchmarkTone;
}

export const ENGLISH_BENCHMARK_DATA: EnglishBenchmarkRow[] = [
  {
    cefr: 'A1',
    shortLabel: 'Căn bản',
    ielts: '~2.0 – 2.5',
    toeic: '~120 – 220',
    toeflIbt: '~0 – 30',
    vstep: 'Bậc 1',
    levelDescription: 'Căn bản (Breakthrough)',
  },
  {
    cefr: 'A2',
    shortLabel: 'Sơ cấp',
    ielts: '~3.0 – 3.5',
    toeic: '~225 – 545',
    toeflIbt: '~31 – 40',
    vstep: 'Bậc 2',
    levelDescription: 'Sơ cấp (Waystage)',
  },
  {
    cefr: 'B1',
    shortLabel: 'Trung cấp',
    ielts: '~4.0 – 5.0',
    toeic: '~550 – 780',
    toeflIbt: '~41 – 71',
    vstep: 'Bậc 3',
    levelDescription: 'Trung cấp (Threshold)',
  },
  {
    cefr: 'B2',
    shortLabel: 'Trung cao cấp',
    ielts: '~5.5 – 6.5',
    toeic: '~785 – 940',
    toeflIbt: '~72 – 94',
    vstep: 'Bậc 4',
    levelDescription: 'Trung cao cấp (Vantage) - Đầu vào KSTN tối thiểu',
    isRecommendedKstn: true,
    kstnSuggestedScore: '1.0 điểm',
    kstnBadgeLabel: 'Đầu vào tối thiểu',
    kstnTone: 'entry',
  },
  {
    cefr: 'C1',
    shortLabel: 'Cao cấp',
    ielts: '~7.0 – 8.0',
    toeic: '~945 – 990',
    toeflIbt: '~95 – 120',
    vstep: 'Bậc 5',
    levelDescription: 'Cao cấp (Effective Operational)',
    isRecommendedKstn: true,
    kstnSuggestedScore: '1.5 điểm',
    kstnBadgeLabel: 'Khuyến nghị',
    kstnTone: 'recommended',
  },
  {
    cefr: 'C2',
    shortLabel: 'Thành thạo',
    ielts: '~8.5 – 9.0',
    toeic: '—',
    toeflIbt: '—',
    vstep: 'Bậc 6',
    levelDescription: 'Thành thạo (Mastery)',
    isRecommendedKstn: true,
    kstnSuggestedScore: '2.0 điểm',
    kstnBadgeLabel: 'Tối đa',
    kstnTone: 'max',
  },
];

type BenchmarkFilterMode = 'all' | 'kstn';

const TABLE_COLUMNS: ReadonlyArray<{
  align?: 'right';
  label: string;
  sublabel: string;
}> = [
  { label: 'CEFR', sublabel: 'Khung năng lực' },
  { align: 'right', label: 'IELTS', sublabel: 'Xấp xỉ' },
  { align: 'right', label: 'TOEIC L&R', sublabel: 'Xấp xỉ' },
  { align: 'right', label: 'TOEFL iBT', sublabel: 'Xấp xỉ' },
  { align: 'right', label: 'VSTEP', sublabel: 'Việt Nam' },
];

const FILTER_OPTIONS: ReadonlyArray<{ mode: BenchmarkFilterMode; label: string }> = [
  { label: 'Tất cả (6)', mode: 'all' },
  { label: 'B2 – C2', mode: 'kstn' },
];

function formatRangeDisplay(raw: string): string {
  return raw.startsWith('~') ? raw.slice(1) : raw;
}

export interface EnglishBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function EnglishBenchmarkDialogContent({ onClose }: { onClose: () => void }) {
  const [filterMode, setFilterMode] = useState<BenchmarkFilterMode>('all');
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  const visibleRows =
    filterMode === 'kstn'
      ? ENGLISH_BENCHMARK_DATA.filter((row) => row.isRecommendedKstn)
      : ENGLISH_BENCHMARK_DATA;

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="animate-in fade-in fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[1px] duration-150 sm:p-6"
    >
      <section
        role="dialog"
        aria-labelledby="english-benchmark-modal-title"
        aria-describedby="english-benchmark-modal-description"
        aria-modal="true"
        className="border-line/80 bg-drive-surface animate-in zoom-in-95 flex max-h-[90dvh] w-full max-w-[740px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.16)] duration-150 sm:rounded-[26px]"
      >
        {/* Minimal Editorial Header */}
        <header className="border-line/70 bg-drive-surface flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2
              id="english-benchmark-modal-title"
              className="text-fg font-[family-name:var(--font-hanken)] text-lg leading-snug font-bold tracking-[-0.02em] sm:text-xl"
            >
              Quy chuẩn mức điểm tiếng Anh
            </h2>
            <p
              id="english-benchmark-modal-description"
              className="text-fg-muted mt-0.5 text-xs leading-relaxed sm:text-[13px]"
            >
              Bảng đối chiếu tương đương các chứng chỉ tiếng Anh theo khung CEFR.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="group"
              aria-label="Lọc bậc hiển thị"
              className="border-line/75 bg-surface-2 inline-flex items-center rounded-full border p-0.5"
            >
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.mode}
                  type="button"
                  aria-pressed={filterMode === option.mode}
                  onClick={() => setFilterMode(option.mode)}
                  className={cn(
                    'focus-visible:ring-drive-blue/40 cursor-pointer rounded-full px-3 py-1 text-xs transition-all outline-none focus-visible:ring-2',
                    filterMode === option.mode
                      ? 'bg-drive-surface text-fg font-semibold shadow-2xs'
                      : 'text-fg-muted hover:text-fg font-medium',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng quy chuẩn"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <X className="size-4.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Editorial Reference Body */}
        <div className="bg-drive-surface min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6 sm:py-4">
          {/* Desktop & Tablet Editorial Matrix */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-[13.5px] tabular-nums">
              <thead>
                <tr className="border-line/80 border-b">
                  {TABLE_COLUMNS.map((col) => (
                    <th
                      key={col.label}
                      scope="col"
                      className={cn(
                        'px-2.5 pt-2 pb-2.5 font-semibold',
                        col.align === 'right' && 'text-right',
                      )}
                    >
                      <span className="text-fg-muted block text-[11px] tracking-[0.05em] uppercase">
                        {col.label}
                      </span>
                      <span className="text-fg-subtle mt-0.5 block text-[10.5px] font-normal">
                        {col.sublabel}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => {
                  const isKstn = Boolean(row.isRecommendedKstn);
                  const isThresholdBoundary = filterMode === 'all' && row.cefr === 'B2';
                  const isLast = index === visibleRows.length - 1;
                  const numericValues = [
                    formatRangeDisplay(row.ielts),
                    formatRangeDisplay(row.toeic),
                    formatRangeDisplay(row.toeflIbt),
                  ];

                  return (
                    <tr
                      key={row.cefr}
                      className={cn(
                        'hover:bg-surface-2/55 transition-colors',
                        !isLast && 'border-line/45 border-b',
                        isThresholdBoundary && 'border-drive-blue/35 border-t-[1.5px]',
                      )}
                    >
                      <td className="px-2.5 py-3">
                        <span
                          className={cn(
                            'mr-2.5 inline-block w-6 font-[family-name:var(--font-hanken)] text-[15px]',
                            isKstn ? 'text-drive-blue font-bold' : 'text-fg-muted font-semibold',
                          )}
                        >
                          {row.cefr}
                        </span>
                        <span
                          title={row.levelDescription}
                          className={isKstn ? 'text-fg font-semibold' : 'text-fg-muted'}
                        >
                          {row.shortLabel}
                        </span>
                      </td>
                      {numericValues.map((value, cellIndex) => (
                        <td
                          key={cellIndex}
                          className={cn(
                            'px-2.5 py-3 text-right whitespace-nowrap',
                            value === '—'
                              ? 'text-fg-subtle'
                              : isKstn
                                ? 'text-fg font-semibold'
                                : 'text-fg-muted',
                          )}
                        >
                          {value}
                        </td>
                      ))}
                      <td
                        className={cn(
                          'px-2.5 py-3 text-right whitespace-nowrap',
                          isKstn ? 'text-fg font-semibold' : 'text-fg-muted',
                        )}
                      >
                        {row.vstep}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Small-Tablet Compact List (< md, zero horizontal overflow) */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:hidden">
            {visibleRows.map((row) => {
              const isKstn = Boolean(row.isRecommendedKstn);
              const metrics = [
                { label: 'IELTS', value: formatRangeDisplay(row.ielts) },
                { label: 'TOEIC L&R', value: formatRangeDisplay(row.toeic) },
                { label: 'TOEFL iBT', value: formatRangeDisplay(row.toeflIbt) },
                { bold: true, label: 'VSTEP', value: row.vstep },
              ];

              return (
                <article
                  key={row.cefr}
                  className={cn(
                    'rounded-2xl border p-3.5',
                    isKstn
                      ? 'border-drive-blue/30 bg-drive-surface'
                      : 'border-line/65 bg-surface-2/40',
                  )}
                >
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        'font-[family-name:var(--font-hanken)] text-[15px]',
                        isKstn ? 'text-drive-blue font-bold' : 'text-fg-muted font-semibold',
                      )}
                    >
                      {row.cefr}
                    </span>
                    <span
                      className={cn(
                        'text-xs',
                        isKstn ? 'text-fg font-semibold' : 'text-fg-muted font-medium',
                      )}
                    >
                      {row.shortLabel}
                    </span>
                  </div>

                  <dl className="border-line/50 mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2.5 tabular-nums">
                    {metrics.map((metric) => (
                      <div key={metric.label}>
                        <dt className="text-fg-subtle text-[10px] font-semibold tracking-wider uppercase">
                          {metric.label}
                        </dt>
                        <dd
                          className={cn(
                            'mt-0.5 text-xs',
                            metric.value === '—'
                              ? 'text-fg-subtle'
                              : metric.bold
                                ? 'text-fg font-semibold'
                                : 'text-fg font-medium',
                          )}
                        >
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              );
            })}
          </div>
        </div>

        {/* Unified Slim Footer */}
        <footer className="border-line/70 bg-surface-2/45 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-3 sm:px-6">
          <p className="text-fg-muted text-xs leading-relaxed">
            <span className="text-fg font-medium">«—»</span> Không có thang quy đổi tương đương trực
            tiếp · Chuẩn CEFR &amp; Quy định tuyển sinh IUH
          </p>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={onClose}
            className="px-5"
          >
            Đóng
          </Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export function EnglishBenchmarkModal({ isOpen, onClose }: EnglishBenchmarkModalProps) {
  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return <EnglishBenchmarkDialogContent onClose={onClose} />;
}
