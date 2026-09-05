'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, BookOpen, Globe, GraduationCap, Medal, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  createAchievementType,
  deleteAchievementType,
  publishAchievementTypeSchema,
  updateAchievementType,
} from '@/features/achievements/api/achievements.api';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  AchievementConfigurationType,
  AchievementType,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

import { LanguageCertificateWorkspace } from './workspaces/language-certificate-workspace/language-certificate-workspace';
import { StandardAchievementWorkspace } from './workspaces/standard-achievement-workspace';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

function getTypeIcon(code: string, configType?: string) {
  if (
    configType === 'LANGUAGE_CERTIFICATE' ||
    code === 'LANGUAGE_CERTIFICATE' ||
    code === 'FOREIGN_LANGUAGE_CERTIFICATE'
  ) {
    return <Globe className="size-4.5 text-[#002b6b]" />;
  }
  if (code.includes('RESEARCH') || code.includes('PAPER')) {
    return <BookOpen className="size-4.5 text-[#0b6b3e]" />;
  }
  if (code.includes('GPA') || code.includes('ACADEMIC')) {
    return <GraduationCap className="size-4.5 text-[#7c3aed]" />;
  }
  if (code.includes('AWARD') || code.includes('OLYMPIAD')) {
    return <Award className="size-4.5 text-[#d97706]" />;
  }
  return <Medal className="size-4.5 text-[#395ca5]" />;
}

export function AchievementTypesManagement() {
  const queryClient = useQueryClient();
  const { user, canRead } = useRbac();

  const hasReadPermission = canRead('CRITERIA') || canRead('ACHIEVEMENT');
  const canManage =
    user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') || user?.roleCodes.includes('MAJOR_HEAD');

  const {
    data: types = [],
    isPending,
    error,
  } = useQuery(achievementTypesQueryOptions(hasReadPermission));

  const loadError = error
    ? getApiErrorMessage(error, { fallback: 'Không thể tải danh sách loại thành tích.' })
    : null;

  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditTypeDialog, setShowEditTypeDialog] = useState(false);
  const [showDeleteTypeConfirm, setShowDeleteTypeConfirm] = useState(false);

  // Form states for creating a new type
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDesc, setNewTypeDesc] = useState('');
  const [newTypeConfigType, setNewTypeConfigType] =
    useState<AchievementConfigurationType>('STANDARD');

  // Form states for editing basic info of selected type
  const [editTypeName, setEditTypeName] = useState('');
  const [editTypeDesc, setEditTypeDesc] = useState('');
  const [editTypeConfigType, setEditTypeConfigType] =
    useState<AchievementConfigurationType>('STANDARD');

  const filteredTypes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return types;
    }
    return types.filter(
      (t) => t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q),
    );
  }, [types, searchQuery]);

  const selectedType = useMemo(
    () => types.find((t) => t.id === selectedTypeId) ?? filteredTypes[0] ?? types[0] ?? null,
    [types, selectedTypeId, filteredTypes],
  );

  useEffect(() => {
    if (types.length && !selectedTypeId) {
      setSelectedTypeId(types[0]!.id);
    }
  }, [types, selectedTypeId]);

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<AchievementType> }) =>
      updateAchievementType(id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<AchievementType[]>(achievementQueryKeys.types(), (current = []) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setShowEditTypeDialog(false);
      notification.success('Đã lưu thay đổi loại thành tích.');
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể lưu thay đổi loại thành tích.' });
    },
  });

  const createMutation = useMutation({
    mutationFn: createAchievementType,
    onSuccess: (created) => {
      queryClient.setQueryData<AchievementType[]>(achievementQueryKeys.types(), (current = []) => [
        ...current,
        created,
      ]);
      setSelectedTypeId(created.id);
      setShowCreateDialog(false);
      setNewTypeCode('');
      setNewTypeName('');
      setNewTypeDesc('');
      setNewTypeConfigType('STANDARD');
      notification.success('Đã tạo loại thành tích mới.');
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể tạo loại thành tích mới.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAchievementType,
    onSuccess: (_, deletedId) => {
      queryClient.setQueryData<AchievementType[]>(achievementQueryKeys.types(), (current = []) =>
        current.filter((item) => item.id !== deletedId),
      );
      setShowDeleteTypeConfirm(false);
      setSelectedTypeId('');
      notification.success('Đã xóa loại thành tích thành công.');
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể xóa loại thành tích.' });
    },
  });

  const publishMutation = useMutation({
    mutationFn: publishAchievementTypeSchema,
    onSuccess: (updated) => {
      queryClient.setQueryData<AchievementType[]>(achievementQueryKeys.types(), (current = []) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      notification.success(`Đã công bố phiên bản cấu trúc mới (v${updated.currentSchemaVersion}).`);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể công bố phiên bản cấu trúc mới.' });
    },
  });

  const isBusy =
    updateMutation.isPending ||
    createMutation.isPending ||
    publishMutation.isPending ||
    deleteMutation.isPending;

  const hasUnpublishedChanges = useMemo(() => {
    if (!selectedType) {
      return false;
    }
    const schemas = selectedType.schemas || [];
    const latestPublished =
      schemas.find((s) => s.version === selectedType.currentSchemaVersion) ||
      (schemas.length > 0 ? schemas[schemas.length - 1] : null);

    if (!latestPublished) {
      return false;
    }

    const currentFields = selectedType.attributesSchema || [];
    const publishedFields = latestPublished.fields || [];

    if (currentFields.length !== publishedFields.length) {
      return true;
    }

    for (let i = 0; i < currentFields.length; i++) {
      const c = currentFields[i]!;
      const p = publishedFields[i]!;
      if (
        c.key !== p.key ||
        c.label !== p.label ||
        c.type !== p.type ||
        Boolean(c.required) !== Boolean(p.required) ||
        (c.placeholder || '') !== (p.placeholder || '')
      ) {
        return true;
      }

      const optC = (c.options || []).filter(Boolean);
      const optP = (p.options || []).filter(Boolean);
      if (JSON.stringify(optC) !== JSON.stringify(optP)) {
        return true;
      }

      const valC = Object.fromEntries(
        Object.entries(c.validation || {}).filter(
          ([, v]) => v !== undefined && v !== null && v !== '',
        ),
      );
      const valP = Object.fromEntries(
        Object.entries(p.validation || {}).filter(
          ([, v]) => v !== undefined && v !== null && v !== '',
        ),
      );
      if (JSON.stringify(valC) !== JSON.stringify(valP)) {
        return true;
      }
    }
    return false;
  }, [selectedType]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const handleOpenEditTypeDialog = () => {
    if (!selectedType) {
      return;
    }
    setEditTypeName(selectedType.name);
    setEditTypeDesc(selectedType.description || '');
    setEditTypeConfigType(selectedType.configurationType || 'STANDARD');
    setShowEditTypeDialog(true);
  };

  const isLanguageCertificate =
    selectedType?.configurationType === 'LANGUAGE_CERTIFICATE' ||
    selectedType?.code === 'LANGUAGE_CERTIFICATE' ||
    selectedType?.code === 'FOREIGN_LANGUAGE_CERTIFICATE';

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1560px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Top Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
              QUẢN TRỊ CẤU HÌNH DỮ LIỆU & CHUẨN HÓA
            </p>
            <h1 className="mt-1 flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold text-[#002b6b] sm:text-[30px] sm:leading-9">
              <Medal className="size-8 text-[#002b6b]" />
              Danh mục Loại thành tích
            </h1>
            <p className="mt-1 text-xs text-[#434651] sm:text-sm">
              Quản lý danh mục các loại thành tích xét tuyển, cấu hình trường động và ma trận chuẩn
              hóa ngoại ngữ theo thời gian thực.
            </p>
          </div>

          {canManage && (
            <Button
              onClick={() => setShowCreateDialog(true)}
              className="h-10 shrink-0 bg-[#002b6b] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#1a428a]"
            >
              <Plus className="mr-1.5 size-4" /> Tạo loại thành tích mới
            </Button>
          )}
        </div>

        {/* SELECTION BAR WITH SEARCH & QUICK INFO (Clean, Compact, No Scrollbars, No Truncation) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Left: Search input & Select Dropdown */}
            <div className="flex flex-1 flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              {/* Search input */}
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm loại thành tích..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50/70 pr-3 pl-10 text-xs transition outline-none focus:border-[#002b6b] focus:bg-white focus:ring-3 focus:ring-[#395ca5]/20 sm:text-sm"
                />
              </div>

              {/* Select Dropdown */}
              <div className="max-w-md flex-1">
                <select
                  value={selectedTypeId}
                  onChange={(e) => setSelectedTypeId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-900 transition outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 sm:text-sm"
                >
                  {filteredTypes.length === 0 ? (
                    <option value="">Không tìm thấy loại thành tích phù hợp</option>
                  ) : (
                    filteredTypes.map((type) => {
                      return (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>
            </div>

            {/* Right: Quick Info summary of currently selected type */}
            {selectedType && (
              <div className="flex shrink-0 items-center gap-3 rounded-xl border border-[#c6d7fe] bg-[#edf3ff] px-4 py-2.5 text-xs text-[#002b6b]">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-white shadow-xs">
                  {getTypeIcon(selectedType.code, selectedType.configurationType)}
                </div>
                <div>
                  <span className="font-bold text-slate-900">{selectedType.name}</span>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-600">
                    <span>
                      {selectedType.configurationType === 'LANGUAGE_CERTIFICATE' ||
                      selectedType.code === 'LANGUAGE_CERTIFICATE' ||
                      selectedType.code === 'FOREIGN_LANGUAGE_CERTIFICATE'
                        ? 'Chế độ Ngoại ngữ đa tầng'
                        : `${selectedType.attributesSchema?.length || 0} trường động`}
                    </span>
                    <span>• Phiên bản v{selectedType.currentSchemaVersion ?? 1}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* FULL-WIDTH ACTIVE WORKSPACE CONTAINER (100% Canvas, Spacious 3-Column Catalog) */}
        <div className="w-full">
          {selectedType ? (
            isLanguageCertificate ? (
              <LanguageCertificateWorkspace
                selectedType={selectedType}
                canManage={canManage}
                isBusy={isBusy}
                hasUnpublishedChanges={hasUnpublishedChanges}
                onOpenEditTypeDialog={handleOpenEditTypeDialog}
                onOpenDeleteTypeDialog={() => setShowDeleteTypeConfirm(true)}
                onUpdateType={(input) => updateMutation.mutate({ id: selectedType.id, input })}
                onPublishSchema={() => publishMutation.mutate(selectedType.id)}
              />
            ) : (
              <StandardAchievementWorkspace
                selectedType={selectedType}
                canManage={canManage}
                isBusy={isBusy}
                hasUnpublishedChanges={hasUnpublishedChanges}
                onOpenEditTypeDialog={handleOpenEditTypeDialog}
                onOpenDeleteTypeDialog={() => setShowDeleteTypeConfirm(true)}
                onUpdateType={(input) => updateMutation.mutate({ id: selectedType.id, input })}
                onPublishSchema={() => publishMutation.mutate(selectedType.id)}
              />
            )
          ) : (
            <div className="rounded-2xl border border-dashed bg-white py-20 text-center text-sm text-slate-400">
              Chưa chọn loại thành tích nào.
            </div>
          )}
        </div>

        {/* Dialog: Create New Type */}
        {showCreateDialog && (
          <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
            <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-900">Tạo loại thành tích mới</h3>
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Mã định danh (Viết hoa, viết liền, không dấu)
                  </label>
                  <input
                    type="text"
                    value={newTypeCode}
                    onChange={(e) => setNewTypeCode(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: SCIENTIFIC_RESEARCH"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Tên hiển thị</label>
                  <input
                    type="text"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    placeholder="Ví dụ: Nghiên cứu khoa học"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Chế độ cấu hình</label>
                  <select
                    value={newTypeConfigType}
                    onChange={(e) => setNewTypeConfigType(e.target.value as any)}
                    className={inputClass}
                  >
                    <option value="STANDARD">Biểu mẫu thông thường (Form thuộc tính động)</option>
                    <option value="LANGUAGE_CERTIFICATE">
                      Chứng chỉ ngoại ngữ (Cây đa tầng & Chuẩn hóa CEFR)
                    </option>
                    <option value="PORTFOLIO">Hồ sơ năng lực tổng hợp</option>
                    <option value="COMPETITION">Giải thưởng & Kỳ thi</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Mô tả ngắn</label>
                  <textarea
                    value={newTypeDesc}
                    onChange={(e) => setNewTypeDesc(e.target.value)}
                    placeholder="Mô tả về loại thành tích này..."
                    rows={2}
                    className={`${inputClass} h-auto py-2`}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2 border-t pt-3">
                <Button
                  variant="outline"
                  onClick={() => setShowCreateDialog(false)}
                  className="h-9 text-xs"
                >
                  Hủy bỏ
                </Button>
                <Button
                  onClick={() => {
                    if (newTypeCode.trim() && newTypeName.trim()) {
                      createMutation.mutate({
                        code: newTypeCode.trim(),
                        name: newTypeName.trim(),
                        description: newTypeDesc.trim(),
                        configurationType: newTypeConfigType,
                      });
                    }
                  }}
                  disabled={isBusy}
                  className="h-9 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
                >
                  Tạo mới
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Dialog: Edit Type Info */}
        {showEditTypeDialog && selectedType && (
          <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
            <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
              <h3 className="text-lg font-bold text-slate-900">
                Chỉnh sửa loại thành tích ({selectedType.name})
              </h3>
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Tên loại thành tích
                  </label>
                  <input
                    type="text"
                    value={editTypeName}
                    onChange={(e) => setEditTypeName(e.target.value)}
                    placeholder="Nhập tên loại thành tích..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Chế độ cấu hình</label>
                  <select
                    value={editTypeConfigType}
                    onChange={(e) => setEditTypeConfigType(e.target.value as any)}
                    className={inputClass}
                  >
                    <option value="STANDARD">Biểu mẫu thông thường (Form thuộc tính động)</option>
                    <option value="LANGUAGE_CERTIFICATE">
                      Chứng chỉ ngoại ngữ (Cây đa tầng & Chuẩn hóa CEFR)
                    </option>
                    <option value="PORTFOLIO">Hồ sơ năng lực tổng hợp</option>
                    <option value="COMPETITION">Giải thưởng & Kỳ thi</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Mô tả</label>
                  <textarea
                    value={editTypeDesc}
                    onChange={(e) => setEditTypeDesc(e.target.value)}
                    placeholder="Mô tả về loại thành tích này..."
                    rows={3}
                    className={`${inputClass} h-auto py-2`}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2 border-t pt-3">
                <Button
                  variant="outline"
                  onClick={() => setShowEditTypeDialog(false)}
                  className="h-9 text-xs"
                >
                  Hủy bỏ
                </Button>
                <Button
                  onClick={() => {
                    if (editTypeName.trim()) {
                      updateMutation.mutate({
                        id: selectedType.id,
                        input: {
                          name: editTypeName.trim(),
                          description: editTypeDesc.trim(),
                          configurationType: editTypeConfigType,
                        },
                      });
                    }
                  }}
                  disabled={isBusy}
                  className="h-9 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
                >
                  Lưu thay đổi
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Dialog: Delete Type Confirmation */}
        {selectedType && (
          <ConfirmationModal
            isOpen={showDeleteTypeConfirm}
            onClose={() => setShowDeleteTypeConfirm(false)}
            variant="danger"
            title="Xác nhận xóa loại thành tích"
            description={`Bạn có chắc chắn muốn xóa loại thành tích "${selectedType.name}" (${selectedType.code}) không?`}
            note="Lưu ý: Không thể xóa loại thành tích nếu đã có sinh viên nộp hồ sơ hoặc khai báo thành tích thuộc loại này."
            confirmText="Xác nhận xóa"
            isLoading={deleteMutation.isPending}
            onConfirm={() => deleteMutation.mutate(selectedType.id)}
          />
        )}
      </div>
    </main>
  );
}
