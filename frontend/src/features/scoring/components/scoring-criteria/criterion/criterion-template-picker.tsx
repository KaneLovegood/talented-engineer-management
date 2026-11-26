'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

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
import { cn } from '@/lib/utils';

const CATEGORY_LABELS: Record<string, string> = {
  ALL: 'Tất cả',
  ACADEMIC: 'Học tập & Điểm số',
  PERSONAL_ACHIEVEMENT: 'Thành tích & Khen thưởng',
  OTHER: 'Hoạt động & Khác',
};

const METHOD_LABELS: Record<string, string> = {
  LINEAR: 'Mức điểm tăng/giảm',
  MATRIX: 'Bảng tra 2 điều kiện',
  TIERS: 'Mức điểm cố định',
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
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [pendingDeleteTemplate, setPendingDeleteTemplate] =
    useState<CriterionTemplateResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isSystemAdmin = Boolean(user?.roleCodes.includes('SYSTEM_ADMINISTRATOR'));
  const canDeleteTemplate = (tpl: CriterionTemplateResponse) => isSystemAdmin || !tpl.isSystem;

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
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pendingDeleteTemplate) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose, pendingDeleteTemplate]);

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

  const hasActiveFilter = search.trim() !== '' || selectedCategory !== 'ALL';

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return (
    <>
      {createPortal(
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !pendingDeleteTemplate) {
              onClose();
            }
          }}
          className="animate-in fade-in fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[1px] duration-150 sm:p-6"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-picker-title"
            className="border-line/80 bg-drive-surface animate-in zoom-in-95 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] duration-150 sm:rounded-[28px]"
          >
            {/* Minimal Editorial Header */}
            <header className="border-line/70 bg-drive-surface flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0 flex-1">
                <h2
                  id="template-picker-title"
                  className="text-fg font-[family-name:var(--font-hanken)] text-lg leading-snug font-bold tracking-[-0.02em] sm:text-xl"
                >
                  Chọn tiêu chí mẫu
                </h2>
                <p className="text-fg-muted mt-0.5 text-xs leading-relaxed sm:text-[13px]">
                  Sao chép cấu hình biểu mẫu và công thức chấm điểm từ mẫu có sẵn.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Đóng cửa sổ chọn tiêu chí mẫu"
                className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl leading-none transition-colors outline-none focus-visible:ring-2"
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>

            {/* Toolbar: Pill Search + Category Tabs */}
            <div className="border-line/60 bg-surface-2/40 flex shrink-0 flex-col gap-2.5 border-b px-5 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc mô tả tiêu chí mẫu..."
                aria-label="Tìm kiếm tiêu chí mẫu"
                className="focus:border-accent focus:ring-accent/20 h-8.5 w-full shrink-0 rounded-full border border-slate-300/80 bg-white px-4 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm lg:w-72 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />

              <div
                role="tablist"
                aria-label="Phân loại tiêu chí mẫu"
                className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:shrink-0 lg:overflow-visible lg:pb-0"
              >
                {Object.entries(CATEGORY_LABELS).map(([catKey, catLabel]) => {
                  const isSelected = selectedCategory === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setSelectedCategory(catKey)}
                      className={cn(
                        'shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition-colors outline-none',
                        isSelected
                          ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                          : 'text-fg-muted hover:bg-surface-2 hover:text-fg font-medium',
                      )}
                    >
                      {catLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="bg-surface-2/45 dark:bg-drive-bg min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {isLoading ? (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="bg-drive-surface border-line/60 h-36 animate-pulse rounded-2xl border"
                    />
                  ))}
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="border-danger/30 bg-danger-soft text-danger rounded-2xl border p-4 text-center text-xs font-medium"
                >
                  Không thể tải danh sách tiêu chí mẫu. Vui lòng thử lại.
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="border-line/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center">
                  <p className="text-fg text-sm font-semibold">
                    Không tìm thấy tiêu chí mẫu phù hợp
                  </p>
                  <p className="text-fg-muted mt-1 text-xs">
                    Thử thay đổi từ khóa hoặc chọn lại phân loại để xem các mẫu hiện có.
                  </p>
                  {hasActiveFilter ? (
                    <div className="mt-4">
                      <Button
                        type="button"
                        variant="drive-outline"
                        shape="pill"
                        size="pill-sm"
                        onClick={() => {
                          setSearch('');
                          setSelectedCategory('ALL');
                        }}
                      >
                        Xóa bộ lọc
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {filteredTemplates.map((template) => {
                    const methodTexts = Array.from(
                      new Set(
                        (template.scoring?.groups ?? [])
                          .map((g) => METHOD_LABELS[g.method])
                          .filter(Boolean),
                      ),
                    );
                    const metaSummary = [
                      `${template.inputSchema?.length ?? 0} trường`,
                      ...methodTexts,
                    ].join(' · ');

                    return (
                      <article
                        key={template.id}
                        className="border-line/70 bg-drive-surface hover:border-drive-blue/45 flex flex-col justify-between rounded-2xl border p-4 transition-all hover:shadow-xs"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-fg text-sm leading-snug font-semibold">
                                {template.name}
                              </h3>
                              {template.isSystem ? (
                                <span className="text-drive-blue mt-0.5 inline-block text-[11px] font-medium">
                                  Mẫu hệ thống
                                </span>
                              ) : null}
                            </div>

                            <span className="text-drive-blue shrink-0 text-xs font-bold whitespace-nowrap tabular-nums">
                              {template.maxScore} đ
                            </span>
                          </div>

                          <p className="text-fg-muted mt-2 line-clamp-2 text-xs leading-relaxed">
                            {template.description || 'Chưa có mô tả cho mẫu tiêu chí này.'}
                          </p>

                          <p className="text-fg-subtle mt-3 text-[11px] font-medium">
                            {metaSummary}
                          </p>
                        </div>

                        <div className="border-line/60 mt-4 flex items-center justify-between gap-2 border-t pt-3">
                          {canDeleteTemplate(template) ? (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTemplate(template)}
                              className="h-8 cursor-pointer rounded-full px-3 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              title="Xóa mẫu tiêu chí này"
                            >
                              Xóa mẫu
                            </button>
                          ) : (
                            <div />
                          )}

                          <Button
                            type="button"
                            variant="drive-primary"
                            shape="pill"
                            size="pill-sm"
                            onClick={() => {
                              onSelect(template);
                              onClose();
                            }}
                            className="h-8 px-3.5 text-xs"
                          >
                            Sử dụng mẫu này
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <footer className="border-line/70 bg-drive-surface flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3 sm:px-6">
              <span className="text-fg-muted text-xs tabular-nums">
                {filteredTemplates.length} mẫu khả dụng
              </span>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={onClose}
              >
                Đóng
              </Button>
            </footer>
          </section>
        </div>,
        document.body,
      )}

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
    </>
  );
}
