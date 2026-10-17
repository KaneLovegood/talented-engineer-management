'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, GraduationCap, Plus, Search, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';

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
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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

  return (
    <div className="space-y-4">
      {/* Top Filter & Actions Row (Gom tất cả trên 1 hàng) */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Faculty select for Admin */}
          {isAllScope && (
            <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Khoa:</span>
              <select
                value={selectedFacultyCode}
                onChange={(e) => {
                  setSelectedFacultyCode(e.target.value);
                  setSelectedMajorCode('ALL');
                  setPage(1);
                }}
                className="h-8.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
            <GraduationCap className="size-4 text-slate-500" />
            <span>Ngành:</span>
            <select
              value={selectedMajorCode}
              onChange={(e) => {
                setSelectedMajorCode(e.target.value);
                setPage(1);
              }}
              className="h-8.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="ALL">Tất cả ngành</option>
              {majors.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right side: Search + Action Buttons (On the same toolbar) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm MSSV, họ tên, lớp..."
              className="h-8.5 pl-8 text-xs"
            />
          </div>

          <Button
            variant="outline"
            size="xs"
            onClick={handleExport}
            disabled={isExporting || students.length === 0}
            className="h-8.5 gap-1 text-xs"
          >
            <Download className="size-3" />
            Xuất Excel
          </Button>

          <Button
            variant="outline"
            size="xs"
            onClick={handleOpenImport}
            className="h-8.5 gap-1 text-xs"
          >
            <Upload className="size-3" />
            Import Excel
          </Button>

          <Button
            size="xs"
            onClick={handleOpenCreate}
            className="bg-accent hover:bg-accent-strong h-8.5 gap-1 text-xs font-medium text-white shadow-xs"
          >
            <Plus className="size-3" />
            Thêm sinh viên
          </Button>
        </div>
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
