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
  config: StudyPlanTemplateConfig;
  onChangeConfig: (cfg: StudyPlanTemplateConfig) => void;
  onReset: () => void;
}

export function StudyPlanTemplateCanvas({
  config,
  onChangeConfig,
  onReset,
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
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      {/* 1. Vùng hiển thị văn bản A4 ở giữa */}
      <div
        ref={paperContainerRef}
        className="flex min-w-0 flex-1 justify-center overflow-x-auto rounded-2xl bg-slate-200/60 p-4 sm:p-8 dark:bg-neutral-900/60"
      >
        <div className="kstn-paper-light min-h-[1050px] w-full max-w-[850px] rounded-sm border border-slate-300 bg-white p-6 shadow-xl sm:p-12">
          <StudyPlanDocument
            {...studyPlanPreviewProps}
            editable
            onTemplateConfigChange={onChangeConfig}
          />
        </div>
      </div>

      {/* 2. Bộ công cụ bên phải */}
      <aside className="w-full shrink-0 space-y-4 lg:w-72">
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <PenTool className="text-drive-blue size-4 dark:text-blue-300" />
              <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-neutral-100">
                Bộ công cụ
              </h3>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-7 text-xs text-slate-500 hover:text-slate-800 dark:text-neutral-400"
            >
              <RotateCcw className="mr-1 size-3.5" /> Khôi phục
            </Button>
          </div>

          <div className="bg-drive-blue-container/35 space-y-1.5 rounded-xl border border-blue-200/60 p-3 text-xs text-slate-800 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-100">
            <p className="font-semibold">Chỉnh sửa trực tiếp trên văn bản</p>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-blue-200/80">
              Nhấn vào bất kỳ dòng chữ nào trên tờ A4 (tiêu đề, nhãn năm học, mục tiêu, lời cam kết)
              để chỉnh sửa trực tiếp.
            </p>
          </div>

          <div className="space-y-2">
            <Button
              type="button"
              variant={isPreviewWithSample ? 'drive-tonal' : 'drive-outline'}
              shape="pill"
              size="sm"
              aria-pressed={isPreviewWithSample}
              className="h-9 w-full justify-center text-xs font-semibold"
              onClick={() => setIsPreviewWithSample((prev) => !prev)}
            >
              <Sparkles className="mr-1 size-3.5" aria-hidden="true" />
              {isPreviewWithSample ? 'Tắt dữ liệu mẫu' : 'Điền dữ liệu mẫu'}
            </Button>

            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="sm"
              className="h-9 w-full justify-center text-xs font-semibold"
              onClick={handleAddColumn}
            >
              <Plus className="mr-1 size-3.5" /> Thêm cột bảng kế hoạch
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
