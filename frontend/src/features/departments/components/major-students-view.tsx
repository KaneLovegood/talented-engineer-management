'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, GraduationCap, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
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
      limit: 20,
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

      {/* Student Management Header with Actions */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Sinh viên ngành: {activeMajor?.name ?? 'Chưa chọn ngành'} ({activeMajor?.code ?? '-'})
            </h3>
            <p className="text-[11px] text-slate-500">
              Tổng số sinh viên: {pagination?.total ?? 0} sinh viên
            </p>
          </div>

          {activeMajor && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={isExporting}
                className="gap-1.5 text-xs"
              >
                <Download className="size-3.5" />
                {isExporting ? 'Đang xuất...' : 'Xuất Excel'}
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Upload className="size-3.5" />
                Import Excel
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  setEditingStudent(null);
                  setIsStudentModalOpen(true);
                }}
                className="gap-1.5 text-xs"
              >
                <Plus className="size-3.5" />
                Thêm sinh viên
              </Button>
            </div>
          )}
        </div>

        {/* Minimalist Student Table strictly following user format */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-medium tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/20">
              <tr>
                <th className="w-12 px-3.5 py-2.5 text-center">STT</th>
                <th className="px-3.5 py-2.5">MSSV</th>
                <th className="px-3.5 py-2.5">Họ tên</th>
                <th className="px-3.5 py-2.5">Lớp</th>
                <th className="px-3.5 py-2.5 text-center">Năm sinh</th>
                <th className="px-3.5 py-2.5 text-center">Giới tính</th>
                <th className="px-3.5 py-2.5">Quê Quán</th>
                <th className="px-3.5 py-2.5">Số điện thoại</th>
                <th className="w-20 px-3.5 py-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {studentsQuery.isLoading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Đang tải danh sách sinh viên...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Chưa có sinh viên nào trong ngành này. Bạn có thể bấm &quot;Thêm sinh viên&quot;
                    hoặc &quot;Import Excel&quot;.
                  </td>
                </tr>
              ) : (
                students.map((student, idx) => (
                  <tr key={student.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-3.5 py-2.5 text-center text-slate-400">
                      {(page - 1) * 20 + idx + 1}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                      {student.studentCode}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {student.fullName}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px]">
                      {student.className || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-center text-slate-600 dark:text-slate-400">
                      {student.dateOfBirth || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-center text-slate-600 dark:text-slate-400">
                      {student.gender || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">
                      {student.placeOfBirth || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {student.phone || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          title="Sửa"
                          onClick={() => {
                            setEditingStudent(student);
                            setIsStudentModalOpen(true);
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Xóa"
                          onClick={() => setDeletingStudent(student)}
                          className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Minimalist Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800">
            <span>
              Trang {pagination.page} / {pagination.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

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
