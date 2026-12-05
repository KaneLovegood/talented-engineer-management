'use client';

import { AlertCircle, CheckCircle2, Download, Eye, FileText, LoaderCircle, X } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import {
  getReviewerApplicationDetails,
  reviewApplicationAchievement,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { CRITERION_REVIEW_STATUS_LABELS } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { apiClient } from '@/features/auth/api/auth.api';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import {
  type EvidenceReviewTabPayload,
  readEvidenceReviewPayload,
  writeEvidenceReviewResult,
} from '@/features/scoring/utils/evidence-review-tab';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

// Nhãn trạng thái dùng chung toàn cụm duyệt (xem review-status-vocabulary).
const REVIEW_STATUS_LABELS = CRITERION_REVIEW_STATUS_LABELS;

function statusPillClass(status: string): string {
  if (status === 'APPROVED') {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'border border-amber-200 bg-amber-50 text-amber-700';
  }
  if (status === 'REJECTED') {
    return 'border border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border border-blue-200 bg-blue-50 text-blue-700';
}

export default function EvidenceReviewPage() {
  const [payload] = useState<EvidenceReviewTabPayload | null>(() => {
    if (typeof window === 'undefined') {
      return null;
    }
    return readEvidenceReviewPayload();
  });
  const [detail, setDetail] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(() => payload !== null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualScore, setManualScore] = useState<number>(0);
  const [isSavingScore, setIsSavingScore] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);

  const syncLocalStateFromDetail = useCallback((data: any) => {
    const current = readEvidenceReviewPayload();
    const list: any[] = data?.achievements ?? [];
    const ach =
      list.find((a: any) => a.sourceAchievementId === current?.sourceAchievementId) ??
      list.find((a: any) => a.criterionCode === current?.criterionCode);
    setComment(ach?.reviewerComment ?? '');
    const row = data?.scoreBreakdown?.find((b: any) => b.criterionCode === current?.criterionCode);
    const computed = data?.computedBreakdown?.find(
      (b: any) => b.criterionCode === current?.criterionCode,
    );
    setIsManualMode(row ? row.isAutoScored === false : false);
    setManualScore(Number(row?.score ?? computed?.score ?? 0));
  }, []);

  const loadDetail = useCallback(
    async (appId: string) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const data = await getReviewerApplicationDetails(appId);
        setDetail(data);
        syncLocalStateFromDetail(data);
      } catch (err) {
        setLoadError(
          getApiErrorMessage(err, {
            fallback: 'Không tải được hồ sơ. Bạn cần quyền thẩm định và đang đăng nhập.',
          }),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [syncLocalStateFromDetail],
  );

  // Mỗi tab thẩm định gắn với 1 minh chứng đọc lúc mở tab.
  useEffect(() => {
    if (payload) {
      void loadDetail(payload.appId);
    }
  }, [payload, loadDetail]);

  const criterion = useMemo(
    () => detail?.criteria?.find((c: any) => c.code === payload?.criterionCode) ?? null,
    [detail, payload],
  );

  const matchedAch = useMemo(() => {
    const list: any[] = detail?.achievements ?? [];
    return (
      list.find((a: any) => a.sourceAchievementId === payload?.sourceAchievementId) ??
      list.find((a: any) => a.criterionCode === payload?.criterionCode) ??
      null
    );
  }, [detail, payload]);

  const snap = matchedAch?.snapshot || {};
  const reviewStatus: string = matchedAch?.reviewStatus || 'PENDING';

  const computedRow = useMemo(
    () =>
      detail?.computedBreakdown?.find((b: any) => b.criterionCode === payload?.criterionCode) ??
      null,
    [detail, payload],
  );
  const files: any[] = useMemo(() => {
    const fromSnap = snap.files ?? snap.evidenceFiles ?? [];
    return Array.isArray(fromSnap) ? fromSnap : [];
  }, [snap.files, snap.evidenceFiles]);

  const formAttributes: Record<string, unknown> = useMemo(() => {
    const attrs = snap.attributes;
    return attrs && typeof attrs === 'object' && !Array.isArray(attrs) ? attrs : {};
  }, [snap.attributes]);

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setIsLoadingFileId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({ fileId: file.fileId, originalName: file.originalName, url });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setIsLoadingFileId(null);
    }
  };

  const handleDownloadFile = async (file: { fileId: string; originalName: string }) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

  const handleDecision = async (status: 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'REJECTED') => {
    if (!payload || !matchedAch) {
      return;
    }
    if (status === 'NEEDS_SUPPLEMENT' && !comment.trim()) {
      notification.error('Vui lòng nhập ghi chú yêu cầu sinh viên bổ sung.');
      return;
    }
    setDecisionBusy(status);
    try {
      await reviewApplicationAchievement(
        payload.appId,
        matchedAch.sourceAchievementId,
        status,
        comment.trim() || undefined,
      );
      writeEvidenceReviewResult({
        appId: payload.appId,
        sourceAchievementId: matchedAch.sourceAchievementId,
        status,
      });
      notification.success(
        status === 'APPROVED'
          ? 'Đã duyệt minh chứng Đạt.'
          : status === 'NEEDS_SUPPLEMENT'
            ? 'Đã gửi yêu cầu bổ sung minh chứng.'
            : 'Đã đánh dấu minh chứng Không đạt.',
      );
      await loadDetail(payload.appId);
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleSaveManualScore = async () => {
    if (!payload || !criterion) {
      return;
    }
    setIsSavingScore(true);
    try {
      await updateSingleCriterionScore(payload.appId, criterion.code, {
        score: manualScore,
        isAutoScored: !isManualMode,
      });
      notification.success('Đã lưu điểm cho tiêu chí.');
      await loadDetail(payload.appId);
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu điểm.' }));
    } finally {
      setIsSavingScore(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle className="text-accent size-10 animate-spin" />
          <span className="text-sm font-semibold text-slate-600">
            Đang tải biểu mẫu minh chứng...
          </span>
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
          <AlertCircle className="mx-auto size-10 text-amber-500" />
          <h1 className="mt-3 text-base font-bold text-slate-900">
            Không tìm thấy minh chứng cần thẩm định
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Tab này được mở từ nút “Xem form” trong màn hình thẩm định hồ sơ. Vui lòng quay lại tab
            danh sách và bấm lại nút đó.
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-2xs">
          <AlertCircle className="mx-auto size-10 text-rose-500" />
          <h1 className="mt-3 text-base font-bold text-slate-900">Không thể tải hồ sơ</h1>
          <p role="alert" className="mt-1 text-xs text-slate-600">
            {loadError}
          </p>
          <Button type="button" variant="outline" onClick={() => window.close()} className="mt-4">
            <X className="mr-1.5 size-4" /> Đóng tab
          </Button>
        </div>
      </div>
    );
  }

  const autoScore = Number(computedRow?.score ?? 0);
  const maxScore = Number(criterion?.maxScore ?? 10);

  return (
    <div data-companion-full-view="" className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Thẩm định minh chứng
            </p>
            <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {criterion?.name || payload.criterionCode}
              {criterion?.isMandatory ? (
                <span className="ml-2 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
                  Bắt buộc
                </span>
              ) : null}
            </h1>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {payload.studentName || 'Sinh viên'}
              {payload.studentCode ? ` · MSSV: ${payload.studentCode}` : ''}
              {payload.cycleName ? ` · ${payload.cycleName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${statusPillClass(reviewStatus)}`}
            >
              {reviewStatus === 'APPROVED' && <CheckCircle2 className="size-3.5" />}
              {REVIEW_STATUS_LABELS[reviewStatus] || reviewStatus}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => window.close()}>
              <X className="mr-1 size-3.5" /> Đóng tab
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        {!matchedAch ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Sinh viên chưa khai báo minh chứng cho tiêu chí này.
          </div>
        ) : (
          <>
            {/* Biểu mẫu sinh viên đã điền */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Biểu mẫu sinh viên đã nộp
              </h2>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {snap.title || snap.name || 'Minh chứng đã nộp'}
              </p>
              <div className="mt-4">
                {criterion?.inputSchema?.length ? (
                  <CriterionFormRenderer
                    mode="readonly"
                    fields={criterion.inputSchema}
                    values={formAttributes}
                  />
                ) : (
                  <div className="grid gap-2 text-xs sm:grid-cols-2">
                    {Object.entries(formAttributes).map(([key, value]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                      >
                        <span className="font-medium text-slate-500">{key}:</span>
                        <span className="text-right font-semibold text-slate-800">
                          {String(value)}
                        </span>
                      </div>
                    ))}
                    {Object.keys(formAttributes).length === 0 && (
                      <p className="text-slate-400 italic">Không có trường dữ liệu nào.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Tệp minh chứng */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Tệp minh chứng đính kèm ({files.length})
                </h3>
                {files.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400 italic">
                    Không có tệp minh chứng đính kèm.
                  </p>
                ) : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {files.map((file: any) => {
                      const fileId = file.fileId || file.id;
                      const fileName = file.originalName || file.name || 'Minh chứng đính kèm';
                      return (
                        <div
                          key={fileId}
                          className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="text-accent size-4 shrink-0" />
                            <span className="truncate font-medium text-slate-800" title={fileName}>
                              {fileName}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={isLoadingFileId === fileId}
                              onClick={() =>
                                void handlePreviewFile({ fileId, originalName: fileName })
                              }
                              className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:opacity-50"
                              title="Xem trực tiếp tệp"
                            >
                              {isLoadingFileId === fileId ? (
                                <LoaderCircle className="text-accent size-3.5 animate-spin" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleDownloadFile({ fileId, originalName: fileName })
                              }
                              className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                              title="Tải về"
                            >
                              <Download className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Điểm số */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Điểm tiêu chí
                </h2>
                <span className="text-accent font-mono text-sm font-bold">
                  Hệ thống: {autoScore.toFixed(2)}đ / {maxScore}đ
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    checked={!isManualMode}
                    onChange={() => setIsManualMode(false)}
                    className="text-accent"
                  />
                  <span className="text-slate-700">Tự động</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    checked={isManualMode}
                    onChange={() => setIsManualMode(true)}
                    className="text-accent"
                  />
                  <span className="text-slate-700">Thủ công</span>
                </label>
                {isManualMode && (
                  <span className="inline-flex items-center gap-2">
                    <span className="text-slate-600">Nhập điểm:</span>
                    <input
                      type="number"
                      min={0}
                      max={maxScore}
                      step={0.1}
                      value={manualScore}
                      onChange={(e) =>
                        setManualScore(Math.min(maxScore, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="text-accent focus:border-accent h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold focus:outline-none"
                    />
                    <span className="text-slate-500">/ {maxScore}đ</span>
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSavingScore}
                  onClick={() => void handleSaveManualScore()}
                  className="cursor-pointer text-xs font-semibold"
                >
                  {isSavingScore && <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />}
                  Lưu điểm
                </Button>
              </div>
            </section>

            {/* Quyết định thẩm định */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Thẩm định minh chứng này
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={decisionBusy !== null}
                  onClick={() => void handleDecision('APPROVED')}
                  className={`cursor-pointer text-xs font-semibold text-white ${
                    reviewStatus === 'APPROVED'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-emerald-600/90 hover:bg-emerald-700'
                  }`}
                >
                  {decisionBusy === 'APPROVED' && (
                    <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                  )}
                  <CheckCircle2 className="mr-1.5 size-3.5" /> Đạt
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={decisionBusy !== null}
                  onClick={() => void handleDecision('NEEDS_SUPPLEMENT')}
                  className="cursor-pointer border-amber-300 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                >
                  {decisionBusy === 'NEEDS_SUPPLEMENT' && (
                    <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                  )}
                  Cần bổ sung
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={decisionBusy !== null}
                  onClick={() => void handleDecision('REJECTED')}
                  className="cursor-pointer border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  {decisionBusy === 'REJECTED' && (
                    <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                  )}
                  Không đạt
                </Button>
              </div>
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ghi chú phản hồi cho sinh viên
                  {` (bắt buộc khi yêu cầu nộp lại)`}
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  placeholder="Nhập ghi chú phản hồi cho sinh viên..."
                  className="focus:border-accent w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-900 focus:outline-none"
                />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Sau khi chốt, trạng thái tiêu chí ở tab danh sách sẽ tự cập nhật. Quay lại tab thẩm
                định và bấm duyệt ở cuối màn hình để hoàn tất.
              </p>
            </section>
          </>
        )}
      </main>

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
