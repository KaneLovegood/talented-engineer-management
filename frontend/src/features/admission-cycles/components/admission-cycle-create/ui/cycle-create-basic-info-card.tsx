'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';

import {
  type AdmissionCycleType,
  type CycleCreationOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleCreateBasicInfoCardProps {
  allowPaperSubmission: boolean;
  description: string;
  isLoadingOptions: boolean;
  isQuotaBelowProgram: boolean;
  isRefreshing: boolean;
  isRosterCycle: boolean;
  name: string;
  onAllowPaperSubmissionChange: (value: boolean) => void;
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
  description,
  isLoadingOptions,
  isQuotaBelowProgram,
  isRefreshing,
  isRosterCycle,
  name,
  onAllowPaperSubmissionChange,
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
            {/* Mô tả / ghi chú */}
            <div>
              <label className="block text-xs font-semibold text-slate-700" htmlFor="cycle-note">
                MÔ TẢ / GHI CHÚ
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
