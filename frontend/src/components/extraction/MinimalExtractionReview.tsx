'use client';

import React, { useState } from 'react';

export interface RelativeBBox {
  page: number;
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface ExtractedField {
  key: string;
  extractedValue: any;
  qualityScore: number;
  confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  correctedValue?: any;
  provenance?: Array<{
    sourcePage: number;
    sourceText: string;
    bbox?: RelativeBBox;
    primitive?: string;
  }>;
}

export interface MinimalExtractionReviewProps {
  jobId: string;
  documentName?: string;
  fileUrl?: string;
  status: 'COMPLETED' | 'NEEDS_REVIEW' | 'NEEDS_CLASSIFICATION_REVIEW' | 'QUEUED' | 'PROCESSING';
  fields: ExtractedField[];
  warnings?: string[];
  onSubmitRevision: (
    corrections: Array<{
      fieldKey: string;
      originalValue: any;
      correctedValue: any;
      reason?: string;
    }>,
    notes?: string,
  ) => Promise<void>;
}

export function MinimalExtractionReview({
  jobId,
  documentName = 'Chứng chỉ / Minh chứng.pdf',
  fileUrl,
  status,
  fields: initialFields,
  warnings = [],
  onSubmitRevision,
}: MinimalExtractionReviewProps) {
  const [corrections, setCorrections] = useState<Record<string, { value: string; reason: string }>>(
    {},
  );
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const handleValueChange = (key: string, value: string) => {
    setCorrections((prev) => ({
      ...prev,
      [key]: {
        value,
        reason: prev[key]?.reason || 'Được sửa thủ công bởi người dùng',
      },
    }));
  };

  const handleReasonChange = (key: string, reason: string) => {
    setCorrections((prev) => ({
      ...prev,
      [key]: {
        value: prev[key]?.value ?? '',
        reason,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const correctionList = Object.entries(corrections).map(([fieldKey, item]) => {
        const orig = initialFields.find((f) => f.key === fieldKey)?.extractedValue;
        return {
          fieldKey,
          originalValue: orig,
          correctedValue: item.value,
          reason: item.reason,
        };
      });

      await onSubmitRevision(correctionList, notes);
      setSubmittedSuccess(true);
    } catch (error) {
      console.error('Lỗi khi gửi bản ghi chỉnh sửa:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getScoreBadgeClass = (score: number) => {
    if (score >= 0.9) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    }
    if (score >= 0.75) {
      return 'bg-amber-100 text-amber-800 border-amber-300';
    }
    return 'bg-rose-100 text-rose-800 border-rose-300';
  };

  return (
    <div className="mx-auto w-full max-w-6xl rounded-xl border border-slate-800 bg-slate-900 p-6 font-sans text-slate-100 shadow-2xl">
      {/* Header Banner */}
      <div className="flex flex-col items-start justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-100">{documentName}</h2>
            <span className="rounded-md bg-slate-800 px-2.5 py-1 font-mono text-xs text-slate-400">
              ID: {jobId.slice(0, 8)}...
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Giao diện đối soát dữ liệu trích xuất tự động (Phase 1 Decision Engine)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {status === 'COMPLETED' || submittedSuccess ? (
            <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-400">
              ✓ Đã xác nhận & Duyệt
            </span>
          ) : status === 'NEEDS_CLASSIFICATION_REVIEW' ? (
            <span className="inline-flex items-center rounded-full border border-purple-500/40 bg-purple-500/20 px-3 py-1 text-xs font-semibold text-purple-300">
              ⚠ Chờ xác định loại tài liệu
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
              ⚡ Yêu cầu đối soát (NEEDS_REVIEW)
            </span>
          )}
        </div>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-800/50 bg-amber-950/40 p-4 text-sm text-amber-300">
          <div className="mb-1 font-semibold">Cảnh báo hệ thống:</div>
          <ul className="list-inside list-disc space-y-1">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Grid: Document Viewer & Extracted Form */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Side: Document Preview Canvas */}
        <div className="flex min-h-[400px] flex-col rounded-lg border border-slate-800 bg-slate-950 p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>TẬP TIN MINH CHỨNG</span>
            <span className="font-mono text-slate-500">PDF / IMAGE</span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-800 p-6 text-center">
            {fileUrl ? (
              <iframe
                src={fileUrl}
                className="h-full min-h-[350px] w-full rounded"
                title="Document Preview"
              />
            ) : (
              <div className="space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 font-bold text-slate-400">
                  PDF
                </div>
                <div className="text-sm font-medium text-slate-300">{documentName}</div>
                <div className="max-w-xs text-xs text-slate-500">
                  Xem trước trực quan tệp minh chứng với khung tọa độ (Bounding Box).
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Field Extraction List & Correction Form */}
        <div className="flex flex-col lg:col-span-7">
          <form onSubmit={handleSubmit} className="flex h-full flex-col space-y-4">
            <div className="mb-1 text-xs font-semibold text-slate-400">
              CÁC TRƯỜNG DỮ LIỆU ĐÃ TRÍCH XUẤT
            </div>

            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-2">
              {initialFields.map((field) => {
                const isEdited = corrections[field.key]?.value !== undefined;
                const currentVal = isEdited
                  ? corrections[field.key].value
                  : (field.correctedValue ?? field.extractedValue ?? '');

                return (
                  <div
                    key={field.key}
                    className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-sky-400">
                        {field.key}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${getScoreBadgeClass(field.qualityScore)}`}
                        >
                          Quality: {Math.round(field.qualityScore * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-500">
                          Giá trị OCR thô
                        </label>
                        <div className="rounded border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-sm text-slate-300">
                          {String(field.extractedValue ?? '(Không phát hiện)')}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Giá trị đính chính thủ công
                        </label>
                        <input
                          type="text"
                          value={currentVal}
                          onChange={(e) => handleValueChange(field.key, e.target.value)}
                          placeholder="Nhập giá trị chính xác..."
                          className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {isEdited && (
                      <div className="pt-1">
                        <input
                          type="text"
                          value={corrections[field.key]?.reason || ''}
                          onChange={(e) => handleReasonChange(field.key, e.target.value)}
                          placeholder="Lý do điều chỉnh (Audit log)..."
                          className="w-full rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-xs text-slate-400 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* General Notes & Submit Button */}
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Ghi chú xác nhận (Verification Notes)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú thêm về minh chứng hoặc lý do đính chính..."
                  className="w-full rounded border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting || submittedSuccess}
                  className="flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all hover:bg-sky-500 disabled:bg-slate-800"
                >
                  {isSubmitting
                    ? 'Đang lưu bản ghi...'
                    : submittedSuccess
                      ? '✓ Đã hoàn tất đối soát'
                      : 'Xác nhận & Hoàn tất Duyệt'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
