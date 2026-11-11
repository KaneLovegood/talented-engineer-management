'use client';

import { Lock, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { DriveSurface } from '@/components/ui/drive-surface';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { SuggestionBulb } from '@/features/programs/components/program-detail/ui/suggestion-bulb';
import type { MajorOption } from '@/features/programs/types/programs.types';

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

  const selectedFacultyObj = facultyOptions.find((f) => f.value === selectedFacultyCode);

  return (
    <DriveSurface className="p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-12">
        {/* 1. Khoa */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            <span>Khoa</span>
            <span className="text-rose-500">*</span>
            {!isSystemAdministrator && (
              <SimpleTooltip content="Khoa trực thuộc theo tài khoản của bạn" side="top">
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Lock className="size-3" />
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
              <div className="mt-2">
                <SearchableSelect
                  options={facultyOptions}
                  value={selectedFacultyCode}
                  onChange={(val) => {
                    onFacultyChange(val);
                    onClearError();
                  }}
                  placeholder="Chọn khoa / viện"
                  searchPlaceholder="Tìm kiếm khoa / viện..."
                  required
                />
              </div>
              {selectedFacultyCode && (
                <p className="mt-1 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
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

          <div className="mt-2">
            <Select
              required
              value={majorCode}
              onChange={(e) => {
                onMajorChange(e.target.value);
                onClearError();
              }}
              disabled={!selectedFacultyCode || availableMajors.length === 0}
              className="focus:border-drive-blue h-10 w-full rounded-xl border-slate-300 text-sm font-medium focus:border-2 focus:ring-0 dark:border-slate-700 dark:bg-slate-900/50"
            >
              <option value="" disabled>
                {majorSelectPlaceholder}
              </option>
              {availableMajors.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.code})
                </option>
              ))}
            </Select>
          </div>
          {majorCode && (
            <p className="mt-1 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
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

          <div className="relative mt-2">
            <InputGroup
              id="program-cohort-input"
              className={`focus-within:border-drive-blue h-10 rounded-xl border-slate-300 transition-all duration-300 focus-within:border-2 dark:border-slate-700 ${
                highlightedField === 'cohort'
                  ? 'border-amber-500 bg-amber-50/40 ring-4 ring-amber-400/80'
                  : suggestions.suggestedCohort && suggestions.suggestedCohort !== entryCohortNumber
                    ? 'border-amber-300 bg-amber-50/30'
                    : ''
              }`}
            >
              <InputAddon className="text-drive-blue rounded-l-xl text-sm font-semibold">
                K
              </InputAddon>
              <InputGroupInput
                type="number"
                min="1"
                required
                value={entryCohortNumber}
                onChange={(e) => {
                  onEntryCohortChange(e.target.value);
                  onClearError();
                }}
                placeholder="21"
                aria-label="Khóa tuyển sinh"
                className={`h-10 text-sm font-semibold ${
                  suggestions.suggestedCohort && suggestions.suggestedCohort !== entryCohortNumber
                    ? 'pr-8'
                    : ''
                }`}
              />
            </InputGroup>
            {suggestions.suggestedCohort && suggestions.suggestedCohort !== entryCohortNumber && (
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
            <span className="ml-auto font-mono text-[11px] text-slate-400">
              {isCodeCustomized ? 'Tùy chỉnh' : 'Tự động sinh'}
            </span>
          </div>

          <div className="relative mt-2">
            <Input
              id="program-code-input"
              required
              value={code}
              onChange={(e) => {
                onCodeChange(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                onClearError();
              }}
              placeholder="Tự sinh khi đủ thông tin"
              aria-label="Mã chương trình"
              className={`focus:border-drive-blue h-10 rounded-xl border-slate-300 font-mono text-sm font-semibold tracking-wider transition-all duration-300 focus:border-2 focus:ring-0 dark:border-slate-700 dark:bg-slate-900/50 ${
                highlightedField === 'code'
                  ? 'border-amber-500 bg-amber-50/40 ring-4 ring-amber-400/80'
                  : suggestions.suggestedCode && suggestions.suggestedCode !== code
                    ? 'border-amber-300 bg-amber-50/30'
                    : ''
              } pr-20`}
            />
            <div className="absolute top-1/2 right-1.5 z-20 flex -translate-y-1/2 items-center gap-1">
              {isCodeCustomized && (
                <SimpleTooltip content="Đặt lại mã tự động sinh (Khoa_Ngành_K)" side="top">
                  <button
                    type="button"
                    onClick={onResetToAutoCode}
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="size-3.5" />
                  </button>
                </SimpleTooltip>
              )}
              {code && <CopyButton value={code} label="Sao chép mã chương trình" />}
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

      {/* Đường phân cách */}
      <div className="my-6 border-t border-slate-200/80 dark:border-slate-800" />

      {/* Mô tả */}
      <div
        id="program-description-card"
        className={`transition-all duration-300 ${
          highlightedField === 'description' ? 'rounded-xl ring-4 ring-amber-400/80' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            <span>Mô tả</span>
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
          </div>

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

        <div className="mt-2">
          <textarea
            id="program-description-textarea"
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
            className={`focus:border-drive-blue min-h-[90px] w-full rounded-xl border p-3 text-sm leading-relaxed text-slate-900 transition-colors focus:border-2 focus:ring-0 focus:outline-none dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-100 ${
              suggestions.isDescriptionMismatched
                ? 'border-amber-300 bg-white dark:bg-slate-900'
                : 'border-slate-300/80'
            }`}
          />
        </div>
      </div>
    </DriveSurface>
  );
}
