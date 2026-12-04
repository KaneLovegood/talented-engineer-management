'use client';

import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import {
  MaterialExpandLessIcon,
  MaterialExpandMoreIcon,
  MaterialLockIcon,
  MaterialRefreshIcon,
} from '@/components/ui/material-icons';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import { SuggestionBulb } from '@/features/programs/components/program-detail/ui/suggestion-bulb';
import type { MajorOption } from '@/features/programs/types/programs.types';
import { useNumberInputWheel } from '@/lib/number-input-wheel';
import { cn } from '@/lib/utils';

interface ProgramCreateAttributeTilesProps {
  availableMajors: MajorOption[];
  code: string;
  description: string;
  entryCohortNumber: string;
  facultyOptions: Array<{ label: string; sublabel: string; value: string }>;
  highlightedField?: string | null;
  isCodeCustomized: boolean;
  isSystemAdministrator: boolean;
  majorCode: string;
  onClearError: () => void;
  onCodeChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onEntryCohortChange: (value: string) => void;
  onFacultyChange: (value: string) => void;
  onMajorChange: (value: string) => void;
  onQuickFillDescription?: () => void;
  onResetToAutoCode: () => void;
  selectedFacultyCode: string;
  suggestions: {
    isDescriptionMismatched?: boolean;
    suggestedCode?: string;
    suggestedCohort?: string;
    suggestedDescription?: string;
  };
}

export function ProgramCreateAttributeTiles({
  availableMajors,
  code,
  description,
  entryCohortNumber,
  facultyOptions,
  highlightedField,
  isCodeCustomized,
  isSystemAdministrator,
  majorCode,
  onClearError,
  onCodeChange,
  onDescriptionChange,
  onEntryCohortChange,
  onFacultyChange,
  onMajorChange,
  onQuickFillDescription,
  onResetToAutoCode,
  selectedFacultyCode,
  suggestions,
}: ProgramCreateAttributeTilesProps) {
  let majorSelectPlaceholder = 'Chọn ngành';
  if (!selectedFacultyCode) {
    majorSelectPlaceholder = 'Vui lòng chọn khoa trước';
  } else if (availableMajors.length === 0) {
    majorSelectPlaceholder = 'Không có ngành thuộc khoa này';
  }

  const cohortInputRef = useNumberInputWheel<HTMLDivElement>();
  const selectedFacultyObj = facultyOptions.find((f) => f.value === selectedFacultyCode);

  const majorOptions = useMemo(
    () =>
      availableMajors.map((m) => ({
        label: m.name,
        sublabel: m.code,
        value: m.code,
      })),
    [availableMajors],
  );

  const stepCohort = (delta: number) => {
    const current = Number(entryCohortNumber);
    const next =
      entryCohortNumber.trim() !== '' && Number.isFinite(current)
        ? Math.max(1, current + delta)
        : 1;
    onEntryCohortChange(String(next));
    onClearError();
  };

  return (
    <>
      <CycleFormBand title="Thông tin chung" caption="Đơn vị quản lý & mã chương trình">
        <div className="bg-drive-card/60 rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60">
          <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-10">
            {/* 1. Khoa */}
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                <span>Khoa</span>
                <span className="text-rose-500">*</span>
                {!isSystemAdministrator && (
                  <SimpleTooltip content="Khoa trực thuộc theo tài khoản của bạn" side="top">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <MaterialLockIcon className="size-3" />
                      <span className="text-[11px] italic">(Đơn vị của bạn)</span>
                    </span>
                  </SimpleTooltip>
                )}
              </div>

              {!isSystemAdministrator ? (
                <>
                  <p
                    className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100"
                    title={selectedFacultyObj?.label}
                  >
                    {selectedFacultyObj?.label?.replace(/^Khoa\s+/i, '') ||
                      selectedFacultyObj?.label ||
                      selectedFacultyCode}
                  </p>
                  {selectedFacultyCode && (
                    <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
                      {selectedFacultyCode}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="mt-1">
                    <SearchableSelect
                      options={facultyOptions}
                      value={selectedFacultyCode}
                      onChange={(val) => {
                        onFacultyChange(val);
                        onClearError();
                      }}
                      placeholder="Chọn khoa / viện"
                      searchPlaceholder="Tìm kiếm khoa / viện..."
                      variant="plain"
                      formatSelectedLabel={(opt) => opt.label.replace(/^Khoa\s+/i, '')}
                      required
                    />
                  </div>
                  {selectedFacultyCode && (
                    <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
                      {selectedFacultyCode}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* 2. Ngành */}
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                <span>Ngành</span>
                <span className="text-rose-500">*</span>
              </div>

              <div className="mt-1">
                <SearchableSelect
                  options={majorOptions}
                  value={majorCode}
                  onChange={(val) => {
                    onMajorChange(val);
                    onClearError();
                  }}
                  disabled={!selectedFacultyCode || availableMajors.length === 0}
                  placeholder={majorSelectPlaceholder}
                  searchPlaceholder="Tìm kiếm ngành..."
                  variant="plain"
                  required
                />
              </div>
              {majorCode && (
                <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
                  {majorCode}
                </p>
              )}
            </div>

            {/* 3. Khóa tuyển sinh */}
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                <span>Khóa tuyển sinh</span>
                <span className="text-rose-500">*</span>
              </div>

              <div className="relative mt-1">
                <div ref={cohortInputRef} className="group inline-flex items-center">
                  <span className="mr-1.5 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                    K:
                  </span>
                  <input
                    id="program-cohort-input"
                    type="number"
                    min="1"
                    required
                    value={entryCohortNumber}
                    onChange={(e) => {
                      onEntryCohortChange(e.target.value);
                      onClearError();
                    }}
                    placeholder=""
                    aria-label="Khóa tuyển sinh"
                    className={cn(
                      'focus:border-drive-blue dark:focus:border-drive-blue w-12 [appearance:textfield] border-0 border-b border-slate-300 bg-transparent pb-0.5 text-center font-bold text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-lg dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-500 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                      highlightedField === 'cohort'
                        ? 'rounded-xs border-amber-400 bg-amber-50/50'
                        : suggestions.suggestedCohort &&
                            suggestions.suggestedCohort !== entryCohortNumber
                          ? 'pr-5'
                          : '',
                    )}
                  />
                  <div className="ml-1 flex flex-col opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => stepCohort(1)}
                      aria-label="Tăng khóa tuyển sinh"
                      className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded-xs text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <MaterialExpandLessIcon className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => stepCohort(-1)}
                      aria-label="Giảm khóa tuyển sinh"
                      className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded-xs text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <MaterialExpandMoreIcon className="size-3.5" />
                    </button>
                  </div>
                </div>
                {suggestions.suggestedCohort &&
                  suggestions.suggestedCohort !== entryCohortNumber && (
                    <div className="absolute top-1/2 right-1.5 z-20 -translate-y-1/2">
                      <SuggestionBulb
                        title="Xem gợi ý khóa áp dụng"
                        label={
                          <>
                            Gợi ý:{' '}
                            <strong className="font-semibold text-slate-900">
                              Khóa K{suggestions.suggestedCohort}
                            </strong>
                          </>
                        }
                        onApply={() => {
                          if (suggestions.suggestedCohort) {
                            onEntryCohortChange(suggestions.suggestedCohort);
                            onClearError();
                          }
                        }}
                      />
                    </div>
                  )}
              </div>
            </div>

            {/* 4. Mã chương trình */}
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                <span>Mã chương trình</span>
                <span className="text-rose-500">*</span>
                {isCodeCustomized && (
                  <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                    (Tùy chỉnh)
                  </span>
                )}
              </div>

              <div className="relative mt-1">
                <div className="flex items-center gap-2">
                  <input
                    id="program-code-input"
                    type="text"
                    required
                    value={code}
                    onChange={(e) => {
                      onCodeChange(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                      onClearError();
                    }}
                    placeholder="Tự sinh khi đủ thông tin"
                    aria-label="Mã chương trình"
                    className={cn(
                      'focus:border-drive-blue dark:focus:border-drive-blue border-0 border-b border-slate-300 bg-transparent pb-0.5 font-mono text-base font-bold tracking-wider text-slate-900 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-lg dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-500',
                      highlightedField === 'code' && 'rounded-xs border-amber-400 bg-amber-50/50',
                      code
                        ? 'w-auto max-w-full min-w-[140px] sm:max-w-[280px]'
                        : 'w-full max-w-[260px]',
                    )}
                  />
                  {code && <CopyButton value={code} label="Sao chép mã chương trình" />}
                  {isCodeCustomized && (
                    <SimpleTooltip content="Đặt lại mã tự động sinh (Khoa_Ngành_K)" side="top">
                      <button
                        type="button"
                        onClick={onResetToAutoCode}
                        aria-label="Đặt lại mã chương trình tự sinh"
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      >
                        <MaterialRefreshIcon className="size-3.5" />
                      </button>
                    </SimpleTooltip>
                  )}
                  {suggestions.suggestedCode && suggestions.suggestedCode !== code && (
                    <SuggestionBulb
                      title="Xem gợi ý mã chương trình"
                      minWidth="min-w-[240px]"
                      label={
                        <>
                          Gợi ý:{' '}
                          <strong className="font-mono font-semibold text-slate-900">
                            {suggestions.suggestedCode}
                          </strong>
                        </>
                      }
                      onApply={() => {
                        if (suggestions.suggestedCode) {
                          onCodeChange(suggestions.suggestedCode);
                          onClearError();
                        }
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </CycleFormBand>

      <CycleFormBand
        title="Mô tả"
        caption="Mục tiêu & định hướng đào tạo"
        labelFor="program-description-textarea"
      >
        <div
          id="program-description-card"
          className={cn(
            'bg-drive-card/55 rounded-2xl p-4 transition-colors focus-within:bg-white focus-within:shadow-xs dark:bg-neutral-800/50 dark:focus-within:bg-neutral-900',
            highlightedField === 'description' && 'ring-4 ring-amber-400/80',
          )}
        >
          {(onQuickFillDescription ||
            (suggestions.isDescriptionMismatched && suggestions.suggestedDescription)) && (
            <div className="mb-2 flex items-center justify-end gap-2">
              {suggestions.isDescriptionMismatched && suggestions.suggestedDescription && (
                <SuggestionBulb
                  title="Xem gợi ý mô tả đồng bộ"
                  minWidth="min-w-[280px]"
                  label={
                    <>
                      Gợi ý đồng bộ theo khóa K{entryCohortNumber}:{' '}
                      <span className="mt-1 block font-normal text-slate-700 italic dark:text-slate-300">
                        {suggestions.suggestedDescription}
                      </span>
                    </>
                  }
                  onApply={() => {
                    if (suggestions.suggestedDescription) {
                      onDescriptionChange(suggestions.suggestedDescription);
                      onClearError();
                    }
                  }}
                />
              )}
              {onQuickFillDescription && (
                <Button
                  type="button"
                  onClick={onQuickFillDescription}
                  variant="drive-tonal"
                  shape="pill"
                  size="sm"
                  className="px-3.5 font-semibold"
                  title="Điền nhanh mô tả theo thông tin chương trình"
                >
                  Điền nhanh
                </Button>
              )}
            </div>
          )}

          <textarea
            id="program-description-textarea"
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Chưa có mô tả cho chương trình này (nhấn để nhập hoặc bấm 'Điền nhanh')..."
            className={cn(
              'min-h-[60px] w-full resize-none border-0 bg-transparent p-0 text-sm leading-relaxed text-slate-700 placeholder:text-slate-400 placeholder:italic focus:ring-0 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500',
              suggestions.isDescriptionMismatched &&
                'rounded bg-amber-50/40 p-1.5 ring-2 ring-amber-300',
            )}
          />
        </div>
      </CycleFormBand>
    </>
  );
}
