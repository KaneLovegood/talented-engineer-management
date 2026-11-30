'use client';

import { ArrowLeft, CheckCircle2, Eye, Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CriterionFormHeader } from '@/features/scoring/components/scoring-criteria/criterion/criterion-form-header';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import { useCriterionOfficialSubmit } from '@/features/scoring/hooks/use-criterion-official-submit';
import { useCriterionPreviewDraft } from '@/features/scoring/hooks/use-criterion-preview-draft';
import {
  scoreAchievement,
  type ScoringCriterionLike,
} from '@/features/scoring/utils/criterion-scoring';
import { notification } from '@/lib/notification';

export default function CriterionPreviewPage() {
  const router = useRouter();
  const { draft, isLoading } = useCriterionPreviewDraft();
  const official = draft?.official ?? null;

  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Initialize prefilled attributes if arriving with prefill data
  useEffect(() => {
    if (official?.prefill?.attributes) {
      setFormValues((prev) => ({
        ...official.prefill?.attributes,
        ...prev,
      }));
    }
  }, [official]);

  const returnToApplication = () => {
    const fallback = `/dashboard/cycles?cycleId=${encodeURIComponent(official?.cycleId ?? '')}`;
    const href = official?.returnHref;
    router.replace(href?.startsWith('/dashboard/') && !href.includes('\\') ? href : fallback);
  };

  const {
    isSubmittingOfficial,
    officialNote,
    saveToWarehouse,
    serverFileErrors,
    setSaveToWarehouse,
    submitOfficialDeclaration,
    validateBeforeSubmit,
  } = useCriterionOfficialSubmit({
    draft,
    evidenceFiles,
    formValues,
    official,
    onSuccess: () => {
      setIsSubmitted(true);
    },
  });

  const handleFieldChange = (key: string, val: unknown) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleResetForm = () => {
    if (official && isSubmitted) {
      return;
    }
    setFormValues({});
    setEvidenceFiles([]);
    setIsSubmitted(false);
    notification.info('Đã đặt lại các trường nhập liệu.');
  };

  const criterionLike = useMemo<ScoringCriterionLike>(() => {
    return {
      id: draft?.id,
      code: draft?.code ?? 'PREVIEW',
      name: draft?.criterionName ?? 'Tiêu chí',
      maxScore: draft?.maxScore ?? 100,
      weight: draft?.weight ?? 1,
      inputSchema: draft?.fields ?? [],
      scoring: draft?.scoring ?? { groups: [] },
    };
  }, [draft]);

  const scoringGroups = draft?.scoring?.groups ?? [];
  const hasScoringRules = scoringGroups.length > 0;

  const simulationResult = useMemo(() => {
    if (!hasScoringRules) {
      return null;
    }
    return scoreAchievement(criterionLike, {
      achievementSnapshot: { attributes: formValues },
    });
  }, [criterionLike, hasScoringRules, formValues]);

  const fieldScores = useMemo<Record<string, number | undefined>>(() => {
    const scores: Record<string, number> = {};
    if (!simulationResult?.details) {
      return scores;
    }
    for (const dt of simulationResult.details) {
      const fieldKey = dt.fieldKey as string | undefined;
      const score = dt.score as number | undefined;
      if (fieldKey && typeof score === 'number') {
        scores[fieldKey] = score;
      }
    }
    return scores;
  }, [simulationResult]);

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const blockMessage = validateBeforeSubmit();
    if (blockMessage) {
      notification.error(blockMessage);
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
    <div
      data-companion-full-view=""
      className="selection:bg-accent/20 min-h-screen bg-slate-100/90 pb-20 font-sans text-slate-900"
    >
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:pt-8">
        {official && (
          <Button
            type="button"
            variant="ghost"
            onClick={returnToApplication}
            disabled={isSubmittingOfficial}
            className="mb-4 -ml-2 cursor-pointer text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 active:bg-slate-200/80"
          >
            <ArrowLeft className="size-4" />
            Quay lại hồ sơ
          </Button>
        )}

        {isSubmitted ? (
          <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
            {official ? (
              <div className="text-center">
                <div className="bg-ok-soft text-ok mx-auto grid size-12 place-items-center rounded-full">
                  <CheckCircle2 className="size-6" />
                </div>
                <h1 className="mt-4 text-xl font-bold text-slate-900">
                  Đã gửi minh chứng thành công!
                </h1>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600">
                  Tiêu chí &ldquo;{draft.criterionName}&rdquo; đã được ghi nhận trong hồ sơ đợt xét
                  tuyển.
                </p>
                {officialNote && (
                  <p className="mx-auto mt-2 max-w-md rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                    {officialNote}
                  </p>
                )}
                <button
                  type="button"
                  onClick={returnToApplication}
                  className="bg-accent hover:bg-accent-strong mt-6 inline-flex items-center gap-1.5 rounded-lg px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-98"
                >
                  <ArrowLeft className="size-4" />
                  <span>Quay lại hồ sơ</span>
                </button>
              </div>
            ) : (
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {draft.criterionName || 'Tiêu chí đánh giá'}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Câu trả lời của bạn đã được gửi đi. Cảm ơn bạn đã phản hồi!
                </p>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={official ? submitOfficialDeclaration : handleSimulateSubmit}
            className="space-y-4"
          >
            <CriterionFormHeader draft={draft} />

            <CriterionFormRenderer
              fields={draft.fields}
              layout={draft.layout}
              mode="preview"
              showHeader={false}
              values={formValues}
              onChange={handleFieldChange}
              allowMultipleEvidence={draft.allowMultipleEvidence}
              showEvidenceUpload={draft.hasEvidence ?? draft.allowMultipleEvidence !== undefined}
              evidenceFiles={evidenceFiles}
              onEvidenceFilesChange={setEvidenceFiles}
              fieldScores={fieldScores}
              scoringConfig={draft.scoring}
              serverFileErrors={serverFileErrors}
            />

            {official && (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs text-blue-900">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={saveToWarehouse}
                    onChange={(e) => {
                      setSaveToWarehouse(e.target.checked);
                    }}
                    className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Lưu thêm vào kho cá nhân</span>
                </label>
                <p className="mt-1 pl-6 text-[11px] text-slate-500">
                  Bản khai này luôn được gắn với hồ sơ xét tuyển. Đánh dấu để lưu thêm một bản sao
                  vào Kho thành tích để tái sử dụng cho các đợt sau.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <button
                type="button"
                onClick={handleResetForm}
                className="cursor-pointer text-xs font-medium text-slate-500 transition hover:text-slate-800"
              >
                Xóa hết câu trả lời
              </button>

              <button
                type="submit"
                disabled={isSubmittingOfficial}
                className="bg-accent hover:bg-accent-strong flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-98 disabled:opacity-60"
              >
                {isSubmittingOfficial ? (
                  <>
                    <span className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span>Đang gửi...</span>
                  </>
                ) : (
                  <>
                    <Send className="size-3.5" />
                    <span>Gửi minh chứng</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        <footer className="mt-12 text-center text-[11px] text-slate-400">
          <p>Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM</p>
        </footer>
      </main>
    </div>
  );
}
