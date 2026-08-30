'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Edit2,
  FolderPlus,
  LoaderCircle,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  createAchievementType,
  publishAchievementTypeSchema,
  updateAchievementType,
} from '@/features/achievements/api/achievements.api';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  AchievementAttributeField,
  AchievementType,
} from '@/features/achievements/types/achievement.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

export function AchievementTypesManagement() {
  const queryClient = useQueryClient();
  const { user, canCreate, canUpdate, canDelete, canRead } = useRbac();

  const hasReadPermission = canRead('ACHIEVEMENT'); // Using ACHIEVEMENT base permissions
  const canManage = user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') || user?.roleCodes.includes('MAJOR_HEAD');

  const { data: types = [], isPending, error } = useQuery(achievementTypesQueryOptions(hasReadPermission));

  const loadError = error
    ? getApiErrorMessage(error, { fallback: 'Không thể tải danh sách loại thành tích.' })
    : null;

  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showFieldDialog, setShowFieldDialog] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);

  // Form states for creating a new type
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDesc, setNewTypeDesc] = useState('');

  // Editing field state
  const [editingFieldIndex, setEditingFieldIndex] = useState<number | null>(null);
  const [fieldKey, setFieldKey] = useState('');
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AchievementAttributeField['type']>('text');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldOptions, setFieldOptions] = useState('');
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');

  const selectedType = useMemo(
    () => types.find((t) => t.id === selectedTypeId) ?? types[0] ?? null,
    [types, selectedTypeId],
  );

  // Set initial selected type once data is loaded
  useMemo(() => {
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
      notification.success('Đã tạo loại thành tích mới.');
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể tạo loại thành tích mới.' });
    },
  });

  const publishMutation = useMutation({
    mutationFn: publishAchievementTypeSchema,
    onSuccess: (updated) => {
      queryClient.setQueryData<AchievementType[]>(achievementQueryKeys.types(), (current = []) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setShowPublishConfirm(false);
      notification.success(`Đã công bố phiên bản cấu trúc mới (v${updated.currentSchemaVersion}).`);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể công bố phiên bản cấu trúc mới.' });
    },
  });

  const isBusy = updateMutation.isPending || createMutation.isPending || publishMutation.isPending;

  // Check if current attributesSchema differs from the latest published version in schemas
  const hasUnpublishedChanges = useMemo(() => {
    if (!selectedType) return false;
    const latestPublished = selectedType.schemas?.find(
      (s) => s.version === selectedType.currentSchemaVersion,
    );
    if (!latestPublished) return true;

    // Compare fields
    const currentFields = selectedType.attributesSchema || [];
    const publishedFields = latestPublished.fields || [];

    if (currentFields.length !== publishedFields.length) return true;

    for (let i = 0; i < currentFields.length; i++) {
      const c = currentFields[i]!;
      const p = publishedFields[i]!;
      if (
        c.key !== p.key ||
        c.label !== p.label ||
        c.type !== p.type ||
        Boolean(c.required) !== Boolean(p.required) ||
        c.placeholder !== p.placeholder ||
        JSON.stringify(c.options || []) !== JSON.stringify(p.options || [])
      ) {
        return true;
      }
    }
    return false;
  }, [selectedType]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const handleAddField = () => {
    if (!selectedType || !fieldKey.trim() || !fieldLabel.trim()) return;

    const newField: AchievementAttributeField = {
      key: fieldKey.trim(),
      label: fieldLabel.trim(),
      type: fieldType,
      required: fieldRequired,
      placeholder: fieldPlaceholder.trim() || undefined,
      options: fieldType === 'select' ? fieldOptions.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
    };

    const currentSchema = [...(selectedType.attributesSchema || [])];
    if (editingFieldIndex !== null) {
      currentSchema[editingFieldIndex] = newField;
    } else {
      if (currentSchema.some((f) => f.key === newField.key)) {
        notification.error('Trường với khóa key này đã tồn tại.');
        return;
      }
      currentSchema.push(newField);
    }

    updateMutation.mutate({
      id: selectedType.id,
      input: { attributesSchema: currentSchema },
    });
    setShowFieldDialog(false);
    resetFieldForm();
  };

  const handleDeleteField = (index: number) => {
    if (!selectedType) return;
    const currentSchema = (selectedType.attributesSchema || []).filter((_, i) => i !== index);
    updateMutation.mutate({
      id: selectedType.id,
      input: { attributesSchema: currentSchema },
    });
  };

  const handleEditField = (index: number) => {
    if (!selectedType) return;
    const field = selectedType.attributesSchema[index]!;
    setEditingFieldIndex(index);
    setFieldKey(field.key);
    setFieldLabel(field.label);
    setFieldType(field.type);
    setFieldRequired(Boolean(field.required));
    setFieldOptions(field.options?.join(', ') ?? '');
    setFieldPlaceholder(field.placeholder ?? '');
    setShowFieldDialog(true);
  };

  const resetFieldForm = () => {
    setEditingFieldIndex(null);
    setFieldKey('');
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldOptions('');
    setFieldPlaceholder('');
  };

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
              QUẢN TRỊ CẤU HÌNH DỮ LIỆU
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
              Danh mục loại thành tích
            </h1>
            <p className="mt-1 text-sm text-[#434651]">
              Định nghĩa cấu trúc thuộc tính động dạng form builder cho từng loại thành tích của sinh viên.
            </p>
          </div>

          {isPending ? (
            <TableSkeleton label="Đang tải danh mục thành tích" rows={5} />
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left Panel: Types list */}
              <div className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] lg:col-span-1">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-bold text-[#191c1e] text-lg">Loại thành tích</h2>
                  {canManage && (
                    <Button
                      onClick={() => setShowCreateDialog(true)}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a] h-9 text-xs"
                    >
                      <Plus className="size-4 mr-1.5" /> Tạo loại mới
                    </Button>
                  )}
                </div>

                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {loadError ? (
                    <div className="text-xs text-red-650 bg-red-50 border border-red-200 p-3.5 rounded-xl font-medium">
                      {loadError}
                    </div>
                  ) : types.length === 0 ? (
                    <div className="text-xs text-slate-500 text-center py-8 border border-dashed rounded-xl">
                      Chưa có loại thành tích nào.
                    </div>
                  ) : (
                    types.map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setSelectedTypeId(type.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          selectedType?.id === type.id
                            ? 'border-[#002b6b] bg-[#e9efff]/50 shadow-xs'
                            : 'border-[#c4c6d2] hover:border-slate-400 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-slate-900">{type.name}</span>
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-sm">
                            {type.code}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">{type.description}</p>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                          <span>Phiên bản form: v{type.currentSchemaVersion ?? 1}</span>
                          <span>{type.attributesSchema?.length || 0} trường động</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Right Panel: Form builder & settings */}
              <div className="lg:col-span-2 space-y-6">
                {selectedType ? (
                  <>
                    {/* Details Card */}
                    <div className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                      <div className="flex flex-wrap items-center justify-between border-b pb-3.5 mb-4 gap-2">
                        <div>
                          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Mã loại: {selectedType.code}</span>
                          <h3 className="font-bold text-xl text-slate-800">{selectedType.name}</h3>
                        </div>
                        {canManage && (
                          <div className="flex gap-2">
                            <Button
                              disabled={isBusy || !hasUnpublishedChanges}
                              onClick={() => setShowPublishConfirm(true)}
                              className="bg-[#0b6b3e] text-white hover:bg-[#07522f] h-9 text-xs"
                            >
                              <Send className="size-4 mr-1.5" /> Công bố cấu trúc v{(selectedType.currentSchemaVersion ?? 1) + 1}
                            </Button>
                          </div>
                        )}
                      </div>

                      {hasUnpublishedChanges && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#ffb4ab] bg-[#ffdad6] p-3 text-xs text-[#93000a]">
                          <AlertCircle className="size-4.5 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Thay đổi chưa công bố:</span> Bạn đang cập nhật các trường động ở chế độ nháp. Sinh viên sẽ tiếp tục sử dụng phiên bản form hiện tại (v{selectedType.currentSchemaVersion ?? 1}) cho đến khi bạn nhấn nút <span className="font-bold">Công bố</span> để khóa và áp dụng cấu hình mới.
                          </div>
                        </div>
                      )}

                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#434651] mb-1.5">Mô tả</label>
                          <textarea
                            value={selectedType.description}
                            disabled={!canManage}
                            onChange={(e) =>
                              updateMutation.mutate({
                                id: selectedType.id,
                                input: { description: e.target.value },
                              })
                            }
                            rows={2}
                            className={`${inputClass} h-auto py-2`}
                            placeholder="Mô tả về loại thành tích..."
                          />
                        </div>
                      </div>
                    </div>

                    {/* Form Builder Component */}
                    <div className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                      <div className="flex items-center justify-between border-b pb-3.5 mb-4">
                        <div>
                          <h4 className="font-bold text-lg text-slate-800">Các trường thông tin động</h4>
                          <p className="text-xs text-slate-500">Form nộp thành tích của sinh viên sẽ sinh tự động các ô nhập liệu này.</p>
                        </div>
                        {canManage && (
                          <Button
                            onClick={() => {
                              resetFieldForm();
                              setShowFieldDialog(true);
                            }}
                            className="bg-white border border-[#002b6b] text-[#002b6b] hover:bg-[#e9efff] h-9 text-xs"
                          >
                            <Plus className="size-4 mr-1.5" /> Thêm trường thông tin
                          </Button>
                        )}
                      </div>

                      <div className="space-y-3">
                        {!(selectedType.attributesSchema?.length) ? (
                          <div className="text-center py-8 text-sm text-slate-400 border border-dashed rounded-lg bg-slate-50">
                            Chưa có trường thông tin động nào. Hãy thêm trường đầu tiên.
                          </div>
                        ) : (
                          selectedType.attributesSchema.map((field, idx) => (
                            <div
                              key={field.key}
                              className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition"
                            >
                              <div className="flex-1 min-w-0 pr-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm text-slate-800">{field.label}</span>
                                  {field.required && (
                                    <span className="text-[9px] font-bold bg-red-50 text-red-600 px-1 rounded-sm">
                                      Bắt buộc
                                    </span>
                                  )}
                                  <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1 py-0.5 rounded-sm">
                                    key: {field.key}
                                  </span>
                                </div>
                                <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
                                  <span>Kiểu nhập: {field.type}</span>
                                  {field.placeholder && <span className="truncate">Gợi ý: &ldquo;{field.placeholder}&rdquo;</span>}
                                  {field.options && field.options.length > 0 && (
                                    <span className="truncate">Lựa chọn: {field.options.join(', ')}</span>
                                  )}
                                </div>
                              </div>
                              {canManage && (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleEditField(idx)}
                                    className="p-1.5 text-slate-500 hover:text-[#002b6b] hover:bg-slate-100 rounded-lg transition"
                                    title="Sửa trường"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteField(idx)}
                                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                    title="Xóa trường"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-sm text-slate-400 border border-dashed rounded-lg bg-white">
                    Chưa chọn loại thành tích nào.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* dialog create new type */}
          {showCreateDialog && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
                <h3 className="text-lg font-bold text-slate-900 mb-4">Tạo loại thành tích mới</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mã code (Viết hoa, viết liền, không dấu)</label>
                    <input
                      type="text"
                      value={newTypeCode}
                      onChange={(e) => setNewTypeCode(e.target.value.toUpperCase())}
                      placeholder="Ví dụ: TOEFL_CERTIFICATE"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tên hiển thị</label>
                    <input
                      type="text"
                      value={newTypeName}
                      onChange={(e) => setNewTypeName(e.target.value)}
                      placeholder="Ví dụ: Chứng chỉ TOEFL"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mô tả ngắn</label>
                    <textarea
                      value={newTypeDesc}
                      onChange={(e) => setNewTypeDesc(e.target.value)}
                      placeholder="Mô tả về loại thành tích này..."
                      rows={2}
                      className={`${inputClass} h-auto py-2`}
                    />
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowCreateDialog(false)}
                    className="h-10 text-xs border-slate-350 text-slate-700"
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
                        });
                      }
                    }}
                    disabled={isBusy}
                    className="h-10 text-xs bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    Tạo mới
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* dialog create/edit field */}
          {showFieldDialog && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
                <h3 className="text-lg font-bold text-slate-900 mb-4">
                  {editingFieldIndex !== null ? 'Chỉnh sửa trường thông tin' : 'Thêm trường thông tin'}
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mã key lưu trữ (không dấu, không khoảng cách)</label>
                    <input
                      type="text"
                      value={fieldKey}
                      disabled={editingFieldIndex !== null}
                      onChange={(e) => setFieldKey(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                      placeholder="Ví dụ: score, expiresAt"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Nhãn hiển thị (Label)</label>
                    <input
                      type="text"
                      value={fieldLabel}
                      onChange={(e) => setFieldLabel(e.target.value)}
                      placeholder="Ví dụ: Điểm số, Ngày hết hạn"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Kiểu dữ liệu nhập</label>
                    <select
                      value={fieldType}
                      onChange={(e) => setFieldType(e.target.value as any)}
                      className={inputClass}
                    >
                      <option value="text">Chữ (Text)</option>
                      <option value="number">Số (Number)</option>
                      <option value="date">Ngày (Date)</option>
                      <option value="select">Chọn lựa (Select)</option>
                      <option value="textarea">Đoạn văn dài (Textarea)</option>
                    </select>
                  </div>

                  {fieldType === 'select' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">Các lựa chọn (Ngăn cách bởi dấu phẩy)</label>
                      <input
                        type="text"
                        value={fieldOptions}
                        onChange={(e) => setFieldOptions(e.target.value)}
                        placeholder="Ví dụ: Khá, Giỏi, Xuất sắc"
                        className={inputClass}
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gợi ý nhập liệu (Placeholder)</label>
                    <input
                      type="text"
                      value={fieldPlaceholder}
                      onChange={(e) => setFieldPlaceholder(e.target.value)}
                      placeholder="Ví dụ: Nhập điểm số..."
                      className={inputClass}
                    />
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="checkbox"
                      id="required"
                      checked={fieldRequired}
                      onChange={(e) => setFieldRequired(e.target.checked)}
                      className="rounded border-slate-350"
                    />
                    <label htmlFor="required" className="text-sm text-slate-700 select-none">Bắt buộc nhập</label>
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowFieldDialog(false);
                      resetFieldForm();
                    }}
                    className="h-10 text-xs border-slate-350 text-slate-700"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    onClick={handleAddField}
                    disabled={isBusy}
                    className="h-10 text-xs bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    Lưu lại
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Confirmation publish */}
          {selectedType && (
            <ConfirmationModal
              isOpen={showPublishConfirm}
              onClose={() => setShowPublishConfirm(false)}
              variant="success"
              title="Xác nhận công bố cấu trúc form mới"
              description={`Công bố phiên bản cấu trúc v${(selectedType.currentSchemaVersion ?? 1) + 1} cho loại thành tích "${selectedType.name}"?`}
              note="Sau khi công bố, các form nộp mới của sinh viên sẽ tự động cập nhật theo bộ trường động này. Các dữ liệu thành tích lịch sử đã nộp ở phiên bản cũ vẫn được lưu giữ an toàn."
              confirmText="Xác nhận công bố"
              isLoading={publishMutation.isPending}
              onConfirm={() => publishMutation.mutate(selectedType.id)}
            />
          )}
        </div>
      </div>
    </main>
  );
}
