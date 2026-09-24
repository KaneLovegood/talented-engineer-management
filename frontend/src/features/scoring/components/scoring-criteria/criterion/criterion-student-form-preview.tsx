'use client';

import { AlertCircle, CheckCircle2, FileText, Upload, X } from 'lucide-react';
import React, { useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';

import { CriterionFormRenderer } from './form-builder/criterion-form-renderer';

export function CriterionStudentFormPreview({
  allowMultipleEvidence = false,
  criterionDescription,
  criterionName,
  fields,
  isMandatory,
  layout,
  maxScore,
  weight = 1,
}: {
  allowMultipleEvidence?: boolean;
  criterionDescription?: string;
  criterionName: string;
  fields: AchievementAttributeField[];
  isMandatory?: boolean;
  layout?: CriterionFormLayout | null;
  maxScore?: number;
  weight?: number;
}) {
  const [testFiles, setTestFiles] = useState<File[]>([]);

  return (
    <div className="space-y-4">
      {/* Shared Criterion Form Renderer for Header and Fields/Blocks */}
      <CriterionFormRenderer
        fields={fields}
        layout={layout}
        mode="preview"
        showHeader={true}
        criterionName={criterionName}
        criterionDescription={criterionDescription}
        isMandatory={isMandatory}
        maxScore={maxScore}
        weight={weight}
        allowMultipleEvidence={allowMultipleEvidence}
      />

      {/* Mock Evidence Upload */}
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-5 sm:p-6">
        <label className="block">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#111111]">
              MINH CHỨNG KÈM THEO <span className="text-[#9F2F2D]">*</span>
            </span>
            <span className="text-[11px] font-medium text-[#787774]">
              {allowMultipleEvidence ? 'Cho phép nộp nhiều tệp' : 'Tối đa 1 tệp'}
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#EAEAEA] p-6 text-center transition hover:bg-[#FBFBFA]">
            <Upload className="size-8 text-[#111111]" />
            <p className="mt-2 text-xs font-semibold text-[#111111]">
              {allowMultipleEvidence
                ? 'Kéo thả hoặc nhấn để chọn các tệp minh chứng'
                : 'Kéo thả hoặc nhấn để chọn tệp minh chứng'}
            </p>
            <p className="mt-1 text-[11px] text-[#787774]">
              Hỗ trợ tệp PDF, PNG, JPG, JPEG (tối đa 10MB/tệp)
            </p>
            <input
              type="file"
              multiple={allowMultipleEvidence}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) {
                  setTestFiles(allowMultipleEvidence ? (prev) => [...prev, ...files] : files);
                }
              }}
              className="mt-3 cursor-pointer text-xs"
            />
            {testFiles.length > 0 ? (
              <div className="mt-3 w-full max-w-md text-left">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#346538]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-4" />
                    Đã chọn thử ({testFiles.length} tệp):
                  </span>
                  {allowMultipleEvidence && testFiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTestFiles([])}
                      className="text-[11px] text-[#9F2F2D] hover:underline"
                    >
                      Xóa tất cả
                    </button>
                  )}
                </div>
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {testFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-[#EAEAEA] bg-[#F7F6F3] px-2.5 py-1.5 text-xs text-[#111111]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="size-3.5 shrink-0 text-[#111111]" />
                        <span className="truncate font-medium">{file.name}</span>
                        <span className="shrink-0 text-[10px] text-[#787774]">
                          ({(file.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTestFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="ml-2 shrink-0 rounded p-1 text-[#787774] hover:bg-slate-200 hover:text-[#9F2F2D]"
                        title="Xóa tệp này"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </label>
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#FDEBEC] p-2.5 text-[11px] text-[#9F2F2D]">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            <strong>Chế độ xem trước:</strong> Chọn tệp thử nghiệm để kiểm tra trải nghiệm sinh
            viên. Hệ thống không tải tệp lên máy chủ hay lưu thành tích thật.
          </span>
        </div>
      </div>
    </div>
  );
}
