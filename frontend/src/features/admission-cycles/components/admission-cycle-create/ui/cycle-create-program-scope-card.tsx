'use client';

import { AlertCircle } from 'lucide-react';

import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import type {
  AdmissionCycleType,
  CycleCreationProgramItem,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

import type { CycleProgramPickerState } from '../hooks/use-cycle-program-picker';
import { CycleProgramCombobox, type SelectedProgramSummary } from './cycle-program-combobox';

const TYPE_OPTIONS: Array<{ caption: string; label: string; value: AdmissionCycleType }> = [
  {
    caption: 'Tuyển sinh viên mới vào chương trình KSTN',
    label: 'Tuyển đầu vào',
    value: 'ADMISSION',
  },
  {
    caption: 'Xét chuyển tiếp sinh viên đang học lên năm tiếp theo',
    label: 'Xét lên lớp',
    value: 'PROMOTION',
  },
  {
    caption: 'Xét công nhận hoàn thành toàn khóa chương trình',
    label: 'Hoàn thành',
    value: 'COMPLETION',
  },
];

interface CycleCreateProgramScopeCardProps {
  allowPaperSubmission: boolean;
  isQuotaBelowProgram: boolean;
  isRosterCycle: boolean;
  onAllowPaperSubmissionChange: (value: boolean) => void;
  onQuotaChange: (value: string) => void;
  onSelectProgram: (program: CycleCreationProgramItem) => void;
  onSelectType: (type: AdmissionCycleType) => void;
  picker: CycleProgramPickerState;
  programId: string;
  programQuota: number | null;
  quota: string;
  selectedSummary: SelectedProgramSummary | null;
  type: AdmissionCycleType;
}

/**
 * Concept G Band 1 for Create mode:
 * Left label rail "Chương trình áp dụng *" / "Loại đợt & chỉ tiêu";
 * Right axis: Line 1 Program combobox + Quota input, Line 2 Segmented Cycle Type + Paper toggle.
 */
export function CycleCreateProgramScopeCard({
  allowPaperSubmission,
  isQuotaBelowProgram,
  isRosterCycle,
  onAllowPaperSubmissionChange,
  onQuotaChange,
  onSelectProgram,
  onSelectType,
  picker,
  programId,
  programQuota,
  quota,
  selectedSummary,
  type,
}: CycleCreateProgramScopeCardProps) {
  return (
    <CycleFormBand title="Chương trình áp dụng" caption="Loại đợt & chỉ tiêu" required>
      <div className="space-y-3">
        {/* Line 1: Program Combobox + Compact Quota */}
        <div
          className={cn(
            'grid grid-cols-1 gap-3',
            !isRosterCycle && 'sm:grid-cols-[minmax(0,1fr)_12rem]',
          )}
        >
          <CycleProgramCombobox
            onSelectProgram={onSelectProgram}
            picker={picker}
            programId={programId}
            selectedSummary={selectedSummary}
          />

          {!isRosterCycle && (
            <div>
              <div
                className={cn(
                  'flex min-h-10.5 items-center gap-2 rounded-xl border bg-white px-3 transition-colors dark:bg-neutral-900',
                  isQuotaBelowProgram
                    ? 'border-amber-400 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/15'
                    : 'focus-within:border-drive-blue border-slate-300 focus-within:ring-2 focus-within:ring-blue-500/15 hover:border-slate-400 dark:border-neutral-700',
                )}
              >
                <label
                  htmlFor="cycle-quota"
                  className="shrink-0 text-xs font-medium text-slate-500 dark:text-neutral-400"
                >
                  Chỉ tiêu (SV):
                </label>
                <input
                  id="cycle-quota"
                  type="number"
                  min={1}
                  value={quota}
                  onChange={(event) => onQuotaChange(event.target.value)}
                  placeholder="∞"
                  className="w-full min-w-0 bg-transparent text-sm font-semibold text-slate-900 tabular-nums outline-none dark:text-neutral-100"
                />
              </div>
              {isQuotaBelowProgram && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>Thấp hơn CT ({programQuota} SV)</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Line 2: 3-Tab Segmented Cycle Type + Paper Submission Checkbox */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
          <div
            id="cycle-type"
            role="radiogroup"
            aria-label="Loại đợt xét duyệt"
            className="bg-drive-card inline-grid grid-cols-3 gap-1 rounded-full border border-slate-200/80 p-1 dark:border-neutral-700 dark:bg-neutral-800/80"
          >
            {TYPE_OPTIONS.map((item) => {
              const isSelected = type === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  title={item.caption}
                  onClick={() => onSelectType(item.value)}
                  className={cn(
                    'flex min-h-8.5 cursor-pointer items-center justify-center rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-all',
                    isSelected
                      ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs dark:bg-blue-950/90 dark:text-blue-200'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700/50 dark:hover:text-neutral-100',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <label
            htmlFor="allowPaperSubmission"
            title="Mặc định luôn hỗ trợ nộp trực tuyến. Bật tùy chọn này để nhận thêm hồ sơ giấy trực tiếp tại Văn phòng Khoa."
            className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 select-none dark:text-neutral-200"
          >
            <input
              type="checkbox"
              id="allowPaperSubmission"
              checked={allowPaperSubmission}
              onChange={(event) => onAllowPaperSubmissionChange(event.target.checked)}
              className="text-drive-blue focus:ring-drive-blue size-4 shrink-0 rounded border-slate-300 dark:border-neutral-600"
            />
            <span>Nhận hồ sơ bản giấy</span>
          </label>
        </div>
      </div>
    </CycleFormBand>
  );
}
