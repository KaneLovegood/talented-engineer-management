'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Clock,
  Download,
  Eye,
  FileText,
  GraduationCap,
  ListChecks,
  LoaderCircle,
  Printer,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { DocumentSkeleton } from '@/components/ui/skeleton';
import { getReviewerApplicationDetails } from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type {
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { apiClient } from '@/features/auth/api/auth.api';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

export interface CandidateApplicationModalProps {
  candidateId: string | null;
  initialTab?: 'LETTER' | 'CRITERIA' | 'STUDY_PLAN';
  isOpen: boolean;
  onClose: () => void;
}

export function CandidateApplicationModal({
  candidateId,
  initialTab = 'LETTER',
  isOpen,
  onClose,
}: CandidateApplicationModalProps) {
  const [activeTab, setActiveTab] = useState<'LETTER' | 'CRITERIA' | 'STUDY_PLAN'>(initialTab);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Sync activeTab when initialTab or modal open changes
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !previewFile) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, previewFile]);

  // Query details of student's application
  const detailQuery = useQuery({
    enabled: isOpen && Boolean(candidateId),
    queryKey: ['reviewer', 'application-detail', candidateId],
    queryFn: () => getReviewerApplicationDetails(candidateId!),
  });

  const detail = detailQuery.data;

  // Build mapped achievements for KstnApplicationLetterPreview
  const mappedAchievements: StudentAchievement[] = useMemo(() => {
    if (!detail?.achievements) {
      return [];
    }
    return detail.achievements.map((ach: any) => {
      const snap = ach.snapshot || {};
      return {
        id: ach.id,
        sourceAchievementId: ach.sourceAchievementId,
        title: snap.title || ach.achievementTypeName || 'Thành tích',
        category: snap.category,
        achievementTypeId: snap.achievementTypeId,
        achievementTypeName: ach.achievementTypeName,
        numericValue: snap.numericValue,
        textValue: snap.textValue,
        level: snap.level,
        attributes: snap.attributes || {},
        status: ach.reviewStatus,
        reviewerComment: ach.reviewerComment,
        evidenceFiles: snap.evidenceFiles || snap.files || [],
        ...snap,
      };
    });
  }, [detail?.achievements]);

  // Selections map by criterion code
  const selections: Record<string, string[]> = useMemo(() => {
    if (!detail?.achievements) {
      return {};
    }
    const map: Record<string, string[]> = {};
    for (const ach of detail.achievements) {
      if (ach.criterionCode) {
        if (!map[ach.criterionCode]) {
          map[ach.criterionCode] = [];
        }
        map[ach.criterionCode].push(ach.id);
      }
    }
    return map;
  }, [detail?.achievements]);

  // Build cycle object for preview
  const cycleForPreview: ActiveCycle = useMemo(() => {
    return {
      id: detail?.evaluationCycleId || '',
      name: detail?.cycleName || 'Đợt xét tuyển KSTN',
      type: (detail?.cycleType || 'ADMISSION') as any,
      programId: '',
      roundNumber: 1,
      allowPaperSubmission: true,
      applicationStartAt: '',
      applicationEndAt: '',
      isExpired: false,
      scoringRuleSet: {
        id: '',
        code: '',
        versionCode: '',
        title: '',
      },
      criteria: (detail?.criteria as ActiveCycleCriterion[]) || [],
      applicationFormTemplate: null,
    };
  }, [detail]);

  // Submitted criteria items for Tab 2
  const submittedCriteriaItems = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria
      .map((crit: any) => {
        const matchedAch = (detail.achievements ?? []).find(
          (a: any) => a.criterionCode === crit.code,
        );
        const snap = matchedAch?.snapshot || {};
        const attrs =
          snap.attributes && typeof snap.attributes === 'object' && !Array.isArray(snap.attributes)
            ? snap.attributes
            : {};
        const files = snap.files ?? snap.evidenceFiles ?? [];
        return {
          criterion: crit,
          hasSubmission: Boolean(matchedAch),
          matchedAch,
          attributes: attrs,
          evidenceFiles: Array.isArray(files) ? files : [],
          title: snap.title || matchedAch?.achievementTypeName || crit.name,
        };
      })
      .filter((item: any) => item.hasSubmission);
  }, [detail]);

  const handlePreviewFile = async (file: {
    fileId?: string;
    id?: string;
    originalName?: string;
    name?: string;
  }) => {
    const fileId = file.fileId || file.id;
    const originalName = file.originalName || file.name || 'Tệp minh chứng';
    if (!fileId) {
      return;
    }
    setIsLoadingFileId(fileId);
    try {
      const res = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      setPreviewFile({
        fileId,
        originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp để xem trước.');
    } finally {
      setIsLoadingFileId(null);
    }
  };

  const handleDownloadFile = async (file: {
    fileId?: string;
    id?: string;
    originalName?: string;
    name?: string;
  }) => {
    const fileId = file.fileId || file.id;
    const originalName = file.originalName || file.name || 'Tệp minh chứng';
    if (!fileId) {
      return;
    }
    try {
      const res = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp về.');
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl = document.getElementById('candidate-modal-application-letter');
      const planEl = document.getElementById('candidate-modal-study-plan');
      const elementsToExport = [letterEl, planEl].filter(Boolean) as HTMLElement[];
      const safeName = (detail?.studentCode || 'SV').replace(/[/\\?%*:|"<>]/g, '-');
      const res = await exportApplicationAndStudyPlanPdf(
        elementsToExport,
        `Ho_so_KSTN_${safeName}.pdf`,
      );
      res.download();
      notification.success('Đã xuất và tải xuống file PDF hồ sơ xét tuyển!');
    } catch (err: any) {
      notification.error(err.message || 'Lỗi khi xuất file PDF');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) {
    return null;
  }

  const hasStudyPlan = Boolean(
    detail?.studyPlan &&
    (detail.studyPlan.studyGoals ||
      (Array.isArray(detail.studyPlan.items) && detail.studyPlan.items.length > 0)),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex h-full max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
              <FileText className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                {detail ? `Hồ sơ đăng ký: ${detail.studentName}` : 'Đang tải hồ sơ...'}
              </h2>
              {detail && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    MSSV:{' '}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {detail.studentCode}
                    </strong>
                  </span>
                  {detail.applicationForm?.className && (
                    <span>
                      • Lớp:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {detail.applicationForm.className}
                      </strong>
                    </span>
                  )}
                  {detail.submittedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3 text-slate-400" />
                      Nộp lúc: {formatDateTime(detail.submittedAt)}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="hidden h-8 text-xs font-semibold sm:inline-flex"
            >
              <Printer className="mr-1 size-3.5" />
              In
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingPdf || !detail}
              onClick={handleExportPdf}
              className="h-8 text-xs font-semibold"
            >
              {isExportingPdf ? (
                <LoaderCircle className="mr-1 size-3.5 animate-spin" />
              ) : (
                <Download className="mr-1 size-3.5" />
              )}
              {isExportingPdf ? 'Đang xuất...' : 'Tải PDF'}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Đóng (Esc)"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-5 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setActiveTab('LETTER')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
              activeTab === 'LETTER'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="size-3.5" />
            Đơn xin xét tuyển (Phụ lục 1)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CRITERIA')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
              activeTab === 'CRITERIA'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ListChecks className="size-3.5" />
            Tiêu chí & Minh chứng đã nộp
            {submittedCriteriaItems.length > 0 && (
              <span className="py-0.2 rounded-full bg-slate-200/80 px-1.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {submittedCriteriaItems.length}
              </span>
            )}
          </button>

          {hasStudyPlan && (
            <button
              type="button"
              onClick={() => setActiveTab('STUDY_PLAN')}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
                activeTab === 'STUDY_PLAN'
                  ? 'border-accent text-accent'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <GraduationCap className="size-3.5" />
              Kế hoạch học tập
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {detailQuery.isLoading ? (
            <DocumentSkeleton label="Đang tải hồ sơ ứng tuyển..." />
          ) : detailQuery.isError || !detail ? (
            <div className="rounded-2xl border border-dashed border-rose-300 bg-white p-12 text-center">
              <AlertCircle className="mx-auto size-10 text-rose-500" />
              <h3 className="mt-3 text-base font-bold text-slate-800">
                Không thể tải thông tin hồ sơ
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau.
              </p>
            </div>
          ) : (
            <>
              {/* TAB 1: ĐƠN XIN XÉT TUYỂN (PHỤ LỤC 1) */}
              {activeTab === 'LETTER' && (
                <div
                  id="candidate-modal-application-letter"
                  className="mx-auto max-w-[850px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8"
                >
                  <KstnApplicationLetterPreview
                    achievements={mappedAchievements}
                    applicationForm={detail.applicationForm || {}}
                    cycle={cycleForPreview}
                    selections={selections}
                    submittedAt={detail.submittedAt}
                    readOnly
                  />
                </div>
              )}

              {/* TAB 2: BIỂU MẪU TIÊU CHÍ & MINH CHỨNG */}
              {activeTab === 'CRITERIA' && (
                <div className="mx-auto max-w-[850px] space-y-4">
                  {submittedCriteriaItems.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
                      <p className="text-sm font-medium text-slate-500">
                        Sinh viên chưa đính kèm tiêu chí riêng nào.
                      </p>
                    </div>
                  ) : (
                    submittedCriteriaItems.map((item: any) => {
                      const crit = item.criterion;
                      const hasInputSchema = Boolean(crit.inputSchema?.length);
                      return (
                        <div
                          key={crit.code}
                          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-accent text-sm font-bold">{crit.name}</span>
                              {crit.isMandatory && (
                                <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                                  Bắt buộc
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-semibold text-slate-500">
                              Điểm tối đa: {crit.maxScore}đ
                            </span>
                          </div>

                          {/* Criterion Questions and Student Answers */}
                          <div className="mt-4">
                            {hasInputSchema ? (
                              <CriterionFormRenderer
                                mode="readonly"
                                fields={crit.inputSchema}
                                values={item.attributes}
                                hideFileQuestions
                              />
                            ) : Object.keys(item.attributes).length > 0 ? (
                              <div className="grid gap-2 text-xs sm:grid-cols-2">
                                {Object.entries(item.attributes).map(([key, value]) => (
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
                              </div>
                            ) : (
                              <p className="text-xs text-slate-400 italic">
                                Tiêu chí này không yêu cầu biểu mẫu nhập liệu riêng.
                              </p>
                            )}
                          </div>

                          {/* Attached Evidence Files */}
                          {item.evidenceFiles.length > 0 && (
                            <div className="mt-4 border-t border-slate-100 pt-3">
                              <h5 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                Tệp minh chứng đính kèm ({item.evidenceFiles.length})
                              </h5>
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {item.evidenceFiles.map((file: any) => {
                                  const fileId = file.fileId || file.id;
                                  const fileName =
                                    file.originalName || file.name || 'Tệp minh chứng đính kèm';
                                  if (!fileId) {
                                    return null;
                                  }
                                  return (
                                    <div
                                      key={fileId}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs transition-colors"
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <FileText className="text-accent size-4 shrink-0" />
                                        <span
                                          className="truncate font-medium text-slate-800"
                                          title={fileName}
                                        >
                                          {fileName}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={isLoadingFileId === fileId}
                                          onClick={() =>
                                            void handlePreviewFile({
                                              fileId,
                                              originalName: fileName,
                                            })
                                          }
                                          className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:opacity-50"
                                          title="Xem trực tiếp tệp"
                                          aria-label={`Xem trực tiếp tệp ${fileName}`}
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
                                            void handleDownloadFile({
                                              fileId,
                                              originalName: fileName,
                                            })
                                          }
                                          className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                          title="Tải về"
                                          aria-label={`Tải tệp ${fileName} về`}
                                        >
                                          <Download className="size-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 3: KẾ HOẠCH HỌC TẬP */}
              {activeTab === 'STUDY_PLAN' && hasStudyPlan && (
                <div
                  id="candidate-modal-study-plan"
                  className="mx-auto max-w-[850px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8"
                >
                  <StudyPlanDocument
                    studyPlan={detail.studyPlan}
                    studentName={detail.studentName}
                    studentCode={detail.studentCode}
                    submittedAt={detail.submittedAt}
                    defaultProgramName={detail.cycleName}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-5 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
          <span className="text-xs text-slate-500">
            {detail ? `Đang xem hồ sơ của ${detail.studentName}` : ''}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold"
          >
            Đóng
          </Button>
        </div>
      </div>

      {/* Lightbox File Preview Modal */}
      {previewFile && <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />}
    </div>
  );
}
