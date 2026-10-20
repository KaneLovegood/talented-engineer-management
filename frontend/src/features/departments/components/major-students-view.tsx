'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  Download,
  GraduationCap,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';

import { deleteStudent, exportStudentsExcel } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
  studentsQueryOptions,
} from '../hooks/departments.queries';
import type { Student } from '../types/departments.types';
import { ImportExcelModal } from './import-excel-modal';
import { MajorStudentsTable } from './major-students-table';
import { StudentModal } from './student-modal';

interface MajorStudentsViewProps {
  isAllScope: boolean;
  isFacultyScope: boolean;
  queryClient?: any;
  userMajorCodes: readonly string[];
}

export function MajorStudentsView({
  isAllScope,
  isFacultyScope,
  queryClient,
  userMajorCodes,
}: MajorStudentsViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;
  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('ALL');
  const [selectedMajorCode, setSelectedMajorCode] = useState<string>('ALL');
  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderTarget(document.getElementById('page-header-actions-target'));
  }, []);

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(
    majorsQueryOptions(selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode),
  );
  const majors = majorsQuery.data ?? [];

  const programsQuery = useQuery(programsQueryOptions());
  const programs = programsQuery.data ?? [];

  // Active major determination
  const activeMajor = useMemo(() => {
    if (selectedMajorCode === 'ALL' || !selectedMajorCode) {
      return null;
    }
    const found = majors.find((m) => m.code === selectedMajorCode);
    if (found) {
      return found;
    }
    if (userMajorCodes.length > 0 && !isAllScope && !isFacultyScope) {
      const match = majors.find((m) => userMajorCodes.includes(m.code));
      if (match) {
        return match;
      }
    }
    return null;
  }, [selectedMajorCode, majors, userMajorCodes, isAllScope, isFacultyScope]);

  const studentsQuery = useQuery(
    studentsQueryOptions({
      cohort: selectedCohort === 'ALL' ? undefined : selectedCohort,
      facultyCode: selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode,
      limit: pageSize,
      majorCode: activeMajor?.code,
      page,
      search: search.trim() || undefined,
    }),
  );

  const studentsData = studentsQuery.data;
  const students = studentsData?.items ?? [];
  const pagination = studentsData?.pagination;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>();
    ['K16', 'K17', 'K18', 'K19', 'K20', 'K21', 'K22'].forEach((k) => set.add(k));

    for (const p of programs) {
      if (p.entryCohortCode) {
        const match = p.entryCohortCode.match(/K\d+/i);
        set.add(match ? match[0].toUpperCase() : p.entryCohortCode.toUpperCase());
      }
    }

    for (const s of students) {
      if (s.cohort) {
        const match = s.cohort.match(/K\d+/i);
        set.add(match ? match[0].toUpperCase() : s.cohort.toUpperCase());
      } else if (s.className) {
        const match = s.className.match(/(?:DH)?[A-Z]+(\d{2})/i) || s.className.match(/K(\d+)/i);
        if (match?.[1]) {
          set.add(`K${match[1]}`);
        }
      }
    }

    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });
  }, [programs, students]);

  const modalMajor =
    activeMajor ??
    (editingStudent?.majorCode
      ? majors.find((m) => m.code === editingStudent.majorCode)
      : majors[0]) ??
    null;

  const handleExport = async () => {
    const targetMajor = activeMajor ?? majors[0];
    if (!targetMajor) {
      toast.info('Không có ngành nào để xuất file');
      return;
    }
    setIsExporting(true);
    try {
      await exportStudentsExcel(targetMajor.code, targetMajor.name);
      toast.success(`Đã xuất file Excel danh sách sinh viên (${targetMajor.name}) thành công`);
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenCreate = () => {
    if (!activeMajor && majors.length === 0) {
      toast.error('Chưa có ngành nào để thêm sinh viên');
      return;
    }
    setEditingStudent(null);
    setIsStudentModalOpen(true);
  };

  const handleOpenImport = () => {
    if (!activeMajor && majors.length === 0) {
      toast.error('Chưa có ngành nào để import sinh viên');
      return;
    }
    setIsImportModalOpen(true);
  };

  const handleDeleteStudent = async () => {
    const targetMajorCode = deletingStudent?.majorCode || activeMajor?.code || majors[0]?.code;
    if (!deletingStudent || !targetMajorCode) {
      return;
    }
    try {
      await deleteStudent(targetMajorCode, deletingStudent.studentCode);
      toast.success(`Đã xóa sinh viên ${deletingStudent.studentCode}`);
      qc.invalidateQueries({ queryKey: departmentQueryKeys.students() });
      setDeletingStudent(null);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa sinh viên');
    }
  };

  const isFilterActive =
    Boolean(search.trim()) ||
    (isAllScope && selectedFacultyCode !== 'ALL') ||
    selectedMajorCode !== 'ALL' ||
    selectedCohort !== 'ALL';

  const handleResetFilters = () => {
    setSearch('');
    setSelectedFacultyCode('ALL');
    setSelectedMajorCode('ALL');
    setSelectedCohort('ALL');
    setPage(1);
  };

  const actionButtons = (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="default"
        onClick={handleExport}
        disabled={isExporting || students.length === 0}
        className="h-8.5 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Download className="size-3.5" />
        <span>Xuất Excel</span>
      </Button>

      <Button
        variant="outline"
        size="default"
        onClick={handleOpenImport}
        className="h-8.5 gap-1.5 rounded-lg border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Upload className="size-3.5" />
        <span>Import Excel</span>
      </Button>

      <Button
        variant="navy"
        size="default"
        onClick={handleOpenCreate}
        className="h-8.5 gap-1.5 rounded-lg px-3.5 text-xs font-semibold shadow-xs"
      >
        <Plus className="size-3.5" />
        <span>Thêm sinh viên</span>
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      {headerTarget ? createPortal(actionButtons, headerTarget) : null}

      {/* Top Filter Row */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Faculty select for Admin */}
        {isAllScope && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Building2 className="size-4 shrink-0 text-slate-500" />
            <span className="shrink-0">Khoa:</span>
            <select
              value={selectedFacultyCode}
              onChange={(e) => {
                setSelectedFacultyCode(e.target.value);
                setSelectedMajorCode('ALL');
                setPage(1);
              }}
              className="focus:border-accent h-8.5 max-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="ALL">Tất cả khoa</option>
              {faculties.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Major Select with Default 'Tất cả ngành' */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <GraduationCap className="size-4 shrink-0 text-slate-500" />
          <span className="shrink-0">Ngành:</span>
          <select
            value={selectedMajorCode}
            onChange={(e) => {
              setSelectedMajorCode(e.target.value);
              setPage(1);
            }}
            className="focus:border-accent h-8.5 max-w-[220px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Tất cả ngành</option>
            {majors.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>
        </div>

        {/* Cohort Select with Default 'Tất cả khóa' */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Calendar className="size-4 shrink-0 text-slate-500" />
          <span className="shrink-0">Khóa:</span>
          <select
            value={selectedCohort}
            onChange={(e) => {
              setSelectedCohort(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo khóa"
            className="focus:border-accent h-8.5 max-w-[150px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Tất cả khóa</option>
            {cohortOptions.map((c) => (
              <option key={c} value={c}>
                {c.startsWith('K') || c.startsWith('k') ? c.toUpperCase() : `K${c}`}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-60 lg:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm MSSV, họ tên, lớp..."
            className="focus:border-accent h-8.5 rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              title="Xóa tìm kiếm"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Reset Filter Button */}
        {isFilterActive && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-accent flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
          >
            <RotateCcw className="size-3" />
            <span>Xóa bộ lọc</span>
          </button>
        )}

        {/* Fallback if portal target not found */}
        {!headerTarget && (
          <div className="ml-auto flex shrink-0 items-center gap-2">{actionButtons}</div>
        )}
      </div>

      {/* Student Table */}
      <MajorStudentsTable
        activeMajor={activeMajor}
        students={students}
        isLoading={studentsQuery.isLoading}
        isFetching={studentsQuery.isFetching}
        pagination={pagination}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize);
          setPage(1);
        }}
        onEditStudent={(student) => {
          setEditingStudent(student);
          setIsStudentModalOpen(true);
        }}
        onDeleteStudent={setDeletingStudent}
      />

      {/* Modals */}
      {modalMajor && (
        <>
          <StudentModal
            isOpen={isStudentModalOpen}
            majorCode={editingStudent?.majorCode || modalMajor.code}
            onClose={() => {
              setIsStudentModalOpen(false);
              setEditingStudent(null);
            }}
            student={editingStudent}
            onSuccess={() => {
              qc.invalidateQueries({ queryKey: departmentQueryKeys.students() });
            }}
          />

          <ImportExcelModal
            isOpen={isImportModalOpen}
            majorCode={modalMajor.code}
            majorName={modalMajor.name}
            onClose={() => setIsImportModalOpen(false)}
            onSuccess={() => {
              qc.invalidateQueries({ queryKey: departmentQueryKeys.students() });
            }}
          />
        </>
      )}

      <ConfirmationModal
        isOpen={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        onConfirm={handleDeleteStudent}
        title="Xóa Sinh viên"
        description={`Bạn có chắc chắn muốn xóa sinh viên ${deletingStudent?.fullName} (MSSV: ${deletingStudent?.studentCode}) khỏi ngành?`}
        variant="danger"
        confirmText="Xóa sinh viên"
      />
    </div>
  );
}
