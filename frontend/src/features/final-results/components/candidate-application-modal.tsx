'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, FileText, GraduationCap, ListChecks } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import {
  FullscreenA4Stage,
  FullscreenDocumentModal,
  type FullscreenDocumentTab,
} from '@/components/ui/fullscreen-document-modal';
import { DocumentSkeleton } from '@/components/ui/skeleton';
import { getReviewerApplicationDetails } from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { apiClient } from '@/features/auth/api/auth.api';
import { CandidateCriteriaTab } from '@/features/final-results/components/candidate-criteria-tab';
import { useCandidateApplicationModalData } from '@/features/final-results/hooks/use-candidate-application-modal-data';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { useKeepPaperWhite } from '@/hooks/use-keep-paper-white';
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
  const [keepPaperWhite, setKeepPaperWhite] = useKeepPaperWhite();
  const viewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    viewportRef.current?.scrollTo({ top: 0 });
  }, [activeTab, candidateId]);

  const detailQuery = useQuery({
    enabled: isOpen && Boolean(candidateId),
    queryKey: ['reviewer', 'application-detail', candidateId],
    queryFn: () => getReviewerApplicationDetails(candidateId!),
  });

  const detail = detailQuery.data;

  const { mappedAchievements, selections, cycleForPreview, submittedCriteriaItems } =
    useCandidateApplicationModalData(detail);

  const hasStudyPlan = Boolean(
    detail?.studyPlan &&
    (detail.studyPlan.studyGoals ||
      (Array.isArray(detail.studyPlan.items) && detail.studyPlan.items.length > 0)),
  );

  const isA4View = Boolean(
    detail && !detailQuery.isLoading && !detailQuery.isError && activeTab !== 'CRITERIA',
  );

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: isOpen && isA4View,
    resetKey: `${candidateId ?? ''}-${activeTab}-${isOpen}`,
    viewportRef,
  });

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

  const tabs = useMemo<FullscreenDocumentTab[]>(() => {
    const items: FullscreenDocumentTab[] = [
      { id: 'LETTER', label: 'Đơn xét tuyển', icon: <FileText className="size-3.5 shrink-0" /> },
      {
        id: 'CRITERIA',
        label: 'Tiêu chí & Minh chứng',
        icon: <ListChecks className="size-3.5 shrink-0" />,
        count: submittedCriteriaItems.length,
      },
    ];
    if (hasStudyPlan) {
      items.push({
        id: 'STUDY_PLAN',
        label: 'Kế hoạch học tập',
        icon: <GraduationCap className="size-3.5 shrink-0" />,
      });
    }
    return items;
  }, [hasStudyPlan, submittedCriteriaItems.length]);

  const subtitle = detail
    ? [
        `MSSV: ${detail.studentCode}`,
        detail.applicationForm?.className ? `Lớp: ${detail.applicationForm.className}` : null,
        detail.submittedAt ? `Nộp lúc: ${formatDateTime(detail.submittedAt)}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  const letterDocument = detail ? (
    <div id="candidate-modal-application-letter">
      <KstnApplicationLetterPreview
        achievements={mappedAchievements}
        applicationForm={detail.applicationForm || {}}
        cycle={cycleForPreview}
        selections={selections}
        submittedAt={detail.submittedAt}
        readOnly
      />
    </div>
  ) : null;

  const studyPlanDocument =
    detail && hasStudyPlan ? (
      <div id="candidate-modal-study-plan">
        <StudyPlanDocument
          studyPlan={detail.studyPlan}
          studentName={detail.studentName}
          studentCode={detail.studentCode}
          submittedAt={detail.submittedAt}
          defaultProgramName={detail.cycleName}
        />
      </div>
    ) : null;

  return (
    <FullscreenDocumentModal
      activeTab={activeTab}
      exportDisabled={!detail}
      extraOverlays={
        previewFile ? (
          <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
        ) : null
      }
      isExportingPdf={isExportingPdf}
      isOpen={isOpen}
      keepPaperWhite={keepPaperWhite}
      modalId="candidate-application-modal"
      onClose={onClose}
      onExportPdf={handleExportPdf}
      onKeepPaperWhiteChange={isA4View ? setKeepPaperWhite : undefined}
      onPrint={handlePrint}
      onTabChange={(tabId) => setActiveTab(tabId as 'LETTER' | 'CRITERIA' | 'STUDY_PLAN')}
      subtitle={subtitle}
      suppressEscapeClose={Boolean(previewFile)}
      tabs={tabs}
      title={detail ? `Hồ sơ đăng ký: ${detail.studentName}` : 'Đang tải hồ sơ...'}
      viewportRef={viewportRef}
      zoom={isA4View ? zoom : undefined}
    >
      {detailQuery.isLoading ? (
        <div className="mx-auto max-w-[850px]">
          <DocumentSkeleton label="Đang tải hồ sơ ứng tuyển..." />
        </div>
      ) : detailQuery.isError || !detail ? (
        <div className="border-line bg-drive-surface mx-auto max-w-lg rounded-2xl border border-dashed p-12 text-center">
          <AlertCircle className="text-danger mx-auto size-10" />
          <h3 className="text-fg mt-3 text-base font-bold">Không thể tải thông tin hồ sơ</h3>
          <p className="text-fg-muted mt-1 text-xs">
            Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau.
          </p>
        </div>
      ) : (
        <>
          {isA4View ? (
            <FullscreenA4Stage zoom={zoom} keepPaperWhite={keepPaperWhite}>
              {activeTab === 'LETTER' ? letterDocument : null}
              {activeTab === 'STUDY_PLAN' ? studyPlanDocument : null}
            </FullscreenA4Stage>
          ) : null}

          {activeTab === 'CRITERIA' ? (
            <CandidateCriteriaTab
              isLoadingFileId={isLoadingFileId}
              onDownloadFile={handleDownloadFile}
              onPreviewFile={handlePreviewFile}
              submittedCriteriaItems={submittedCriteriaItems}
            />
          ) : null}

          {/* Keep inactive printable docs mounted offscreen so PDF export works from every tab */}
          {(activeTab !== 'LETTER' || hasStudyPlan) && (
            <div aria-hidden="true" className="hidden print:hidden">
              {activeTab !== 'LETTER' ? letterDocument : null}
              {hasStudyPlan && activeTab !== 'STUDY_PLAN' ? studyPlanDocument : null}
            </div>
          )}
        </>
      )}
    </FullscreenDocumentModal>
  );
}
