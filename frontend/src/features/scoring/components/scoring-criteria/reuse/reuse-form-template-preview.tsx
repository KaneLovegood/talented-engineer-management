'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, FileText, Info } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';

import { DetailSkeleton } from '@/components/ui/skeleton';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { ruleSetFormTemplateQueryOptions } from '@/features/scoring/hooks/scoring.queries';

interface ReuseFormTemplatePreviewProps {
  sourceRuleSetId: string;
  sourceName?: string;
}

export function ReuseFormTemplatePreview({
  sourceRuleSetId,
  sourceName,
}: ReuseFormTemplatePreviewProps) {
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(true);

  const templateQuery = useQuery({
    ...ruleSetFormTemplateQueryOptions(sourceRuleSetId),
    enabled: Boolean(sourceRuleSetId),
  });

  const template = templateQuery.data?.applicationFormTemplate;
  const blocks = useMemo(() => template?.blocks ?? [], [template?.blocks]);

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

  return (
    <div className="space-y-4">
      <div className="border-line bg-surface-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <FileText className="text-accent size-4" />
          <span className="text-fg font-medium">Mẫu đơn gồm {blocks.length} khối nội dung</span>
        </div>
        <div className="text-fg-subtle flex items-center gap-3">
          <span>Khổ giấy chuẩn: A4 (210 x 297 mm)</span>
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
