'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Edit2, GraduationCap, Plus, Search, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import { deleteMajor } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Major } from '../types/departments.types';
import { MajorModal } from './major-modal';

interface MajorInfoViewProps {
  isAllScope: boolean;
  isFacultyScope: boolean;
  queryClient?: any;
}

export function MajorInfoView({ isAllScope, isFacultyScope, queryClient }: MajorInfoViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isMajorModalOpen, setIsMajorModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState<Major | null>(null);
  const [deletingMajor, setDeletingMajor] = useState<Major | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderTarget(document.getElementById('page-header-actions-target'));
  }, []);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(
    majorsQueryOptions(selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode),
  );
  const majors = majorsQuery.data ?? [];

  const facultyMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of faculties) {
      map.set(f.code, f.name);
    }
    return map;
  }, [faculties]);

  const filteredMajors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return majors;
    }
    return majors.filter(
      (m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q),
    );
  }, [majors, search]);

  const canManage = isAllScope || isFacultyScope;

  const handleDeleteMajor = async () => {
    if (!deletingMajor) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteMajor(deletingMajor.code);
      toast.success(`Đã xóa ngành ${deletingMajor.name} (${deletingMajor.code})`);
      setDeletingMajor(null);
      await qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa ngành');
    } finally {
      setIsDeleting(false);
    }
  };

  const actionButton = canManage ? (
    <Button
      variant="navy"
      size="default"
      onClick={() => {
        setEditingMajor(null);
        setIsMajorModalOpen(true);
      }}
      className="h-8.5 gap-1.5 rounded-lg px-3.5 text-xs font-semibold shadow-xs"
    >
      <Plus className="size-3.5" />
      <span>Thêm ngành</span>
    </Button>
  ) : null;

  return (
    <div className="space-y-4">
      {headerTarget && actionButton ? createPortal(actionButton, headerTarget) : null}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Building2 className="size-4 shrink-0 text-slate-500" />
          <span className="shrink-0">Khoa:</span>
        </div>
        <select
          value={selectedFacultyCode}
          onChange={(e) => setSelectedFacultyCode(e.target.value)}
          className="focus:border-accent h-8.5 max-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="ALL">Tất cả khoa</option>
          {faculties.map((f) => (
            <option key={f.code} value={f.code}>
              {f.name} ({f.code})
            </option>
          ))}
        </select>

        <div className="relative w-full sm:w-60 lg:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã hoặc tên ngành..."
            className="focus:border-accent h-8.5 rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs text-slate-800 shadow-2xs transition-colors outline-none hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              title="Xóa tìm kiếm"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {!headerTarget && actionButton && <div className="ml-auto">{actionButton}</div>}
      </div>

      {/* Majors Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <GraduationCap className="size-4 text-slate-500" />
            <span>Danh sách các Ngành đào tạo</span>
          </div>
          <span className="text-[11px] font-normal text-slate-500">
            Tổng số: {filteredMajors.length} ngành
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th scope="col" className="w-14 px-4 py-3 text-center">
                  STT
                </th>
                <th scope="col" className="w-32 px-4 py-3">
                  Mã ngành
                </th>
                <th scope="col" className="px-4 py-3">
                  Tên ngành
                </th>
                <th scope="col" className="px-4 py-3">
                  Khoa trực thuộc
                </th>
                {canManage && (
                  <th scope="col" className="w-24 px-4 py-3 text-right">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {majorsQuery.isLoading ? (
                <TableRowsSkeleton columns={canManage ? 5 : 4} rows={5} />
              ) : filteredMajors.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 5 : 4}
                    className="px-4 py-8 text-center text-xs text-slate-500 italic"
                  >
                    Không tìm thấy ngành đào tạo nào
                  </td>
                </tr>
              ) : (
                filteredMajors.map((m, idx) => (
                  <tr
                    key={m.code}
                    className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3 text-center text-xs text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {m.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {m.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {facultyMap.get(m.facultyCode) || m.facultyCode}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title="Chỉnh sửa"
                            onClick={() => {
                              setEditingMajor(m);
                              setIsMajorModalOpen(true);
                            }}
                            className="hover:text-accent rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Xóa ngành"
                            onClick={() => setDeletingMajor(m)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <MajorModal
        isOpen={isMajorModalOpen}
        onClose={() => {
          setIsMajorModalOpen(false);
          setEditingMajor(null);
        }}
        major={editingMajor}
        faculties={faculties}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deletingMajor)}
        onClose={() => setDeletingMajor(null)}
        onConfirm={handleDeleteMajor}
        title="Xóa Ngành đào tạo"
        description={`Bạn có chắc chắn muốn xóa ngành ${deletingMajor?.name} (${deletingMajor?.code})? Hành động này không thể hoàn tác.`}
        variant="danger"
        confirmText="Xóa ngành"
        isLoading={isDeleting}
      />
    </div>
  );
}
