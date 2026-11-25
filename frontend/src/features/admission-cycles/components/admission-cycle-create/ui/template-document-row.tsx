'use client';

import { Check, ChevronDown, ExternalLink, FileText, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { formatTemplateScopeLabel } from '@/features/template-library/components/template-library-view/lib/template-library-constants';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { cn } from '@/lib/utils';

interface TemplateDocumentRowProps {
  defaultPreview: TemplateLibraryItem;
  isLoading: boolean;
  isOpen: boolean;
  label: string;
  libraryHref: string;
  onCloseMenu: () => void;
  onOpenChildTab: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onPreview: (template: TemplateLibraryItem) => void;
  onSelect: (templateId: string) => void;
  onToggleMenu: () => void;
  selectedId: string;
  templates: TemplateLibraryItem[];
}

/**
 * Thẻ chọn mẫu tài liệu dạng popover cho phép xem trước hoặc đổi sang mẫu tùy chỉnh trong Thư viện.
 */
export function TemplateDocumentRow({
  defaultPreview,
  isLoading,
  isOpen,
  label,
  libraryHref,
  onCloseMenu,
  onOpenChildTab,
  onPreview,
  onSelect,
  onToggleMenu,
  selectedId,
  templates,
}: TemplateDocumentRowProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedTemplate = templates.find((item) => item.id === selectedId);
  const isCustomSelected = Boolean(selectedTemplate);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onCloseMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMenu();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onCloseMenu]);

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 sm:px-3.5 xl:px-4 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="bg-drive-card flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
        >
          <FileText className="size-4" />
        </span>

        <div className="min-w-0 flex-1">
          <span className="block text-sm leading-snug font-semibold text-slate-900 dark:text-neutral-100">
            {label}
          </span>
          <span
            title={selectedTemplate?.name ?? 'Dùng mẫu mặc định'}
            className={cn(
              'mt-0.5 block truncate text-xs',
              isCustomSelected
                ? 'font-medium text-slate-700 dark:text-neutral-300'
                : 'text-slate-500 dark:text-neutral-400',
            )}
          >
            {isLoading && selectedId
              ? 'Đang tải mẫu đã chọn...'
              : (selectedTemplate?.name ?? 'Dùng mẫu mặc định')}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          disabled={Boolean(isLoading && selectedId)}
          onClick={() => onPreview(selectedTemplate ?? defaultPreview)}
          aria-label={`Xem trước ${label.toLowerCase()}`}
          className="text-drive-blue hover:bg-drive-blue/8 inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap transition-colors disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-500/15"
        >
          {isLoading && selectedId && (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          )}
          <span>Xem</span>
        </button>

        <div ref={menuRef} className="relative flex items-center">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-label={`Đổi ${label.toLowerCase()}`}
            onClick={onToggleMenu}
            className="inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-0.5 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <span>Đổi</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-3.5 transition-transform', isOpen && 'rotate-180')}
            />
          </button>

          {isOpen && (
            <div
              role="listbox"
              aria-label={`Chọn ${label.toLowerCase()}`}
              className="animate-in fade-in-0 zoom-in-95 absolute top-full right-0 z-30 mt-2 w-[min(calc(100vw-2.5rem),21rem)] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.12)] duration-100 dark:border-neutral-700 dark:bg-neutral-900"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500 dark:text-neutral-400">
                  <LoaderCircle className="text-drive-blue size-3.5 animate-spin" />
                  <span>Đang tải thư viện biểu mẫu...</span>
                </div>
              ) : (
                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  <div
                    role="option"
                    aria-selected={!selectedId}
                    tabIndex={0}
                    onClick={() => {
                      onSelect('');
                      onCloseMenu();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelect('');
                        onCloseMenu();
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors outline-none',
                      !selectedId
                        ? 'bg-drive-blue-container/35 dark:bg-drive-blue-container/35'
                        : 'hover:bg-slate-50 dark:hover:bg-neutral-800/70',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex size-3.5 shrink-0 items-center justify-center">
                        {!selectedId && (
                          <Check className="text-drive-blue size-3.5 stroke-[2.5] dark:text-blue-300" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={cn(
                            'block truncate text-xs text-slate-900 dark:text-neutral-100',
                            !selectedId ? 'font-semibold' : 'font-medium',
                          )}
                        >
                          Dùng mẫu mặc định
                        </span>
                        <span className="block truncate text-[11px] text-slate-500 dark:text-neutral-400">
                          Chuẩn KSTN hệ thống
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onCloseMenu();
                        onPreview(defaultPreview);
                      }}
                      className="text-drive-blue shrink-0 cursor-pointer text-xs font-semibold hover:underline dark:text-blue-300"
                    >
                      Xem
                    </button>
                  </div>

                  {templates.map((template) => {
                    const isSelected = selectedId === template.id;
                    const scopeLabel = formatTemplateScopeLabel(template);
                    const updatedDate = template.updatedAt
                      ? new Date(template.updatedAt).toLocaleDateString('vi-VN')
                      : null;

                    return (
                      <div
                        key={template.id}
                        role="option"
                        aria-selected={isSelected}
                        tabIndex={0}
                        onClick={() => {
                          onSelect(template.id);
                          onCloseMenu();
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onSelect(template.id);
                            onCloseMenu();
                          }
                        }}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors outline-none',
                          isSelected
                            ? 'bg-drive-blue-container/35 dark:bg-drive-blue-container/35'
                            : 'hover:bg-slate-50 dark:hover:bg-neutral-800/70',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex size-3.5 shrink-0 items-center justify-center">
                            {isSelected && (
                              <Check className="text-drive-blue size-3.5 stroke-[2.5] dark:text-blue-300" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span
                              title={template.name}
                              className={cn(
                                'block truncate text-xs text-slate-900 dark:text-neutral-100',
                                isSelected ? 'font-semibold' : 'font-medium',
                              )}
                            >
                              {template.name}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                              {scopeLabel}
                              {updatedDate ? ` · ${updatedDate}` : ''}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onCloseMenu();
                            onPreview(template);
                          }}
                          className="text-drive-blue shrink-0 cursor-pointer text-xs font-semibold hover:underline dark:text-blue-300"
                        >
                          Xem
                        </button>
                      </div>
                    );
                  })}

                  {templates.length === 0 && (
                    <p className="px-2.5 py-2 text-[11px] text-slate-400 dark:text-neutral-500">
                      Chưa có mẫu tùy chỉnh trong thư viện.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-neutral-800">
                <Link
                  href={libraryHref}
                  onClick={(event) => {
                    onCloseMenu();
                    onOpenChildTab(libraryHref)(event);
                  }}
                  className="text-drive-blue flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-slate-50 hover:underline dark:text-blue-300 dark:hover:bg-neutral-800/70"
                >
                  <span>Quản lý tại thư viện mẫu</span>
                  <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
