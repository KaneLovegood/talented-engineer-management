'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Edit2,
  Layers,
  LoaderCircle,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  scoringErrorMessage,
  updateCriterionDefinition,
} from '@/features/scoring/api/scoring.api';
import {
  criterionDefinitionsQueryOptions,
  scoringQueryKeys,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  CriterionDefinition,
  PublicationScope,
  UpdateCriterionDefinitionInput,
} from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import { CustomCriterionFieldsEditor } from '../criterion/custom-criterion-fields-editor';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const labelClass = 'mb-1.5 block text-xs font-semibold text-[#191c1e]';

function getScopeLabel(scope: PublicationScope): string {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return 'Toàn trường';
    case 'DEPARTMENT':
      return 'Cấp Khoa';
    case 'SECTOR':
      return 'Cấp Ngành';
  }
}

function getScopeBadgeColor(scope: PublicationScope): string {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return 'bg-[#d9e2ff] text-[#001944]';
    case 'DEPARTMENT':
      return 'bg-[#e8edf5] text-[#395ca5]';
    case 'SECTOR':
      return 'bg-[#fff3e0] text-[#735a00]';
  }
}

export function ScoringDefinitionsLibraryView() {
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const { data: definitions = [], isLoading, error } = useQuery(criterionDefinitionsQueryOptions());

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [editingDefinition, setEditingDefinition] = useState<CriterionDefinition | null>(null);

  // Edit Modal form states
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editScope, setEditScope] = useState<PublicationScope>('SECTOR');
  const [editFields, setEditFields] = useState(editingDefinition?.attributesSchema ?? []);
  const [editError, setEditError] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCriterionDefinitionInput }) =>
      updateCriterionDefinition(id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<CriterionDefinition[]>(
        scoringQueryKeys.definitions(),
        (current = []) => current.map((d) => (d.id === updated.id ? updated : d)),
      );
      notification.success('Đã cập nhật định nghĩa tiêu chí thành công.');
      setEditingDefinition(null);
    },
    onError: (err) => {
      setEditError(scoringErrorMessage(err));
    },
  });

  const handleOpenEdit = (def: CriterionDefinition) => {
    setEditingDefinition(def);
    setEditName(def.name);
    setEditDesc(def.description || '');
    setEditScope(def.publicationScope);
    setEditFields(def.attributesSchema ?? []);
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingDefinition) {
      return;
    }
    if (!editName.trim()) {
      setEditError('Vui lòng nhập tên tiêu chí.');
      return;
    }
    if (editFields.length === 0) {
      setEditError('Vui lòng định nghĩa ít nhất một ô thông tin cần thu thập.');
      return;
    }
    setEditError(null);

    await updateMutation.mutateAsync({
      id: editingDefinition.id,
      input: {
        name: editName.trim(),
        description: editDesc.trim(),
        publicationScope: editScope,
        fields: editFields,
      },
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return definitions.filter((def) => {
      const matchQuery =
        !q ||
        def.name.toLowerCase().includes(q) ||
        def.description?.toLowerCase().includes(q) ||
        def.code.toLowerCase().includes(q);
      const matchScope = scopeFilter === 'ALL' || def.publicationScope === scopeFilter;
      return matchQuery && matchScope;
    });
  }, [definitions, search, scopeFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="font-[family-name:var(--font-hanken)] text-xl font-bold text-[#191c1e] sm:text-2xl">
          Thư viện định nghĩa tiêu chí
        </h2>
        <p className="mt-1 text-sm text-[#62656f]">
          Các định nghĩa dữ liệu tiêu chí tự định nghĩa được chia sẻ trong ngành, khoa hoặc toàn
          trường. Tái sử dụng tiêu chí sẽ tạo bản sao độc lập trong bộ tiêu chí đích.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#c4c6d2] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute top-3 left-3 size-4 text-[#747782]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên tiêu chí, mã, mô tả..."
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="h-10 rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs font-medium text-[#434651] outline-none"
          >
            <option value="ALL">Tất cả phạm vi</option>
            <option value="SECTOR">Cấp Ngành</option>
            <option value="DEPARTMENT">Cấp Khoa</option>
            <option value="SCHOOL_WIDE">Toàn trường</option>
          </select>
        </div>
        <span className="text-xs font-medium text-[#747782]">
          Tổng cộng: <strong>{filtered.length}</strong> định nghĩa
        </span>
      </div>

      {/* List */}
      {isLoading ? (
        <TableSkeleton rows={4} label="Đang tải thư viện định nghĩa tiêu chí" />
      ) : error ? (
        <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-[#fff8f7] p-4 text-sm text-[#93000a]">
          <AlertCircle className="mr-1.5 inline size-4" /> Không thể tải thư viện định nghĩa tiêu chí.
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white py-14 text-center">
          <BookOpen className="size-12 text-[#c4c6d2]" />
          <p className="mt-3 text-sm font-semibold text-[#191c1e]">
            {definitions.length === 0
              ? 'Chưa có định nghĩa tiêu chí nào được chia sẻ.'
              : 'Không tìm thấy định nghĩa phù hợp.'}
          </p>
          <p className="mt-1 text-xs text-[#747782]">
            Khi bạn tạo một tiêu chí tự định nghĩa trong bộ tiêu chí, hệ thống sẽ tự động lưu vào thư
            viện này.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((def) => {
            const isCreator = Boolean(user && def.createdByUserId === user.id);
            const fieldsCount = def.attributesSchema?.length ?? 0;

            return (
              <div
                key={def.id}
                className="flex flex-col justify-between rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-2xs transition hover:border-[#002b6b] hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-[#747782]">
                        {def.code}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-[#191c1e]">{def.name}</h3>
                    </div>
                    <span
                      className={`rounded px-2.5 py-1 text-[11px] font-bold shrink-0 ${getScopeBadgeColor(
                        def.publicationScope,
                      )}`}
                    >
                      {getScopeLabel(def.publicationScope)}
                    </span>
                  </div>

                  {def.description ? (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#62656f]">
                      {def.description}
                    </p>
                  ) : null}

                  {/* Schema fields */}
                  <div className="mt-4 border-t border-[#f0f2f5] pt-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#434651]">
                      <Layers className="size-3.5 text-[#395ca5]" />
                      <span>{fieldsCount} ô thông tin thu thập:</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(def.attributesSchema ?? []).map((f) => (
                        <span
                          key={f.key}
                          className="rounded-md bg-[#f2f4f7] px-2 py-1 text-[11px] font-medium text-[#191c1e]"
                        >
                          {f.label}{' '}
                          <span className="text-[10px] text-[#747782]">({f.type})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#e0e3e6] pt-3 text-xs text-[#747782]">
                  <span>Phiên bản: v{def.currentSchemaVersion}</span>
                  {isCreator ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenEdit(def)}
                      className="h-8 border-[#395ca5]/50 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]/60"
                    >
                      <Edit2 className="mr-1 size-3" /> Chỉnh sửa nguồn
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#747782]">
                      <Lock className="size-3" /> Chỉ người tạo mới sửa được
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Definition Modal */}
      {editingDefinition && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
          onMouseDown={() => setEditingDefinition(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chỉnh sửa nguồn định nghĩa tiêu chí"
            onMouseDown={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
          >
            <header className="flex items-center justify-between border-b border-[#e0e3e6] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#191c1e]">
                  Chỉnh sửa nguồn định nghĩa tiêu chí
                </h3>
                <p className="mt-0.5 text-xs text-[#62656f]">
                  Sửa nguồn sẽ tạo phiên bản mới trong thư viện mà không ảnh hưởng tới các bộ tiêu
                  chí đã sao chép trước đây.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDefinition(null)}
                className="grid size-8 place-items-center rounded-lg hover:bg-[#eceef1]"
              >
                <X className="size-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {editError && (
                <div role="alert" className="rounded-lg bg-[#fff8f7] p-3 text-xs text-[#93000a]">
                  <AlertCircle className="mr-1 inline size-3.5" /> {editError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    TÊN TIÊU CHÍ <span className="text-[#ba1a1a]">*</span>
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>PHẠM VI CHIA SẺ</label>
                  <select
                    value={editScope}
                    onChange={(e) => setEditScope(e.target.value as PublicationScope)}
                    className={inputClass}
                  >
                    <option value="SECTOR">Cấp Ngành</option>
                    <option value="DEPARTMENT">Cấp Khoa</option>
                    <option value="SCHOOL_WIDE">Toàn trường</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>MÔ TẢ / HƯỚNG DẪN</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className={`${inputClass} h-auto py-2`}
                />
              </div>

              <div className="border-t border-[#e0e3e6] pt-4">
                <CustomCriterionFieldsEditor
                  fields={editFields}
                  onChange={setEditFields}
                />
              </div>
            </div>

            <footer className="flex justify-end gap-2 border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingDefinition(null)}
                className="h-9 px-3 text-xs"
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={updateMutation.isPending}
                onClick={handleSaveEdit}
                className="h-9 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a]"
              >
                {updateMutation.isPending ? (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                ) : null}
                Lưu phiên bản mới
              </Button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

