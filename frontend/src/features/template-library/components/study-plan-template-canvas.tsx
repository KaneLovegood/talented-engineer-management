'use client';

import { PenTool, Plus, RotateCcw } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import {
  resolveStudyPlanColumns,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import type { Scope } from '@/features/template-library/components/template-builder.types';

interface StudyPlanTemplateCanvasProps {
  canSave: boolean;
  config: StudyPlanTemplateConfig;
  description: string;
  isSaving: boolean;
  name: string;
  onChangeConfig: (cfg: StudyPlanTemplateConfig) => void;
  onReset: () => void;
  onSave: () => void;
  scopes: Scope[];
  scopeValue: string;
  setDescription: (val: string) => void;
  setName: (val: string) => void;
  setScopeValue: (val: string) => void;
}

export function StudyPlanTemplateCanvas({
  canSave,
  config,
  description,
  isSaving,
  name,
  onChangeConfig,
  onReset,
  onSave,
  scopes,
  scopeValue,
  setDescription,
  setName,
  setScopeValue,
}: StudyPlanTemplateCanvasProps) {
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
  };

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      {/* 1. Vùng hiển thị văn bản A4 ở giữa */}
      <div className="flex min-w-0 flex-1 justify-center overflow-x-auto rounded-2xl bg-slate-200/60 p-4 sm:p-8">
        <div className="min-h-[1050px] w-full max-w-[850px] rounded-sm border border-slate-300 bg-white p-6 shadow-xl sm:p-12">
          <StudyPlanDocument
            studyPlan={{
              templateConfig: config,
              items: [],
            }}
            editable
            onTemplateConfigChange={onChangeConfig}
          />
        </div>
      </div>

      {/* 2. Bộ công cụ bên phải (đồng bộ giao diện với Mẫu đơn xét tuyển) */}
      <aside className="w-full shrink-0 space-y-4 lg:w-80">
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <PenTool className="size-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase">Bộ công cụ</h3>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-7 text-xs text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="mr-1 size-3.5" /> Khôi phục
            </Button>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
            Tên mẫu kế hoạch *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Mẫu kế hoạch học tập KSTN toàn khóa"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs font-normal text-slate-900"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
            Phạm vi lưu mẫu *
            <select
              value={scopeValue}
              onChange={(e) => setScopeValue(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs font-normal text-slate-900"
            >
              <option value="">Chọn phạm vi lưu mẫu</option>
              {scopes.map((scope) => (
                <option key={scope.value} value={scope.value}>
                  {scope.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
            Mô tả
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả mục đích sử dụng mẫu..."
              rows={2}
              className="w-full rounded-lg border border-slate-300 p-2 text-xs font-normal text-slate-900"
            />
          </label>

          <div className="space-y-1.5 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900">
            <p className="font-semibold">Chỉnh sửa trực tiếp trên văn bản:</p>
            <p className="text-[11px] leading-relaxed text-blue-700">
              Nhấn vào bất kỳ dòng chữ nào trên văn bản (tiêu đề, nhãn năm học, mục tiêu, lời cam
              kết) để chỉnh sửa trực tiếp.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-center text-xs"
            onClick={handleAddColumn}
          >
            <Plus className="mr-1 size-3.5" /> Thêm cột bảng kế hoạch
          </Button>

          <div className="pt-2">
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              className="w-full justify-center text-sm font-semibold"
              disabled={!canSave || isSaving}
              onClick={onSave}
            >
              {isSaving ? 'Đang lưu…' : 'Tạo mẫu'}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
