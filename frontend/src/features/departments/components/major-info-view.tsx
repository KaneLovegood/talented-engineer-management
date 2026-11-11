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
  canManageMajors?: boolean;
  isAllScope: boolean;
  isFacultyScope: boolean;
  isMajorScope?: boolean;
  queryClient?: any;
  userFacultyCodes?: readonly string[];
  userMajorCodes?: readonly string[];
}

export function MajorInfoView({
  canManageMajors = false,
  isAllScope,
  isFacultyScope: _isFacultyScope,
  isMajorScope = false,
  queryClient,
  userFacultyCodes = [],
  userMajorCodes = [],
}: MajorInfoViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderTarget(document.getElementById('page-header-actions-target'));
  }, []);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const availableFaculties = useMemo(() => {
    if (isAllScope) {
      return faculties;
    }
    if (userFacultyCodes && userFacultyCodes.length > 0) {
      const filtered = faculties.filter((f) => userFacultyCodes.includes(f.code));
      if (filtered.length > 0) {
        return filtered;
      }
      return userFacultyCodes.map((code) => ({ code, name: code, isActive: true }));
    }
    return faculties;
  }, [faculties, isAllScope, userFacultyCodes]);

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>(() => {
    if (!isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      return userFacultyCodes[0];
    }
    if (isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      return userFacultyCodes[0];
    }
    return 'ALL';
  });

  const [hasInitializedScope, setHasInitializedScope] = useState(false);

  useEffect(() => {
    if (hasInitializedScope) {
      return;
    }
    if (!isAllScope && userFacultyCodes?.length) {
      setSelectedFacultyCode(userFacultyCodes[0]);
      setHasInitializedScope(true);
    } else if (isAllScope && userFacultyCodes?.length && selectedFacultyCode === 'ALL') {
      setSelectedFacultyCode(userFacultyCodes[0]);
      setHasInitializedScope(true);
    }
  }, [isAllScope, userFacultyCodes, hasInitializedScope, selectedFacultyCode]);

  const isFacultyLocked = !isAllScope && availableFaculties.length <= 1;

  const [search, setSearch] = useState('');
  const [isMajorModalOpen, setIsMajorModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState<Major | null>(null);
  const [deletingMajor, setDeletingMajor] = useState<Major | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const effectiveFacultyCode = selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode;

  const majorsQuery = useQuery(majorsQueryOptions(effectiveFacultyCode));
  const majors = majorsQuery.data ?? [];

  const facultyMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of faculties) {
      map.set(f.code, f.name);
    }
    return map;
  }, [faculties]);

  const scopedMajors = useMemo(() => {
    let list = majors;
    if (!isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      list = list.filter((m) => userFacultyCodes.includes(m.facultyCode));
    }
    if (isMajorScope && userMajorCodes && userMajorCodes.length > 0) {
      list = list.filter((m) => userMajorCodes.includes(m.code));
    }
    return list;
  }, [majors, isAllScope, isMajorScope, userFacultyCodes, userMajorCodes]);

  const filteredMajors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return scopedMajors;
    }
    return scopedMajors.filter(
      (m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q),
    );
  }, [scopedMajors, search]);

  const canEditAnyMajor = canManageMajors || isMajorScope;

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

  const actionButton = canManageMajors ? (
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
          disabled={isFacultyLocked}
          value={selectedFacultyCode}
          onChange={(e) => setSelectedFacultyCode(e.target.value)}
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
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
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
                {canEditAnyMajor && (
                  <th scope="col" className="w-24 px-4 py-3 text-right">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {majorsQuery.isLoading ? (
                <TableRowsSkeleton columns={canEditAnyMajor ? 5 : 4} rows={5} />
              ) : filteredMajors.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEditAnyMajor ? 5 : 4}
                    className="px-4 py-8 text-center text-xs text-slate-500 italic"
                  >
                    Không tìm thấy ngành đào tạo nào
                  </td>
                </tr>
              ) : (
                filteredMajors.map((m, idx) => {
                  const canEditThis =
                    canManageMajors || (isMajorScope && userMajorCodes.includes(m.code));
                  const canDeleteThis = canManageMajors;
                  return (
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
                      {canEditAnyMajor && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canEditThis && (
                              <button
                                type="button"
                                title="Chỉnh sửa"
                                onClick={() => {
                                  setEditingMajor(m);
                                  setIsMajorModalOpen(true);
                                }}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                            )}
                            {canDeleteThis && (
                              <button
                                type="button"
                                title="Xóa"
                                onClick={() => setDeletingMajor(m)}
                                className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal create / update */}
      <MajorModal
        isOpen={isMajorModalOpen}
        onClose={() => {
          setIsMajorModalOpen(false);
          setEditingMajor(null);
        }}
        faculties={faculties}
        selectedFacultyCode={selectedFacultyCode === 'ALL' ? undefined : selectedFacultyCode}
        major={editingMajor}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
        }}
      />

      {/* Confirmation modal delete */}
      <ConfirmationModal
        isOpen={Boolean(deletingMajor)}
        onClose={() => setDeletingMajor(null)}
        onConfirm={handleDeleteMajor}
        title="Xóa Ngành đào tạo"
        description={`Bạn có chắc chắn muốn xóa ngành "${deletingMajor?.name}" (${deletingMajor?.code})? Thao tác này chỉ có thể thực hiện khi ngành không còn sinh viên.`}
        variant="danger"
        confirmText="Xóa ngành"
        isLoading={isDeleting}
      />
    </div>
  );
}
