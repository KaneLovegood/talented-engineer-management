'use client';

import {
  Download,
  Eye,
  FileDown,
  LoaderCircle,
  Printer,
  RotateCcw,
  Settings2,
  Table,
  X,
} from 'lucide-react';
import React, { useId, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  ClassStudent,
  ProgramClass,
  ProgramSummary,
} from '@/features/programs/types/programs.types';
import { exportClassAppendixPdf } from '@/features/programs/utils/export-class-appendix-pdf';
import { notification } from '@/lib/notification';

export interface AppendixStudentRow {
  academicScore: string;
  className: string;
  conductScore: string;
  id: string;
  languageCert: string;
  major: string;
  name: string;
  note: string;
  researchAchievements: string;
  stt: number;
  studentCode: string;
}

export interface ClassAppendixPdfDialogProps {
  currentClass: ProgramClass;
  isOpen: boolean;
  onClose: () => void;
  program: ProgramSummary;
  students: ClassStudent[];
}

export function ClassAppendixPdfDialog({
  currentClass,
  isOpen,
  onClose,
  program,
  students,
}: ClassAppendixPdfDialogProps) {
  const containerId = useId();
  const printContainerRef = useRef<HTMLDivElement>(null);

  // Configuration States
  const [decisionNo, setDecisionNo] = useState('2342/QĐ-ĐHCN');
  const [decisionDate, setDecisionDate] = useState('24');
  const [decisionMonth, setDecisionMonth] = useState('7');
  const [decisionYear, setDecisionYear] = useState('2025');

  const defaultFaculty = useMemo(() => {
    if (program.facultyName) {
      return program.facultyName.toUpperCase().startsWith('KHOA')
        ? program.facultyName.toUpperCase()
        : `KHOA ${program.facultyName.toUpperCase()}`;
    }
    return 'KHOA CÔNG NGHỆ THÔNG TIN';
  }, [program.facultyName]);

  const [facultyName, setFacultyName] = useState(defaultFaculty);
  const [signDay, setSignDay] = useState('');
  const [signMonth, setSignMonth] = useState('');
  const [signYear, setSignYear] = useState(new Date().getFullYear().toString());
  const [signerTitle, setSignerTitle] = useState('Trưởng khoa');
  const [signerName, setSignerName] = useState('');

  // Orientation & Layout states
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [rowsPerPage, setRowsPerPage] = useState<number>(14);
  const [activeTab, setActiveTab] = useState<'preview' | 'edit-data' | 'settings'>('preview');
  const [isExporting, setIsExporting] = useState(false);

  // Editable Student Rows
  const [prevStudents, setPrevStudents] = useState<ClassStudent[]>(students);
  const [studentRows, setStudentRows] = useState<AppendixStudentRow[]>(() =>
    students.map((s, idx) => ({
      academicScore: '',
      className: s.className ?? currentClass.name ?? currentClass.code,
      conductScore: '',
      id: s.id || s.studentCode || `${idx}`,
      languageCert: '',
      major: s.specialization ?? program.majorName ?? '',
      name: s.name,
      note: '',
      researchAchievements: '',
      stt: idx + 1,
      studentCode: s.studentCode,
    })),
  );

  // Re-sync rows if initial students change (state adjustment during render)
  if (students !== prevStudents) {
    setPrevStudents(students);
    setStudentRows(
      students.map((s, idx) => ({
        academicScore: '',
        className: s.className ?? currentClass.name ?? currentClass.code,
        conductScore: '',
        id: s.id || s.studentCode || `${idx}`,
        languageCert: '',
        major: s.specialization ?? program.majorName ?? '',
        name: s.name,
        note: '',
        researchAchievements: '',
        stt: idx + 1,
        studentCode: s.studentCode,
      })),
    );
  }

  // Update a single cell in the editable table
  const handleCellChange = (index: number, field: keyof AppendixStudentRow, value: string) => {
    setStudentRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  // Reset data to defaults
  const handleResetData = () => {
    setStudentRows(
      students.map((s, idx) => ({
        academicScore: '',
        className: s.className ?? currentClass.name ?? currentClass.code,
        conductScore: '',
        id: s.id || s.studentCode || `${idx}`,
        languageCert: '',
        major: s.specialization ?? program.majorName ?? '',
        name: s.name,
        note: '',
        researchAchievements: '',
        stt: idx + 1,
        studentCode: s.studentCode,
      })),
    );
    notification.info('Đã hoàn tác dữ liệu bảng về mặc định.');
  };

  // Chunk students into pages
  const pagedStudents = useMemo(() => {
    const pages: AppendixStudentRow[][] = [];
    const limit = Math.max(5, rowsPerPage);
    for (let i = 0; i < studentRows.length; i += limit) {
      pages.push(studentRows.slice(i, i + limit));
    }
    return pages.length > 0 ? pages : [[]];
  }, [studentRows, rowsPerPage]);

  // Export to PDF
  const handleExportPdf = async () => {
    if (!printContainerRef.current) {
      return;
    }
    try {
      setIsExporting(true);
      const pageElements = Array.from(
        printContainerRef.current.querySelectorAll<HTMLElement>('.appendix-page-sheet'),
      );
      if (pageElements.length === 0) {
        notification.error('Không tìm thấy trang tài liệu để xuất PDF.');
        return;
      }

      const fileName = `Phu_luc_2_Danh_sach_sinh_vien_${currentClass.code || currentClass.name}.pdf`;
      const result = await exportClassAppendixPdf(pageElements, {
        fileName,
        orientation,
      });

      result.download();
      notification.success('Đã tải xuống file PDF thành công.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Có lỗi khi xuất file PDF.';
      notification.error(msg);
    } finally {
      setIsExporting(false);
    }
  };

  // Browser print
  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) {
    return null;
  }

  const isLandscape = orientation === 'landscape';

  return (
    <div
      id={containerId}
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-xs transition-opacity duration-200"
    >
      {/* Top Navbar / Controls */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400">
            <FileDown className="size-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold sm:text-base">Xuất quyết định công nhận sinh viên</h2>
            <p className="text-xs text-slate-400">
              Lớp:{' '}
              <span className="font-semibold text-white">
                {currentClass.name || currentClass.code}
              </span>{' '}
              • Sĩ số: {studentRows.length} sinh viên • Khổ in:{' '}
              {isLandscape ? 'A4 Ngang' : 'A4 Dọc'}
            </p>
          </div>
        </div>

        {/* View mode toggle & Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Tab selector */}
          <div className="flex rounded-lg bg-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === 'preview'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="size-3.5" /> Bản in xem trước
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('edit-data')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === 'edit-data'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table className="size-3.5" /> Điền dữ liệu cột ({studentRows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === 'settings'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Settings2 className="size-3.5" /> Tùy chỉnh quyết định
            </button>
          </div>

          {/* Orientation switch */}
          <div className="hidden rounded-lg bg-slate-800 p-1 text-xs sm:flex">
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                !isLandscape ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Khổ Dọc
            </button>
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                isLandscape ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Khổ Ngang
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handlePrint}
            className="h-9 border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            <Printer className="mr-1.5 size-3.5" /> In trang
          </Button>

          <Button
            type="button"
            onClick={handleExportPdf}
            disabled={isExporting}
            className="h-9 bg-rose-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-rose-500"
          >
            {isExporting ? (
              <>
                <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> Đang tạo PDF...
              </>
            ) : (
              <>
                <Download className="mr-1.5 size-3.5" /> Tải file PDF
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Tab 1: Preview View */}
        {activeTab === 'preview' && (
          <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-8">
            <div
              ref={printContainerRef}
              className="mx-auto flex flex-col items-center gap-8 print:m-0 print:p-0"
            >
              {pagedStudents.map((pageRows, pageIdx) => (
                <article
                  key={`page-${pageIdx}`}
                  className="appendix-page-sheet relative bg-white text-black shadow-xl print:m-0 print:border-none print:shadow-none"
                  style={{
                    boxSizing: 'border-box',
                    fontFamily: '"Times New Roman", Times, serif',
                    minHeight: isLandscape ? '794px' : '1123px',
                    padding: isLandscape ? '40px 48px' : '48px 56px',
                    width: isLandscape ? '1123px' : '794px',
                  }}
                >
                  {/* Top Header - Appendix Info (Hiển thị trang đầu hoặc trang tiếp theo) */}
                  {pageIdx === 0 ? (
                    <>
                      {/* Tiêu đề Phụ lục & Quyết định (Căn giữa góc trên) */}
                      <div className="mb-3 text-center leading-snug">
                        <div className="text-[13pt] font-bold tracking-wider uppercase">
                          PHỤ LỤC 2
                        </div>
                        <div className="text-[10.5pt] text-slate-800 italic">
                          (Kèm theo Quyết định số {decisionNo || '......../QĐ-ĐHCN'} ngày{' '}
                          {decisionDate || '......'} tháng {decisionMonth || '......'} năm{' '}
                          {decisionYear || '.........'}
                          <br />
                          của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)
                        </div>
                      </div>

                      {/* Hai cột cơ quan ban hành và Quốc hiệu */}
                      <div className="mb-5 grid grid-cols-12 items-start gap-4 text-center leading-tight">
                        <div className="col-span-6 flex flex-col items-center">
                          <div className="text-[10.5pt] font-normal uppercase">
                            TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP
                          </div>
                          <div className="text-[10.5pt] font-bold uppercase">
                            THÀNH PHỐ HỒ CHÍ MINH
                          </div>
                          <div className="mt-1 text-[10.5pt] font-bold uppercase">
                            {facultyName || 'KHOA/VIỆN: ................................'}
                          </div>
                          <div className="mt-1.5 h-[1px] w-24 bg-black" />
                        </div>

                        <div className="col-span-6 flex flex-col items-center">
                          <div className="text-[10.5pt] font-bold uppercase">
                            CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                          </div>
                          <div className="mt-0.5 text-[11pt] font-bold">
                            Độc lập - Tự do - Hạnh phúc
                          </div>
                          <div className="mt-1.5 h-[1px] w-36 bg-black" />
                        </div>
                      </div>

                      {/* Tiêu đề danh sách */}
                      <div className="mb-5 space-y-1 text-center">
                        <h1 className="text-[13.5pt] font-bold tracking-tight uppercase">
                          DANH SÁCH SINH VIÊN TRÚNG TUYỂN
                        </h1>
                        <h2 className="text-[13pt] font-bold tracking-tight uppercase">
                          CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG
                        </h2>
                      </div>
                    </>
                  ) : (
                    <div className="mb-4 flex items-center justify-between border-b border-black pb-2 text-[10pt] italic">
                      <span>
                        PHỤ LỤC 2 — Danh sách sinh viên trúng tuyển (
                        {currentClass.name || currentClass.code})
                      </span>
                      <span>
                        (Trang {pageIdx + 1}/{pagedStudents.length})
                      </span>
                    </div>
                  )}

                  {/* Bảng danh sách 10 cột theo chuẩn ảnh mẫu */}
                  <table
                    className="w-full border-collapse text-black"
                    style={{
                      border: '1px solid black',
                      fontSize: isLandscape ? '9.5pt' : '8.5pt',
                      lineHeight: '1.25',
                    }}
                  >
                    <thead>
                      <tr className="text-center font-bold">
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 3px',
                            width: '4%',
                          }}
                        >
                          Stt
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 4px',
                            width: '10%',
                          }}
                        >
                          MSSV
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 5px',
                            width: '16%',
                          }}
                        >
                          Họ và tên
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 4px',
                            width: '9%',
                          }}
                        >
                          Lớp
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 4px',
                            width: '14%',
                          }}
                        >
                          Ngành/
                          <br />
                          Chuyên ngành
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 3px',
                            width: '9%',
                          }}
                        >
                          Kết quả
                          <br />
                          học tập
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 3px',
                            width: '10%',
                          }}
                        >
                          Chứng chỉ
                          <br />
                          ngoại ngữ
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 3px',
                            width: '10%',
                          }}
                        >
                          Kết quả
                          <br />
                          rèn luyện
                          <br />
                          sinh viên
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 4px',
                            width: '11%',
                          }}
                        >
                          Thành tích
                          <br />
                          học thuật,
                          <br />
                          nghiên cứu
                        </th>
                        <th
                          style={{
                            border: '1px solid black',
                            padding: '6px 3px',
                            width: '7%',
                          }}
                        >
                          Ghi
                          <br />
                          chú
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => (
                        <tr key={row.id}>
                          <td
                            className="text-center font-medium"
                            style={{ border: '1px solid black', padding: '6px 3px' }}
                          >
                            {row.stt}
                          </td>
                          <td
                            className="text-center font-mono"
                            style={{ border: '1px solid black', padding: '6px 4px' }}
                          >
                            {row.studentCode}
                          </td>
                          <td
                            className="font-bold"
                            style={{ border: '1px solid black', padding: '6px 5px' }}
                          >
                            {row.name}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '6px 4px' }}
                          >
                            {row.className}
                          </td>
                          <td style={{ border: '1px solid black', padding: '6px 4px' }}>
                            {row.major}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '6px 3px' }}
                          >
                            {row.academicScore || ''}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '6px 3px' }}
                          >
                            {row.languageCert || ''}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '6px 3px' }}
                          >
                            {row.conductScore || ''}
                          </td>
                          <td style={{ border: '1px solid black', padding: '6px 4px' }}>
                            {row.researchAchievements || ''}
                          </td>
                          <td
                            className="text-center"
                            style={{ border: '1px solid black', padding: '6px 3px' }}
                          >
                            {row.note || ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Chân trang ký tên (Chỉ hiển thị ở trang cuối cùng) */}
                  {pageIdx === pagedStudents.length - 1 && (
                    <div className="mt-8 flex justify-end text-black">
                      <div className="w-80 text-center leading-normal">
                        <div className="text-[10.5pt] italic">
                          Thành phố Hồ Chí Minh, ngày {signDay || '......'} tháng{' '}
                          {signMonth || '......'} năm {signYear || '.........'}
                        </div>
                        <div className="mt-1 text-[11pt] font-bold uppercase">
                          {signerTitle || 'Trưởng khoa'}
                        </div>
                        <div className="mt-0.5 text-[9.5pt] text-slate-700 italic">
                          (Ký và ghi rõ họ tên)
                        </div>
                        <div className="h-20" />
                        {signerName ? (
                          <div className="text-[11pt] font-bold uppercase">{signerName}</div>
                        ) : (
                          <div className="text-[10.5pt] text-transparent">Ký tên</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Số trang góc dưới */}
                  {pagedStudents.length > 1 && (
                    <div className="absolute right-8 bottom-4 text-[9pt] text-slate-500 italic">
                      Trang {pageIdx + 1}/{pagedStudents.length}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Edit Table Data */}
        {activeTab === 'edit-data' && (
          <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
            <div className="mx-auto max-w-7xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Bổ sung thông tin cột trong bảng ({studentRows.length} sinh viên)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Bạn có thể nhập trực tiếp Điểm học tập, Chứng chỉ ngoại ngữ, Điểm rèn luyện,
                    Thành tích và Ghi chú trước khi xuất file PDF.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetData}
                    className="h-8.5 text-xs"
                  >
                    <RotateCcw className="mr-1.5 size-3.5" /> Hoàn tác mặc định
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className="h-8.5 bg-rose-600 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    <Eye className="mr-1.5 size-3.5" /> Xem bản in
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
                    <tr>
                      <th className="px-3 py-2.5 text-center">STT</th>
                      <th className="px-3 py-2.5">MSSV</th>
                      <th className="px-3 py-2.5">Họ và tên</th>
                      <th className="px-3 py-2.5">Lớp</th>
                      <th className="px-3 py-2.5">Ngành/Chuyên ngành</th>
                      <th className="px-3 py-2.5 text-center">Kết quả học tập</th>
                      <th className="px-3 py-2.5 text-center">Chứng chỉ NN</th>
                      <th className="px-3 py-2.5 text-center">Điểm rèn luyện</th>
                      <th className="px-3 py-2.5">Thành tích học thuật</th>
                      <th className="px-3 py-2.5">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentRows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 text-center font-medium text-slate-500">
                          {row.stt}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                          {row.studentCode}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            value={row.className}
                            onChange={(e) => handleCellChange(idx, 'className', e.target.value)}
                            className="w-24 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            value={row.major}
                            onChange={(e) => handleCellChange(idx, 'major', e.target.value)}
                            className="w-36 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="text"
                            placeholder="GPA 3.6..."
                            value={row.academicScore}
                            onChange={(e) => handleCellChange(idx, 'academicScore', e.target.value)}
                            className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="text"
                            placeholder="IELTS 6.5..."
                            value={row.languageCert}
                            onChange={(e) => handleCellChange(idx, 'languageCert', e.target.value)}
                            className="w-24 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="text"
                            placeholder="ĐRL 90..."
                            value={row.conductScore}
                            onChange={(e) => handleCellChange(idx, 'conductScore', e.target.value)}
                            className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="Giải Nhì NCKH..."
                            value={row.researchAchievements}
                            onChange={(e) =>
                              handleCellChange(idx, 'researchAchievements', e.target.value)
                            }
                            className="w-40 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            placeholder="Đặc cách..."
                            value={row.note}
                            onChange={(e) => handleCellChange(idx, 'note', e.target.value)}
                            className="w-24 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Settings View */}
        {activeTab === 'settings' && (
          <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
            <div className="mx-auto max-w-3xl space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Cấu hình thông tin ban hành & Chữ ký
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Các thông số này sẽ hiển thị ở phần tiêu ngữ và chữ ký cuối Phụ lục 2.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Số quyết định</label>
                  <input
                    type="text"
                    value={decisionNo}
                    onChange={(e) => setDecisionNo(e.target.value)}
                    placeholder="2342/QĐ-ĐHCN"
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Ngày quyết định</label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={decisionDate}
                      onChange={(e) => setDecisionDate(e.target.value)}
                      placeholder="Ngày 24"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={decisionMonth}
                      onChange={(e) => setDecisionMonth(e.target.value)}
                      placeholder="Tháng 7"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={decisionYear}
                      onChange={(e) => setDecisionYear(e.target.value)}
                      placeholder="Năm 2025"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Tên Khoa / Viện</label>
                  <input
                    type="text"
                    value={facultyName}
                    onChange={(e) => setFacultyName(e.target.value)}
                    placeholder="KHOA CÔNG NGHỆ THÔNG TIN"
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Chức danh người ký</label>
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder="Trưởng khoa"
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Họ và tên người ký (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Để trống nếu ký tay..."
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Ngày ký văn bản (Địa danh & ngày tháng)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={signDay}
                      onChange={(e) => setSignDay(e.target.value)}
                      placeholder="Ngày (ví dụ: 25)"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={signMonth}
                      onChange={(e) => setSignMonth(e.target.value)}
                      placeholder="Tháng (ví dụ: 07)"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={signYear}
                      onChange={(e) => setSignYear(e.target.value)}
                      placeholder="Năm (ví dụ: 2025)"
                      className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Số sinh viên mỗi trang in (Phân trang A4)
                  </label>
                  <select
                    value={rowsPerPage}
                    onChange={(e) => setRowsPerPage(Number(e.target.value))}
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  >
                    <option value={10}>10 sinh viên / trang (Chuẩn theo mẫu quét)</option>
                    <option value={12}>12 sinh viên / trang</option>
                    <option value={14}>14 sinh viên / trang</option>
                    <option value={18}>18 sinh viên / trang</option>
                    <option value={25}>25 sinh viên / trang</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Định hướng khổ in</label>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                    className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  >
                    <option value="portrait">Khổ Dọc (A4 Portrait - Giống mẫu scan)</option>
                    <option value="landscape">Khổ Ngang (A4 Landscape - Bảng rộng rãi)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className="h-9 bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Áp dụng & Xem bản in
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Global CSS for browser print */}
      <style jsx global>{`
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
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #${containerId}, #${containerId} * {
            visibility: visible !important;
          }
          #${containerId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            display: block !important;
          }
          #${containerId} header,
          #${containerId} nav,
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
          }
          .appendix-page-sheet {
            box-shadow: none !important;
            margin: 0 auto !important;
            border: none !important;
            page-break-after: always !important;
            break-after: page !important;
            overflow: hidden !important;
            width: ${isLandscape ? '297mm' : '210mm'} !important;
            max-width: ${isLandscape ? '297mm' : '210mm'} !important;
            min-height: ${isLandscape ? '210mm' : '297mm'} !important;
            box-sizing: border-box !important;
            padding: ${isLandscape ? '12mm 15mm' : '15mm 18mm'} !important;
          }
        }
      `}</style>
    </div>
  );
}
