'use client';

import { AlertTriangle, ChevronUp, Eye, User } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { CriterionScoringRulesView } from '@/features/achievements/components/criterion-scoring-rules-view';
import {
  buildStudentProfileUpdateHref,
  type RequiredStudentContactField,
} from '@/features/users/lib/student-profile-highlight';

interface StepperCriteriaPanelProps {
  criteria: any[];
  cycle: any;
  expandedCriteria: Record<string, boolean>;
  hasClass: boolean;
  hasDob: boolean;
  hasPhone: boolean;
  mandatoryCount: number;
  onToggleCriterion: (code: string) => void;
  profileBlocked: boolean;
  profileIsLoading: boolean;
}

// Tab thông tin đợt + lưới tiêu chí đánh giá, tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperCriteriaPanel({
  criteria,
  cycle,
  expandedCriteria,
  hasClass,
  hasDob,
  hasPhone,
  mandatoryCount,
  onToggleCriterion,
  profileBlocked,
  profileIsLoading,
}: StepperCriteriaPanelProps) {
  const missingFields: RequiredStudentContactField[] = [
    !hasClass && 'className',
    !hasPhone && 'phone',
    !hasDob && 'dateOfBirth',
  ].filter((field): field is RequiredStudentContactField => Boolean(field));
  const profileUpdateHref = buildStudentProfileUpdateHref(missingFields);

  return (
    <div className="space-y-6">
      {!profileIsLoading && profileBlocked && (
        <DismissibleNotice
          role="alert"
          dismissKey={missingFields.join(',')}
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div className="flex-1 space-y-1.5">
              <h4 className="text-sm font-bold text-amber-900">
                Cần cập nhật thông tin cá nhân trước khi nộp hồ sơ xét tuyển
              </h4>
              <p className="text-xs leading-relaxed text-amber-800">
                Để nộp hồ sơ xét tuyển vào đợt này, bạn cần cập nhật đầy đủ các thông tin bắt buộc (
                {[
                  !hasPhone && 'Số điện thoại',
                  !hasDob && 'Ngày sinh',
                  !hasClass && 'Lớp sinh hoạt',
                ]
                  .filter(Boolean)
                  .join(', ')}
                ) tại trang Hồ sơ cá nhân. Hiện tại bạn chỉ có thể xem chi tiết thông tin và danh
                sách các tiêu chí đánh giá của đợt xét tuyển.
              </p>
              <div className="pt-1">
                <Link href={profileUpdateHref}>
                  <Button
                    size="sm"
                    className="cursor-pointer bg-amber-600 font-semibold text-white shadow-xs hover:bg-amber-700"
                  >
                    <User className="mr-1.5 size-4" /> Cập nhật thông tin cá nhân ngay
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </DismissibleNotice>
      )}

      {/* Overview Card */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
        <p className="font-semibold text-slate-900">{cycle.scoringRuleSet.title}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          Đợt xét tuyển gồm <strong>{criteria.length} tiêu chí</strong>, trong đó có{' '}
          <strong className="text-amber-700">{mandatoryCount} tiêu chí bắt buộc</strong>.
          {cycle.allowPaperSubmission
            ? ' Đợt này hỗ trợ cả hình thức nộp trực tuyến lẫn in nộp đơn giấy tại Văn phòng Khoa.'
            : ' Đợt này chỉ nhận hồ sơ trực tuyến.'}
        </p>
      </div>

      {/* Criteria Cards Grid */}
      <div>
        <h3 className="text-sm font-bold tracking-wider text-slate-500 uppercase">
          Danh sách các tiêu chí đánh giá
        </h3>
        <div className="mt-3 grid gap-3">
          {criteria.map((criterion, idx) => {
            const isExpanded = Boolean(expandedCriteria[criterion.code]);
            return (
              <div
                key={criterion.code}
                className={`shadow-3xs rounded-xl border bg-white p-4 transition-all duration-200 ${
                  isExpanded
                    ? 'border-accent/40 ring-accent/20 shadow-xs ring-1'
                    : 'hover:border-accent/40 border-slate-200 hover:shadow-2xs'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-6 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {idx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-slate-900">{criterion.name}</h4>
                    {criterion.isMandatory ? (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                        Bắt buộc
                      </span>
                    ) : (
                      <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Tùy chọn
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleCriterion(criterion.code)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-all ${
                        isExpanded
                          ? 'border-accent bg-accent text-white shadow-2xs'
                          : 'text-accent hover:border-accent hover:bg-accent-soft border-slate-200 bg-white'
                      }`}
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="size-3.5" /> Thu gọn
                        </>
                      ) : (
                        <>
                          <Eye className="size-3.5" /> Xem chi tiết
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Expandable Details Panel */}
                {isExpanded && (
                  <div className="border-t border-slate-100 pt-3">
                    <CriterionScoringRulesView criterion={criterion} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
