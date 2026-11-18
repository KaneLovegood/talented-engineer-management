'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import Link from 'next/link';

import {
  type AdmissionCycleType,
  type CycleCreationOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';

interface CycleCreateBasicInfoCardProps {
  allowPaperSubmission: boolean;
  applicationFormTemplateId: string;
  admissionFormTemplates: TemplateLibraryItem[];
  studyPlanTemplates: TemplateLibraryItem[];
  studyPlanTemplateId: string;
  description: string;
  isLoadingOptions: boolean;
  isQuotaBelowProgram: boolean;
  isRefreshing: boolean;
  isRosterCycle: boolean;
  name: string;
  onAllowPaperSubmissionChange: (value: boolean) => void;
  onApplicationFormTemplateChange: (value: string) => void;
  onStudyPlanTemplateChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onProgramChange: (programId: string) => void;
  onQuotaChange: (value: string) => void;
  onTypeChange: (type: AdmissionCycleType) => void;
  options: CycleCreationOption[];
  programId: string;
  programQuota: number | null;
  quota: string;
  type: AdmissionCycleType;
}

export function CycleCreateBasicInfoCard({
  allowPaperSubmission,
  applicationFormTemplateId,
  admissionFormTemplates,
  studyPlanTemplates,
  studyPlanTemplateId,
  description,
  isLoadingOptions,
  isQuotaBelowProgram,
  isRefreshing,
  isRosterCycle,
  name,
  onAllowPaperSubmissionChange,
  onApplicationFormTemplateChange,
  onStudyPlanTemplateChange,
  onDescriptionChange,
  onNameChange,
  onProgramChange,
  onQuotaChange,
  onTypeChange,
  options,
  programId,
  programQuota,
  quota,
  type,
}: CycleCreateBasicInfoCardProps) {
  const openChildTab = useOpenChildWorkspaceTab();

  const handleOpenTemplatesTab = (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.ctrlKey && !event.metaKey && event.button === 0) {
      event.preventDefault();
      openChildTab(href);
    }
  };

  return (
    <div className="flex h-full flex-col lg:col-span-7">
      {/* Card: Thông tin cơ bản */}
      <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div>
          <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
            Thông tin cơ bản
          </h2>

          <div className="mt-4 space-y-4 sm:space-y-4.5">
            {/* Row 1: Chương trình & Loại đợt */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label
                    className="block text-xs font-semibold text-slate-700"
                    htmlFor="cycle-program"
                  >
                    ÁP DỤNG CHO CHƯƠNG TRÌNH HỌC <span className="text-rose-600">*</span>
                  </label>
                  {isRefreshing && (
                    <span className="text-accent flex items-center gap-1 text-[11px] font-medium">
                      <RefreshCw className="size-3 animate-spin" /> Đang đồng bộ...
                    </span>
                  )}
                </div>
                <select
                  id="cycle-program"
                  value={programId}
                  onChange={(e) => onProgramChange(e.target.value)}
                  disabled={isLoadingOptions && options.length === 0}
                  className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">-- Chọn chương trình trong phạm vi quản lý --</option>
                  {options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} ({opt.entryCohortCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="cycle-type">
                  LOẠI ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <select
                  id="cycle-type"
                  value={type}
                  onChange={(e) => onTypeChange(e.target.value as AdmissionCycleType)}
                  className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none"
                >
                  {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                    <option key={value} value={value}>
                      {REVIEW_CYCLE_TYPE_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Tên & Chỉ tiêu */}
            <div className={`grid gap-4 ${isRosterCycle ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
              <div className={isRosterCycle ? 'sm:col-span-1' : 'sm:col-span-2'}>
                <label className="block text-xs font-semibold text-slate-700" htmlFor="cycle-name">
                  TÊN ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder="Tự sinh khi chọn chương trình"
                  className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none"
                />
              </div>

              {!isRosterCycle && (
                <div>
                  <label
                    className="block text-xs font-semibold text-slate-700"
                    htmlFor="cycle-quota"
                  >
                    CHỈ TIÊU TUYỂN (SV)
                  </label>
                  <input
                    id="cycle-quota"
                    type="number"
                    min={1}
                    value={quota}
                    onChange={(e) => onQuotaChange(e.target.value)}
                    placeholder="VD: 20"
                    className={`mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 outline-none ${
                      isQuotaBelowProgram
                        ? 'border-amber-400 focus:border-amber-500'
                        : 'focus:border-accent border-slate-200'
                    }`}
                  />
                  {isQuotaBelowProgram ? (
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-600">
                      <AlertCircle className="size-3.5 shrink-0" />
                      <span>Chỉ tiêu thấp hơn chỉ tiêu chương trình ({programQuota} SV)</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Tự sinh theo chỉ tiêu của chương trình
                    </p>
                  )}
                </div>
              )}
            </div>
            {/* Mô tả */}
            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="cycle-note">
                MÔ TẢ
              </label>
              <textarea
                id="cycle-note"
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
                rows={3}
                placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
                className="focus:border-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none"
              />
            </div>

            {!isRosterCycle && (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label
                    className="block text-xs font-semibold text-slate-700"
                    htmlFor="cycle-application-form-template"
                  >
                    MẪU ĐƠN XÉT TUYỂN
                  </label>
                  <Link
                    href="/dashboard/templates?type=ADMISSION_FORM"
                    onClick={handleOpenTemplatesTab('/dashboard/templates?type=ADMISSION_FORM')}
                    className="text-drive-blue text-xs font-semibold hover:underline"
                  >
                    Mở thư viện mẫu
                  </Link>
                </div>
                <select
                  id="cycle-application-form-template"
                  value={applicationFormTemplateId}
                  onChange={(event) => onApplicationFormTemplateChange(event.target.value)}
                  className="text-drive-text-main focus:border-drive-blue focus:ring-drive-blue/15 mt-1.5 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm shadow-2xs transition outline-none focus:ring-2"
                >
                  <option value="">Dùng mẫu mặc định</option>
                  {admissionFormTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Đợt tuyển sinh lưu một bản chụp riêng; chỉnh sửa mẫu sau này không đổi đơn đã tạo.
                </p>
              </div>
            )}

            {!isRosterCycle && (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label
                    className="block text-xs font-semibold text-slate-700"
                    htmlFor="cycle-study-plan-template"
                  >
                    MẪU KẾ HOẠCH HỌC TẬP
                  </label>
                  <Link
                    href="/dashboard/templates?type=STUDENT_DECLARATION"
                    onClick={handleOpenTemplatesTab(
                      '/dashboard/templates?type=STUDENT_DECLARATION',
                    )}
                    className="text-drive-blue text-xs font-semibold hover:underline"
                  >
                    Mở thư viện mẫu
                  </Link>
                </div>
                <select
                  id="cycle-study-plan-template"
                  value={studyPlanTemplateId}
                  onChange={(event) => onStudyPlanTemplateChange(event.target.value)}
                  className="text-drive-text-main focus:border-drive-blue focus:ring-drive-blue/15 mt-1.5 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm shadow-2xs transition outline-none focus:ring-2"
                >
                  <option value="">Dùng mẫu kế hoạch hiện tại</option>
                  {studyPlanTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Đợt tuyển sinh lưu một bản chụp riêng của mẫu kế hoạch đã chọn.
                </p>
              </div>
            )}

            {/* Paper submission */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
              <input
                type="checkbox"
                id="allowPaperSubmission"
                checked={allowPaperSubmission}
                onChange={(e) => onAllowPaperSubmissionChange(e.target.checked)}
                className="text-accent focus:ring-accent size-4 rounded border-slate-300"
              />
              <label
                htmlFor="allowPaperSubmission"
                className="cursor-pointer text-xs leading-relaxed text-slate-700 sm:text-sm"
              >
                <span className="font-bold text-slate-900">Cho phép nộp hồ sơ giấy tại Khoa:</span>{' '}
                Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa để cán bộ tiếp nhận.
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
