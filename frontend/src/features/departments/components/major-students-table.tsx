'use client';

import { Download, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';

import type { Major, Student } from '../types/departments.types';

export interface MajorStudentsTableProps {
  activeMajor: Major | null;
  students: Student[];
  isLoading: boolean;
  pagination?: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onExportExcel: () => void;
  onOpenImportModal: () => void;
  onOpenCreateStudentModal: () => void;
  isExporting: boolean;
}

interface StudentColumnFilters {
  className: string;
  dateOfBirth: string;
  fullName: string;
  gender: string;
  phone: string;
  placeOfBirth: string;
  studentCode: string;
}

export function MajorStudentsTable({
  activeMajor,
  students,
  isLoading,
  pagination,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onEditStudent,
  onDeleteStudent,
  onExportExcel,
  onOpenImportModal,
  onOpenCreateStudentModal,
  isExporting,
}: MajorStudentsTableProps) {
  const [columnFilters, setColumnFilters] = useState<StudentColumnFilters>({
    className: '',
    dateOfBirth: '',
    fullName: '',
    gender: '',
    phone: '',
    placeOfBirth: '',
    studentCode: '',
  });

  const handleFilterChange = (key: keyof StudentColumnFilters, value: string) => {
    setColumnFilters((prev) => ({ ...prev, [key]: value }));
  };

  const hasActiveFilters = Object.values(columnFilters).some(Boolean);

  const resetFilters = () => {
    setColumnFilters({
      className: '',
      dateOfBirth: '',
      fullName: '',
      gender: '',
      phone: '',
      placeOfBirth: '',
      studentCode: '',
    });
  };

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      if (
        columnFilters.studentCode &&
        !student.studentCode.toLowerCase().includes(columnFilters.studentCode.toLowerCase().trim())
      ) {
        return false;
      }
      if (
        columnFilters.fullName &&
        !student.fullName.toLowerCase().includes(columnFilters.fullName.toLowerCase().trim())
      ) {
        return false;
      }
      if (
        columnFilters.className &&
        !(student.className || '')
          .toLowerCase()
          .includes(columnFilters.className.toLowerCase().trim())
      ) {
        return false;
      }
      if (
        columnFilters.dateOfBirth &&
        !(student.dateOfBirth || '').includes(columnFilters.dateOfBirth.trim())
      ) {
        return false;
      }
      if (
        columnFilters.gender &&
        !(student.gender || '').toLowerCase().includes(columnFilters.gender.toLowerCase().trim())
      ) {
        return false;
      }
      if (
        columnFilters.placeOfBirth &&
        !(student.placeOfBirth || '')
          .toLowerCase()
          .includes(columnFilters.placeOfBirth.toLowerCase().trim())
      ) {
        return false;
      }
      if (columnFilters.phone && !(student.phone || '').includes(columnFilters.phone.trim())) {
        return false;
      }
      return true;
    });
  }, [students, columnFilters]);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
        <div>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Sinh viên ngành: {activeMajor?.name ?? 'Chưa chọn'} ({activeMajor?.code})
          </span>
          <div className="text-[11px] text-slate-500">
            Tổng số sinh viên: {pagination?.total ?? 0} sinh viên
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={onExportExcel}
            disabled={isExporting || students.length === 0}
            className="gap-1 text-xs"
          >
            <Download className="size-3" />
            Xuất Excel
          </Button>
          <Button variant="outline" size="xs" onClick={onOpenImportModal} className="gap-1 text-xs">
            <Upload className="size-3" />
            Import Excel
          </Button>
          <Button size="xs" onClick={onOpenCreateStudentModal} className="gap-1 text-xs">
            <Plus className="size-3" />
            Thêm sinh viên
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <tr>
              <th className="w-12 px-4 py-3.5 text-center">STT</th>
              <th className="px-4 py-3.5">MSSV</th>
              <th className="px-4 py-3.5">Họ tên</th>
              <th className="px-4 py-3.5">Lớp</th>
              <th className="px-4 py-3.5 text-center">Năm sinh</th>
              <th className="px-4 py-3.5 text-center">Giới tính</th>
              <th className="px-4 py-3.5">Quê Quán</th>
              <th className="px-4 py-3.5">Số điện thoại</th>
              <th className="px-4 py-3.5 text-center">Thao tác</th>
            </tr>
            <tr className="border-t border-slate-200/80 bg-slate-50/20 dark:border-slate-800 dark:bg-slate-800/10">
              <th className="p-1.5 text-center font-normal">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    title="Xóa bộ lọc cột"
                    className="inline-flex size-6 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-red-500 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="size-3" />
                  </button>
                )}
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.studentCode}
                  onChange={(e) => handleFilterChange('studentCode', e.target.value)}
                  placeholder="Lọc MSSV..."
                  className="h-7 border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.fullName}
                  onChange={(e) => handleFilterChange('fullName', e.target.value)}
                  placeholder="Lọc họ tên..."
                  className="h-7 border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.className}
                  onChange={(e) => handleFilterChange('className', e.target.value)}
                  placeholder="Lọc lớp..."
                  className="h-7 border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.dateOfBirth}
                  onChange={(e) => handleFilterChange('dateOfBirth', e.target.value)}
                  placeholder="Lọc năm sinh..."
                  className="h-7 border-slate-200 bg-white px-2 text-center text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 font-normal">
                <select
                  value={columnFilters.gender}
                  onChange={(e) => handleFilterChange('gender', e.target.value)}
                  aria-label="Lọc theo giới tính"
                  className="h-7 w-full rounded border border-slate-200 bg-white px-1 text-xs text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="">Tất cả</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.placeOfBirth}
                  onChange={(e) => handleFilterChange('placeOfBirth', e.target.value)}
                  placeholder="Lọc quê quán..."
                  className="h-7 border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 font-normal">
                <Input
                  value={columnFilters.phone}
                  onChange={(e) => handleFilterChange('phone', e.target.value)}
                  placeholder="Lọc SĐT..."
                  className="h-7 border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
              <th className="p-1.5 text-center font-normal" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  Đang tải danh sách sinh viên...
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  {students.length === 0
                    ? 'Chưa có sinh viên nào trong ngành này. Bạn có thể bấm "Thêm sinh viên" hoặc "Import Excel".'
                    : 'Không tìm thấy sinh viên nào phù hợp với bộ lọc.'}
                </td>
              </tr>
            ) : (
              filteredStudents.map((student, idx) => (
                <tr key={student.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {student.studentCode}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {student.fullName}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                    {student.className || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-600 dark:text-slate-400">
                    {student.dateOfBirth || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-600 dark:text-slate-400">
                    {student.gender || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                    {student.placeOfBirth || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                    {student.phone || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        title="Sửa"
                        onClick={() => onEditStudent(student)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Xóa"
                        onClick={() => onDeleteStudent(student)}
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

      {/* Pagination with page size selection */}
      {pagination && (
        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemLabel="sinh viên"
          pageSize={pageSize}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={onPageSizeChange}
          onPageChange={onPageChange}
          className="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
        />
      )}
    </div>
  );
}
