'use client';

import { Eye } from 'lucide-react';
import React, { useMemo } from 'react';

import type { MobileDocumentLayoutMode } from '@/components/ui/a4-mobile-viewport';
import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import {
  buildProposalAppendixMeta,
  buildProposalAppendixRows,
  chunkProposalAppendixRows,
  type ProposalAppendixMeta,
  type ProposalAppendixRow,
  type ProposalPaperOrientation,
} from '@/features/final-results/lib/proposal-appendix-helpers';
import { cn } from '@/lib/utils';

export interface ProposalAppendixDocumentProps {
  detail: CycleProposalDetail;
  layoutMode?: MobileDocumentLayoutMode;
  onInspectCandidate?: (candidate: CycleProposalCandidate) => void;
  orientation?: ProposalPaperOrientation;
  rowsPerPage?: number;
}

const SERIF_FONT = '"Times New Roman", Times, serif';
const CELL_BORDER_CLASS = 'border border-black dark:border-neutral-600';

function MobileReadingDocument({
  meta,
  onInspectCandidate,
  rows,
}: {
  meta: ProposalAppendixMeta;
  onInspectCandidate?: (candidate: CycleProposalCandidate) => void;
  rows: ProposalAppendixRow[];
}) {
  return (
    <article
      className="mx-auto w-full rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-900 shadow-sm dark:border-neutral-800 dark:bg-[#1b1d20] dark:text-neutral-100"
      style={{ fontFamily: SERIF_FONT }}
    >
      {/* Đầu trang Phụ lục 2 gọn cho điện thoại */}
      <div className="space-y-2 border-b border-slate-200/80 pb-4 text-center dark:border-neutral-700/80">
        <div className="text-sm font-bold tracking-wider uppercase">PHỤ LỤC 2</div>
        <p className="text-xs leading-relaxed text-slate-700 italic dark:text-neutral-300">
          (Kèm theo Quyết định số {meta.decisionNo || '......../QĐ-ĐHCN'} ngày{' '}
          {meta.decisionDateParts.day || '......'} tháng {meta.decisionDateParts.month || '......'}{' '}
          năm {meta.decisionDateParts.year || '.........'} của Hiệu trưởng Trường Đại học Công
          nghiệp Thành phố Hồ Chí Minh)
        </p>

        <div className="pt-2 text-xs leading-snug">
          <div className="uppercase">TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP THÀNH PHỐ HỒ CHÍ MINH</div>
          <div className="font-bold uppercase">{meta.facultyUpper}</div>
        </div>

        <div className="pt-2">
          <h2 className="text-base leading-snug font-bold uppercase">{meta.documentHeading}</h2>
          <p className="text-sm font-bold uppercase">{meta.documentSubheading}</p>
        </div>
      </div>

      {/* Danh sách sinh viên dạng thẻ đọc liền mạch (không cuộn ngang) */}
      <div
        className="mt-4 space-y-3"
        style={{ fontFamily: 'var(--theme-font-family), sans-serif' }}
      >
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
          <span>Tổng số sinh viên trong danh sách</span>
          <strong className="font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
            {rows.length} sinh viên
          </strong>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-neutral-700 dark:text-neutral-400">
            Chưa có sinh viên nào trong danh sách trình duyệt.
          </div>
        ) : (
          rows.map((row) => (
            <div
              key={row.id}
              className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 text-xs dark:border-neutral-700/80 dark:bg-neutral-900/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                    <span className="mr-1.5 font-mono text-xs text-slate-500 dark:text-neutral-400">
                      {row.stt}.
                    </span>
                    {row.name}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-600 dark:text-neutral-300">
                    <span>MSSV: {row.studentCode || '—'}</span>
                    {row.className ? <span>· Lớp {row.className}</span> : null}
                  </div>
                </div>

                {onInspectCandidate ? (
                  <button
                    type="button"
                    onClick={() => onInspectCandidate(row.candidate)}
                    aria-label={`Xem hồ sơ ${row.name}`}
                    className="text-accent hover:bg-accent-soft/60 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors"
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    <span>Hồ sơ</span>
                  </button>
                ) : null}
              </div>

              <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-200/70 pt-2.5 text-[11px] dark:border-neutral-800">
                <div className="col-span-2">
                  <dt className="text-slate-500 dark:text-neutral-400">Ngành / Chuyên ngành</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">
                    {row.major || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-neutral-400">Kết quả học tập</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">
                    {row.academicScore || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-neutral-400">Kết quả rèn luyện</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">
                    {row.conductScore || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-neutral-400">Chứng chỉ ngoại ngữ</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">
                    {row.languageCert || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-neutral-400">Thành tích NCKH</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-neutral-200">
                    {row.researchAchievements || '—'}
                  </dd>
                </div>
                {row.note ? (
                  <div className="col-span-2">
                    <dt className="text-slate-500 dark:text-neutral-400">Ghi chú</dt>
                    <dd className="mt-0.5 text-slate-700 dark:text-neutral-300">{row.note}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ))
        )}
      </div>

      {/* Chân trang ký tên */}
      <div className="mt-6 border-t border-slate-200/80 pt-4 text-center text-xs leading-normal dark:border-neutral-700/80">
        <div className="italic">
          Thành phố Hồ Chí Minh, ngày {meta.signDateParts.day || '......'} tháng{' '}
          {meta.signDateParts.month || '......'} năm {meta.signDateParts.year || '.........'}
        </div>
        <div className="mt-1 text-sm font-bold uppercase">{meta.signerTitle}</div>
        <div className="mt-0.5 text-[11px] text-slate-600 italic dark:text-neutral-400">
          (Ký và ghi rõ họ tên)
        </div>
        {meta.signerName ? (
          <div className="mt-8 text-sm font-bold uppercase">{meta.signerName}</div>
        ) : (
          <div className="h-10" />
        )}
      </div>
    </article>
  );
}

/**
 * Biểu mẫu chính thức PHỤ LỤC 2 — Danh sách sinh viên trúng tuyển Chương trình Cử nhân/Kỹ sư Tài năng.
 * Hỗ trợ đầy đủ cả chế độ Bố cục in A4 (dọc/ngang) và chế độ Đọc di động trên màn hình nhỏ.
 */
export function ProposalAppendixDocument({
  detail,
  layoutMode = 'print',
  onInspectCandidate,
  orientation = 'portrait',
  rowsPerPage,
}: ProposalAppendixDocumentProps) {
  const isLandscape = orientation === 'landscape';
  const effectiveRowsPerPage = rowsPerPage ?? (isLandscape ? 12 : 14);

  const meta = useMemo(() => buildProposalAppendixMeta(detail), [detail]);
  const rows = useMemo(() => buildProposalAppendixRows(detail.candidates), [detail.candidates]);
  const pages = useMemo(
    () => chunkProposalAppendixRows(rows, effectiveRowsPerPage),
    [rows, effectiveRowsPerPage],
  );

  if (layoutMode === 'mobile') {
    return (
      <MobileReadingDocument meta={meta} onInspectCandidate={onInspectCandidate} rows={rows} />
    );
  }

  return (
    <div className="appendix-print-root mx-auto flex flex-col items-center gap-6 print:m-0 print:block print:gap-0 print:p-0">
      {pages.map((pageRows, pageIdx) => (
        <article
          key={`appendix-page-${pageIdx}`}
          className="appendix-page-sheet kstn-a4-paper relative border border-slate-200/80 bg-white text-black shadow-lg dark:border-neutral-800 dark:bg-[#1b1d20] dark:text-neutral-100 print:m-0 print:border-none print:bg-white print:text-black print:shadow-none"
          style={{
            boxSizing: 'border-box',
            fontFamily: SERIF_FONT,
            minHeight: isLandscape ? '210mm' : '297mm',
            padding: isLandscape ? '12mm 16mm' : '16mm 14mm',
            width: isLandscape ? '297mm' : '210mm',
          }}
        >
          {pageIdx === 0 ? (
            <>
              {/* Tiêu đề Phụ lục & Quyết định */}
              <div className="mb-3 text-center leading-snug">
                <div className="text-[13pt] font-bold tracking-wider uppercase">PHỤ LỤC 2</div>
                <div className="text-[10.5pt] text-slate-800 italic dark:text-neutral-300 print:text-slate-800">
                  (Kèm theo Quyết định số {meta.decisionNo || '......../QĐ-ĐHCN'} ngày{' '}
                  {meta.decisionDateParts.day || '......'} tháng{' '}
                  {meta.decisionDateParts.month || '......'} năm{' '}
                  {meta.decisionDateParts.year || '.........'}
                  <br />
                  của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)
                </div>
              </div>

              {/* Hai cột cơ quan ban hành & Quốc hiệu */}
              <div className="mb-4 grid grid-cols-12 items-start gap-4 text-center leading-tight">
                <div className="col-span-6 flex flex-col items-center">
                  <div className="text-[10.5pt] font-normal uppercase">
                    TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP
                  </div>
                  <div className="text-[10.5pt] font-bold uppercase">THÀNH PHỐ HỒ CHÍ MINH</div>
                  <div className="mt-1 text-[10.5pt] font-bold uppercase">{meta.facultyUpper}</div>
                  <div className="mt-1 h-[1px] w-24 bg-black dark:bg-neutral-400 print:bg-black" />
                </div>

                <div className="col-span-6 flex flex-col items-center">
                  <div className="text-[10.5pt] font-bold uppercase">
                    CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                  </div>
                  <div className="mt-0.5 text-[11pt] font-bold">Độc lập - Tự do - Hạnh phúc</div>
                  <div className="mt-1 h-[1px] w-36 bg-black dark:bg-neutral-400 print:bg-black" />
                </div>
              </div>

              {/* Tiêu đề danh sách */}
              <div className="mb-4 space-y-1 text-center">
                <h1 className="text-[13.5pt] font-bold tracking-tight uppercase">
                  {meta.documentHeading}
                </h1>
                <h2 className="text-[13pt] font-bold tracking-tight uppercase">
                  {meta.documentSubheading}
                </h2>
              </div>
            </>
          ) : (
            <div className="mb-4 flex items-center justify-between border-b border-black pb-2 text-[10pt] italic dark:border-neutral-600 print:border-black">
              <span>
                PHỤ LỤC 2 — {meta.documentHeading} ({meta.primaryClassLabel})
              </span>
              <span>
                (Trang {pageIdx + 1}/{pages.length})
              </span>
            </div>
          )}

          {/* Bảng danh sách 10 cột chuẩn biểu mẫu Phụ lục 2 */}
          <table
            className={cn(
              'w-full border-collapse text-black dark:text-neutral-100 print:text-black',
              CELL_BORDER_CLASS,
            )}
            style={{
              fontSize: isLandscape ? '9.5pt' : '8pt',
              lineHeight: '1.25',
              overflowWrap: 'break-word',
              tableLayout: 'fixed',
              wordBreak: 'break-word',
            }}
          >
            <thead>
              <tr className="text-center font-bold">
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '4%' }}>
                  Stt
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '9%' }}>
                  MSSV
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 4px', width: '16%' }}>
                  Họ và tên
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '11%' }}>
                  Lớp
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 4px', width: '15%' }}>
                  Ngành/
                  <br />
                  Chuyên ngành
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '8%' }}>
                  Kết quả
                  <br />
                  học tập
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '9%' }}>
                  Chứng chỉ
                  <br />
                  ngoại ngữ
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '9%' }}>
                  Kết quả
                  <br />
                  rèn luyện
                  <br />
                  sinh viên
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 3px', width: '12%' }}>
                  Thành tích
                  <br />
                  học thuật,
                  <br />
                  nghiên cứu
                </th>
                <th className={CELL_BORDER_CLASS} style={{ padding: '5px 2px', width: '7%' }}>
                  Ghi
                  <br />
                  chú
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className={cn(
                      CELL_BORDER_CLASS,
                      'py-6 text-center text-slate-500 italic dark:text-neutral-400',
                    )}
                  >
                    Chưa có sinh viên trong danh sách đề xuất.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={
                      onInspectCandidate ? () => onInspectCandidate(row.candidate) : undefined
                    }
                    title={
                      onInspectCandidate ? `Bấm để xem hồ sơ chi tiết của ${row.name}` : undefined
                    }
                    className={cn(
                      onInspectCandidate &&
                        'cursor-pointer transition-colors hover:bg-blue-50/70 dark:hover:bg-white/5 print:cursor-default print:hover:bg-transparent',
                    )}
                  >
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center font-medium')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.stt}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center font-mono')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.studentCode}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'font-bold')}
                      style={{
                        overflowWrap: 'break-word',
                        padding: '5px 4px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.name}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center font-mono')}
                      style={{
                        fontSize: isLandscape ? '9pt' : '7.5pt',
                        overflow: 'hidden',
                        padding: '5px 2px',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={row.className}
                    >
                      {row.className}
                    </td>
                    <td
                      className={CELL_BORDER_CLASS}
                      style={{
                        overflowWrap: 'break-word',
                        padding: '5px 4px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.major}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.academicScore}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.languageCert}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.conductScore}
                    </td>
                    <td
                      className={CELL_BORDER_CLASS}
                      style={{
                        overflowWrap: 'break-word',
                        padding: '5px 3px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.researchAchievements}
                    </td>
                    <td
                      className={cn(CELL_BORDER_CLASS, 'text-center')}
                      style={{ padding: '5px 2px' }}
                    >
                      {row.note}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Chân trang ký tên (trang cuối) */}
          {pageIdx === pages.length - 1 ? (
            <div className="mt-6 flex justify-end text-black dark:text-neutral-100 print:text-black">
              <div className="w-80 text-center leading-normal">
                <div className="text-[10.5pt] italic">
                  Thành phố Hồ Chí Minh, ngày {meta.signDateParts.day || '......'} tháng{' '}
                  {meta.signDateParts.month || '......'} năm{' '}
                  {meta.signDateParts.year || '.........'}
                </div>
                <div className="mt-1 text-[11pt] font-bold uppercase">{meta.signerTitle}</div>
                <div className="mt-0.5 text-[9.5pt] text-slate-700 italic dark:text-neutral-400 print:text-slate-700">
                  (Ký và ghi rõ họ tên)
                </div>
                <div className="h-16" />
                {meta.signerName ? (
                  <div className="text-[11pt] font-bold uppercase">{meta.signerName}</div>
                ) : (
                  <div className="h-5" aria-hidden="true" />
                )}
              </div>
            </div>
          ) : null}

          {pages.length > 1 ? (
            <div className="absolute right-8 bottom-3 text-[9pt] text-slate-500 italic dark:text-neutral-400">
              Trang {pageIdx + 1}/{pages.length}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}
