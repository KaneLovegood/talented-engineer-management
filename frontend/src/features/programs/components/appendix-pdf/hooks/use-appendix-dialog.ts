'use client';

import { useMemo, useRef, useState } from 'react';

import type {
  ClassStudent,
  ProgramClass,
  ProgramSummary,
} from '@/features/programs/types/programs.types';
import { exportClassAppendixPdf } from '@/features/programs/utils/export-class-appendix-pdf';
import { notification } from '@/lib/notification';

import {
  type AppendixStudentRow,
  buildAppendixFileName,
  buildAppendixRows,
  buildDefaultFacultyName,
  chunkAppendixRows,
} from '../lib/appendix-rows';

export type AppendixTab = 'preview' | 'edit-data' | 'settings';
export type AppendixOrientation = 'portrait' | 'landscape';

export function useAppendixDialog(
  currentClass: ProgramClass,
  program: ProgramSummary,
  students: ClassStudent[],
) {
  const printContainerRef = useRef<HTMLDivElement>(null);

  // Configuration States
  const [decisionNo, setDecisionNo] = useState('2342/QĐ-ĐHCN');
  const [decisionDate, setDecisionDate] = useState('24');
  const [decisionMonth, setDecisionMonth] = useState('7');
  const [decisionYear, setDecisionYear] = useState('2025');

  const defaultFaculty = useMemo(
    () => buildDefaultFacultyName(program.facultyName),
    [program.facultyName],
  );

  const [facultyName, setFacultyName] = useState(defaultFaculty);
  const [signDay, setSignDay] = useState('');
  const [signMonth, setSignMonth] = useState('');
  const [signYear, setSignYear] = useState(new Date().getFullYear().toString());
  const [signerTitle, setSignerTitle] = useState('Trưởng khoa');
  const [signerName, setSignerName] = useState('');

  // Orientation & Layout states (A4 Landscape is default for 10-column Phụ lục 2)
  const [orientation, setOrientation] = useState<AppendixOrientation>('landscape');
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [activeTab, setActiveTab] = useState<AppendixTab>('preview');
  const [isExporting, setIsExporting] = useState(false);

  // Editable Student Rows
  const [prevStudents, setPrevStudents] = useState<ClassStudent[]>(students);
  const [studentRows, setStudentRows] = useState<AppendixStudentRow[]>(() =>
    buildAppendixRows(students, currentClass, program.majorName),
  );

  // Re-sync rows if initial students change (state adjustment during render)
  if (students !== prevStudents) {
    setPrevStudents(students);
    setStudentRows(buildAppendixRows(students, currentClass, program.majorName));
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
    setStudentRows(buildAppendixRows(students, currentClass, program.majorName));
    notification.info('Đã hoàn tác dữ liệu bảng về mặc định.');
  };

  // Chunk students into pages
  const pagedStudents = useMemo(
    () => chunkAppendixRows(studentRows, rowsPerPage),
    [studentRows, rowsPerPage],
  );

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

      const fileName = buildAppendixFileName(currentClass);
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
    if (activeTab !== 'preview') {
      setActiveTab('preview');
      setTimeout(() => {
        window.print();
      }, 150);
      return;
    }
    window.print();
  };

  return {
    activeTab,
    currentClass,
    decisionDate,
    decisionMonth,
    decisionNo,
    decisionYear,
    facultyName,
    handleCellChange,
    handleExportPdf,
    handlePrint,
    handleResetData,
    isExporting,
    isLandscape: orientation === 'landscape',
    orientation,
    pagedStudents,
    printContainerRef,
    program,
    rowsPerPage,
    setActiveTab,
    setDecisionDate,
    setDecisionMonth,
    setDecisionNo,
    setDecisionYear,
    setFacultyName,
    setOrientation,
    setRowsPerPage,
    setSignDay,
    setSignMonth,
    setSignYear,
    setSignerName,
    setSignerTitle,
    signDay,
    signMonth,
    signYear,
    signerName,
    signerTitle,
    studentRows,
  };
}

export type AppendixDialogModel = ReturnType<typeof useAppendixDialog>;
