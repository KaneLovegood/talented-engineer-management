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
  onSubmitRevision: (corrections: Array<{ fieldKey: string; originalValue: any; correctedValue: any; reason?: string }>, notes?: string) => Promise<void>;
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
  const [corrections, setCorrections] = useState<Record<string, { value: string; reason: string }>>({});
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const handleValueChange = (key: string, value: string) => {
    setCorrections(prev => ({
      ...prev,
      [key]: {
        value,
        reason: prev[key]?.reason || 'Được sửa thủ công bởi người dùng',
      },
    }));
  };

  const handleReasonChange = (key: string, reason: string) => {
    setCorrections(prev => ({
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
        const orig = initialFields.find(f => f.key === fieldKey)?.extractedValue;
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
    if (score >= 0.90) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (score >= 0.75) return 'bg-amber-100 text-amber-800 border-amber-300';
    return 'bg-rose-100 text-rose-800 border-rose-300';
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-6 bg-slate-900 text-slate-100 rounded-xl shadow-2xl border border-slate-800 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-100">{documentName}</h2>
            <span className="text-xs px-2.5 py-1 rounded-md font-mono bg-slate-800 text-slate-400">
              ID: {jobId.slice(0, 8)}...
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Giao diện đối soát dữ liệu trích xuất tự động (Phase 1 Decision Engine)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {status === 'COMPLETED' || submittedSuccess ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
              ✓ Đã xác nhận & Duyệt
            </span>
          ) : status === 'NEEDS_CLASSIFICATION_REVIEW' ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/40">
              ⚠ Chờ xác định loại tài liệu
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              ⚡ Yêu cầu đối soát (NEEDS_REVIEW)
            </span>
          )}
        </div>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="mt-4 p-4 rounded-lg bg-amber-950/40 border border-amber-800/50 text-amber-300 text-sm">
          <div className="font-semibold mb-1">Cảnh báo hệ thống:</div>
          <ul className="list-disc list-inside space-y-1">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Grid: Document Viewer & Extracted Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Left Side: Document Preview Canvas */}
        <div className="lg:col-span-5 flex flex-col bg-slate-950 p-4 rounded-lg border border-slate-800 min-h-[400px]">
          <div className="text-xs font-semibold text-slate-400 mb-3 flex items-center justify-between">
            <span>TẬP TIN MINH CHỨNG</span>
            <span className="font-mono text-slate-500">PDF / IMAGE</span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-lg p-6 text-center">
            {fileUrl ? (
              <iframe src={fileUrl} className="w-full h-full min-h-[350px] rounded" title="Document Preview" />
            ) : (
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400 font-bold">
                  PDF
                </div>
                <div className="text-sm font-medium text-slate-300">{documentName}</div>
                <div className="text-xs text-slate-500 max-w-xs">
                  Xem trước trực quan tệp minh chứng với khung tọa độ (Bounding Box).
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Field Extraction List & Correction Form */}
        <div className="lg:col-span-7 flex flex-col">
          <form onSubmit={handleSubmit} className="flex flex-col h-full space-y-4">
            <div className="text-xs font-semibold text-slate-400 mb-1">
              CÁC TRƯỜNG DỮ LIỆU ĐÃ TRÍCH XUẤT
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[480px] pr-2">
              {initialFields.map(field => {
                const isEdited = corrections[field.key]?.value !== undefined;
                const currentVal = isEdited ? corrections[field.key].value : (field.correctedValue ?? field.extractedValue ?? '');

                return (
                  <div key={field.key} className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-sky-400 font-mono">{field.key}</span>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] px-2 py-0.5 rounded border font-mono font-medium ${getScoreBadgeClass(field.qualityScore)}`}>
                          Quality: {Math.round(field.qualityScore * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">Giá trị OCR thô</label>
                        <div className="text-sm font-mono text-slate-300 bg-slate-900 px-3 py-1.5 rounded border border-slate-800">
                          {String(field.extractedValue ?? '(Không phát hiện)')}
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Giá trị đính chính thủ công</label>
                        <input
                          type="text"
                          value={currentVal}
                          onChange={e => handleValueChange(field.key, e.target.value)}
                          placeholder="Nhập giá trị chính xác..."
                          className="w-full text-sm font-mono bg-slate-900 text-slate-100 px-3 py-1.5 rounded border border-slate-700 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {isEdited && (
                      <div className="pt-1">
                        <input
                          type="text"
                          value={corrections[field.key]?.reason || ''}
                          onChange={e => handleReasonChange(field.key, e.target.value)}
                          placeholder="Lý do điều chỉnh (Audit log)..."
                          className="w-full text-xs text-slate-400 bg-slate-900/60 px-2.5 py-1 rounded border border-slate-800 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* General Notes & Submit Button */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Ghi chú xác nhận (Verification Notes)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ghi chú thêm về minh chứng hoặc lý do đính chính..."
                  className="w-full text-xs bg-slate-950 text-slate-200 p-2.5 rounded border border-slate-800 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting || submittedSuccess}
                  className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 text-white font-medium text-sm rounded-lg shadow-lg transition-all flex items-center gap-2"
                >
                  {isSubmitting ? 'Đang lưu bản ghi...' : submittedSuccess ? '✓ Đã hoàn tất đối soát' : 'Xác nhận & Hoàn tất Duyệt'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
