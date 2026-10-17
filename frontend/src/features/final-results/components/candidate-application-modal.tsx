'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Clock,
  Download,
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
import { CandidateCriteriaTab } from '@/features/final-results/components/candidate-criteria-tab';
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
    <div
      id="candidate-application-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-xs transition-opacity duration-200"
    >
      {/* Top Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400">
            <FileText className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white sm:text-base">
              {detail ? `Hồ sơ đăng ký: ${detail.studentName}` : 'Đang tải hồ sơ...'}
            </h2>
            {detail && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                <span>
                  MSSV: <strong className="font-mono text-white">{detail.studentCode}</strong>
                </span>
                {detail.applicationForm?.className && (
                  <span>
                    • Lớp:{' '}
                    <strong className="text-white">{detail.applicationForm.className}</strong>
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

        <div className="flex flex-wrap items-center gap-2">
          {/* Tab Navigation in Header */}
          <div className="flex rounded-lg bg-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('LETTER')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === 'LETTER'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="size-3.5" /> Đơn xét tuyển
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('CRITERIA')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === 'CRITERIA'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListChecks className="size-3.5" /> Tiêu chí & Minh chứng
              {submittedCriteriaItems.length > 0 && (
                <span className="py-0.2 rounded-full bg-slate-700 px-1.5 text-[10px] font-bold text-slate-200">
                  {submittedCriteriaItems.length}
                </span>
              )}
            </button>

            {hasStudyPlan && (
              <button
                type="button"
                onClick={() => setActiveTab('STUDY_PLAN')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                  activeTab === 'STUDY_PLAN'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <GraduationCap className="size-3.5" /> Kế hoạch học tập
              </button>
            )}
          </div>

          {/* In trang button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="h-9 border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            <Printer className="mr-1.5 size-3.5" /> In trang
          </Button>

          {/* Tải PDF button */}
          <Button
            type="button"
            size="sm"
            disabled={isExportingPdf || !detail}
            onClick={handleExportPdf}
            className="h-9 bg-rose-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-rose-500"
          >
            {isExportingPdf ? (
              <>
                <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> Đang tạo PDF...
              </>
            ) : (
              <>
                <Download className="mr-1.5 size-3.5" /> Tải file PDF
              </>
            )}
          </Button>

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Đóng (Esc)"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      {/* Modal Body */}
      <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-8 dark:bg-slate-950">
        {detailQuery.isLoading ? (
          <DocumentSkeleton label="Đang tải hồ sơ ứng tuyển..." />
        ) : detailQuery.isError || !detail ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-rose-300 bg-white p-12 text-center">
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
                className="mx-auto min-h-[1100px] max-w-[850px] rounded-xs bg-white p-8 text-black shadow-xl sm:p-12"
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
              <CandidateCriteriaTab
                isLoadingFileId={isLoadingFileId}
                onDownloadFile={handleDownloadFile}
                onPreviewFile={handlePreviewFile}
                submittedCriteriaItems={submittedCriteriaItems}
              />
            )}

            {/* TAB 3: KẾ HOẠCH HỌC TẬP */}
            {activeTab === 'STUDY_PLAN' && hasStudyPlan && (
              <div
                id="candidate-modal-study-plan"
                className="mx-auto min-h-[1100px] max-w-[850px] rounded-xs bg-white p-8 text-black shadow-xl sm:p-12"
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

      {/* Lightbox File Preview Modal */}
      {previewFile && <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          *,
          *::before,
          *::after {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          ::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden !important;
          }
          #candidate-application-modal,
          #candidate-application-modal * {
            visibility: visible !important;
          }
          #candidate-application-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #fff !important;
            overflow: visible !important;
            display: block !important;
          }
          #candidate-application-modal header,
          #candidate-application-modal button,
          #candidate-application-modal nav {
            display: none !important;
          }
          #candidate-application-modal div {
            overflow: visible !important;
            max-height: none !important;
            height: auto !important;
          }
        }
      `}</style>
    </div>
  );
}
