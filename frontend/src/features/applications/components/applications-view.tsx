'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  Lock,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  type ApplicationReviewDecision,
  getAchievementTypes,
  getAdmissionCycle,
  getAdmissionCycles,
  getMyApplications,
  getReviewerApplicationDetails,
  getReviewerApplications,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
import { myAchievementsQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import type { AchievementType } from '@/features/achievements/types/achievement.types';
import {
  admissionCycleErrorMessage,
  listAdmissionCycles,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { APPLICATION_STATUS_LABELS } from '@/features/applications/components/application-status-badge';
import { apiClient } from '@/features/auth/api/auth.api';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getPrograms } from '@/features/programs/api/programs.api';
import { notification } from '@/lib/notification';

const statusDisplayNames: Record<string, string> = APPLICATION_STATUS_LABELS;

const statusClassNames: Record<string, string> = {
  SUBMITTED: 'bg-amber-50 text-amber-800 border border-amber-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-800 border border-blue-200',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  RESUBMITTED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  SCORED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  PUBLISHED: 'bg-[#edf3ff] text-[#002b6b] border border-[#c6d7fe]',
  CANCELLED: 'bg-slate-100 text-slate-500 border border-slate-200',
};

const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  SCORE_AVG_4: 'Điểm trung bình hệ 4 (GPA)',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  CREDITS: 'Số tín chỉ',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  ORGANIZER: 'Đơn vị tổ chức',
  PROJECT_NAME: 'Tên dự án',
  ROLE: 'Vai trò tham gia',
};

function getFieldLabel(key: string, typeDefinitions?: AchievementType[]): string {
  const upper = key.trim().toUpperCase();
  if (typeDefinitions) {
    for (const t of typeDefinitions) {
      const field = t.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
      if (field?.label) {
        return field.label;
      }
      if (t.schemas) {
        for (const s of t.schemas) {
          const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
          if (sf?.label) {
            return sf.label;
          }
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatLevel(lvl?: string): string {
  if (!lvl) {
    return '—';
  }
  return lvl
    .replace(/B1\s*\(\s*Bậc\s*0\s*\)/gi, 'B1 (Bậc 3)')
    .replace(/B2\s*\(\s*Bậc\s*0\s*\)/gi, 'B2 (Bậc 4)')
    .replace(/C1\s*\(\s*Bậc\s*0\s*\)/gi, 'C1 (Bậc 5)')
    .replace(/C2\s*\(\s*Bậc\s*0\s*\)/gi, 'C2 (Bậc 6)')
    .replace(/A2\s*\(\s*Bậc\s*0\s*\)/gi, 'A2 (Bậc 2)')
    .replace(/A1\s*\(\s*Bậc\s*0\s*\)/gi, 'A1 (Bậc 1)');
}

function ApplicationsContent() {
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const canApprove =
    user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user?.roleCodes.includes('MAJOR_HEAD') ||
    user?.roleCodes.includes('KSTN_PROGRAM_COORDINATOR');

  const [programFilter, setProgramFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Queries for Programs and Cycles
  const { data: programs = [] } = useQuery({
    queryKey: ['programs-list'],
    queryFn: getPrograms,
  });

  const { data: allCycles = [] } = useQuery({
    queryKey: ['admission-cycles-all'],
    queryFn: () => listAdmissionCycles(),
  });

  const { data: achievementTypes = [] } = useQuery({
    queryKey: ['achievement-types'],
    queryFn: getAchievementTypes,
  });

  // Dynamic cycles based on selected program
  const filteredCycles = useMemo(() => {
    if (programFilter === 'ALL') {
      return allCycles;
    }
    return allCycles.filter((c) => c.programId === programFilter);
  }, [allCycles, programFilter]);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Collapsed state for criteria cards: { [criterionCode]: boolean }
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  const toggleCardCollapse = (code: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  // Load all applications
  const { data: apps = [], isPending } = useQuery({
    queryKey: ['reviewer', 'applications', programFilter, cycleFilter, statusFilter],
    queryFn: () =>
      getReviewerApplications(
        cycleFilter === 'ALL' ? undefined : cycleFilter,
        statusFilter === 'ALL' ? undefined : statusFilter,
        programFilter === 'ALL' ? undefined : programFilter,
      ),
  });

  const filteredApps = useMemo(() => {
    let result = apps;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (a: any) =>
          a.studentName?.toLowerCase().includes(q) ||
          a.studentCode?.toLowerCase().includes(q) ||
          a.programName?.toLowerCase().includes(q) ||
          a.cycleName?.toLowerCase().includes(q) ||
          a.facultyName?.toLowerCase().includes(q),
      );
    }
    return result;
  }, [apps, searchQuery]);

  // Load detail of selected application
  const { data: detail = null, isPending: isPendingDetail } = useQuery({
    queryKey: ['reviewer', 'application-detail', selectedAppId],
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    enabled: Boolean(selectedAppId),
  });

  // Check if this application is already evaluated / completed
  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const [isAdjusting, setIsAdjusting] = useState(false);
  const isCycleLocked =
    detail?.cycleStatus === 'RESULT_READY' ||
    detail?.cycleStatus === 'PUBLISHED' ||
    (detail?.cycleStatus ? detail.cycleStatus !== 'UNDER_REVIEW' : false);
  const isReadOnly = isCycleLocked || (isEvaluated && !isAdjusting) || !canApprove;

  useEffect(() => {
    setIsAdjusting(false);
  }, [selectedAppId]);

  // Local state for Evaluation Form
  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState('SUBMITTED');

  // Scoring states per criterion: { [criterionCode]: boolean } for auto-scoring toggle
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  // Manual score input values per criterion: { [criterionCode]: number }
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  // Dynamic evaluation analysis based on mandatory criteria and achievements
  const evaluationAnalysis = useMemo(() => {
    if (!detail?.criteria) {
      return {
        mandatoryCriteria: [],
        hasMandatory: false,
        rejectedMandatory: [],
        supplementMandatory: [],
        pendingMandatory: [],
        approvedMandatory: [],
        canBeApproved: false,
        derivedStatus: 'PENDING',
        statusReason: '',
      };
    }

    const mandatoryCriteria = detail.criteria.filter((c: any) => c.isMandatory);
    const hasMandatory = mandatoryCriteria.length > 0;

    const rejectedMandatory: any[] = [];
    const supplementMandatory: any[] = [];
    const pendingMandatory: any[] = [];
    const approvedMandatory: any[] = [];

    mandatoryCriteria.forEach((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        pendingMandatory.push({ criterion: crit, reason: 'Chưa nộp minh chứng' });
        return;
      }
      const status =
        localReviewStatuses[matchedAch.sourceAchievementId] ?? matchedAch.reviewStatus ?? 'PENDING';
      if (status === 'REJECTED') {
        rejectedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'NEEDS_SUPPLEMENT') {
        supplementMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'APPROVED') {
        approvedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else {
        pendingMandatory.push({
          criterion: crit,
          achievement: matchedAch,
          reason: 'Chưa thẩm định',
        });
      }
    });

    let derivedStatus: string;
    let statusReason: string;
    let canBeApproved: boolean;

    if (hasMandatory) {
      if (rejectedMandatory.length > 0) {
        derivedStatus = 'REJECTED';
        statusReason = `Tiêu chí bắt buộc "${rejectedMandatory.map((m) => m.criterion.name).join(', ')}" không đạt. Hồ sơ mặc định Không đạt.`;
        canBeApproved = false;
      } else if (supplementMandatory.length > 0) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = `Tiêu chí bắt buộc "${supplementMandatory.map((m) => m.criterion.name).join(', ')}" cần bổ sung minh chứng. Hồ sơ bắt buộc phải bổ sung.`;
        canBeApproved = false;
      } else if (pendingMandatory.length > 0) {
        derivedStatus = 'UNDER_REVIEW';
        statusReason = `Còn ${pendingMandatory.length} tiêu chí bắt buộc chưa được thẩm định đạt (${pendingMandatory.map((m) => m.criterion.name).join(', ')}). Chưa thể phê duyệt hồ sơ.`;
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason =
          'Tất cả các tiêu chí bắt buộc đã được thẩm định đạt. Đủ điều kiện duyệt đạt hồ sơ.';
        canBeApproved = true;
      }
    } else {
      const allAchievements = detail.achievements || [];
      const hasAnyRejected = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'REJECTED';
      });
      const hasAnySupplement = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'NEEDS_SUPPLEMENT';
      });
      const hasAnyPending = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus ?? 'PENDING';
        return st === 'PENDING';
      });

      if (hasAnyRejected) {
        derivedStatus = 'REJECTED';
        statusReason = 'Có minh chứng bị đánh giá không đạt.';
        canBeApproved = true;
      } else if (hasAnySupplement) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = 'Có minh chứng yêu cầu bổ sung.';
        canBeApproved = false;
      } else if (hasAnyPending) {
        derivedStatus = 'UNDER_REVIEW';
        statusReason = 'Còn minh chứng chưa hoàn tất thẩm định.';
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason = 'Tất cả minh chứng đã hoàn tất thẩm định đạt.';
        canBeApproved = true;
      }
    }

    return {
      mandatoryCriteria,
      hasMandatory,
      rejectedMandatory,
      supplementMandatory,
      pendingMandatory,
      approvedMandatory,
      canBeApproved,
      derivedStatus,
      statusReason,
    };
  }, [detail, localReviewStatuses]);

  // Dynamically sync appStatus when evaluation changes during review/adjustment
  useEffect(() => {
    if (!isReadOnly && evaluationAnalysis.derivedStatus) {
      setAppStatus(evaluationAnalysis.derivedStatus);
    }
  }, [evaluationAnalysis.derivedStatus, isReadOnly]);

  // Mutations
  const reviewAchievementMutation = useMutation({
    mutationFn: ({
      appId,
      achId,
      status,
      comment,
    }: {
      appId: string;
      achId: string;
      status: string;
      comment?: string;
    }) => reviewApplicationAchievement(appId, achId, status, comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      notification.success('Đã cập nhật trạng thái thẩm định minh chứng.');
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      status: string;
      score?: number;
      scoreBreakdown?: any[];
    }) =>
      updateReviewerApplicationStatus(
        appId,
        status as ApplicationReviewDecision,
        undefined,
        score,
        scoreBreakdown,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success('Đã lưu kết quả đánh giá và chấm điểm thành công!');
      // Auto exit after scoring as requested
      setSelectedAppId(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  // Sync state when detail loads
  useEffect(() => {
    if (detail) {
      setAppStatus(detail.status || 'SUBMITTED');

      const comments: Record<string, string> = {};
      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalComments(comments);
      setLocalReviewStatuses(statuses);

      // Initialize auto scoring states and manual scores from existing breakdown
      const autoMap: Record<string, boolean> = {};
      const scoreMap: Record<string, number> = {};

      detail.criteria?.forEach((crit: any) => {
        const existing = detail.scoreBreakdown?.find((b: any) => b.criterionCode === crit.code);
        if (existing) {
          autoMap[crit.code] = existing.isAutoScored !== false;
          scoreMap[crit.code] = Number(existing.score);
        } else {
          autoMap[crit.code] = true;
          scoreMap[crit.code] = 0;
        }
      });

      // Auto-collapse criteria that have no matched achievement by default to save space
      const initialCollapsed: Record<string, boolean> = {};
      detail.criteria?.forEach((crit: any) => {
        const hasAch = detail.achievements?.some((a: any) => a.criterionCode === crit.code);
        if (!hasAch) {
          initialCollapsed[crit.code] = true;
        }
      });
      setCollapsedCards(initialCollapsed);

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Calculate dynamic scores per criterion using exact criteria evaluation rules
  const scoringDetails = useMemo(() => {
    if (!detail?.criteria) {
      return { items: [], totalScore: 0 };
    }

    let totalScoreSum = 0;

    const items = detail.criteria.map((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      const isAuto = autoScoring[crit.code] !== false; // Default true

      let computedAutoScore = 0;
      let scoreDetails: Array<{
        metricCode: string;
        label?: string;
        recognizedValue: any;
        awardedPoints: number;
      }> = [];
      if (matchedAch) {
        const snap = matchedAch.snapshot || {};
        const currentReviewStatus =
          localReviewStatuses[matchedAch.sourceAchievementId] ??
          matchedAch.reviewStatus ??
          'PENDING';
        const isApproved = currentReviewStatus === 'APPROVED';
        const isRejected = currentReviewStatus === 'REJECTED';

        if (isRejected) {
          computedAutoScore = 0;
        }
        // 1. GPA Criterion (uses gpaConfig: minimumGpa, maximumGpa, baseScore, gpaIncrement, pointsPerIncrement)
        else if (crit.gpaConfig || crit.code === 'GPA' || crit.criterionTypeCode === 'GPA') {
          const rawGpa =
            snap.GPA ??
            snap.SCORE_AVG_4 ??
            snap.numericValue ??
            snap.attributes?.GPA ??
            snap.attributes?.SCORE_AVG_4;
          const gpaVal = Number(rawGpa);

          if (!isNaN(gpaVal) && gpaVal > 0) {
            const cfg = crit.gpaConfig;
            if (cfg) {
              const minGpa = Number(cfg.minimumGpa ?? 3.2);
              const maxGpa = Number(cfg.maximumGpa ?? 4.0);
              const base = Number(cfg.baseScore ?? 50);
              const inc = Number(cfg.gpaIncrement ?? 0.01);
              const pts = Number(cfg.pointsPerIncrement ?? 1);

              if (gpaVal < minGpa) {
                computedAutoScore = 0;
              } else {
                const effectiveGpa = Math.min(gpaVal, maxGpa);
                const stepCount = Math.floor((effectiveGpa - minGpa + 0.00001) / inc);
                computedAutoScore = Math.min(
                  crit.maxScore,
                  Number((base + stepCount * pts).toFixed(2)),
                );
              }
            } else {
              computedAutoScore = Math.min(
                crit.maxScore,
                Number(((gpaVal / 4.0) * crit.maxScore).toFixed(2)),
              );
            }
          } else {
            computedAutoScore = isApproved ? crit.maxScore : 0;
          }
        }
        // 2. Credit Regulation Criterion (uses creditConfig: minimumPassedCredits, baseBonusScore, bonusCreditThreshold, additionalBonusScore)
        else if (
          crit.creditConfig ||
          crit.code === 'CREDIT_REGULATION' ||
          crit.criterionTypeCode === 'CREDIT_REGULATION'
        ) {
          const rawCredits =
            snap.ACCUMULATED_CREDITS ??
            snap.attributes?.ACCUMULATED_CREDITS ??
            snap.attributes?.credits ??
            snap.numericValue;
          const creditsVal = Number(rawCredits);
          const cfg = crit.creditConfig;

          if (cfg) {
            const minPassed = Number(cfg.minimumPassedCredits ?? 38);
            const baseBonus = Number(cfg.baseBonusScore ?? 10);
            const threshold = cfg.bonusCreditThreshold ? Number(cfg.bonusCreditThreshold) : null;
            const addBonus = cfg.additionalBonusScore ? Number(cfg.additionalBonusScore) : 0;

            if (!isNaN(creditsVal) && creditsVal >= minPassed) {
              let score = baseBonus;
              if (threshold && creditsVal >= threshold) {
                score += addBonus;
              }
              computedAutoScore = Math.min(crit.maxScore, score);
            } else if (isApproved || snap.ACCUMULATED_CREDITS || snap.SCORE_AVG_4) {
              computedAutoScore = crit.maxScore;
            } else {
              computedAutoScore = 0;
            }
          } else {
            computedAutoScore = crit.maxScore;
          }
        }
        // 3. Foreign Language Certificate
        else if (
          crit.code === 'FOREIGN_LANGUAGE_CERTIFICATE' ||
          crit.code === 'LANGUAGE_CERTIFICATE' ||
          crit.criterionTypeCode === 'LANGUAGE_CERTIFICATE'
        ) {
          const rawLvl = String(snap.level || snap.grade || '').toUpperCase();
          const rawNum = Number(snap.numericValue);
          const rawTitle = String(snap.title || '').toUpperCase();

          // Check for B2, C1, C2, Bậc 4, Bậc 5, Bậc 6 (Trình độ cao -> Thưởng tối đa 12đ)
          const isHighLevel =
            rawLvl.includes('B2') ||
            rawLvl.includes('C1') ||
            rawLvl.includes('C2') ||
            rawLvl.includes('BẬC 4') ||
            rawLvl.includes('BẬC 5') ||
            rawLvl.includes('BẬC 6') ||
            (!isNaN(rawNum) && rawNum >= 5.5 && (rawTitle.includes('IELTS') || rawNum <= 9.0));

          // Check for B1, Bậc 3, IELTS 4.0 - 5.0 (Chuẩn đầu vào B1 -> 10đ)
          const isStandardB1 =
            rawLvl.includes('B1') ||
            rawLvl.includes('BẬC 3') ||
            rawLvl.includes('BẬC 0') ||
            (!isNaN(rawNum) && rawNum >= 4.0 && rawNum <= 5.0 && rawTitle.includes('IELTS')) ||
            (!isNaN(rawNum) &&
              rawNum >= 450 &&
              (rawTitle.includes('TOEIC') || rawTitle.includes('VSTEP')));

          if (isHighLevel) {
            computedAutoScore = crit.maxScore; // 12.00đ
          } else if (isStandardB1 || isApproved || snap.title) {
            // Base score for B1 (Bậc 3)
            const baseRule = crit.rules?.find(
              (r: any) =>
                r.metricCode === 'LANGUAGE_CERTIFICATE_LEVEL' ||
                r.metricCode === 'LANGUAGE_CERTIFICATE_SCORE',
            );
            computedAutoScore = baseRule ? Number(baseRule.convertedScore) : 10;
          } else {
            computedAutoScore = 0;
          }
        }
        // 4. Professional Training Criterion
        else if (crit.professionalTrainingConfig || crit.code === 'PROFESSIONAL_TRAINING') {
          computedAutoScore = crit.professionalTrainingConfig?.baseBonusScore ?? crit.maxScore;
        }
        // Custom Criterion with inputSchema
        else if (!crit.criterionTypeCode && crit.inputSchema && crit.inputSchema.length > 0) {
          const matchedAchs = detail.achievements?.filter((a: any) => a.criterionCode === crit.code) ?? [];
          let bestScore = -1;
          let bestDetails: Array<{ metricCode: string; label?: string; recognizedValue: any; awardedPoints: number }> = [];

          for (const ach of matchedAchs) {
            const achStatus = (ach && localReviewStatuses[ach.sourceAchievementId]) || ach.reviewStatus || 'PENDING';
            if (achStatus !== 'APPROVED') continue;

            const attrs = (ach.snapshot?.attributes as Record<string, unknown>) ?? {};
            let achScore = 0;
            const achDetails: Array<{ metricCode: string; label?: string; recognizedValue: any; awardedPoints: number }> = [];

            if (crit.rules && crit.rules.length > 0) {
              for (const field of crit.inputSchema) {
                const metricCode = (field.mapsTo || field.key).toUpperCase();
                const fieldVal = attrs[field.key] ?? attrs[metricCode] ?? attrs[field.key.toLowerCase()];
                if (fieldVal === undefined || fieldVal === null || fieldVal === '') continue;

                const fieldRules = crit.rules.filter((r: any) => (r.metricCode || '').toUpperCase() === metricCode);
                for (const r of fieldRules) {
                  const ruleScore = Number(r.convertedScore);
                  if (field.type === 'number') {
                    const numVal = Number(fieldVal);
                    if (!isNaN(numVal) && r.minValue !== null && r.maxValue !== null) {
                      const passesMin = r.minInclusive !== false ? numVal >= r.minValue : numVal > r.minValue;
                      const passesMax = r.maxInclusive !== false ? numVal <= r.maxValue : numVal < r.maxValue;
                      if (passesMin && passesMax) {
                        achScore += ruleScore;
                        achDetails.push({
                          metricCode,
                          label: field.label,
                          recognizedValue: numVal,
                          awardedPoints: ruleScore,
                        });
                        break;
                      }
                    }
                  } else if (field.type === 'select' || typeof fieldVal === 'string') {
                    if (r.categoryValue && String(fieldVal).trim().toLowerCase() === String(r.categoryValue).trim().toLowerCase()) {
                      achScore += ruleScore;
                      achDetails.push({
                        metricCode,
                        label: field.label,
                        recognizedValue: fieldVal,
                        awardedPoints: ruleScore,
                      });
                      break;
                    }
                  }
                }
              }
            }

            if (achDetails.length === 0 && crit.fallbackScore !== undefined && crit.fallbackScore !== null) {
              achScore = Number(crit.fallbackScore);
            } else {
              achScore = Math.min(crit.maxScore, achScore);
            }

            if (achScore > bestScore) {
              bestScore = achScore;
              bestDetails = achDetails;
            }
          }

          if (bestScore >= 0) {
            computedAutoScore = bestScore;
            scoreDetails = bestDetails;
          } else {
            computedAutoScore = 0;
            scoreDetails = [];
          }
        }
        // 5. Other general criteria with dynamic rules
        else if (crit.rules && crit.rules.length > 0) {
          const rawNum = Number(snap.numericValue);
          const rawText = String(snap.textValue || snap.level || snap.title || '').toUpperCase();
          let matchedScore: number | null = null;
          for (const r of crit.rules) {
            const ruleScore = Number(r.convertedScore);
            if (r.categoryValue && rawText.includes(r.categoryValue.toUpperCase())) {
              matchedScore = Math.max(matchedScore ?? 0, ruleScore);
            }
            if (!isNaN(rawNum) && r.minValue !== null && r.maxValue !== null) {
              const passesMin =
                r.minInclusive !== false ? rawNum >= r.minValue : rawNum > r.minValue;
              const passesMax =
                r.maxInclusive !== false ? rawNum <= r.maxValue : rawNum < r.maxValue;
              if (passesMin && passesMax) {
                matchedScore = Math.max(matchedScore ?? 0, ruleScore);
              }
            }
          }
          computedAutoScore =
            matchedScore !== null ? Math.min(crit.maxScore, matchedScore) : crit.maxScore;
        }
        // 6. Fallback general criteria
        else {
          const numVal = Number(snap.numericValue);
          if (!isNaN(numVal) && numVal > 0 && numVal <= crit.maxScore) {
            computedAutoScore = numVal;
          } else {
            computedAutoScore = crit.maxScore;
          }
        }
      }

      const activeScore = isAuto
        ? Math.round(computedAutoScore * 100) / 100
        : Math.round((manualScores[crit.code] ?? 0) * 100) / 100;

      totalScoreSum += activeScore;

      return {
        criterion: crit,
        matchedAch,
        autoScore: Math.round(computedAutoScore * 100) / 100,
        activeScore,
        isAuto,
        details: scoreDetails,
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores, localReviewStatuses]);

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) {
      return;
    }

    if (appStatus === 'APPROVED' && !evaluationAnalysis.canBeApproved) {
      notification.error(
        evaluationAnalysis.statusReason ||
          'Không thể duyệt đạt hồ sơ do chưa thẩm định đạt tất cả các tiêu chí bắt buộc.',
      );
      return;
    }

    if (appStatus === 'APPROVED' && evaluationAnalysis.rejectedMandatory.length > 0) {
      notification.error('Không thể duyệt đạt hồ sơ: Có tiêu chí bắt buộc không đạt.');
      return;
    }

    const scoreBreakdown = scoringDetails.items.map((item: any) => ({
      criterionCode: item.criterion.code,
      criterionName: item.criterion.name,
      score: item.activeScore,
      maxScore: item.criterion.maxScore,
      isAutoScored: item.isAuto,
      details: item.details,
    }));

    updateAppStatusMutation.mutate({
      appId: detail.id,
      status: appStatus,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1
                id="applications-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] text-[#002b6b] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10"
              >
                Danh sách hồ sơ ứng tuyển
              </h1>
              <p className="mt-1 text-xs text-[#434651] sm:text-sm">
                Theo dõi, thẩm định minh chứng và chấm điểm hồ sơ sinh viên đăng ký chương trình Kỹ
                sư Tài năng.
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <section
            aria-label="Bộ lọc hồ sơ"
            className="grid items-end gap-3.5 rounded-2xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 lg:grid-cols-4"
          >
            {/* Filter: Program & Faculty */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                CHƯƠNG TRÌNH KSTN & KHOA
              </span>
              <select
                value={programFilter}
                onChange={(e) => {
                  setProgramFilter(e.target.value);
                  setCycleFilter('ALL');
                }}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 transition outline-none focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả chương trình KSTN</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.facultyName ? `— (${p.facultyName})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Admission Cycle */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                ĐỢT XÉT TUYỂN
              </span>
              <select
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 transition outline-none focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả đợt xét tuyển</option>
                {filteredCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.academicYear ? `(${c.academicYear})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Application Status */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                TRẠNG THÁI HỒ SƠ
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 transition outline-none focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PENDING">Đang chờ duyệt</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="REJECTED">Không đạt</option>
              </select>
            </label>

            {/* Filter: Search Input */}
            <div className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                TÌM KIẾM SINH VIÊN
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm MSSV, Họ tên..."
                  className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] pr-3 pl-9 text-xs transition outline-none focus:border-[#002b6b] focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Data Table */}
          <section
            aria-label="Bảng hồ sơ"
            className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
          >
            {isPending ? (
              <TableSkeleton label="Đang tải danh sách hồ sơ" rows={5} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="border-b border-slate-200 bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center">STT</th>
                      <th className="w-44 px-4 py-3.5">Sinh viên</th>
                      <th className="min-w-[200px] px-4 py-3.5">Chương trình KSTN & Khoa</th>
                      <th className="w-48 px-4 py-3.5">Đợt xét tuyển</th>
                      <th className="w-28 px-4 py-3.5 text-center">Điểm tổng kết</th>
                      <th className="w-36 px-4 py-3.5 text-center">Trạng thái</th>
                      <th className="w-40 px-4 py-3.5 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                    {filteredApps.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                          Không có hồ sơ nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredApps.map((app: any, idx: number) => {
                        const appEvaluated = app.status === 'APPROVED' || app.status === 'REJECTED';
                        const isScored =
                          (app.status === 'APPROVED' ||
                            app.status === 'SCORED' ||
                            app.status === 'PUBLISHED') &&
                          app.totalScore !== undefined &&
                          app.totalScore !== null;

                        return (
                          <tr key={app.id} className="transition-colors hover:bg-slate-50">
                            <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3.5">
                              <div className="text-sm font-semibold text-[#002b6b]">
                                {app.studentName}
                              </div>
                              <span className="font-mono text-[11px] font-bold text-slate-500">
                                MSSV: {app.studentCode || 'N/A'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">
                                {app.programName || 'Chương trình KSTN'}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {app.facultyName || 'Khoa đào tạo'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-slate-800">
                                {app.cycleName || 'Đợt xét tuyển'}
                              </div>
                              {app.academicYear && (
                                <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                  Năm học: {app.academicYear}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              {isScored ? (
                                <span className="inline-block rounded-lg border border-[#c6d7fe] bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b]">
                                  {Number(app.totalScore).toFixed(2)}
                                </span>
                              ) : (
                                <span className="font-mono text-slate-400">--</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  statusClassNames[app.status] || 'bg-slate-100'
                                }`}
                              >
                                {statusDisplayNames[app.status] || app.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedAppId(app.id)}
                                className={`h-8 px-3 text-xs font-semibold shadow-2xs ${
                                  appEvaluated
                                    ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                    : 'border-[#002b6b]/30 text-[#002b6b] hover:bg-[#002b6b] hover:text-white'
                                }`}
                              >
                                {appEvaluated ? (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                                  </>
                                ) : (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Duyệt hồ sơ
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      </div>

      {/* FULL-SCREEN EVALUATION & SCORING WORKSPACE */}
      {selectedAppId && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex flex-col bg-[#f8fafc] text-slate-900 duration-150 select-none">
          {/* Top Header */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-xs">
            <div className="flex min-w-0 items-center gap-4">
              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <ArrowLeft className="size-4" /> Quay lại
              </button>
              <div className="h-6 w-px bg-slate-200" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                      isAdjusting
                        ? 'bg-amber-100 text-amber-800'
                        : isEvaluated
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-[#edf3ff] text-[#002b6b]'
                    }`}
                  >
                    {isAdjusting
                      ? 'ĐANG ĐIỀU CHỈNH ĐÁNH GIÁ'
                      : isEvaluated
                        ? 'HỒ SƠ ĐÃ DUYỆT (CHỈ XEM)'
                        : 'DUYỆT HỒ SƠ'}
                  </span>
                  <span className="truncate text-xs font-bold text-slate-800">
                    {detail?.studentName} · MSSV: {detail?.studentCode}
                  </span>
                </div>
              </div>
            </div>

            {/* Header Right Action Area */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5">
                <span className="text-xs font-medium text-slate-600">Điểm tổng kết:</span>
                <span className="font-mono text-sm font-bold text-[#002b6b]">
                  {scoringDetails.totalScore.toFixed(2)}
                </span>
              </div>

              {!isReadOnly ? (
                <div className="flex items-center gap-2">
                  {isAdjusting && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAdjusting(false)}
                      className="h-10 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Hủy điều chỉnh
                    </Button>
                  )}
                  <Button
                    onClick={handleSaveEvaluation}
                    disabled={updateAppStatusMutation.isPending}
                    className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white shadow-sm hover:bg-[#1a428a]"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {updateAppStatusMutation.isPending ? 'Đang lưu...' : 'Lưu đánh giá & Điểm'}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                    <Lock className="size-3.5" /> Đã hoàn tất phê duyệt
                  </div>
                  {canApprove && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAdjusting(true)}
                      className="h-10 border-[#002b6b]/30 bg-white px-3 text-xs font-bold text-[#002b6b] hover:bg-[#edf3ff]"
                    >
                      <Edit className="mr-1.5 size-3.5" /> Điều chỉnh đánh giá
                    </Button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="ml-2 grid size-9 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                title="Đóng giao diện"
              >
                <X className="size-5" />
              </button>
            </div>
          </header>

          {/* Workspace Body */}
          {isPendingDetail ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Clock className="size-10 animate-spin text-[#002b6b]" />
                <span className="text-sm font-semibold text-slate-600">
                  Đang tải hồ sơ và minh chứng sinh viên...
                </span>
              </div>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_380px]">
              {/* LEFT COLUMN: Criteria and Achievements (Collapsible) */}
              <div className="scrollbar-thin space-y-6 overflow-y-auto p-6">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <FileCheck2 className="size-5 text-[#002b6b]" />
                      Hệ thống tiêu chí & Minh chứng xét tuyển ({scoringDetails.items.length || 0})
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Xem chi tiết từng trường thông tin của thành tích, mở rộng/thu nhỏ và thẩm
                      định tiêu chí.
                    </p>
                  </div>
                </div>

                {scoringDetails.items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
                    <FileText className="mx-auto mb-2 size-10 text-slate-300" />
                    <p className="text-sm font-medium">
                      Không tìm thấy tiêu chí nào trong đợt xét tuyển này.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {scoringDetails.items.map(
                      ({ criterion, matchedAch, autoScore, activeScore, isAuto }: any) => {
                      ({
                        criterion,
                        matchedAch,
                        autoScore,
                        activeScore,
                        isAuto,
                        details,
                      }: any) => {
                        const snap = matchedAch?.snapshot || {};
                        const currentStatus =
                          localReviewStatuses[matchedAch?.sourceAchievementId] ||
                          matchedAch?.reviewStatus ||
                          'PENDING';
                        const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';
                        const isCollapsed = Boolean(collapsedCards[criterion.code]);

                        return (
                          <article
                            key={criterion.code}
                            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:shadow-md"
                          >
                            {/* Card Header (Clickable for Expand / Collapse) */}
                            <div
                              onClick={() => toggleCardCollapse(criterion.code)}
                              className="flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#f8fafc] px-5 py-3.5 transition-colors hover:bg-slate-100/80"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="rounded-md bg-[#002b6b] px-2.5 py-1 font-mono text-xs font-bold text-white uppercase">
                                  Tiêu chí: {criterion.name}
                                </span>
                                {criterion.isMandatory && (
                                  <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
                                    Bắt buộc
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-xs font-semibold text-slate-500">
                                  Điểm:{' '}
                                  <strong className="font-mono text-[#002b6b]">
                                    {activeScore.toFixed(2)}
                                  </strong>{' '}
                                  / {criterion.maxScore}đ
                                </span>

                                {matchedAch ? (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                      statusClassNames[matchedAch.reviewStatus] || 'bg-slate-100'
                                    }`}
                                  >
                                    <span
                                      className={`size-1.5 rounded-full ${
                                        matchedAch.reviewStatus === 'APPROVED'
                                          ? 'bg-emerald-500'
                                          : matchedAch.reviewStatus === 'REJECTED'
                                            ? 'bg-rose-500'
                                            : 'bg-amber-500'
                                      }`}
                                    />
                                    {statusDisplayNames[matchedAch.reviewStatus] ||
                                      matchedAch.reviewStatus}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 italic">
                                    Chưa nộp minh chứng
                                  </span>
                                )}

                                <button
                                  type="button"
                                  className="grid size-7 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
                                  title={isCollapsed ? 'Mở rộng' : 'Thu nhỏ'}
                                >
                                  {isCollapsed ? (
                                    <ChevronDown className="size-4" />
                                  ) : (
                                    <ChevronUp className="size-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Card Body (Collapsible) */}
                            {!isCollapsed && (
                              <div className="animate-in fade-in space-y-5 p-5 duration-150">
                                {matchedAch ? (
                                  <div className="space-y-4">
                                    {/* Itemized Calculation Details for Custom Criteria */}
                                    {Boolean(
                                      (details && details.length > 0) ||
                                        detail.scoreBreakdown?.find(
                                          (b: any) => b.criterionCode === criterion.code,
                                        )?.details?.length > 0,
                                    ) && (
                                      <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#002b6b]">
                                          <Sparkles className="size-3.5" />
                                          <span>Chi tiết điểm thành phần:</span>
                                        </div>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                          {(
                                            details ||
                                            detail.scoreBreakdown?.find(
                                              (b: any) => b.criterionCode === criterion.code,
                                            )?.details
                                          )?.map((d: any, idx: number) => (
                                            <div
                                              key={idx}
                                              className="flex items-center justify-between rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs"
                                            >
                                              <span className="font-medium text-slate-700">
                                                {d.label || d.metricCode}:{' '}
                                                <strong>{String(d.recognizedValue)}</strong>
                                              </span>
                                              <span className="font-mono font-bold text-[#002b6b]">
                                                +{d.awardedPoints}đ
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {/* List each individual field of the submitted achievement */}
                                    <div className="space-y-2">
                                      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                        Thông tin chi tiết minh chứng đã nộp
                                      </span>

                                      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 text-xs sm:grid-cols-2">
                                        <div>
                                          <span className="block text-[11px] font-medium text-slate-500">
                                            Tên minh chứng / Thành tích:
                                          </span>
                                          <span className="mt-0.5 block font-semibold text-slate-800">
                                            {snap.title || '—'}
                                          </span>
                                        </div>

                                        {snap.issuer && (
                                          <div>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              Đơn vị cấp / Tổ chức:
                                            </span>
                                            <span className="mt-0.5 block font-semibold text-slate-800">
                                              {snap.issuer}
                                            </span>
                                          </div>
                                        )}

                                        {snap.issuedDate && (
                                          <div>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              Ngày cấp:
                                            </span>
                                            <span className="mt-0.5 block font-semibold text-slate-800">
                                              {snap.issuedDate.slice(0, 10)}
                                            </span>
                                          </div>
                                        )}

                                        {snap.level && (
                                          <div>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              Cấp độ / Hạng:
                                            </span>
                                            <span className="mt-0.5 block font-semibold text-[#002b6b]">
                                              {snap.level}
                                            </span>
                                          </div>
                                        )}

                                        {snap.numericValue !== undefined &&
                                          snap.numericValue !== null && (
                                            <div>
                                              <span className="block text-[11px] font-medium text-slate-500">
                                                Giá trị số (Điểm / Số lượng):
                                              </span>
                                              <span className="mt-0.5 block font-mono text-sm font-bold text-[#002b6b]">
                                                {snap.numericValue}
                                              </span>
                                            </div>
                                          )}

                                        {snap.textValue && (
                                          <div>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              Xếp loại / Giá trị chữ:
                                            </span>
                                            <span className="mt-0.5 block font-semibold text-slate-800">
                                              {snap.textValue}
                                            </span>
                                          </div>
                                        )}

                                        {/* Render all custom dynamic attributes field by field with human-friendly label */}
                                        {snap.attributes &&
                                          Object.entries(snap.attributes).map(
                                            ([attrKey, attrVal]) => (
                                              <div key={attrKey}>
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                  {getFieldLabel(attrKey, achievementTypes)}:
                                                </span>
                                                <span className="mt-0.5 block font-semibold text-slate-800">
                                                  {String(attrVal)}
                                                </span>
                                              </div>
                                            ),
                                          )}
                                      </div>
                                    </div>

                                    {/* Attached Files with Preview & Download */}
                                    <div className="space-y-2">
                                      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                        Tệp tài liệu minh chứng đính kèm
                                      </span>

                                      {!snap.files || snap.files.length === 0 ? (
                                        <p className="text-xs text-slate-400 italic">
                                          Không có tệp minh chứng đính kèm.
                                        </p>
                                      ) : (
                                        <div className="grid gap-2 sm:grid-cols-2">
                                          {snap.files.map((file: any) => {
                                            const fileUrl = `/api/achievements/files/${file.fileId}`;

                                            return (
                                              <div
                                                key={file.fileId}
                                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs transition-colors hover:bg-slate-100"
                                              >
                                                <div className="flex min-w-0 items-center gap-2">
                                                  <FileText className="size-4 shrink-0 text-[#002b6b]" />
                                                  <span
                                                    className="truncate font-medium text-slate-800"
                                                    title={file.originalName}
                                                  >
                                                    {file.originalName}
                                                  </span>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-1">
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setPreviewFile({
                                                        fileId: file.fileId,
                                                        originalName: file.originalName,
                                                        url: fileUrl,
                                                      })
                                                    }
                                                    className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-[#002b6b] transition-colors hover:border-[#b6ceff] hover:bg-[#edf3ff]"
                                                    title="Xem trực tiếp tệp"
                                                  >
                                                    <Eye className="size-3.5" />
                                                  </button>

                                                  <a
                                                    href={fileUrl}
                                                    download={file.originalName}
                                                    className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                                    title="Tải về"
                                                  >
                                                    <Download className="size-3.5" />
                                                  </a>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>

                                    {/* Appraisal Section */}
                                    <div className="space-y-3 border-t border-slate-100 pt-3">
                                      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                        Thẩm định minh chứng
                                      </span>

                                      {!isReadOnly ? (
                                        <div className="flex flex-col gap-2">
                                          <div className="flex items-center gap-3">
                                            <select
                                              value={currentStatus}
                                              onChange={(e) => {
                                                const newStatus = e.target.value;
                                                setLocalReviewStatuses((prev) => ({
                                                  ...prev,
                                                  [matchedAch.sourceAchievementId]: newStatus,
                                                }));

                                                if (newStatus !== 'NEEDS_SUPPLEMENT') {
                                                  reviewAchievementMutation.mutate({
                                                    appId: detail.id,
                                                    achId: matchedAch.sourceAchievementId,
                                                    status: newStatus,
                                                    comment:
                                                      localComments[matchedAch.sourceAchievementId],
                                                  });
                                                }
                                              }}
                                              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
                                            >
                                              <option value="PENDING">Chờ duyệt</option>
                                              <option value="APPROVED">Duyệt đạt</option>
                                              <option value="NEEDS_SUPPLEMENT">
                                                Yêu cầu bổ sung
                                              </option>
                                              <option value="REJECTED">Không đạt</option>
                                            </select>

                                            {!isSupplementRequested && (
                                              <span className="text-xs text-slate-500">
                                                {currentStatus === 'APPROVED'
                                                  ? 'Minh chứng đã được xác nhận hợp lệ.'
                                                  : ''}
                                              </span>
                                            )}
                                          </div>

                                          {isSupplementRequested && (
                                            <div className="animate-in fade-in flex flex-col items-stretch gap-2 pt-1 duration-150 sm:flex-row sm:items-center">
                                              <input
                                                type="text"
                                                placeholder="Ghi chú lý do / yêu cầu bổ sung minh chứng cho sinh viên..."
                                                value={
                                                  localComments[matchedAch.sourceAchievementId] ??
                                                  ''
                                                }
                                                onChange={(e) =>
                                                  setLocalComments((prev) => ({
                                                    ...prev,
                                                    [matchedAch.sourceAchievementId]:
                                                      e.target.value,
                                                  }))
                                                }
                                                className="h-9 flex-1 rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs outline-none focus:border-[#002b6b]"
                                              />

                                              <Button
                                                type="button"
                                                size="sm"
                                                onClick={() =>
                                                  reviewAchievementMutation.mutate({
                                                    appId: detail.id,
                                                    achId: matchedAch.sourceAchievementId,
                                                    status: 'NEEDS_SUPPLEMENT',
                                                    comment:
                                                      localComments[matchedAch.sourceAchievementId],
                                                  })
                                                }
                                                disabled={reviewAchievementMutation.isPending}
                                                className="h-9 shrink-0 bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                                              >
                                                Lưu ghi chú bổ sung
                                              </Button>
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2 text-xs font-semibold">
                                          <span className="text-slate-500">Kết quả thẩm định:</span>
                                          <span
                                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                              statusClassNames[matchedAch.reviewStatus] ||
                                              'bg-slate-100'
                                            }`}
                                          >
                                            {statusDisplayNames[matchedAch.reviewStatus] ||
                                              matchedAch.reviewStatus}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1.5 py-1">
                                    <p className="text-xs text-slate-400 italic">
                                      Sinh viên chưa nộp minh chứng cho tiêu chí này.
                                    </p>
                                    {criterion.isMandatory && (
                                      <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700">
                                        <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
                                        <span>
                                          Tiêu chí bắt buộc chưa có minh chứng (Không thể duyệt đạt)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Criterion Scoring Controls */}
                                <div className="space-y-2 rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-[#edf3ff]/30 p-3.5">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                      <Calculator className="size-4 text-[#002b6b]" />
                                      <span className="text-xs font-bold text-slate-800">
                                        Chấm điểm tiêu chí {criterion.name}:
                                      </span>

                                      {!isReadOnly && (
                                        <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
                                          <input
                                            type="checkbox"
                                            checked={isAuto}
                                            onChange={(e) =>
                                              setAutoScoring((prev) => ({
                                                ...prev,
                                                [criterion.code]: e.target.checked,
                                              }))
                                            }
                                            className="size-4 cursor-pointer rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                                          />
                                          <span>Tự động tính điểm</span>
                                        </label>
                                      )}
                                    </div>

                                    {/* Score display / input */}
                                    <div className="flex items-center gap-1.5">
                                      {isAuto || isReadOnly ? (
                                        <div className="flex items-center gap-1.5 rounded-lg border border-[#b6ceff]/60 bg-[#edf3ff] px-3 py-1.5 text-xs font-bold text-[#002b6b]">
                                          <Sparkles className="size-3.5 text-[#002b6b]" />
                                          <span className="font-mono text-sm">
                                            {activeScore.toFixed(2)}
                                          </span>
                                          <span className="text-[11px] font-normal text-slate-500">
                                            / {criterion.maxScore}đ
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="number"
                                            step="0.05"
                                            min="0"
                                            max={criterion.maxScore}
                                            value={manualScores[criterion.code] ?? 0}
                                            onChange={(e) =>
                                              setManualScores((prev) => ({
                                                ...prev,
                                                [criterion.code]: Number(e.target.value),
                                              }))
                                            }
                                            className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold text-slate-900 outline-none focus:border-[#002b6b]"
                                          />
                                          <span className="text-xs font-semibold text-slate-500">
                                            / {criterion.maxScore}đ
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      },
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Application Summary */}
              <aside className="flex scrollbar-thin flex-col justify-between space-y-6 overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-sm">
                <div className="space-y-6">
                  <div className="border-b pb-3">
                    <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <Award className="size-5 text-[#002b6b]" />
                      Tổng kết đánh giá hồ sơ
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tổng hợp điểm các tiêu chí và phê duyệt hồ sơ.
                    </p>
                  </div>

                  {/* Big Total Score Card */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#002b6b] to-[#1a428a] p-5 text-white shadow-md">
                    <span className="block text-xs font-semibold tracking-wider text-[#d9e2ff] uppercase">
                      TỔNG ĐIỂM XÉT TUYỂN
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold text-white">
                        {scoringDetails.totalScore.toFixed(2)}
                      </span>
                      <span className="text-sm font-medium text-[#d9e2ff]">điểm</span>
                    </div>
                  </div>

                  {/* Criteria Breakdown Summary */}
                  <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                    <h4 className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Chi tiết điểm từng tiêu chí
                    </h4>
                    <div className="space-y-2">
                      {scoringDetails.items.map(({ criterion, activeScore }: any) => (
                        <div
                          key={criterion.code}
                          className="flex items-center justify-between text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-1.5 pr-2">
                            <span className="font-mono font-bold text-[#002b6b]">
                              {criterion.name}
                            </span>
                          </div>
                          <div className="shrink-0 font-mono font-bold text-slate-900">
                            {activeScore.toFixed(2)} / {criterion.maxScore}đ
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Approval Decision */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                        Quyết định phê duyệt hồ sơ
                      </h4>
                      {isEvaluated && canApprove && !isAdjusting && (
                        <button
                          type="button"
                          onClick={() => setIsAdjusting(true)}
                          className="flex items-center gap-1 text-[11px] font-bold text-[#002b6b] hover:underline"
                        >
                          <Edit className="size-3" /> Điều chỉnh
                        </button>
                      )}
                    </div>

                    {/* Status Rule Dynamic Guidance Banner */}
                    <div
                      className={`rounded-xl border p-3 text-xs ${
                        evaluationAnalysis.rejectedMandatory.length > 0
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : evaluationAnalysis.supplementMandatory.length > 0
                            ? 'border-orange-200 bg-orange-50 text-orange-800'
                            : !evaluationAnalysis.canBeApproved
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {evaluationAnalysis.rejectedMandatory.length > 0 ? (
                          <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                        ) : evaluationAnalysis.supplementMandatory.length > 0 ? (
                          <AlertCircle className="mt-0.5 size-4 shrink-0 text-orange-600" />
                        ) : !evaluationAnalysis.canBeApproved ? (
                          <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        )}
                        <div>
                          <p className="font-bold">
                            {evaluationAnalysis.rejectedMandatory.length > 0
                              ? 'Không đủ điều kiện (Tiêu chí bắt buộc không đạt)'
                              : evaluationAnalysis.supplementMandatory.length > 0
                                ? 'Yêu cầu bổ sung minh chứng bắt buộc'
                                : !evaluationAnalysis.canBeApproved
                                  ? 'Chưa hoàn tất chấm tiêu chí bắt buộc'
                                  : 'Đủ điều kiện duyệt đạt'}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-90">
                            {evaluationAnalysis.statusReason}
                          </p>
                        </div>
                      </div>
                    </div>

                    {!isReadOnly ? (
                      <div className="space-y-3">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold text-slate-500">
                            Kết quả phê duyệt hồ sơ:
                          </span>
                          <select
                            value={appStatus}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
                          >
                            <option value="APPROVED" disabled={!evaluationAnalysis.canBeApproved}>
                              Duyệt đạt hồ sơ
                              {!evaluationAnalysis.canBeApproved ? ' (Chưa đủ điều kiện)' : ''}
                            </option>
                            <option value="REJECTED">Không đạt</option>
                            <option
                              value="NEEDS_SUPPLEMENT"
                              disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                            >
                              Yêu cầu bổ sung hồ sơ
                            </option>
                            <option
                              value="PENDING"
                              disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                            >
                              Đang chờ duyệt / Đang thẩm định
                            </option>
                          </select>
                        </label>
                        {isAdjusting && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsAdjusting(false)}
                            className="h-8 w-full text-xs text-slate-500 hover:text-slate-800"
                          >
                            Hủy chế độ điều chỉnh
                          </Button>
                        )}

                        <div className="rounded-xl border border-blue-200 bg-[#edf3ff] p-3 text-[11px] leading-relaxed text-[#002b6b]">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <Sparkles className="size-3.5" /> Quy trình xếp lớp KSTN
                          </p>
                          <p>
                            Duyệt đạt tại đây ghi nhận kết quả thẩm định sơ bộ cho thí sinh. Sinh
                            viên sẽ chính thức được ghi danh và tự động xếp vào lớp KSTN khi Chủ
                            nhiệm ngành thực hiện <strong>&ldquo;Công bố kết quả&rdquo;</strong> tại
                            trang Đợt xét tuyển.
                          </p>
                          {detail?.evaluationCycleId && (
                            <Link
                              href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#002b6b] hover:underline"
                            >
                              Đi đến Đợt xét tuyển &rarr;
                            </Link>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">Trạng thái:</span>
                          <span
                            className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                              statusClassNames[detail?.status] || 'bg-slate-100'
                            }`}
                          >
                            {statusDisplayNames[detail?.status] || detail?.status}
                          </span>
                        </div>
                        <div className="rounded-xl border border-blue-200 bg-[#edf3ff] p-3 text-[11px] leading-relaxed text-[#002b6b]">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <Sparkles className="size-3.5" /> Ghi chú phân bổ lớp
                          </p>
                          <p>
                            Hồ sơ đã được duyệt đạt. Sinh viên sẽ chính thức được ghi danh vào lớp
                            KSTN khi đợt xét tuyển được{' '}
                            <strong>&ldquo;Công bố kết quả&rdquo;</strong>.
                          </p>
                          {detail?.evaluationCycleId && (
                            <Link
                              href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#002b6b] hover:underline"
                            >
                              Đi đến Đợt xét tuyển &rarr;
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Button */}
                {!isReadOnly && (
                  <div className="border-t border-slate-100 pt-4">
                    <Button
                      onClick={handleSaveEvaluation}
                      disabled={updateAppStatusMutation.isPending}
                      className="h-11 w-full bg-[#002b6b] text-sm font-bold text-white shadow-md hover:bg-[#1a428a]"
                    >
                      <CheckCircle2 className="mr-2 size-4" />
                      {updateAppStatusMutation.isPending
                        ? 'Đang lưu kết quả...'
                        : 'Lưu kết quả & Chấm điểm'}
                    </Button>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      )}

      {/* FILE PREVIEW LIGHTBOX / MODAL */}
      {previewFile && (
        <div
          className="animate-in fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs duration-150"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-5">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="size-5 text-[#002b6b]" />
                <span className="truncate text-sm font-bold text-slate-800">
                  {previewFile.originalName}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="flex min-h-[400px] flex-1 items-center justify-center overflow-auto bg-slate-900/5 p-4">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) {
    return '--';
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return '--';
  }
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function StudentApplicationsView() {
  const { user } = useRbac();
  const [selectedApp, setSelectedApp] = useState<any | null>(null);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  // Queries for student applications, cycles, achievements, achievement types
  const { data: applications = [], isPending: isPendingApps } = useQuery({
    queryKey: ['student-applications'],
    queryFn: getMyApplications,
  });

  const { data: cycles = [] } = useQuery({
    queryKey: ['student-admission-cycles'],
    queryFn: getAdmissionCycles,
  });

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });

  const { data: achievementTypes = [] } = useQuery({
    queryKey: ['achievement-types'],
    queryFn: getAchievementTypes,
  });

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setLoadingPreviewId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId: file.fileId,
        originalName: file.originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setLoadingPreviewId(null);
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

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const achievementsMap = useMemo(
    () => new Map(achievements.map((ach) => [ach.id, ach])),
    [achievements],
  );

  const approvedApps = applications.filter((a) => a.status === 'APPROVED');
  const underReviewApps = applications.filter(
    (a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED',
  );
  const supplementApps = applications.filter((a) => a.status === 'NEEDS_SUPPLEMENT');

  const { data: cycleDetail } = useQuery({
    queryKey: ['student-admission-cycle-detail', selectedApp?.cycleId],
    queryFn: () => getAdmissionCycle(selectedApp.cycleId),
    enabled: !!selectedApp?.cycleId,
  });

  // Selected application cycle criteria
  const matchingCycle = useMemo(() => {
    if (!selectedApp) {
      return null;
    }
    return cycleDetail || cycles.find((c) => c.id === selectedApp.cycleId) || null;
  }, [selectedApp, cycleDetail, cycles]);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
              Hồ sơ xét tuyển KSTN
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Theo dõi chi tiết các hồ sơ đăng ký chương trình Kỹ sư Tài năng, tiến độ thẩm định
              minh chứng và điểm số đánh giá từ Hội đồng.
            </p>
          </div>

          <Link href="/dashboard/cycles">
            <Button className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]">
              <FileCheck2 className="mr-1.5 size-4" /> Nộp hồ sơ xét tuyển mới
            </Button>
          </Link>
        </div>

        {/* Stats Summary Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Tổng số hồ sơ
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-[#002b6b]">
              {applications.length}
            </span>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
              Đang chờ duyệt
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-blue-700">
              {underReviewApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
              Đã duyệt đạt
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-emerald-700">
              {approvedApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
              Cần bổ sung minh chứng
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-amber-700">
              {supplementApps.length}
            </span>
          </div>
        </section>

        {/* Applications List Table */}
        <section className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
          {isPendingApps ? (
            <TableSkeleton label="Đang tải danh sách hồ sơ" rows={4} />
          ) : applications.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto mb-3 size-12 text-slate-400" />
              <h3 className="text-base font-bold text-slate-800">
                Bạn chưa có hồ sơ xét tuyển nào
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy truy cập trang
                Đợt xét tuyển để bắt đầu nộp hồ sơ.
              </p>
              <div className="mt-5">
                <Link href="/dashboard/cycles">
                  <Button className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]">
                    Xem các đợt xét tuyển đang mở
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <thead className="border-b border-slate-200 bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">STT</th>
                    <th className="min-w-[240px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                    <th className="w-44 px-4 py-3.5">Hình thức & Ngày nộp</th>
                    <th className="w-32 px-4 py-3.5 text-center">Điểm đánh giá</th>
                    <th className="w-36 px-4 py-3.5 text-center">Trạng thái hồ sơ</th>
                    <th className="w-40 px-4 py-3.5 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                  {applications.map((app, idx) => {
                    const cycleInfo = cycles.find((c) => c.id === app.cycleId);
                    const cycleTitle =
                      app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
                        ? app.cycleName
                        : cycleInfo?.name || app.cycleName || 'Đợt xét tuyển KSTN';
                    const progTitle =
                      app.programName && app.programName !== 'Chương trình KSTN'
                        ? app.programName
                        : cycleInfo?.programName ||
                          app.programName ||
                          'Chương trình Kỹ sư Tài năng';
                    const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';

                    const st = statusDisplayNames[app.status] || app.status;
                    const stClass = statusClassNames[app.status] || 'bg-slate-100 text-slate-700';

                    const hasScore =
                      (app.status === 'APPROVED' ||
                        app.status === 'SCORED' ||
                        app.status === 'PUBLISHED') &&
                      app.totalScore !== undefined &&
                      app.totalScore !== null &&
                      !isNaN(Number(app.totalScore));

                    return (
                      <tr
                        key={app.id || app.cycleId || idx}
                        className="transition-colors hover:bg-slate-50"
                      >
                        <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3.5">
                          <div className="text-sm font-bold text-slate-900">{cycleTitle}</div>
                          <span className="mt-0.5 block text-[11px] font-medium text-[#002b6b]">
                            {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="block font-medium text-slate-700">
                            {app.submissionMethod === 'PAPER' ? 'Nộp hồ sơ giấy' : 'Nộp trực tuyến'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {app.submittedAt ? formatDate(app.submittedAt) : 'Bản nháp (chưa nộp)'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {hasScore ? (
                            <span className="inline-block rounded-lg border border-[#c6d7fe] bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b]">
                              {Number(app.totalScore).toFixed(2)}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-400">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stClass}`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedApp(app)}
                            className="h-8 border-[#002b6b]/30 px-3 text-xs font-semibold text-[#002b6b] shadow-2xs hover:bg-[#002b6b] hover:text-white"
                          >
                            <Eye className="mr-1.5 size-3.5" /> Xem chi tiết hồ sơ
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* STUDENT APPLICATION DETAIL MODAL */}
      {selectedApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#f7f9fc] px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      statusClassNames[selectedApp.status] || 'bg-slate-100'
                    }`}
                  >
                    {statusDisplayNames[selectedApp.status] || selectedApp.status}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    Mã hồ sơ: #{selectedApp.id ? selectedApp.id.slice(-6).toUpperCase() : 'N/A'}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#002b6b]">
                  {selectedApp.cycleName || matchingCycle?.name || 'Chi tiết Hồ sơ xét tuyển'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedApp.programName || matchingCycle?.programName || 'Chương trình KSTN'}
                  {selectedApp.facultyName ? ` • ${selectedApp.facultyName}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {(selectedApp.status === 'APPROVED' ||
                  selectedApp.status === 'SCORED' ||
                  selectedApp.status === 'PUBLISHED') &&
                selectedApp.totalScore !== undefined &&
                selectedApp.totalScore !== null ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#c6d7fe] bg-[#edf3ff] px-3.5 py-1.5">
                    <span className="text-xs font-semibold text-slate-600">Điểm tổng kết:</span>
                    <span className="font-mono text-base font-bold text-[#002b6b]">
                      {Number(selectedApp.totalScore).toFixed(2)}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 ${
                      selectedApp.status === 'REJECTED'
                        ? 'border border-rose-200 bg-rose-50'
                        : selectedApp.status === 'NEEDS_SUPPLEMENT'
                          ? 'border border-amber-200 bg-amber-50'
                          : selectedApp.status === 'APPROVED'
                            ? 'border border-emerald-200 bg-emerald-50'
                            : 'border border-blue-200 bg-blue-50'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        selectedApp.status === 'REJECTED'
                          ? 'text-rose-700'
                          : selectedApp.status === 'NEEDS_SUPPLEMENT'
                            ? 'text-amber-700'
                            : selectedApp.status === 'APPROVED'
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                      }`}
                    >
                      Trạng thái:
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        selectedApp.status === 'REJECTED'
                          ? 'text-rose-900'
                          : selectedApp.status === 'NEEDS_SUPPLEMENT'
                            ? 'text-amber-900'
                            : selectedApp.status === 'APPROVED'
                              ? 'text-emerald-900'
                              : 'text-blue-900'
                      }`}
                    >
                      {statusDisplayNames[selectedApp.status] || selectedApp.status}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Modal Content Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Overall Evaluation Notice */}
              {selectedApp.status === 'REJECTED' && (
                <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-800">
                  <XCircle className="size-4 shrink-0 text-rose-600" />
                  <div>
                    <span className="font-bold">Kết quả: Hồ sơ không đạt xét tuyển KSTN</span>
                    <p className="mt-0.5 text-slate-600">
                      Hội đồng tuyển sinh đã hoàn tất đánh giá đợt xét tuyển này. Bạn có thể xem chi
                      tiết đánh giá từng tiêu chí bên dưới.
                    </p>
                  </div>
                </div>
              )}
              {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-800">
                  <AlertCircle className="size-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-bold">Yêu cầu bổ sung minh chứng</span>
                    <p className="mt-0.5 text-slate-600">
                      Hồ sơ cần được cập nhật hoặc bổ sung tài liệu theo nhận xét của Hội đồng thẩm
                      định bên dưới.
                    </p>
                  </div>
                </div>
              )}

              {/* Application Form Info Snapshot */}
              {(selectedApp.applicationForm || selectedApp.studentProfileSnapshot) && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Thông tin sinh viên đăng ký (Phụ lục 1)
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
                    <div>
                      <span className="block text-slate-500">Họ và tên:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.fullName ||
                            selectedApp.studentProfileSnapshot?.fullName ||
                            selectedApp.student?.fullName ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">MSSV:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.studentCode ||
                            selectedApp.student?.studentCode ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Lớp sinh hoạt:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.className || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Ngành / Khoa:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.majorName ||
                            selectedApp.applicationForm?.facultyName ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Ngày sinh:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.dateOfBirth || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Số điện thoại:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.phone || '--')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Criteria & Attached Evidences */}
              <div className="space-y-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileCheck2 className="size-4 text-[#002b6b]" />
                  Tiêu chí đánh giá & Minh chứng đã nộp
                </h3>

                {selectedApp.selections?.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-400">
                    Chưa có tiêu chí hoặc minh chứng nào được đính kèm vào hồ sơ này.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedApp.selections?.map((sel: any, index: number) => {
                      const criterion = matchingCycle?.criteria?.find(
                        (c) => c.code === sel.criterionCode,
                      );
                      const breakdown = selectedApp.scoreBreakdown?.find(
                        (b: any) => b.criterionCode === sel.criterionCode,
                      );
                      const attachedAchs = sel.achievementIds
                        ?.map((id: string) => {
                          const fromMap = achievementsMap.get(id);
                          if (fromMap) {
                            return fromMap;
                          }
                          const item = sel.items?.find(
                            (i: any) => i.sourceAchievementId === id || i.id === id,
                          );
                          if (item?.snapshot) {
                            return {
                              id,
                              ...item.snapshot,
                              evidence: item.snapshot.files || item.snapshot.evidence || [],
                            };
                          }
                          return null;
                        })
                        .filter(Boolean);

                      const critScore =
                        breakdown?.score ??
                        sel.score ??
                        (selectedApp.totalScore !== undefined && selectedApp.totalScore !== null
                          ? selectedApp.totalScore
                          : undefined);
                      const maxScore = (breakdown?.maxScore as number | undefined) ?? 100;

                      const itemStatuses: string[] =
                        sel.items?.map((i: any) => i.reviewStatus).filter(Boolean) || [];
                      const isAppFinalized =
                        selectedApp.status === 'APPROVED' ||
                        selectedApp.status === 'REJECTED' ||
                        selectedApp.status === 'SCORED' ||
                        selectedApp.status === 'PUBLISHED';

                      const hasRejectedItem = itemStatuses.includes('REJECTED');
                      const hasSupplementItem = itemStatuses.includes('NEEDS_SUPPLEMENT');
                      const isCritApproved =
                        (itemStatuses.length > 0 &&
                          itemStatuses.every((s: string) => s === 'APPROVED')) ||
                        ((selectedApp.status === 'APPROVED' ||
                          selectedApp.status === 'SCORED' ||
                          selectedApp.status === 'PUBLISHED') &&
                          critScore !== undefined &&
                          critScore !== null &&
                          Number(critScore) > 0);

                      return (
                        <div
                          key={sel.criterionCode || index}
                          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                        >
                          <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-2 sm:flex-row sm:items-center">
                            <div>
                              <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                {sel.criterionCode}
                              </span>
                              <h4 className="text-sm font-bold text-slate-900">
                                {criterion?.name || sel.criterionCode}
                              </h4>
                              {criterion?.condition && (
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {criterion.condition}
                                </p>
                              )}
                            </div>

                            {/* Criterion status badge */}
                            {isCritApproved ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                                <span>Đã duyệt đạt</span>
                                {critScore !== undefined &&
                                  critScore !== null &&
                                  Number(critScore) > 0 && (
                                    <>
                                      <span className="text-emerald-300">•</span>
                                      <span className="font-bold text-[#002b6b]">
                                        {Number(critScore).toFixed(2)}
                                      </span>
                                      <span className="text-slate-400">/ {maxScore}</span>
                                    </>
                                  )}
                              </div>
                            ) : hasRejectedItem ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
                                <XCircle className="size-3.5 text-rose-600" />
                                <span>Không đạt</span>
                              </div>
                            ) : hasSupplementItem ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                <AlertCircle className="size-3.5 text-amber-600" />
                                <span>Cần bổ sung</span>
                              </div>
                            ) : isAppFinalized ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                <Clock className="size-3.5 text-slate-400" />
                                <span>Chưa thẩm định</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                                <Clock className="size-3.5 text-blue-600" />
                                <span>Đang chờ duyệt</span>
                              </div>
                            )}
                          </div>

                          {/* Attached Achievements */}
                          <div className="space-y-2">
                            <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                              Minh chứng đính kèm ({attachedAchs?.length || 0}):
                            </span>

                            {!attachedAchs || attachedAchs.length === 0 ? (
                              <p className="text-xs text-slate-400 italic">
                                Không có minh chứng nào được chọn cho tiêu chí này.
                              </p>
                            ) : (
                              attachedAchs.map((ach: any) => {
                                const linkItem = sel.items?.find(
                                  (i: any) => i.sourceAchievementId === ach.id || i.id === ach.id,
                                );
                                const snapshot = linkItem?.snapshot || {};
                                const attributes = ach.attributes || snapshot.attributes || {};
                                const files = ach.evidence?.length
                                  ? ach.evidence
                                  : snapshot.files || snapshot.evidence || [];
                                const level = ach.level || snapshot.level;
                                const numericValue = ach.numericValue ?? snapshot.numericValue;
                                const textValue = ach.textValue ?? snapshot.textValue;
                                const achStatus = linkItem?.reviewStatus || ach.status;
                                const achComment = linkItem?.reviewerComment || ach.reviewerComment;
                                const achScore = linkItem?.score ?? critScore;

                                return (
                                  <div
                                    key={ach.id}
                                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5"
                                  >
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-slate-900">
                                          {ach.title}
                                        </span>

                                        {/* Review Status Badge for the Achievement */}
                                        {achStatus === 'APPROVED' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                            <CheckCircle2 className="size-3 text-emerald-600" />
                                            Đạt
                                            {achScore !== undefined &&
                                              achScore !== null &&
                                              Number(achScore) > 0 && (
                                                <span className="text-[#002b6b]">
                                                  (+{Number(achScore).toFixed(2)}đ)
                                                </span>
                                              )}
                                          </span>
                                        ) : achStatus === 'REJECTED' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                            <XCircle className="size-3 text-rose-600" />
                                            Không đạt
                                          </span>
                                        ) : achStatus === 'NEEDS_SUPPLEMENT' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                            <AlertCircle className="size-3 text-amber-600" />
                                            Cần bổ sung
                                          </span>
                                        ) : isAppFinalized ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                            Chưa thẩm định
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                                            <Clock className="size-3 text-amber-600" />
                                            Đang chờ duyệt
                                          </span>
                                        )}
                                      </div>

                                      <p className="mt-1 text-[11px] text-slate-500">
                                        {ach.issuer ? `Cấp bởi: ${ach.issuer}` : ''}
                                        {ach.issuedDate
                                          ? ` • Ngày cấp: ${formatDate(ach.issuedDate)}`
                                          : ''}
                                      </p>

                                      {/* Key Attributes & Values */}
                                      {(level ||
                                        numericValue !== undefined ||
                                        textValue ||
                                        Object.keys(attributes).length > 0) && (
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                          {level && (
                                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                              <span className="text-slate-400">
                                                Xếp loại / Cấp:
                                              </span>{' '}
                                              {level}
                                            </span>
                                          )}
                                          {numericValue !== undefined && numericValue !== null && (
                                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                              <span className="text-slate-400">Giá trị:</span>{' '}
                                              {String(numericValue)}
                                            </span>
                                          )}
                                          {Object.entries(attributes).map(([k, v]) => {
                                            if (v === null || v === undefined || v === '') {
                                              return null;
                                            }
                                            return (
                                              <span
                                                key={k}
                                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                              >
                                                <span className="text-slate-400">
                                                  {getFieldLabel(k, achievementTypes)}:
                                                </span>{' '}
                                                {String(v)}
                                              </span>
                                            );
                                          })}
                                        </div>
                                      )}

                                      {/* Reviewer Comment */}
                                      {achComment && (
                                        <div className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-xs text-amber-900">
                                          <span className="font-semibold text-amber-800">
                                            Nhận xét từ Hội đồng:
                                          </span>{' '}
                                          {achComment}
                                        </div>
                                      )}
                                    </div>

                                    {/* Evidence Files with Preview & Download */}
                                    {files?.length > 0 && (
                                      <div className="mt-1 flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-semibold text-slate-500">
                                          Tệp minh chứng:
                                        </span>
                                        {files.map((file: any) => {
                                          const fileId = file.fileId || file.id || file._id;
                                          const fileName =
                                            file.originalName || file.name || 'Tệp minh chứng';
                                          const isLoading = loadingPreviewId === fileId;

                                          return (
                                            <div
                                              key={fileId}
                                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
                                            >
                                              <FileText className="size-3.5 text-[#002b6b]" />
                                              <span
                                                className="max-w-[180px] truncate text-[11px] font-medium sm:max-w-xs"
                                                title={fileName}
                                              >
                                                {fileName}
                                              </span>
                                              <button
                                                type="button"
                                                disabled={isLoading}
                                                onClick={() =>
                                                  void handlePreviewFile({
                                                    fileId,
                                                    originalName: fileName,
                                                  })
                                                }
                                                className="ml-1 grid size-6 cursor-pointer place-items-center rounded hover:bg-[#edf3ff] hover:text-[#002b6b] disabled:opacity-50"
                                                title="Xem trực tiếp tệp"
                                              >
                                                {isLoading ? (
                                                  <LoaderCircle className="size-3 animate-spin text-[#002b6b]" />
                                                ) : (
                                                  <Eye className="size-3" />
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
                                                className="grid size-6 cursor-pointer place-items-center rounded hover:bg-slate-100 hover:text-slate-900"
                                                title="Tải về"
                                              >
                                                <Download className="size-3" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-[#f7f9fc] px-6 py-3.5">
              <span className="text-xs text-slate-500">
                Ngày nộp:{' '}
                {selectedApp.submittedAt ? formatDate(selectedApp.submittedAt) : 'Chưa nộp'}
              </span>

              <div className="flex items-center gap-2">
                {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
                  <Link href="/dashboard/cycles">
                    <Button className="h-9 bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700">
                      Bổ sung minh chứng ngay
                    </Button>
                  </Link>
                )}
                <Button
                  variant="outline"
                  onClick={() => setSelectedApp(null)}
                  className="h-9 px-4 text-xs font-semibold"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Preview Lightbox Modal */}
      {previewFile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={closePreview}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 truncate">
                <FileText className="size-4 shrink-0 text-[#002b6b]" />
                <span className="truncate text-xs font-bold text-slate-800">
                  {previewFile.originalName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100/50 p-4">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentApplicationsView /> : <ApplicationsContent />)}
    </DashboardSession>
  );
}
