'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import {
  getAdmissionCycle,
  getReviewerApplicationDetails,
} from '@/features/achievements/api/achievements.api';
import type {
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { apiClient } from '@/features/auth/api/auth.api';
import { notification } from '@/lib/notification';

export interface PreviewFile {
  fileId: string;
  originalName: string;
  url: string;
}

// Chi tiết hồ sơ đang duyệt + preview tài liệu + xuất PDF,
// tách từ applications-view.tsx (không đổi logic).
export function useWorkspaceDetail(selectedAppId: string | null) {
  // Load detail of selected application
  const { data: detail = null, isPending: isPendingDetail } = useQuery({
    queryKey: ['reviewer', 'application-detail', selectedAppId],
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    enabled: Boolean(selectedAppId),
  });

  // Tab switcher for reviewer workspace
  const [reviewerWorkspaceTab, setReviewerWorkspaceTab] = useState<'CRITERIA' | 'DOCUMENTS'>(
    'CRITERIA',
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);

  // Load admission cycle detail for template/criteria config if cycle id exists
  const { data: detailCycle } = useQuery({
    queryKey: ['admission-cycle-detail', detail?.evaluationCycleId],
    queryFn: () => getAdmissionCycle(detail!.evaluationCycleId),
    enabled: Boolean(detail?.evaluationCycleId),
  });

  const cycleForReviewerPreview: ActiveCycle = useMemo(() => {
    if (detailCycle) {
      return {
        ...detailCycle,
        id: detail?.evaluationCycleId || detailCycle.id,
        name: detail?.cycleName || detailCycle.name,
        programName: detail?.programName || detailCycle.programName || '',
        academicYear: detail?.studyPlan?.academicYear || detailCycle.academicYear || '',
        criteria: (detail?.criteria as ActiveCycleCriterion[]) || detailCycle.criteria || [],
      };
    }
    return {
      id: detail?.evaluationCycleId || '',
      name: detail?.cycleName || '',
      type: 'ADMISSION',
      programId: detail?.programId || '',
      programName: detail?.programName || '',
      programCode: '',
      facultyName: '',
      academicYear: detail?.studyPlan?.academicYear || '',
      roundNumber: 1,
      allowPaperSubmission: false,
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
  }, [detail, detailCycle]);

  const mappedAchievementsForReviewer: StudentAchievement[] = useMemo(() => {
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

  const selectionsForReviewer: Record<string, string[]> = useMemo(() => {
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

  const handleExportReviewerPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl =
        document.getElementById('kstn-application-letter') ||
        document.getElementById('kstn-export-reviewer-letter');
      const planEl =
        document.getElementById('kstn-study-plan-document') ||
        document.getElementById('kstn-export-reviewer-plan');
      const res = await exportApplicationAndStudyPlanPdf(
        [letterEl, planEl],
        `Ho_so_KSTN_${detail?.studentCode || 'SV'}.pdf`,
      );
      res.download();
      notification.success('Đã xuất và tải xuống tệp PDF hồ sơ xét tuyển!');
    } catch (err: any) {
      notification.error(err.message || 'Không thể xuất tệp PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePreviewSavedPdf = async (fileId: string, originalName: string) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId,
        originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp PDF đã lưu. Vui lòng thử lại.');
    }
  };

  return {
    cycleForReviewerPreview,
    detail,
    detailCycle,
    handleExportReviewerPdf,
    handlePreviewSavedPdf,
    isExportingPdf,
    isPendingDetail,
    mappedAchievementsForReviewer,
    previewFile,
    reviewerWorkspaceTab,
    selectionsForReviewer,
    setIsExportingPdf,
    setPreviewFile,
    setReviewerWorkspaceTab,
  };
}

export type WorkspaceDetail = ReturnType<typeof useWorkspaceDetail>;
