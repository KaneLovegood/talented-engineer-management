'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, Eye, FileText, LoaderCircle, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import { formatTemplateScopeLabel } from '@/features/template-library/components/template-library-view/lib/template-library-constants';
import { TemplatePreviewLightbox } from '@/features/template-library/components/template-preview-lightbox';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';

interface TemplateFormImportModalProps {
  isOpen: boolean;
  onApplyBlocks: (blocks: CanvasDocumentBlock[], sourceName: string) => void;
  onClose: () => void;
}

const DEFAULT_PHOI_ID = '__default_phoi__';

const DEFAULT_PHOI_PREVIEW: TemplateLibraryItem = {
  content: { blocks: DEFAULT_CANVAS_BLOCKS },
  createdAt: '',
  description: 'Mẫu đơn chuẩn Phụ lục 1 mặc định của hệ thống.',
  facultyCode: null,
  id: DEFAULT_PHOI_ID,
  isActive: true,
  majorCode: null,
  name: 'Mẫu đơn chuẩn Phụ lục 1 (Mặc định)',
  ownerId: '',
  publicationScope: 'SCHOOL_WIDE',
  sourceTemplateId: null,
  templateType: 'ADMISSION_FORM',
  updatedAt: '',
};

function extractFormBlocks(content: Record<string, unknown>): CanvasDocumentBlock[] {
  const raw = Array.isArray(content.blocks) ? (content.blocks as CanvasDocumentBlock[]) : [];
  if (raw.length === 0) {
    return structuredClone(DEFAULT_CANVAS_BLOCKS);
  }
  return structuredClone(raw);
}

/**
 * Cho phép nạp nhanh bố cục phôi đơn giấy từ Thư viện mẫu (/dashboard/templates)
 * vào trình thiết kế của phiên bản hiện tại (chỉ nạp cục bộ, người dùng bấm Lưu để ghi).
 */
export function TemplateFormImportModal({
  isOpen,
  onApplyBlocks,
  onClose,
}: TemplateFormImportModalProps) {
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PHOI_ID);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);

  const templatesQuery = useQuery({
    enabled: isOpen,
    queryFn: () => listTemplates(false),
    queryKey: ['template-library', false],
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!isOpen || previewTemplateId) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, previewTemplateId]);

  const formTemplates = useMemo<TemplateLibraryItem[]>(
    () => (templatesQuery.data ?? []).filter((item) => item.templateType === 'ADMISSION_FORM'),
    [templatesQuery.data],
  );
  const previewItems = useMemo<TemplateLibraryItem[]>(
    () => [DEFAULT_PHOI_PREVIEW, ...formTemplates],
    [formTemplates],
  );

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const applyTemplateById = (id: string) => {
    if (id === DEFAULT_PHOI_ID) {
      onApplyBlocks(structuredClone(DEFAULT_CANVAS_BLOCKS), 'Mẫu đơn chuẩn Phụ lục 1');
      onClose();
      return;
    }
    const chosen = formTemplates.find((item) => item.id === id);
    if (!chosen) {
      return;
    }
    onApplyBlocks(extractFormBlocks(chosen.content ?? {}), chosen.name);
    onClose();
  };

  const handleApply = () => applyTemplateById(selectedId);

  return (
    <>
      {createPortal(
        <div
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && !previewTemplateId && onClose()
          }
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-form-template-title"
            className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0B57D0]">
                  <FileText className="size-4.5" />
                </span>
                <div>
                  <h2
                    id="import-form-template-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Lấy phôi đơn từ Thư viện mẫu
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Chọn bố cục phôi đơn tham khảo để nạp vào tờ đơn đang thiết kế. Các tiêu chí của
                    bộ sẽ được giữ nguyên để bạn gán tiếp.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="size-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#F8FAFD] p-4 sm:p-5">
              {templatesQuery.isPending ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                  <LoaderCircle className="text-accent size-4 animate-spin" />
                  <span>Đang tải phôi đơn từ Thư viện mẫu...</span>
                </div>
              ) : (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(DEFAULT_PHOI_ID)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(DEFAULT_PHOI_ID);
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                      selectedId === DEFAULT_PHOI_ID
                        ? 'border-[#0B57D0] bg-blue-50/60 ring-1 ring-[#0B57D0]'
                        : 'border-slate-200/90 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Mẫu đơn chuẩn Phụ lục 1 (Mặc định)
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Toàn trường
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {DEFAULT_CANVAS_BLOCKS.length} khối nội dung · Đầy đủ mục tiêu chí sẵn sàng
                        kéo-thả
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        title="Xem trước mẫu đơn"
                        aria-label="Xem trước Mẫu đơn chuẩn Phụ lục 1"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewTemplateId(DEFAULT_PHOI_ID);
                        }}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-[#0B57D0]"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        <span>Xem</span>
                      </button>
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full border ${
                          selectedId === DEFAULT_PHOI_ID
                            ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selectedId === DEFAULT_PHOI_ID && (
                          <Check className="size-3 stroke-[2.5]" />
                        )}
                      </span>
                    </div>
                  </div>

                  {formTemplates.map((item) => {
                    const isSelected = selectedId === item.id;
                    const blockCount = Array.isArray(item.content?.blocks)
                      ? item.content.blocks.length
                      : DEFAULT_CANVAS_BLOCKS.length;
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedId(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(item.id);
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                          isSelected
                            ? 'border-[#0B57D0] bg-blue-50/60 ring-1 ring-[#0B57D0]'
                            : 'border-slate-200/90 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {item.name}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {formatTemplateScopeLabel(item)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {blockCount} khối nội dung
                            {item.description ? ` · ${item.description}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            title="Xem trước mẫu đơn"
                            aria-label={`Xem trước ${item.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewTemplateId(item.id);
                            }}
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-[#0B57D0]"
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            <span>Xem</span>
                          </button>
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded-full border ${
                              isSelected
                                ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="size-3 stroke-[2.5]" />}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {formTemplates.length === 0 && (
                    <p className="pt-2 text-center text-xs text-slate-500">
                      Chưa có mẫu đơn xét tuyển nào được lưu thêm trong Thư viện mẫu.
                    </p>
                  )}
                </>
              )}
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-white px-5 py-3.5">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={onClose}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                onClick={handleApply}
              >
                Nạp bố cục đơn này
              </Button>
            </footer>
          </section>
        </div>,
        document.body,
      )}

      {previewTemplateId ? (
        <TemplatePreviewLightbox
          appliedTemplateId={selectedId}
          initialTemplateId={previewTemplateId}
          items={previewItems}
          onApply={(id) => {
            setSelectedId(id);
            setPreviewTemplateId(null);
            applyTemplateById(id);
          }}
          onClose={() => setPreviewTemplateId(null)}
        />
      ) : null}
    </>
  );
}
