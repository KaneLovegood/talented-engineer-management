'use client';

import { PenTool, Plus, RotateCcw, Sparkles } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import {
  resolveStudyPlanColumns,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import { getStudyPlanPreviewProps } from '@/features/achievements/utils/study-plan-sample';

interface StudyPlanTemplateCanvasProps {
  heading: React.ReactNode;
  config: StudyPlanTemplateConfig;
  onChangeConfig: (cfg: StudyPlanTemplateConfig) => void;
  onReset: () => void;
  readOnly?: boolean;
}

export function StudyPlanTemplateCanvas({
  heading,
  config,
  onChangeConfig,
  onReset,
  readOnly = false,
}: StudyPlanTemplateCanvasProps) {
  const paperContainerRef = useRef<HTMLDivElement>(null);
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(false);

  const studyPlanPreviewProps = useMemo(
    () => getStudyPlanPreviewProps(config, isPreviewWithSample),
    [config, isPreviewWithSample],
  );

  const handleAddColumn = () => {
    const columns = resolveStudyPlanColumns(config);
    const colId = `col_${Date.now()}`;
    onChangeConfig({
      ...config,
      columns: [
        ...columns,
        {
          id: colId,
          label: `Cột ${columns.length + 1}`,
          fieldKey: colId,
          type: 'textarea',
          minWidth: '150px',
        },
      ],
    });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const table = paperContainerRef.current?.querySelector('table');
        const lastHeader = table?.querySelector<HTMLElement>('thead th:last-child');
        (lastHeader ?? table)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'end',
        });
      });
    });
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading}
        <div
          role="group"
          aria-label="Bộ công cụ"
          className="flex flex-wrap items-center gap-1 sm:gap-2"
        >
          <Button
            type="button"
            variant={isPreviewWithSample ? 'drive-tonal' : 'drive-outline'}
            shape="pill"
            size="pill-sm"
            aria-pressed={isPreviewWithSample}
            className="h-10 min-w-36 px-3"
            onClick={() => setIsPreviewWithSample((prev) => !prev)}
          >
            <Sparkles className="size-3.5" aria-hidden="true" />
            {isPreviewWithSample ? 'Tắt dữ liệu mẫu' : 'Điền dữ liệu mẫu'}
          </Button>

          {!readOnly && (
            <>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                aria-label="Thêm cột bảng kế hoạch"
                className="h-10 px-2 sm:px-3"
                onClick={handleAddColumn}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Thêm cột
              </Button>
              <Button
                type="button"
                variant="drive-ghost"
                shape="pill"
                size="pill-sm"
                className="text-fg-muted h-10 px-2 sm:px-3"
                onClick={onReset}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Khôi phục
              </Button>
            </>
          )}
        </div>
      </div>

      {!readOnly && (
        <p className="flex items-start gap-2 text-xs text-slate-600 dark:text-neutral-400">
          <PenTool
            className="text-drive-blue size-4 shrink-0 dark:text-blue-300"
            aria-hidden="true"
          />
          Nhấn vào tiêu đề, nhãn, mục tiêu hoặc lời cam kết trên mẫu để chỉnh sửa trực tiếp.
        </p>
      )}

      <div
        ref={paperContainerRef}
        className="rounded-2xl bg-slate-200/60 sm:p-4 lg:p-6 dark:bg-neutral-900/60"
      >
        <StudyPlanDocument
          {...studyPlanPreviewProps}
          fullWidth
          editable={!readOnly}
          onTemplateConfigChange={readOnly ? undefined : onChangeConfig}
        />
      </div>
    </div>
  );
}
