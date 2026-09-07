'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpen, Check, Search, Sparkles, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { criterionTemplatesQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { CriterionTemplateResponse } from '@/features/scoring/types/scoring.types';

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
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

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
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c4c6d2] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#d9e2ff] text-[#002b6b]">
              <Sparkles className="size-5" />
            </span>
            <div>
              <h2
                id="template-picker-title"
                className="font-[family-name:var(--font-hanken)] text-lg font-bold text-[#191c1e]"
              >
                Chọn tiêu chí mẫu
              </h2>
              <p className="text-xs text-[#434651]">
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
        <div className="flex flex-col gap-3 border-b border-[#e2e8f0] bg-[#f8fafc] px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên mẫu, mã tiêu chí..."
              className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white pr-3 pl-9 text-xs outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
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
                    ? 'bg-[#002b6b] text-white shadow-xs'
                    : 'border border-[#e2e8f0] bg-white text-[#434651] hover:bg-slate-100'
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
                    className="flex flex-col justify-between rounded-xl border border-[#c4c6d2]/70 bg-white p-4 shadow-2xs transition hover:border-[#002b6b] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-bold text-[#002b6b]">{template.name}</h3>
                            {template.isSystem && (
                              <span className="rounded bg-[#d9e2ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                                Mẫu hệ thống
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-[#62656f]">
                            {template.code}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-md bg-[#f0f4ff] px-2 py-0.5 text-xs font-bold text-[#002b6b]">
                          {template.maxScore} đ
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#434651]">
                        {template.description || 'Không có mô tả.'}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#62656f]">
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          {template.inputSchema?.length ?? 0} trường dữ liệu
                        </span>
                        {groupMethods.includes('TIERS') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">Bậc thang</span>
                        )}
                        {groupMethods.includes('LINEAR') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">Tuyến tính</span>
                        )}
                        {groupMethods.includes('MATRIX') && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">Ma trận</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end border-t border-[#f1f5f9] pt-3">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          onSelect(template);
                          onClose();
                        }}
                        className="h-8 gap-1 bg-[#002b6b] text-xs text-white hover:bg-[#002257]"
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
    </div>
  );
}
