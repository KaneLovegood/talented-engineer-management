'use client';

import { HelpCircle, Languages, Sparkles, X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

export interface EnglishBenchmarkRow {
  cefr: string;
  ielts: string;
  toeic: string;
  toeflIbt: string;
  vstep: string;
  levelDescription?: string;
  isRecommendedKstn?: boolean;
}

export const ENGLISH_BENCHMARK_DATA: EnglishBenchmarkRow[] = [
  {
    cefr: 'A1',
    ielts: '~2.0 – 2.5',
    toeic: '~120 – 220',
    toeflIbt: '~0 – 30',
    vstep: 'Bậc 1',
    levelDescription: 'Căn bản (Breakthrough)',
  },
  {
    cefr: 'A2',
    ielts: '~3.0 – 3.5',
    toeic: '~225 – 545',
    toeflIbt: '~31 – 40',
    vstep: 'Bậc 2',
    levelDescription: 'Sơ cấp (Waystage)',
  },
  {
    cefr: 'B1',
    ielts: '~4.0 – 5.0',
    toeic: '~550 – 780',
    toeflIbt: '~41 – 71',
    vstep: 'Bậc 3',
    levelDescription: 'Trung cấp (Threshold)',
  },
  {
    cefr: 'B2',
    ielts: '~5.5 – 6.5',
    toeic: '~785 – 940',
    toeflIbt: '~72 – 94',
    vstep: 'Bậc 4',
    levelDescription: 'Trung cao cấp (Vantage) - Đầu vào KSTN tối thiểu',
    isRecommendedKstn: true,
  },
  {
    cefr: 'C1',
    ielts: '~7.0 – 8.0',
    toeic: '~945 – 990',
    toeflIbt: '~95 – 120',
    vstep: 'Bậc 5',
    levelDescription: 'Cao cấp (Effective Operational)',
    isRecommendedKstn: true,
  },
  {
    cefr: 'C2',
    ielts: '~8.5 – 9.0',
    toeic: '—',
    toeflIbt: '—',
    vstep: 'Bậc 6',
    levelDescription: 'Thành thạo (Mastery)',
    isRecommendedKstn: true,
  },
];

export interface EnglishBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EnglishBenchmarkModal({ isOpen, onClose }: EnglishBenchmarkModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/40 p-3 backdrop-blur-[2px] sm:p-5"
    >
      <section
        role="dialog"
        aria-labelledby="english-benchmark-modal-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_12px_48px_rgba(0,0,0,0.14)] transition-all sm:max-h-[calc(100dvh-2.5rem)]"
      >
        {/* Google Style Header */}
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-white p-5 sm:p-6 sm:pb-5">
          <div className="flex items-start gap-4">
            <span
              className="grid size-12 shrink-0 place-items-center rounded-full bg-[#e8f0fe] text-[#1a73e8]"
              aria-hidden="true"
            >
              <Languages className="size-6 text-[#1a73e8]" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="english-benchmark-modal-title"
                  className="font-[family-name:var(--font-hanken)] text-lg font-medium text-slate-800 sm:text-xl"
                >
                  Bảng quy chuẩn mức điểm tiếng Anh
                </h2>
                <span className="inline-flex items-center rounded-full bg-[#e8f0fe] px-3 py-0.5 text-xs font-medium text-[#1a73e8]">
                  Khung CEFR
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Tham chiếu quy đổi tương đương giữa các chứng chỉ tiếng Anh phục vụ cấu hình tiêu
                chí xét tuyển.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng quy chuẩn"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
          >
            <X className="size-5" />
          </button>
        </header>

        {/* Content Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Google Sheets / MD3 Data Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs sm:text-sm">
              <thead className="table-header-brand border-b border-slate-200 bg-[#f8fafd] text-[11px] font-semibold tracking-wider text-slate-600 uppercase">
                <tr>
                  <th scope="col" className="w-24 px-4 py-3 text-center">
                    CEFR
                  </th>
                  <th scope="col" className="px-4 py-3">
                    IELTS
                  </th>
                  <th scope="col" className="px-4 py-3">
                    TOEIC (L&R)
                  </th>
                  <th scope="col" className="px-4 py-3">
                    TOEFL iBT
                  </th>
                  <th scope="col" className="px-4 py-3">
                    VSTEP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {ENGLISH_BENCHMARK_DATA.map((row) => {
                  const isHighlighted = row.isRecommendedKstn;
                  return (
                    <tr
                      key={row.cefr}
                      className={`transition-colors ${
                        isHighlighted ? 'bg-[#f4f8fe] hover:bg-[#eaf1fd]' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center rounded-full px-3 py-0.5 font-mono text-xs font-semibold ${
                            isHighlighted
                              ? 'bg-[#1a73e8] text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.cefr}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium">{row.ielts}</td>
                      <td className="px-4 py-3.5 font-medium">{row.toeic}</td>
                      <td className="px-4 py-3.5 font-medium">{row.toeflIbt}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{row.vstep}</span>
                          {row.cefr === 'B2' && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-[#1a73e8]">
                              Đầu vào tối thiểu
                            </span>
                          )}
                          {(row.cefr === 'C1' || row.cefr === 'C2') && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Khuyến nghị
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Google Material 3 Information Callout */}
          <div className="rounded-2xl border border-[#d2e3fc] bg-[#f8fafd] p-4.5 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#e8f0fe] text-[#1a73e8]">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <div className="flex-1 space-y-2 text-xs leading-relaxed">
                <p className="font-semibold text-slate-900 sm:text-sm">
                  Gợi ý thiết lập tính điểm tự động cho KSTN:
                </p>
                <div className="grid gap-2 text-slate-700 sm:grid-cols-3">
                  <div className="rounded-xl border border-blue-100 bg-white p-2.5">
                    <p className="font-semibold text-slate-900">Mức B2</p>
                    <p className="mt-0.5 text-slate-500">IELTS 5.5–6.5 | VSTEP Bậc 4</p>
                    <p className="mt-1 font-semibold text-[#1a73e8]">1.0 điểm (đầu vào)</p>
                  </div>
                  <div className="rounded-xl border border-blue-100 bg-white p-2.5">
                    <p className="font-semibold text-slate-900">Mức C1</p>
                    <p className="mt-0.5 text-slate-500">IELTS 7.0–8.0 | VSTEP Bậc 5</p>
                    <p className="mt-1 font-semibold text-[#1a73e8]">1.5 điểm</p>
                  </div>
                  <div className="rounded-xl border border-blue-100 bg-white p-2.5">
                    <p className="font-semibold text-slate-900">Mức C2</p>
                    <p className="mt-0.5 text-slate-500">IELTS 8.5–9.0 | VSTEP Bậc 6</p>
                    <p className="mt-1 font-semibold text-[#1a73e8]">2.0 điểm (tối đa)</p>
                  </div>
                </div>
                <p className="pt-0.5 text-[11px] text-slate-500">
                  * Ký hiệu «—»: Chứng chỉ không áp dụng thang điểm quy đổi tương đương trực tiếp ở
                  bậc này.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Google Style Footer */}
        <footer className="flex items-center justify-between border-t border-slate-100 bg-[#f8fafd] px-6 py-3.5 sm:px-7">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <HelpCircle className="size-4 text-slate-400" aria-hidden="true" />
            <span>Chuẩn CEFR & Quy định tuyển sinh IUH</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-full bg-[#1a73e8] px-6 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1557b0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
          >
            Đóng
          </button>
        </footer>
      </section>
    </div>
  );
}
