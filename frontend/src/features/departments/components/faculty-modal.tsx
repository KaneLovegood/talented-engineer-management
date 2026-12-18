'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';

import {
  createFaculty,
  createMajor,
  deleteMajor,
  updateFaculty,
  updateMajor,
} from '../api/departments.api';
import { departmentQueryKeys, majorsQueryOptions } from '../hooks/departments.queries';
import type { Faculty, Major } from '../types/departments.types';

interface FacultyModalProps {
  canCreateMajors?: boolean;
  canDeleteMajors?: boolean;
  canManageFaculty?: boolean;
  canManageMajors?: boolean;
  canUpdateMajors?: boolean;
  faculty?: Faculty | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface DraftMajor {
  code: string;
  id: number;
  name: string;
}

export function FacultyModal({
  faculty,
  isOpen,
  onClose,
  onSuccess,
  canCreateMajors,
  canDeleteMajors,
  canManageFaculty = true,
  canManageMajors = false,
  canUpdateMajors,
}: FacultyModalProps) {
  const effectiveCanCreateMajors = canCreateMajors ?? canManageMajors;
  const effectiveCanUpdateMajors = canUpdateMajors ?? canManageMajors;
  const effectiveCanDeleteMajors = canDeleteMajors ?? canManageMajors;
  const queryClient = useQueryClient();
  const isEdit = Boolean(faculty);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftMajors, setDraftMajors] = useState<DraftMajor[]>([]);
  const [nextDraftId, setNextDraftId] = useState(0);
  const [newMajorCode, setNewMajorCode] = useState('');
  const [newMajorName, setNewMajorName] = useState('');
  const [editingMajor, setEditingMajor] = useState<Major | null>(null);
  const [editingMajorName, setEditingMajorName] = useState('');
  const [deletingMajor, setDeletingMajor] = useState<Major | null>(null);
  const [isSavingMajor, setIsSavingMajor] = useState(false);

  const majorsQuery = useQuery({
    ...majorsQueryOptions(faculty?.code),
    enabled: isOpen && Boolean(faculty?.code),
  });

  useEffect(() => {
    setCode(faculty?.code ?? '');
    setName(faculty?.name ?? '');
    setDraftMajors([]);
    setNextDraftId(0);
    setNewMajorCode('');
    setNewMajorName('');
    setEditingMajor(null);
  }, [faculty, isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isEdit && !canManageFaculty) {
      return;
    }
    if (!code.trim() || !name.trim()) {
      toast.error('Vui lòng nhập đầy đủ mã và tên khoa');
      return;
    }
    if (draftMajors.some((major) => !major.code.trim() || !major.name.trim())) {
      toast.error('Vui lòng nhập mã và tên cho tất cả ngành mới');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && faculty && canManageFaculty) {
        await updateFaculty(faculty.code, { name: name.trim() });
        toast.success(`Cập nhật thông tin khoa ${faculty.code} thành công`);
      } else {
        const createdFaculty = await createFaculty({
          code: code.trim().toUpperCase(),
          name: name.trim(),
        });
        const results = await Promise.allSettled(
          draftMajors.map((major) =>
            createMajor({
              code: major.code.trim().toUpperCase(),
              facultyCode: createdFaculty.code,
              name: major.name.trim(),
            }),
          ),
        );
        const failedMajors = results.filter((result) => result.status === 'rejected').length;
        if (failedMajors > 0) {
          toast.warning(
            `Đã tạo khoa ${createdFaculty.code}, nhưng ${failedMajors} ngành chưa tạo được. Bạn có thể bổ sung trong phần chỉnh sửa khoa.`,
          );
        } else {
          toast.success(`Tạo khoa ${createdFaculty.code} thành công`);
        }
      }
      onSuccess();
      onClose();
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(message || 'Có lỗi xảy ra khi lưu khoa');
    } finally {
      setIsSubmitting(false);
    }
  };

  const addDraftMajor = () => {
    setDraftMajors((current) => [...current, { code: '', id: nextDraftId, name: '' }]);
    setNextDraftId((current) => current + 1);
  };

  const updateDraftMajor = (id: number, field: 'code' | 'name', value: string) => {
    setDraftMajors((current) =>
      current.map((major) => (major.id === id ? { ...major, [field]: value } : major)),
    );
  };

  const handleCreateMajor = async () => {
    if (!faculty || !newMajorCode.trim() || !newMajorName.trim()) {
      toast.error('Vui lòng nhập mã và tên ngành');
      return;
    }
    setIsSavingMajor(true);
    try {
      await createMajor({
        code: newMajorCode.trim().toUpperCase(),
        facultyCode: faculty.code,
        name: newMajorName.trim(),
      });
      setNewMajorCode('');
      setNewMajorName('');
      await queryClient.invalidateQueries({ queryKey: departmentQueryKeys.majors(faculty.code) });
      onSuccess();
      toast.success('Đã thêm ngành vào khoa');
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(message || 'Không thể thêm ngành');
    } finally {
      setIsSavingMajor(false);
    }
  };

  const handleUpdateMajor = async () => {
    if (!editingMajor || !editingMajorName.trim()) {
      return;
    }
    setIsSavingMajor(true);
    try {
      await updateMajor(editingMajor.code, { name: editingMajorName.trim() });
      setEditingMajor(null);
      await queryClient.invalidateQueries({ queryKey: departmentQueryKeys.majors(faculty?.code) });
      onSuccess();
      toast.success(`Đã cập nhật ngành ${editingMajor.code}`);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(message || 'Không thể cập nhật ngành');
    } finally {
      setIsSavingMajor(false);
    }
  };

  const handleDeleteMajor = async () => {
    if (!deletingMajor) {
      return;
    }
    setIsSavingMajor(true);
    try {
      await deleteMajor(deletingMajor.code);
      toast.success(`Đã xóa ngành ${deletingMajor.code}`);
      setDeletingMajor(null);
      await queryClient.invalidateQueries({ queryKey: departmentQueryKeys.majors(faculty?.code) });
      onSuccess();
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      toast.error(message || 'Không thể xóa ngành');
    } finally {
      setIsSavingMajor(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thông tin khoa"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="faculty-modal-title"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2
              id="faculty-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEdit ? 'Chỉnh sửa Khoa' : 'Thêm Khoa mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Thông tin khoa và danh sách ngành trực thuộc
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="size-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="min-h-0 space-y-5 overflow-y-auto p-5">
          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mã khoa <span className="text-red-500">*</span>
              </label>
              <Input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                disabled={isEdit || !canManageFaculty}
                placeholder="VD: FIT"
                required
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tên khoa <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={!canManageFaculty}
                placeholder="VD: Khoa Công nghệ Thông tin"
                required
                className="h-9 text-xs"
              />
            </div>
          </section>

          <section className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ngành trực thuộc
                </h3>
                <p className="text-xs text-slate-500">
                  {isEdit
                    ? `Các ngành thuộc khoa ${faculty?.code}`
                    : 'Có thể khai báo ngành ngay khi tạo khoa'}
                </p>
              </div>
              {effectiveCanCreateMajors && !isEdit && (
                <Button type="button" variant="outline" size="sm" onClick={addDraftMajor}>
                  <Plus className="size-3.5" />
                  Thêm ngành
                </Button>
              )}
            </div>

            {isEdit ? (
              <div className="space-y-2">
                {majorsQuery.isPending ? (
                  <p className="text-xs text-slate-500">Đang tải danh sách ngành…</p>
                ) : majorsQuery.isError ? (
                  <div className="flex items-center justify-between gap-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span>Không thể tải danh sách ngành.</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void majorsQuery.refetch()}
                    >
                      Thử lại
                    </Button>
                  </div>
                ) : majorsQuery.data?.length ? (
                  majorsQuery.data.map((major) => (
                    <div
                      key={major.code}
                      className="flex flex-wrap items-center gap-2 rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
                    >
                      <span className="min-w-16 rounded bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                        {major.code}
                      </span>
                      {editingMajor?.code === major.code ? (
                        <Input
                          value={editingMajorName}
                          onChange={(event) => setEditingMajorName(event.target.value)}
                          aria-label={`Tên ngành ${major.code}`}
                          className="h-8 min-w-40 flex-1 text-xs"
                        />
                      ) : (
                        <span className="min-w-40 flex-1 text-xs text-slate-800 dark:text-slate-100">
                          {major.name}
                        </span>
                      )}
                      {(effectiveCanUpdateMajors || effectiveCanDeleteMajors) && (
                        <div className="flex items-center gap-1">
                          {editingMajor?.code === major.code ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isSavingMajor}
                                onClick={() => void handleUpdateMajor()}
                              >
                                Lưu
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingMajor(null)}
                              >
                                Hủy
                              </Button>
                            </>
                          ) : (
                            <>
                              {effectiveCanUpdateMajors && (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  aria-label={`Sửa ngành ${major.name}`}
                                  title={`Sửa ngành ${major.name}`}
                                  onClick={() => {
                                    setEditingMajor(major);
                                    setEditingMajorName(major.name);
                                  }}
                                >
                                  <Edit2 className="size-4" />
                                </Button>
                              )}
                              {effectiveCanDeleteMajors && (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  aria-label={`Xóa ngành ${major.name}`}
                                  title={`Xóa ngành ${major.name}`}
                                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  onClick={() => setDeletingMajor(major)}
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="rounded-md bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-slate-800/60">
                    Khoa này chưa có ngành.
                  </p>
                )}

                {effectiveCanCreateMajors && (
                  <div className="grid gap-2 rounded-md border border-dashed border-slate-300 p-3 sm:grid-cols-[minmax(100px,0.7fr)_minmax(160px,1.3fr)_auto] dark:border-slate-700">
                    <Input
                      value={newMajorCode}
                      onChange={(event) => setNewMajorCode(event.target.value)}
                      placeholder="Mã ngành, VD: SE"
                      aria-label="Mã ngành mới"
                      className="h-9 text-xs"
                    />
                    <Input
                      value={newMajorName}
                      onChange={(event) => setNewMajorName(event.target.value)}
                      placeholder="Tên ngành"
                      aria-label="Tên ngành mới"
                      className="h-9 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSavingMajor}
                      onClick={() => void handleCreateMajor()}
                    >
                      <Plus className="size-3.5" />
                      Thêm ngành
                    </Button>
                  </div>
                )}
              </div>
            ) : effectiveCanCreateMajors && draftMajors.length > 0 ? (
              <div className="space-y-2">
                {draftMajors.map((major) => (
                  <div
                    key={major.id}
                    className="grid gap-2 sm:grid-cols-[minmax(100px,0.7fr)_minmax(160px,1.3fr)_auto]"
                  >
                    <Input
                      value={major.code}
                      onChange={(event) => updateDraftMajor(major.id, 'code', event.target.value)}
                      placeholder="Mã ngành, VD: SE"
                      aria-label="Mã ngành"
                      className="h-9 text-xs"
                    />
                    <Input
                      value={major.name}
                      onChange={(event) => updateDraftMajor(major.id, 'name', event.target.value)}
                      placeholder="Tên ngành"
                      aria-label="Tên ngành"
                      className="h-9 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Bỏ ngành khỏi danh sách tạo khoa"
                      onClick={() =>
                        setDraftMajors((current) => current.filter((item) => item.id !== major.id))
                      }
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md bg-slate-50 px-3 py-3 text-xs text-slate-500 dark:bg-slate-800/60">
                Chưa thêm ngành. Bạn có thể bổ sung sau khi tạo khoa.
              </p>
            )}
          </section>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            {canManageFaculty && (
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting ? 'Đang lưu…' : isEdit ? 'Cập nhật khoa' : 'Tạo khoa'}
              </Button>
            )}
          </div>
        </form>
      </section>

      <ConfirmationModal
        isOpen={Boolean(deletingMajor)}
        onClose={() => setDeletingMajor(null)}
        onConfirm={handleDeleteMajor}
        title="Xóa ngành"
        description={`Bạn có chắc muốn xóa ngành ${deletingMajor?.name ?? ''} (${deletingMajor?.code ?? ''})?`}
        variant="danger"
        confirmText="Xóa ngành"
        isLoading={isSavingMajor}
      />
    </div>
  );
}
