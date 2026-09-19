'use client';

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  LoaderCircle,
  XCircle,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementType } from '@/features/achievements/types/achievement.types';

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
  CONDUCT_SCORE: 'Điểm rèn luyện',
  SO_TIN_CHI: 'Số tín chỉ',
  SO_TIN_CHI_TICH_LUY: 'Số tín chỉ tích lũy',
  HINH_THUC: 'Hình thức',
  DON_VI_THOI_GIAN: 'Đơn vị thời gian',
  SO_GIO_HOAN_THANH: 'Số giờ hoàn thành',
  SO_GIO: 'Số giờ',
  TEN_KHOA_HOC: 'Tên khóa học',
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
  const cleanKey = upper.replace(/^NHAP_/, '').replace(/^TEN_CAC_/, '');
  if (standardFieldLabels[cleanKey]) {
    return standardFieldLabels[cleanKey];
  }
  if (upper.includes('KHOA_HOC')) {
    return 'Khóa học chuyên môn';
  }
  if (upper.includes('CONDUCT')) {
    return 'Điểm rèn luyện';
  }
  if (upper.includes('TIN_CHI')) {
    return 'Số tín chỉ';
  }
  return key;
}

interface StudentApplicationCriteriaTabProps {
  achievementTypes?: AchievementType[];
  achievementsMap: Map<string, any>;
  handleDownloadFile: (file: { fileId: string; originalName: string }) => void;
  handlePreviewFile: (file: { fileId: string; originalName: string }) => void;
  loadingPreviewId: string | null;
  matchingCycle: any;
  onOpenDrawer: (type: 'LETTER' | 'PLAN') => void;
  onViewApplicationForm: () => void;
  onViewStudyPlan: () => void;
  selectedApp: any;
}

export function StudentApplicationCriteriaTab({
  achievementTypes,
  achievementsMap,
  handleDownloadFile,
  handlePreviewFile,
  loadingPreviewId,
  matchingCycle,
  onOpenDrawer,
  selectedApp,
}: StudentApplicationCriteriaTabProps) {
  const selections: any[] = selectedApp?.selections || [];

  // Quản lý trạng thái mở/đóng từng dòng accordion (mặc định đóng)
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());

  const toggleRow = (id: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const allRowIds = useMemo(() => {
    return selections.map((sel, idx) => sel.criterionCode || String(idx));
  }, [selections]);

  const isAllExpanded = selections.length > 0 && expandedRowIds.size === selections.length;

  const toggleExpandAll = () => {
    if (isAllExpanded) {
      setExpandedRowIds(new Set());
    } else {
      setExpandedRowIds(new Set(allRowIds));
    }
  };

  // Tính toán tiến độ thẩm định (Số lượng tiêu chí đã có kết quả/điểm)
  const reviewProgress = useMemo(() => {
    if (selections.length === 0) {
      return { reviewed: 0, total: 0, percent: 0 };
    }
    const isAppFinalized =
      selectedApp.status === 'APPROVED' ||
      selectedApp.status === 'REJECTED' ||
      selectedApp.status === 'SCORED' ||
      selectedApp.status === 'PUBLISHED';

    let reviewedCount = 0;
    for (const sel of selections) {
      const itemStatuses: string[] =
        sel.items?.map((i: any) => i.reviewStatus).filter(Boolean) || [];
      const hasReviewedItems = itemStatuses.length > 0;
      const hasScore = sel.score !== undefined && sel.score !== null;
      if (hasReviewedItems || hasScore || isAppFinalized) {
        reviewedCount += 1;
      }
    }
    const percent = Math.round((reviewedCount / selections.length) * 100);
    return { reviewed: reviewedCount, total: selections.length, percent };
  }, [selections, selectedApp.status]);

  return (
    <div className="space-y-4 p-4 sm:p-6 lg:p-7">
      {/* 1. Banner kết quả thẩm định nổi bật */}
      {selectedApp.status === 'REJECTED' && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          <XCircle className="size-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="flex-1">
            <span className="text-sm font-bold text-rose-900 dark:text-rose-200">
              Kết quả: Hồ sơ không đạt xét tuyển KSTN
            </span>
            <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-400">
              {selectedApp.decisionReason
                ? `Lý do: ${selectedApp.decisionReason}. `
                : 'Hội đồng tuyển sinh đã hoàn tất đánh giá đợt xét tuyển này. '}
              Bạn có thể xem chi tiết thẩm định từng tiêu chí bên dưới.
            </p>
          </div>
        </div>
      )}

      {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertCircle className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex-1">
            <span className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Yêu cầu bổ sung minh chứng
            </span>
            <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-400">
              {selectedApp.decisionReason
                ? `Ghi chú: ${selectedApp.decisionReason}. `
                : 'Hồ sơ cần được cập nhật hoặc bổ sung tài liệu theo nhận xét của Hội đồng thẩm định bên dưới. '}
            </p>
          </div>
        </div>
      )}

      {selectedApp.status === 'APPROVED' && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="flex-1">
            <span className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              Chúc mừng! Hồ sơ đạt xét tuyển KSTN
            </span>
            <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-400">
              Bạn đã đáp ứng đủ các tiêu chuẩn xét tuyển của Chương trình Kỹ sư tài năng. Hãy theo
              dõi thông báo tiếp theo từ Ban điều hành để hoàn tất thủ tục nhập học.
            </p>
          </div>
        </div>
      )}

      {/* 2. Thanh liên kết chéo xem nhanh tài liệu đã nộp (Mở Drawer tiện lợi) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <FileText className="size-4 text-[#002b6b] dark:text-blue-400" />
          <span>Tài liệu đính kèm theo hồ sơ:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDrawer('LETTER')}
            className="h-8 gap-1.5 border-blue-200 bg-blue-50/60 text-xs font-semibold text-[#002b6b] hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
          >
            <Eye className="size-3.5" /> Xem Đơn đăng ký (Phụ lục 1)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDrawer('PLAN')}
            className="h-8 gap-1.5 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
          >
            <GraduationCap className="size-3.5 text-slate-500 dark:text-slate-400" /> Xem Kế hoạch
            học tập
          </Button>
        </div>
      </div>

      {/* 3. Bảng kết quả thẩm định theo tiêu chí xét tuyển (Compact Accordion) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Header bar: Tiêu đề + Tiến độ thẩm định + Nút mở rộng tất cả */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#f8fafc] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
              <FileCheck2 className="size-4 text-[#002b6b] dark:text-blue-400" />
              Kết quả thẩm định theo {selections.length} tiêu chí
            </h3>

            {/* Tiến độ thẩm định pill & progress */}
            <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 sm:flex dark:border-slate-700">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Đã thẩm định{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {reviewProgress.reviewed}/{reviewProgress.total}
                </strong>{' '}
                tiêu chí
              </span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full bg-[#002b6b] transition-all duration-300 dark:bg-blue-500"
                  style={{ width: `${reviewProgress.percent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleExpandAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ChevronDown
                className={`size-3.5 transition-transform duration-200 ${isAllExpanded ? 'rotate-180' : ''}`}
              />
              {isAllExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
            </button>
          </div>
        </div>

        {selections.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Chưa có tiêu chí hoặc minh chứng nào được đính kèm vào hồ sơ này.
          </div>
        ) : (
          <div>
            {/* Table Header Columns (Desktop >= md) */}
            <div className="hidden grid-cols-12 items-center gap-3 border-b border-slate-200 bg-slate-100/70 px-5 py-2.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase md:grid dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <div className="col-span-1 text-center">STT</div>
              <div className="col-span-4">Tiêu chí xét tuyển</div>
              <div className="col-span-3">Minh chứng đã nộp & Tệp</div>
              <div className="col-span-2 text-center">Trạng thái</div>
              <div className="col-span-1 text-center">Điểm</div>
              <div className="col-span-1 text-right">Chi tiết</div>
            </div>

            {/* Accordion Rows List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selections.map((sel: any, index: number) => {
                const rowId = sel.criterionCode || String(index);
                const isExpanded = expandedRowIds.has(rowId);

                const criterion = matchingCycle?.criteria?.find(
                  (c: any) => c.code === sel.criterionCode,
                );
                const criterionName =
                  sel.criterionName ||
                  criterion?.name ||
                  (sel.criterionCode?.length > 25
                    ? `Tiêu chí xét tuyển ${index + 1}`
                    : sel.criterionCode);
                const criterionCondition =
                  sel.criterionCondition || criterion?.condition || criterion?.description || '';
                const isMandatory = sel.isMandatory || criterion?.isMandatory;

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

                const statusPill = isCritApproved ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="size-3" /> Đạt
                  </span>
                ) : hasRejectedItem ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                    <XCircle className="size-3" /> Không đạt
                  </span>
                ) : hasSupplementItem ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    <AlertCircle className="size-3" /> Cần bổ sung
                  </span>
                ) : isAppFinalized ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="size-3 text-slate-400" /> Chưa thẩm định
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    <Clock className="size-3 text-amber-600" /> Chờ duyệt
                  </span>
                );

                const reviewerComments =
                  (sel.items?.map((i: any) => i.reviewerComment).filter(Boolean) as string[]) || [];

                // Đếm tổng số tệp đính kèm trong tiêu chí
                const totalFilesCount =
                  attachedAchs?.reduce((acc: number, ach: any) => {
                    const f = ach.evidence || ach.files || [];
                    return acc + f.length;
                  }, 0) || 0;

                return (
                  <div
                    key={rowId}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    {/* Compact Row Header (Clickable) */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleRow(rowId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleRow(rowId);
                        }
                      }}
                      className="grid cursor-pointer grid-cols-12 items-center gap-3 px-5 py-3 text-xs select-none"
                    >
                      {/* 1. STT */}
                      <div className="col-span-2 text-center font-mono font-bold text-slate-400 sm:col-span-1 dark:text-slate-500">
                        {String(index + 1).padStart(2, '0')}
                      </div>

                      {/* 2. Tiêu chí xét tuyển */}
                      <div className="col-span-7 sm:col-span-6 md:col-span-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {criterionName}
                          </span>
                          {isMandatory && (
                            <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                              Bắt buộc
                            </span>
                          )}
                        </div>
                        {criterionCondition && (
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400 dark:text-slate-500">
                            {criterionCondition}
                          </p>
                        )}
                      </div>

                      {/* 3. Minh chứng tóm tắt (Desktop >= md) */}
                      <div className="hidden md:col-span-3 md:flex md:flex-wrap md:items-center md:gap-1.5">
                        {!attachedAchs || attachedAchs.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">
                            Chưa đính kèm minh chứng
                          </span>
                        ) : (
                          <>
                            {attachedAchs.slice(0, 2).map((ach: any) => (
                              <span
                                key={ach.id}
                                className="inline-flex max-w-[170px] items-center gap-1 truncate rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 text-[11px] font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                title={ach.title}
                              >
                                {ach.title}
                              </span>
                            ))}
                            {attachedAchs.length > 2 && (
                              <span className="text-[11px] text-slate-400">
                                +{attachedAchs.length - 2}
                              </span>
                            )}
                            {totalFilesCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
                                {totalFilesCount} tệp
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {/* 4. Trạng thái */}
                      <div className="col-span-3 text-right sm:text-center md:col-span-2">
                        {statusPill}
                      </div>

                      {/* 5. Điểm số (Desktop >= md) */}
                      <div className="hidden md:col-span-1 md:block md:text-center md:font-mono md:font-bold">
                        {critScore !== undefined && critScore !== null && Number(critScore) > 0 ? (
                          <span className="text-xs text-[#002b6b] dark:text-blue-400">
                            {Number(critScore).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">—</span>
                        )}
                      </div>

                      {/* 6. Chevron Expand Icon */}
                      <div className="hidden md:col-span-1 md:flex md:justify-end">
                        <ChevronDown
                          className={`size-4 text-slate-400 transition-transform duration-200 dark:text-slate-500 ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </div>
                    </div>

                    {/* Accordion Drawer Panel (Collapsed by default, revealed on click) */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-[#f8fafc]/90 px-5 py-4 text-xs dark:border-slate-800 dark:bg-slate-950/40">
                        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
                          {/* Khối 1: Chi tiết dữ liệu khai báo */}
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                              Dữ liệu khai báo & Tiêu chí
                            </span>
                            {criterionCondition && (
                              <p className="rounded-lg bg-slate-50 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <strong className="text-slate-800 dark:text-slate-100">
                                  Quy định:
                                </strong>{' '}
                                {criterionCondition}
                              </p>
                            )}
                            {!attachedAchs || attachedAchs.length === 0 ? (
                              <p className="text-slate-400 italic">Chưa có thông tin minh chứng.</p>
                            ) : (
                              <div className="space-y-2">
                                {attachedAchs.map((ach: any) => {
                                  const attrs = ach.attributes || {};
                                  const validAttrs = Object.entries(attrs).filter(
                                    ([, v]) => v !== null && v !== undefined && v !== '',
                                  );
                                  return (
                                    <div key={ach.id} className="space-y-1">
                                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                                        {ach.title}
                                      </p>
                                      {ach.level && (
                                        <p className="text-slate-600 dark:text-slate-400">
                                          Xếp loại: <strong>{ach.level}</strong>
                                        </p>
                                      )}
                                      {validAttrs.map(([k, v]) => (
                                        <p key={k} className="text-slate-600 dark:text-slate-400">
                                          {getFieldLabel(k, achievementTypes)}:{' '}
                                          <strong className="text-slate-800 dark:text-slate-200">
                                            {String(v)}
                                          </strong>
                                        </p>
                                      ))}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Khối 2: Tệp minh chứng đính kèm (File Chips) */}
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                              Tệp minh chứng đính kèm ({totalFilesCount})
                            </span>
                            {totalFilesCount === 0 ? (
                              <p className="text-slate-400 italic">Không có tệp đính kèm nào.</p>
                            ) : (
                              <div className="space-y-2">
                                {attachedAchs?.map((ach: any) => {
                                  const files = ach.evidence || ach.files || [];
                                  return files.map((file: any) => {
                                    const fileId = file.fileId || file.id || file._id;
                                    const fileName =
                                      file.originalName || file.name || 'Minh chứng đính kèm';
                                    const isLoading = loadingPreviewId === fileId;

                                    return (
                                      <div
                                        key={fileId}
                                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-700 dark:bg-slate-800/60"
                                      >
                                        <div className="flex min-w-0 items-center gap-2">
                                          <FileText className="size-4 shrink-0 text-[#002b6b] dark:text-blue-400" />
                                          <span
                                            className="truncate text-[11.5px] font-medium text-slate-800 dark:text-slate-200"
                                            title={fileName}
                                          >
                                            {fileName}
                                          </span>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <button
                                            type="button"
                                            disabled={isLoading}
                                            onClick={() =>
                                              handlePreviewFile({ fileId, originalName: fileName })
                                            }
                                            className="grid size-6 place-items-center rounded text-slate-500 hover:bg-blue-100 hover:text-[#002b6b] dark:text-slate-400 dark:hover:bg-blue-950 dark:hover:text-blue-300"
                                            title="Xem trước"
                                          >
                                            {isLoading ? (
                                              <LoaderCircle className="size-3 animate-spin text-[#002b6b] dark:text-blue-400" />
                                            ) : (
                                              <Eye className="size-3" />
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDownloadFile({ fileId, originalName: fileName })
                                            }
                                            className="grid size-6 place-items-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                                            title="Tải xuống"
                                          >
                                            <Download className="size-3" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  });
                                })}
                              </div>
                            )}
                          </div>

                          {/* Khối 3: Đánh giá & Nhận xét của Hội đồng */}
                          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                              Đánh giá của Hội đồng
                            </span>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400">
                                Điểm thẩm định:
                              </span>
                              {critScore !== undefined &&
                              critScore !== null &&
                              Number(critScore) > 0 ? (
                                <span className="font-mono text-sm font-bold text-[#002b6b] dark:text-blue-400">
                                  {Number(critScore).toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">Chưa chấm</span>
                              )}
                            </div>

                            <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                              <span className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                                Nhận xét:
                              </span>
                              {reviewerComments.length > 0 ? (
                                <div className="space-y-1.5">
                                  {reviewerComments.map((cmt, cIdx) => (
                                    <p
                                      key={cIdx}
                                      className="rounded-lg border border-amber-200/80 bg-amber-50/80 p-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                                    >
                                      {cmt}
                                    </p>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-slate-400 italic">
                                  Chưa có nhận xét của hội đồng thẩm định.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
