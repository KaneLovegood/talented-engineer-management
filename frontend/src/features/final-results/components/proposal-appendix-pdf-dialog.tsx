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
  const containerId = useId();
  const printContainerRef = useRef<HTMLDivElement>(null);

  const cycle = detail.cycle;
  const proposal = detail.proposal;
  const candidates = customCandidates ?? detail.candidates;

  // Configuration States
  const [decisionNo, setDecisionNo] = useState(proposal.rectorDecisionNo || '242/QĐ-ĐHCN');
  const [decisionDate, setDecisionDate] = useState(
    proposal.rectorDecisionDate ? new Date(proposal.rectorDecisionDate).getDate().toString() : '24',
  );
  const [decisionMonth, setDecisionMonth] = useState(
    proposal.rectorDecisionDate
      ? (new Date(proposal.rectorDecisionDate).getMonth() + 1).toString()
      : '7',
  );
  const [decisionYear, setDecisionYear] = useState(
    proposal.rectorDecisionDate
      ? new Date(proposal.rectorDecisionDate).getFullYear().toString()
      : '2025',
  );

  const [facultyName, setFacultyName] = useState(cycle.facultyName || 'KHOA CÔNG NGHỆ THÔNG TIN');
  const [academicAffairsSigner, setAcademicAffairsSigner] = useState(
    proposal.academicAffairsReviewedBy?.name || 'Đại diện Phòng Đào tạo',
  );
  const [facultySigner, setFacultySigner] = useState(proposal.proposedBy?.name || 'Trưởng khoa');
  const [rectorSigner, setRectorSigner] = useState(
    proposal.rectorSignerName || 'TS. Phan Hồng Hải',
  );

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
    if (!printContainerRef.current) {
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
      notification.success('Đã xuất file PDF Phụ lục 2 thành công!');
    } catch (err: any) {
      notification.error(err.message || 'Lỗi khi xuất file PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Top Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
              <FileDown className="text-accent size-5" />
              Mẫu Phụ lục 2: Danh sách sinh viên trúng tuyển
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Đợt xét tuyển: {cycle.name} • {candidates.length} sinh viên được hiển thị
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOrientation(orientation === 'landscape' ? 'portrait' : 'landscape')}
              className="text-xs"
            >
              Khổ in: {orientation === 'landscape' ? 'Ngang (Khuyến nghị)' : 'Dọc'}
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrint} className="text-xs">
              <Printer className="mr-1 size-3.5" />
              In
            </Button>
            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={isExporting}
              className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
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
                  width: orientation === 'landscape' ? '1123px' : '794px',
                  minHeight: orientation === 'landscape' ? '794px' : '1123px',
                  padding: '30px 40px',
                  boxSizing: 'border-box',
                  fontFamily: '"Times New Roman", Times, serif',
                  fontSize: '11pt',
                  lineHeight: '1.3',
                }}
              >
                {/* Header Tiêu ngữ */}
                <div className="mb-4 flex items-start justify-between text-center">
                  <div className="w-[45%] text-center">
                    <div className="text-[10pt] font-normal uppercase">BỘ CÔNG THƯƠNG</div>
                    <div className="text-[10.5pt] font-bold uppercase underline">
                      TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP
                      <br />
                      THÀNH PHỐ HỒ CHÍ MINH
                    </div>
                  </div>
                  <div className="w-[52%] text-center">
                    <div className="text-[10pt] font-bold uppercase">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </div>
                    <div className="text-[10.5pt] font-bold underline">
                      Độc lập - Tự do - Hạnh phúc
                    </div>
                  </div>
                </div>

                {/* Tiêu đề Phụ lục */}
                <div className="my-4 text-center">
                  <div className="text-[12pt] font-bold tracking-wider uppercase">PHỤ LỤC 2</div>
                  <div className="text-[10.5pt] text-slate-700 italic">
                    (Kèm theo Quyết định số {decisionNo} ngày {decisionDate} tháng {decisionMonth}{' '}
                    năm {decisionYear} của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí
                    Minh)
                  </div>
                  <div className="mt-3 text-[13pt] font-bold text-slate-900 uppercase">
                    DANH SÁCH SINH VIÊN TRÚNG TUYỂN CHƯƠNG TRÌNH KỸ SƯ/CỬ NHÂN TÀI NĂNG
                  </div>
                  <div className="mt-1 text-[10.5pt] font-semibold">
                    Chương trình: {cycle.programName || cycle.name} • Năm học: {cycle.academicYear}
                  </div>
                </div>

                {/* Bảng danh sách chuẩn Phụ lục 2 */}
                <table className="my-3 w-full border-collapse text-[10pt]">
                  <thead>
                    <tr className="bg-slate-50 text-center font-bold">
                      <th style={{ border: '1px solid black', padding: '6px 3px', width: '4%' }}>
                        STT
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '9%' }}>
                        MSSV
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 6px', width: '16%' }}>
                        Họ và tên
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '9%' }}>
                        Lớp
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 6px', width: '16%' }}>
                        Ngành / Chuyên ngành
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '8%' }}>
                        Điểm học tập
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '8%' }}>
                        Chứng chỉ ngoại ngữ
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '8%' }}>
                        Điểm rèn luyện
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '11%' }}>
                        Thành tích NCKH
                      </th>
                      <th style={{ border: '1px solid black', padding: '6px 4px', width: '11%' }}>
                        Kết quả đề xuất
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <tr key={row.id}>
                        <td
                          className="text-center"
                          style={{ border: '1px solid black', padding: '5px 3px' }}
                        >
                          {row.stt}
                        </td>
                        <td
                          className="text-center font-mono font-medium"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          {row.studentCode}
                        </td>
                        <td
                          className="font-semibold"
                          style={{ border: '1px solid black', padding: '5px 6px' }}
                        >
                          {row.name}
                        </td>
                        <td
                          className="text-center"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          {row.className}
                        </td>
                        <td style={{ border: '1px solid black', padding: '5px 6px' }}>
                          {row.major}
                        </td>
                        <td
                          className="text-center"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          {row.academicScore}
                        </td>
                        <td
                          className="text-center"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          {row.languageCert}
                        </td>
                        <td
                          className="text-center"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          {row.conductScore}
                        </td>
                        <td style={{ border: '1px solid black', padding: '5px 4px' }}>
                          {row.researchAchievements}
                        </td>
                        <td
                          className="text-center font-medium"
                          style={{ border: '1px solid black', padding: '5px 4px' }}
                        >
                          <span
                            className={
                              row.recommendationStatus === 'Trúng tuyển'
                                ? 'font-bold text-emerald-800'
                                : ''
                            }
                          >
                            {row.recommendationStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Phần chữ ký ở trang cuối cùng */}
                {pageIdx === pagedCandidates.length - 1 && (
                  <div className="mt-8 pt-4">
                    <div className="flex items-start justify-between text-center">
                      {/* Cột 1: Đại diện Phòng Đào tạo */}
                      <div className="w-[32%] text-center">
                        <div className="text-[10.5pt] font-bold uppercase">
                          ĐẠI DIỆN PHÒNG ĐÀO TẠO
                        </div>
                        <div className="mb-16 text-[9.5pt] text-slate-600 italic">
                          (Ký và ghi rõ họ tên)
                        </div>
                        <div className="text-[10.5pt] font-bold">{academicAffairsSigner}</div>
                      </div>

                      {/* Cột 2: Đơn vị đào tạo (Khoa/Viện) */}
                      <div className="w-[32%] text-center">
                        <div className="text-[10.5pt] font-bold uppercase">
                          TRƯỞNG ĐƠN VỊ ĐÀO TẠO
                        </div>
                        <div className="mb-16 text-[9.5pt] text-slate-600 italic">
                          (Ký và ghi rõ họ tên)
                        </div>
                        <div className="text-[10.5pt] font-bold">{facultySigner}</div>
                      </div>

                      {/* Cột 3: Ban Giám hiệu */}
                      <div className="w-[34%] text-center">
                        <div className="mb-1 text-[9.5pt] italic">
                          TP. Hồ Chí Minh, ngày {decisionDate} tháng {decisionMonth} năm{' '}
                          {decisionYear}
                        </div>
                        <div className="text-[10.5pt] font-bold uppercase">HIỆU TRƯỞNG</div>
                        <div className="mb-14 text-[9.5pt] text-slate-600 italic">
                          (Ký, đóng dấu và ghi rõ họ tên)
                        </div>
                        <div className="text-[10.5pt] font-bold">{rectorSigner}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer page number */}
                <div className="absolute right-8 bottom-3 text-[9pt] text-slate-400 italic">
                  Trang {pageIdx + 1} / {pagedCandidates.length}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
