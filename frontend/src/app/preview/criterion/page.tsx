'use client';

import { Eye, Info, RotateCcw, ShieldCheck, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

interface PreviewDraftData {
  fields: AchievementAttributeField[];
  layout: CriterionFormLayout;
  criterionName: string;
  criterionDescription?: string;
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
  allowMultipleEvidence?: boolean;
  hasEvidence?: boolean;
  timestamp?: number;
}

const STORAGE_KEY = 'kstn_criterion_preview_draft';

export default function CriterionPreviewPage() {
  const [draft, setDraft] = useState<PreviewDraftData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PreviewDraftData;
        setDraft(parsed);
      } else {
        setDraft(null);
      }
    } catch {
      setDraft(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDraft();

    // Listen for cross-tab updates if builder updates the draft
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        loadDraft();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleFieldChange = (key: string, val: any) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleResetForm = () => {
    setFormValues({});
    setEvidenceFiles([]);
    setIsSubmitted(false);
    notification.info('Đã đặt lại các trường nhập liệu.');
  };

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Check required fields
    if (draft?.fields) {
      const missingRequired = draft.fields.filter((f) => {
        if (!f.required) {
          return false;
        }
        const val = formValues[f.key];
        if (f.type === 'file') {
          return !val || (Array.isArray(val) && val.length === 0);
        }
        return val === undefined || val === null || val === '';
      });
      if (missingRequired.length > 0) {
        notification.error(
          `Vui lòng điền đầy đủ các trường bắt buộc: ${missingRequired.map((f) => f.label).join(', ')}`,
        );
        return;
      }
    }

    const expectsEvidence = draft?.hasEvidence ?? (draft?.allowMultipleEvidence !== undefined);
    if (expectsEvidence && draft?.isMandatory && evidenceFiles.length === 0) {
      notification.error('Tiêu chí này bắt buộc phải có ít nhất 1 tệp minh chứng đính kèm.');
      return;
    }

    setIsSubmitted(true);
    notification.success('Gửi thử nghiệm thành công! (Dữ liệu không lưu vào cơ sở dữ liệu thật)');
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <div className="border-accent size-5 animate-spin rounded-full border-2 border-t-transparent" />
          <span>Đang tải dữ liệu xem trước...</span>
        </div>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="border-line w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-lg">
          <div className="bg-accent/10 text-accent mx-auto flex size-12 items-center justify-center rounded-full">
            <Eye className="size-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            Không tìm thấy dữ liệu xem trước
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Phiên xem trước chưa có dữ liệu hoặc đã bị xóa. Vui lòng quay lại màn hình tạo tiêu chí
            và bấm nút <strong>Xem thử</strong>.
          </p>
          <button
            type="button"
            onClick={() => window.close()}
            className="bg-accent hover:bg-accent-strong mt-6 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-98"
          >
            <X className="size-4" />
            <span>Đóng tab này</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="selection:bg-accent/20 min-h-screen bg-slate-100/90 pb-20 font-sans text-slate-900">
      {/* Top Floating Preview Notice (Google Forms Style) */}
      <aside
        aria-label="Thông báo chế độ xem trước"
        className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50/95 px-4 py-2.5 backdrop-blur-xs"
      >
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-amber-900">
            <Info className="size-4 shrink-0 text-amber-600" />
            <span>
              <strong>Chế độ xem trước:</strong> Đây là giao diện thực tế mà sinh viên nhìn thấy khi
              nộp minh chứng.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetForm}
              title="Làm mới câu trả lời"
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-2xs transition hover:bg-amber-50 active:scale-95"
            >
              <RotateCcw className="size-3" />
              <span>Xóa nhập liệu</span>
            </button>
            <button
              type="button"
              onClick={() => window.close()}
              title="Đóng tab xem trước"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 active:scale-95"
            >
              <X className="size-3" />
              <span>Đóng tab</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Form Canvas */}
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:pt-8">
        {isSubmitted ? (
          /* Submission Confirmation Card */
          <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {draft.criterionName || 'Tiêu chí đánh giá'}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Câu trả lời thử nghiệm của bạn đã được ghi nhận thành công.
                </p>
              </div>
            </div>

            <div className="border-line mt-6 border-t pt-4">
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className="text-accent text-xs font-semibold hover:underline"
              >
                Gửi phản hồi khác
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSimulateSubmit} className="space-y-4">
            {/* Top Form Header Card */}
            <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {draft.criterionName || 'Tiêu chí chưa đặt tên'}
                </h1>
                <div className="flex flex-wrap items-center gap-1.5">
                  {draft.isMandatory && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 uppercase">
                      Bắt buộc
                    </span>
                  )}
                  {draft.weight !== undefined && draft.weight > 0 && (
                    <SimpleTooltip
                      content={
                        <span>
                          Hệ số nhân <strong>x{draft.weight}</strong>: Điểm đạt được của tiêu chí
                          này sẽ được nhân với hệ số {draft.weight} khi tính điểm xét tuyển tổng
                          kết.
                        </span>
                      }
                    >
                      <span className="cursor-help rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-200/80">
                        Trọng số: {draft.weight}
                      </span>
                    </SimpleTooltip>
                  )}
                </div>
              </div>

              {draft.criterionDescription && (
                <p className="mt-3 text-xs leading-relaxed whitespace-pre-line text-slate-600 sm:text-sm">
                  {draft.criterionDescription}
                </p>
              )}

              <div className="border-line mt-4 border-t pt-3 text-[11px] text-rose-600">
                * Biểu thị câu hỏi bắt buộc
              </div>
            </div>

            {/* Questions Canvas */}
            <CriterionFormRenderer
              fields={draft.fields}
              layout={draft.layout}
              mode="preview"
              showHeader={false}
              values={formValues}
              onChange={handleFieldChange}
              allowMultipleEvidence={draft.allowMultipleEvidence}
              showEvidenceUpload={draft.hasEvidence ?? (draft.allowMultipleEvidence !== undefined)}
              evidenceFiles={evidenceFiles}
              onEvidenceFilesChange={setEvidenceFiles}
            />

            {/* Submit & Reset Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <button
                type="submit"
                className="bg-accent hover:bg-accent-strong flex items-center justify-center rounded-lg px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-98"
              >
                Gửi minh chứng
              </button>

              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-medium text-slate-500 transition hover:text-slate-800"
              >
                Xóa hết câu trả lời
              </button>
            </div>
          </form>
        )}

        {/* Footer info */}
        <footer className="mt-12 text-center text-[11px] text-slate-400">
          <p>Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM</p>
        </footer>
      </main>
    </div>
  );
}
