'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Check, Search, Sparkles, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { deleteCriterionTemplate } from '@/features/scoring/api/scoring.api';
import {
  criterionTemplatesQueryOptions,
  scoringQueryKeys,
} from '@/features/scoring/hooks/scoring.queries';
import type { CriterionTemplateResponse } from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

const CATEGORY_LABELS: Record<string, string> = {
  ALL: 'Tất cả',
  ACADEMIC: 'Học tập & Điểm số',
  PERSONAL_ACHIEVEMENT: 'Thành tích & Khen thưởng',
  OTHER: 'Hoạt động & Khác',
};

export function CriterionTemplatePicker({
  isOpen,
  onClose,
  onSelect,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (template: CriterionTemplateResponse) => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [pendingDeleteTemplate, setPendingDeleteTemplate] =
    useState<CriterionTemplateResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isSystemAdmin = Boolean(user?.roleCodes.includes('SYSTEM_ADMINISTRATOR'));
  const canDeleteTemplate = (tpl: CriterionTemplateResponse) => {
    if (isSystemAdmin) {
      return true;
    }
    return !tpl.isSystem;
  };

  const handleDeleteTemplate = async () => {
    if (!pendingDeleteTemplate) {
      return;
    }
    try {
      setIsDeleting(true);
      await deleteCriterionTemplate(pendingDeleteTemplate.id);
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.criterionTemplates(),
      });
      notification.success('Đã xóa mẫu tiêu chí thành công.');
      setPendingDeleteTemplate(null);
    } catch (err) {
      notifyApiError(err, { fallback: 'Không thể xóa mẫu tiêu chí.' });
    } finally {
      setIsDeleting(false);
    }
  };

  const {
    data: templates = [],
    isLoading,
    error,
  } = useQuery(criterionTemplatesQueryOptions(isOpen));

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleEscape);
    }
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      const matchCategory = selectedCategory === 'ALL' || tpl.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        tpl.name.toLowerCase().includes(q) ||
        tpl.code.toLowerCase().includes(q) ||
        tpl.description?.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [templates, selectedCategory, search]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-picker-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="border-line-strong relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl">
        {/* Header */}
        <div className="border-line flex items-center justify-between border-b px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="bg-accent-soft text-accent grid size-9 place-items-center rounded-xl">
              <Sparkles className="size-5" />
            </span>
            <div>
              <h2
                id="template-picker-title"
                className="text-fg font-[family-name:var(--font-hanken)] text-lg font-bold"
              >
                Chọn tiêu chí mẫu
              </h2>
              <p className="text-fg-muted text-xs">
                Sao chép cấu hình form sinh viên và công thức chấm điểm từ mẫu có sẵn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        {/* Toolbar: Search + Category Filter */}
        <div className="border-line bg-bg flex flex-col gap-3 border-b px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm tiêu chí mẫu..."
              className="border-line-strong focus:border-accent focus:ring-accent/20 h-9 w-full rounded-lg border bg-white pr-3 pl-9 text-xs outline-none focus:ring-2"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {Object.entries(CATEGORY_LABELS).map(([catKey, catLabel]) => (
              <button
                key={catKey}
                type="button"
                onClick={() => setSelectedCategory(catKey)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  selectedCategory === catKey
                    ? 'bg-accent text-white shadow-xs'
                    : 'border-line text-fg-muted border bg-white hover:bg-slate-100'
                }`}
              >
                {catLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Body / List of templates */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-700">
              Không thể tải danh sách tiêu chí mẫu. Vui lòng thử lại.
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
              <BookOpen className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-medium">Không tìm thấy tiêu chí mẫu phù hợp</p>
              <p className="mt-1 text-xs text-slate-400">Hãy thử tìm kiếm với từ khóa khác.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredTemplates.map((template) => {
                const groupMethods = (template.scoring?.groups ?? []).map((g) => g.method);
                return (
                  <article
                    key={template.id}
                    className="border-line-strong/70 hover:border-accent flex flex-col justify-between rounded-xl border bg-white p-4 shadow-2xs transition hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-accent text-sm font-bold">{template.name}</h3>
                            {template.isSystem && (
                              <span className="bg-accent-soft text-accent rounded px-1.5 py-0.5 text-[10px] font-semibold">
                                Mẫu hệ thống
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="bg-accent-soft text-accent shrink-0 rounded-md px-2 py-0.5 text-xs font-bold">
                          {template.maxScore} đ
                        </span>
                      </div>

                      <p className="text-fg-muted mt-2 line-clamp-2 text-xs leading-relaxed">
                        {template.description || 'Không có mô tả.'}
                      </p>

                      <div className="text-fg-subtle mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          {template.inputSchema?.length ?? 0} trường dữ liệu
                        </span>
                        {groupMethods.includes('TIERS') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">Mức điểm cố định</span>
                        )}
                        {groupMethods.includes('LINEAR') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Mức điểm tăng/giảm
                          </span>
                        )}
                        {groupMethods.includes('MATRIX') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Bảng tra 2 điều kiện
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="border-line mt-4 flex items-center justify-between border-t pt-3">
                      {canDeleteTemplate(template) ? (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteTemplate(template)}
                          className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 active:scale-95"
                          title="Xóa mẫu tiêu chí này"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          <span>Xóa mẫu</span>
                        </button>
                      ) : (
                        <div />
                      )}

                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          onSelect(template);
                          onClose();
                        }}
                        className="bg-accent hover:bg-accent-strong h-8 gap-1 text-xs text-white"
                      >
                        <Check aria-hidden="true" className="size-3.5" /> Sử dụng mẫu này
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Delete Template Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(pendingDeleteTemplate)}
        onClose={() => setPendingDeleteTemplate(null)}
        onConfirm={handleDeleteTemplate}
        isLoading={isDeleting}
        variant="danger"
        title="Xóa mẫu tiêu chí"
        description={`Bạn có chắc chắn muốn xóa mẫu tiêu chí "${pendingDeleteTemplate?.name ?? ''}" không? Hành động này không thể hoàn tác.`}
        confirmText="Xác nhận xóa"
        cancelText="Hủy bỏ"
      />
    </div>
  );
}
