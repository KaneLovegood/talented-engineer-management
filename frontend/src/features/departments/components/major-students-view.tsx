'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Plus, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';

import { deleteMajor, deleteStudent, exportStudentsExcel } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
  studentsQueryOptions,
} from '../hooks/departments.queries';
import type { Major, Student } from '../types/departments.types';
import { ImportExcelModal } from './import-excel-modal';
import { MajorModal } from './major-modal';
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
  const [selectedMajorCode, setSelectedMajorCode] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [isMajorModalOpen, setIsMajorModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState<Major | null>(null);
  const [deletingMajor, setDeletingMajor] = useState<Major | null>(null);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(
    majorsQueryOptions(selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode),
  );
  const majors = majorsQuery.data ?? [];

  // Active major determination
  const activeMajor = useMemo(() => {
    if (selectedMajorCode) {
      const found = majors.find((m) => m.code === selectedMajorCode);
      if (found) {
        return found;
      }
    }
    if (userMajorCodes.length > 0 && !isAllScope && !isFacultyScope) {
      const match = majors.find((m) => userMajorCodes.includes(m.code));
      if (match) {
        return match;
      }
    }
    return majors[0] ?? null;
  }, [selectedMajorCode, majors, userMajorCodes, isAllScope, isFacultyScope]);

  const studentsQuery = useQuery(
    studentsQueryOptions({
      limit: pageSize,
      majorCode: activeMajor?.code,
      page,
      search: search.trim() || undefined,
    }),
  );

  const studentsData = studentsQuery.data;
  const students = studentsData?.items ?? [];
  const pagination = studentsData?.pagination;

  const handleExport = async () => {
    if (!activeMajor) {
      return;
    }
    setIsExporting(true);
    try {
      await exportStudentsExcel(activeMajor.code, activeMajor.name);
      toast.success('Đã xuất file Excel danh sách sinh viên thành công');
    } catch {
      toast.error('Có lỗi xảy ra khi xuất file Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deletingStudent || !activeMajor) {
      return;
    }
    try {
      await deleteStudent(activeMajor.code, deletingStudent.studentCode);
      toast.success(`Đã xóa sinh viên ${deletingStudent.studentCode}`);
      qc.invalidateQueries({ queryKey: departmentQueryKeys.students() });
      setDeletingStudent(null);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa sinh viên');
    }
  };

  const handleDeleteMajor = async () => {
    if (!deletingMajor) {
      return;
    }
    try {
      await deleteMajor(deletingMajor.code);
      toast.success(`Đã xóa ngành ${deletingMajor.code}`);
      qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
      setDeletingMajor(null);
      setSelectedMajorCode('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa ngành');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter & Major Switcher */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Faculty select for Admin */}
          {isAllScope && (
            <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Khoa:</span>
              <select
                value={selectedFacultyCode}
                onChange={(e) => {
                  setSelectedFacultyCode(e.target.value);
                  setSelectedMajorCode('');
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

          {/* Major Select */}
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <GraduationCap className="size-4 text-slate-500" />
            <span>Ngành:</span>
            <select
              value={activeMajor?.code ?? ''}
              onChange={(e) => {
                setSelectedMajorCode(e.target.value);
                setPage(1);
              }}
              className="h-8.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {majors.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.code})
                </option>
              ))}
            </select>
          </div>

          {(isAllScope || isFacultyScope) && activeMajor && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  setEditingMajor(activeMajor);
                  setIsMajorModalOpen(true);
                }}
              >
                Sửa ngành
              </Button>
              <Button variant="destructive" size="xs" onClick={() => setDeletingMajor(activeMajor)}>
                <Trash2 className="size-3" />
              </Button>
            </div>
          )}

          {(isAllScope || isFacultyScope) && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                setEditingMajor(null);
                setIsMajorModalOpen(true);
              }}
              className="gap-1 text-[11px]"
            >
              <Plus className="size-3" />
              Thêm Ngành
            </Button>
          )}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-60">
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
        onExportExcel={handleExport}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        onOpenCreateStudentModal={() => {
          setEditingStudent(null);
          setIsStudentModalOpen(true);
        }}
        isExporting={isExporting}
      />

      {/* Modals */}
      {activeMajor && (
        <>
          <StudentModal
            isOpen={isStudentModalOpen}
            majorCode={activeMajor.code}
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
            majorCode={activeMajor.code}
            majorName={activeMajor.name}
            onClose={() => setIsImportModalOpen(false)}
            onSuccess={() => {
              qc.invalidateQueries({ queryKey: departmentQueryKeys.students() });
            }}
          />
        </>
      )}

      <MajorModal
        isOpen={isMajorModalOpen}
        faculties={faculties}
        selectedFacultyCode={
          selectedFacultyCode !== 'ALL' ? selectedFacultyCode : faculties[0]?.code
        }
        major={editingMajor}
        onClose={() => {
          setIsMajorModalOpen(false);
          setEditingMajor(null);
        }}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        onConfirm={handleDeleteStudent}
        title="Xóa Sinh viên"
        description={`Bạn có chắc chắn muốn xóa sinh viên ${deletingStudent?.fullName} (MSSV: ${deletingStudent?.studentCode}) khỏi ngành?`}
        variant="danger"
        confirmText="Xóa sinh viên"
      />

      <ConfirmationModal
        isOpen={Boolean(deletingMajor)}
        onClose={() => setDeletingMajor(null)}
        onConfirm={handleDeleteMajor}
        title="Xóa Ngành"
        description={`Bạn có chắc chắn muốn xóa ngành ${deletingMajor?.name} (${deletingMajor?.code}) không?`}
        variant="danger"
        confirmText="Xóa ngành"
      />
    </div>
  );
}
