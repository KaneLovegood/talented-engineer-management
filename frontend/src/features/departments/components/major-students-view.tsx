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
import { formatStudentCohort, MajorStudentsTable } from './major-students-table';
import { StudentModal } from './student-modal';

interface MajorStudentsViewProps {
  canManageStudents?: boolean;
  isAllScope: boolean;
  isFacultyScope: boolean;
  isMajorScope?: boolean;
  queryClient?: any;
  userFacultyCodes?: readonly string[];
  userMajorCodes?: readonly string[];
}

export function MajorStudentsView({
  canManageStudents = false,
  isAllScope,
  isFacultyScope: _isFacultyScope,
  isMajorScope = false,
  queryClient,
  userFacultyCodes = [],
  userMajorCodes = [],
}: MajorStudentsViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHeaderTarget(document.getElementById('page-header-actions-target'));
  }, []);

  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const availableFaculties = useMemo(() => {
    if (isAllScope) {
      return faculties;
    }
    if (userFacultyCodes.length > 0) {
      const filtered = faculties.filter((f) => userFacultyCodes.includes(f.code));
      return filtered.length > 0
        ? filtered
        : userFacultyCodes.map((code) => ({ code, isActive: true, name: code }));
    }
    return faculties;
  }, [faculties, isAllScope, userFacultyCodes]);

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>(() => {
    if (userFacultyCodes.length > 0) {
      return userFacultyCodes[0];
    }
    return 'ALL';
  });

  const [hasInitializedScope, setHasInitializedScope] = useState(false);
  useEffect(() => {
    if (hasInitializedScope) {
      return;
    }
    if (userFacultyCodes.length && (!isAllScope || selectedFacultyCode === 'ALL')) {
      setSelectedFacultyCode(userFacultyCodes[0]);
      setHasInitializedScope(true);
    }
  }, [isAllScope, userFacultyCodes, hasInitializedScope, selectedFacultyCode]);

  const isFacultyLocked = !isAllScope && availableFaculties.length <= 1;
  const effectiveFacultyCode = selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode;

  const majorsQuery = useQuery(majorsQueryOptions(effectiveFacultyCode));
  const rawMajors = majorsQuery.data ?? [];

  const availableMajors = useMemo(() => {
    if (isMajorScope && userMajorCodes.length > 0) {
      const filtered = rawMajors.filter((m) => userMajorCodes.includes(m.code));
      return filtered.length > 0
        ? filtered
        : userMajorCodes.map((code) => ({
            code,
            facultyCode: selectedFacultyCode,
            isActive: true,
            name: code,
          }));
    }
    return rawMajors;
  }, [rawMajors, isMajorScope, userMajorCodes, selectedFacultyCode]);

  const [selectedMajorCode, setSelectedMajorCode] = useState<string>(() => {
    if (isMajorScope && userMajorCodes.length > 0) {
      return userMajorCodes[0];
    }
    return 'ALL';
  });

  useEffect(() => {
    if (isMajorScope && userMajorCodes.length) {
      setSelectedMajorCode(userMajorCodes[0]);
    }
  }, [isMajorScope, userMajorCodes]);

  const isMajorLocked = isMajorScope && availableMajors.length <= 1;
  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const programsQuery = useQuery(programsQueryOptions());
  const programs = programsQuery.data ?? [];

  const activeMajor = useMemo(() => {
    if (selectedMajorCode === 'ALL' || !selectedMajorCode) {
      return null;
    }
    const found = availableMajors.find((m) => m.code === selectedMajorCode);
    if (found) {
      return found;
    }
    if (userMajorCodes.length > 0) {
      return availableMajors.find((m) => userMajorCodes.includes(m.code)) ?? null;
    }
    return null;
  }, [selectedMajorCode, availableMajors, userMajorCodes]);

  const effectiveQueryFaculty = useMemo(() => {
    if (selectedFacultyCode !== 'ALL') {
      return selectedFacultyCode;
    }
    if (!isAllScope && userFacultyCodes.length) {
      return userFacultyCodes[0];
    }
    return undefined;
  }, [selectedFacultyCode, isAllScope, userFacultyCodes]);

  const effectiveQueryMajor = useMemo(() => {
    if (activeMajor?.code) {
      return activeMajor.code;
    }
    if (selectedMajorCode !== 'ALL') {
      return selectedMajorCode;
    }
    if (isMajorScope && userMajorCodes.length) {
      return userMajorCodes[0];
    }
    return undefined;
  }, [activeMajor, selectedMajorCode, isMajorScope, userMajorCodes]);

  const studentsQuery = useQuery(
    studentsQueryOptions({
      cohort: selectedCohort === 'ALL' ? undefined : selectedCohort,
      facultyCode: effectiveQueryFaculty,
      limit: pageSize,
      majorCode: effectiveQueryMajor,
      page,
      search: search.trim() || undefined,
    }),
  );

  const students = studentsQuery.data?.items ?? [];
  const pagination = studentsQuery.data?.pagination;

  const cohortOptions = useMemo(() => {
    const set = new Set<string>(['K16', 'K17', 'K18', 'K19', 'K20', 'K21']);
    for (const p of programs) {
      if (p.entryCohortCode) {
        const match = p.entryCohortCode.match(/K\d+/i);
        set.add(match ? match[0].toUpperCase() : p.entryCohortCode.toUpperCase());
      }
    }
    for (const s of students) {
      const c = formatStudentCohort(s);
      if (c && c !== '-') {
        set.add(c);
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
      ? availableMajors.find((m) => m.code === editingStudent.majorCode)
      : availableMajors[0]) ??
    null;

  const handleExport = async () => {
    const targetMajor = activeMajor ?? availableMajors[0];
    if (!targetMajor) {
      return void toast.info('Không có ngành nào để xuất file');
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
    if (!activeMajor && availableMajors.length === 0) {
      return void toast.error('Chưa có ngành nào để thêm sinh viên');
    }
    setEditingStudent(null);
    setIsStudentModalOpen(true);
  };

  const handleOpenImport = () => {
    if (!activeMajor && availableMajors.length === 0) {
      return void toast.error('Chưa có ngành nào để import sinh viên');
    }
    setIsImportModalOpen(true);
  };

  const handleDeleteStudent = async () => {
    const targetMajorCode =
      deletingStudent?.majorCode || activeMajor?.code || availableMajors[0]?.code;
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
    (!isMajorScope && selectedMajorCode !== 'ALL') ||
    selectedCohort !== 'ALL';

  const handleResetFilters = () => {
    setSearch('');
    setSelectedFacultyCode(userFacultyCodes[0] ?? 'ALL');
    setSelectedMajorCode(isMajorScope && userMajorCodes.length ? userMajorCodes[0] : 'ALL');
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

      {canManageStudents && (
        <>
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
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {headerTarget ? createPortal(actionButtons, headerTarget) : null}

      {/* Top Filter Row */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Faculty select */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Building2 className="size-4 shrink-0 text-slate-500" />
          <span className="shrink-0">Khoa:</span>
          <select
            disabled={isFacultyLocked}
            value={selectedFacultyCode}
            onChange={(e) => {
              setSelectedFacultyCode(e.target.value);
              setSelectedMajorCode(
                isMajorScope && userMajorCodes.length ? userMajorCodes[0] : 'ALL',
              );
              setPage(1);
            }}
            className={`focus:border-accent h-8.5 max-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${
              isFacultyLocked ? 'cursor-not-allowed bg-slate-100 opacity-80 dark:bg-slate-800' : ''
            }`}
            title={isFacultyLocked ? 'Phạm vi vai trò được cố định theo khoa của bạn' : undefined}
          >
            {isAllScope && <option value="ALL">Tất cả khoa</option>}
            {availableFaculties.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
        </div>

        {/* Major Select */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <GraduationCap className="size-4 shrink-0 text-slate-500" />
          <span className="shrink-0">Ngành:</span>
          <select
            disabled={isMajorLocked}
            value={selectedMajorCode}
            onChange={(e) => {
              setSelectedMajorCode(e.target.value);
              setPage(1);
            }}
            className={`focus:border-accent h-8.5 max-w-[220px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${
              isMajorLocked ? 'cursor-not-allowed bg-slate-100 opacity-80 dark:bg-slate-800' : ''
            }`}
            title={isMajorLocked ? 'Phạm vi vai trò được cố định theo ngành của bạn' : undefined}
          >
            {!isMajorScope && <option value="ALL">Tất cả ngành</option>}
            {availableMajors.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>
        </div>

        {/* Cohort Select */}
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

        {!headerTarget && (
          <div className="ml-auto flex shrink-0 items-center gap-2">{actionButtons}</div>
        )}
      </div>

      {/* Student Table */}
      <MajorStudentsTable
        activeMajor={activeMajor}
        canManage={canManageStudents}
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
