'use client';

import { Download, FileDown, LoaderCircle, Printer, X } from 'lucide-react';
import React, { useId, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { exportProposalAppendixPdf } from '@/features/final-results/utils/export-proposal-appendix';
import { notification } from '@/lib/notification';

export interface ProposalAppendixPdfDialogProps {
  candidates?: CycleProposalCandidate[];
  detail: CycleProposalDetail;
  isOpen: boolean;
  onClose: () => void;
}

export function ProposalAppendixPdfDialog({
  detail,
  candidates: customCandidates,
  isOpen,
  onClose,
}: ProposalAppendixPdfDialogProps) {
  const rawId = useId();
  const containerId = `proposal-appendix-${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const printContainerRef = useRef<HTMLDivElement>(null);

  const cycle = detail.cycle;
  const proposal = detail.proposal;
  const candidates = customCandidates ?? detail.candidates;

  // Configuration States
  const [decisionNo] = useState(proposal.rectorDecisionNo || '2342/QĐ-ĐHCN');
  const [decisionDate] = useState(
    proposal.rectorDecisionDate ? new Date(proposal.rectorDecisionDate).getDate().toString() : '24',
  );
  const [decisionMonth] = useState(
    proposal.rectorDecisionDate
      ? (new Date(proposal.rectorDecisionDate).getMonth() + 1).toString()
      : '7',
  );
  const [decisionYear] = useState(
    proposal.rectorDecisionDate
      ? new Date(proposal.rectorDecisionDate).getFullYear().toString()
      : '2025',
  );

  const [facultyName] = useState(cycle.facultyName || 'KHOA CÔNG NGHỆ THÔNG TIN');
  const [facultySigner] = useState(proposal.proposedBy?.name || 'Trưởng khoa');

  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [rowsPerPage] = useState<number>(10);
  const [isExporting, setIsExporting] = useState(false);

  // Pagination for print
  const pagedCandidates = useMemo(() => {
    const pages: CycleProposalCandidate[][] = [];
    for (let i = 0; i < candidates.length; i += rowsPerPage) {
      pages.push(candidates.slice(i, i + rowsPerPage));
    }
    return pages.length > 0 ? pages : [[]];
  }, [candidates, rowsPerPage]);

  const handleExportPdf = async () => {
    if (!printContainerRef.current || candidates.length === 0) {
      notification.warning('Chưa có sinh viên nào được xếp vào lớp để xuất PDF.');
      return;
    }
    try {
      setIsExporting(true);
      const pageEls = Array.from(
        printContainerRef.current.querySelectorAll<HTMLElement>(
          `[data-print-page="${containerId}"]`,
        ),
      );
      const safeName = cycle.name.replace(/[/\\?%*:|"<>]/g, '-').replace(/\s+/g, '_');
      const result = await exportProposalAppendixPdf(pageEls, {
        fileName: `Phu_luc_2_Danh_sach_trung_tuyen_${safeName}.pdf`,
        orientation,
      });
      result.download();
      notification.success('Đã xuất file PDF thành công!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi xuất file PDF';
      notification.error(msg);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isLandscape = orientation === 'landscape';

  if (!isOpen) {
    return null;
  }

  return (
    <div
      id={containerId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4"
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Top Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
              <FileDown className="text-accent size-5" />
              Danh sách sinh viên trúng tuyển
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Đợt xét tuyển: {cycle.name} • {candidates.length} sinh viên được hiển thị • Khổ in:{' '}
              {isLandscape ? 'A4 Ngang (Mặc định)' : 'A4 Dọc'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOrientation(orientation === 'landscape' ? 'portrait' : 'landscape')}
              className="text-xs font-semibold"
            >
              Khổ in: {orientation === 'landscape' ? 'Ngang A4 (Mặc định)' : 'Dọc A4'}
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrint} className="text-xs">
              <Printer className="mr-1 size-3.5" />
              In
            </Button>
            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={isExporting || candidates.length === 0}
              className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? (
                <LoaderCircle className="mr-1 size-3.5 animate-spin" />
              ) : (
                <Download className="mr-1 size-3.5" />
              )}
              {isExporting ? 'Đang xuất PDF...' : 'Tải xuống PDF'}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Modal Body Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
          <div ref={printContainerRef} className="mx-auto flex flex-col items-center gap-8">
            {pagedCandidates.map((pageRows, pageIdx) => (
              <div
                key={pageIdx}
                data-print-page={containerId}
                className="relative bg-white text-black shadow-lg"
                style={{
                  width: orientation === 'landscape' ? '297mm' : '210mm',
                  minHeight: orientation === 'landscape' ? '210mm' : '297mm',
                  padding: orientation === 'landscape' ? '12mm 16mm' : '16mm 14mm',
                  boxSizing: 'border-box',
                  fontFamily: '"Times New Roman", Times, serif',
                  fontSize: orientation === 'landscape' ? '9.5pt' : '8pt',
                  lineHeight: '1.25',
                }}
              >
                {/* Tiêu đề Phụ lục & Quyết định (Căn giữa góc trên) */}
                <div className="mb-3 text-center leading-snug">
                  <div className="text-[13pt] font-bold tracking-wider uppercase">PHỤ LỤC 2</div>
                  <div className="text-[10.5pt] text-slate-800 italic">
                    (Kèm theo Quyết định số {decisionNo || '......../QĐ-ĐHCN'} ngày{' '}
                    {decisionDate || '......'} tháng {decisionMonth || '......'} năm{' '}
                    {decisionYear || '.........'}
                    <br />
                    của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)
                  </div>
                </div>

                {/* Hai cột cơ quan ban hành và Quốc hiệu */}
                <div className="mb-4 grid grid-cols-12 items-start gap-4 text-center leading-tight">
                  <div className="col-span-6 flex flex-col items-center">
                    <div className="text-[10.5pt] font-normal uppercase">
                      TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP
                    </div>
                    <div className="text-[10.5pt] font-bold uppercase">THÀNH PHỐ HỒ CHÍ MINH</div>
                    <div className="mt-1 text-[10.5pt] font-bold uppercase">
                      {facultyName
                        ? facultyName.toUpperCase().startsWith('KHOA') ||
                          facultyName.toUpperCase().startsWith('VIỆN')
                          ? facultyName.toUpperCase()
                          : `KHOA/VIỆN: ${facultyName}`
                        : 'KHOA/VIỆN: ................................'}
                    </div>
                    <div className="mt-1 h-[1px] w-28 bg-black" />
                  </div>

                  <div className="col-span-6 flex flex-col items-center">
                    <div className="text-[10.5pt] font-bold uppercase">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </div>
                    <div className="mt-0.5 text-[11pt] font-bold">Độc lập - Tự do - Hạnh phúc</div>
                    <div className="mt-1 h-[1px] w-36 bg-black" />
                  </div>
                </div>

                {/* Tiêu đề danh sách */}
                <div className="mb-4 space-y-1 text-center">
                  <h1 className="text-[13.5pt] font-bold tracking-tight uppercase">
                    DANH SÁCH SINH VIÊN TRÚNG TUYỂN
                  </h1>
                  <h2 className="text-[13pt] font-bold tracking-tight uppercase">
                    CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG
                  </h2>
                </div>

                {/* Bảng danh sách chuẩn Phụ lục 2 */}
                <table
                  className="my-3 w-full border-collapse text-[9.5pt]"
                  style={{
                    border: '1px solid black',
                    lineHeight: '1.25',
                    overflowWrap: 'break-word',
                    tableLayout: 'fixed',
                    wordBreak: 'break-word',
                  }}
                >
                  <thead>
                    <tr className="bg-slate-50 text-center font-bold">
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '4%' }}>
                        STT
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                        MSSV
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 4px', width: '16%' }}>
                        Họ và tên
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '11%' }}>
                        Lớp
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 4px', width: '15%' }}>
                        Ngành / Chuyên ngành
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '8%' }}>
                        Kết quả học tập
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                        Chứng chỉ ngoại ngữ
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                        Kết quả rèn luyện
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 3px', width: '12%' }}>
                        Thành tích NCKH
                      </th>
                      <th style={{ border: '1px solid black', padding: '5px 2px', width: '7%' }}>
                        Ghi chú
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={10}
                          className="py-8 text-center text-slate-500 italic"
                          style={{ border: '1px solid black' }}
                        >
                          Chưa có sinh viên nào được xếp vào lớp trong danh sách này.
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((row) => (
                        <tr key={row.id}>
                          <td
                            className="text-center font-medium"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.stt}
                          </td>
                          <td
                            className="text-center font-mono font-medium"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.studentCode}
                          </td>
                          <td
                            className="font-semibold"
                            style={{
                              border: '1px solid black',
                              overflowWrap: 'break-word',
                              padding: '5px 4px',
                              wordBreak: 'break-word',
                            }}
                          >
                            {row.name}
                          </td>
                          <td
                            className="text-center font-mono"
                            style={{
                              border: '1px solid black',
                              fontSize: isLandscape ? '9pt' : '8pt',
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
                            style={{
                              border: '1px solid black',
                              overflowWrap: 'break-word',
                              padding: '5px 4px',
                              wordBreak: 'break-word',
                            }}
                          >
                            {row.major}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.academicScore}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.languageCert}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.conductScore}
                          </td>
                          <td
                            style={{
                              border: '1px solid black',
                              overflowWrap: 'break-word',
                              padding: '5px 3px',
                              wordBreak: 'break-word',
                            }}
                          >
                            {row.researchAchievements}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '5px 2px' }}
                          >
                            {row.note || ''}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Chân trang ký tên (Chỉ hiển thị ở trang cuối cùng) - Theo chuẩn Phụ lục 2 */}
                {pageIdx === pagedCandidates.length - 1 && (
                  <div className="mt-6 flex justify-end text-black">
                    <div className="w-80 text-center leading-normal">
                      <div className="text-[10.5pt] italic">
                        Thành phố Hồ Chí Minh, ngày {decisionDate || '......'} tháng{' '}
                        {decisionMonth || '......'} năm {decisionYear || '.........'}
                      </div>
                      <div className="mt-1 text-[11pt] font-bold uppercase">Trưởng khoa</div>
                      <div className="mt-0.5 text-[9.5pt] text-slate-700 italic">
                        (Ký và ghi rõ họ tên)
                      </div>
                      <div className="h-16" />
                      {facultySigner ? (
                        <div className="text-[11pt] font-bold uppercase">{facultySigner}</div>
                      ) : null}
                    </div>
                  </div>
                )}

                {/* Footer page number */}
                {pagedCandidates.length > 1 && (
                  <div className="absolute right-8 bottom-3 text-[9pt] text-slate-400 italic">
                    Trang {pageIdx + 1} / {pagedCandidates.length}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
            margin: 0;
          }
          *,
          *::before,
          *::after {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          ::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            width: ${isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${isLandscape ? '297mm' : '210mm'} !important;
            height: auto !important;
            min-height: 100% !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > * {
            visibility: hidden !important;
          }
          #${containerId}, #${containerId} * {
            visibility: visible !important;
          }
          #${containerId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${isLandscape ? '297mm' : '210mm'} !important;
            height: auto !important;
            min-height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            display: block !important;
            z-index: 999999 !important;
          }
          #${containerId} header,
          #${containerId} .border-b,
          #${containerId} button {
            display: none !important;
          }
          #${containerId} div {
            overflow: visible !important;
            max-height: none !important;
            height: auto !important;
            background: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
          [data-print-page='${containerId}'] {
            box-shadow: none !important;
            margin: 0 auto !important;
            border: none !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            width: ${isLandscape ? '297mm' : '210mm'} !important;
            max-width: ${isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${isLandscape ? '297mm' : '210mm'} !important;
            height: ${isLandscape ? '210mm' : '297mm'} !important;
            min-height: ${isLandscape ? '210mm' : '297mm'} !important;
            max-height: ${isLandscape ? '210mm' : '297mm'} !important;
            box-sizing: border-box !important;
            padding: ${isLandscape ? '12mm 16mm' : '16mm 14mm'} !important;
            background: #ffffff !important;
            overflow: hidden !important;
          }
          [data-print-page='${containerId}']:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>
    </div>
  );
}
