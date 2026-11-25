'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, FileText, Info, Printer, X } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';

import { DetailSkeleton } from '@/components/ui/skeleton';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { ruleSetFormTemplateQueryOptions } from '@/features/scoring/hooks/scoring.queries';

interface ReuseFormTemplatePreviewProps {
  sourceRuleSetId: string;
  sourceVersionId?: string;
  sourceName?: string;
  fullPage?: boolean;
}

export function ReuseFormTemplatePreview({
  sourceRuleSetId,
  sourceVersionId,
  sourceName,
  fullPage = false,
}: ReuseFormTemplatePreviewProps) {
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(true);

  const templateQuery = useQuery({
    ...ruleSetFormTemplateQueryOptions(sourceRuleSetId, Boolean(sourceRuleSetId), sourceVersionId),
    enabled: Boolean(sourceRuleSetId),
  });

  const template = templateQuery.data?.applicationFormTemplate;
  const blocks = useMemo(() => template?.blocks ?? [], [template?.blocks]);

  const handleCloseTab = () => {
    window.close();
    // Fallback nếu trình duyệt chặn window.close() (tab được mở trực tiếp hoặc đã reload)
    setTimeout(() => {
      if (!window.closed) {
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = '/dashboard/scoring';
        }
      }
    }, 150);
  };

  const ctx: BlockRenderCtx = useMemo(
    () => ({
      criteriaMode: false,
      getAssignedSample: () => [],
      getDropProps: () => ({}),
      getHighlight: () => '',
      isDraft: false,
      isPreviewWithSample,
      renderAssignedChips: () => null,
      updateBlockContent: () => {},
    }),
    [isPreviewWithSample],
  );

  if (!sourceRuleSetId) {
    return (
      <div className="border-line bg-surface-1 flex flex-col items-center justify-center rounded-2xl border border-dashed p-10 text-center">
        <FileText className="text-fg-subtle size-10" />
        <p className="text-fg mt-3 text-sm font-semibold">Chưa chọn bộ tiêu chí nguồn</p>
        <p className="text-fg-subtle mt-1 text-xs">
          Vui lòng chọn một bộ tiêu chí ở danh sách bên trái để xem trước mẫu đơn.
        </p>
      </div>
    );
  }

  if (templateQuery.isPending) {
    return <DetailSkeleton label="Đang tải mẫu đơn của bộ tiêu chí nguồn..." />;
  }

  if (templateQuery.error) {
    return (
      <div
        role="alert"
        className="border-danger/30 bg-danger-soft text-danger flex items-start gap-3 rounded-xl border p-4 text-xs"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-semibold">Không thể tải mẫu đơn của bộ tiêu chí này</p>
          <p className="text-fg-subtle mt-0.5">
            Có thể bộ tiêu chí chưa được cấu hình mẫu đơn hoặc bạn chưa có quyền truy cập.
          </p>
        </div>
      </div>
    );
  }

  if (blocks.length === 0) {
    return (
      <div className="border-line bg-surface-1 flex flex-col items-center justify-center rounded-2xl border border-dashed p-10 text-center">
        <Info className="text-fg-subtle size-10 text-amber-500" />
        <p className="text-fg mt-3 text-sm font-semibold">Chưa có mẫu đơn được thiết kế</p>
        <p className="text-fg-subtle mt-1 max-w-md text-xs">
          Bộ tiêu chí <strong>{sourceName || 'nguồn'}</strong> chưa có mẫu đơn xét tuyển lưu sẵn.
          Bạn vẫn có thể sao chép các tiêu chí đánh giá và tự thiết kế mẫu đơn sau.
        </p>
      </div>
    );
  }

  if (fullPage) {
    return (
      <div className="space-y-4">
        <div className="border-line bg-surface-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs shadow-xs sm:p-5">
          <div className="flex items-center gap-3">
            <span className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl">
              <FileText className="size-5" />
            </span>
            <div>
              <h1 className="text-fg text-sm font-bold sm:text-base">
                {sourceName ? `Mẫu đơn xét tuyển: ${sourceName}` : 'Xem trước mẫu đơn xét tuyển'}
              </h1>
              <p className="text-fg-subtle mt-0.5 text-xs">
                Mẫu gồm {blocks.length} khối nội dung · Khổ giấy chuẩn A4 (210 x 297 mm)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="border-line text-fg hover:bg-surface-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors"
              title="In hoặc lưu dạng PDF"
            >
              <Printer className="size-3.5" />
              <span>In / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleCloseTab}
              className="border-line text-fg hover:bg-surface-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors"
              title="Đóng tab này hoặc quay lại"
            >
              <X className="size-3.5" />
              <span>Đóng tab</span>
            </button>
          </div>
        </div>

        <div className="flex justify-center rounded-2xl border border-slate-200 bg-slate-100/60 p-6 shadow-inner sm:p-10">
          <CanvasPaper
            activeBlockId={null}
            blocks={blocks}
            ctx={ctx}
            dragOverIndex={null}
            isPreviewWithSample={isPreviewWithSample}
            onDragOver={() => {}}
            onDragStart={() => {}}
            onDrop={() => {}}
            onPreviewChange={setIsPreviewWithSample}
            onSelectBlock={() => {}}
            pageGuideOffsets={[]}
            paperRef={paperRef}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-line bg-surface-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <FileText className="text-accent size-4" />
          <span className="text-fg font-medium">Mẫu đơn gồm {blocks.length} khối nội dung</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-fg-subtle hidden sm:inline">Khổ giấy chuẩn: A4 (210 x 297 mm)</span>
          <button
            type="button"
            onClick={() => {
              window.open(
                `/preview/form-template?sourceRuleSetId=${sourceRuleSetId}${sourceVersionId ? `&sourceVersionId=${encodeURIComponent(sourceVersionId)}` : ''}&name=${encodeURIComponent(sourceName || '')}`,
                '_blank',
              );
            }}
            className="hover:text-accent hover:border-accent inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition-colors"
            title="Mở mẫu đơn trong tab mới cho rộng"
          >
            <span>Mở thẻ mới</span>
            <ExternalLink className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[68dvh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-100/60 p-4 shadow-inner">
        <CanvasPaper
          activeBlockId={null}
          blocks={blocks}
          ctx={ctx}
          dragOverIndex={null}
          isPreviewWithSample={isPreviewWithSample}
          onDragOver={() => {}}
          onDragStart={() => {}}
          onDrop={() => {}}
          onPreviewChange={setIsPreviewWithSample}
          onSelectBlock={() => {}}
          pageGuideOffsets={[]}
          paperRef={paperRef}
        />
      </div>
    </div>
  );
}
