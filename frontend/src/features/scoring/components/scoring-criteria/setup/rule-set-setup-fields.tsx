'use client';

import { ChevronDown, ChevronUp, Copy } from 'lucide-react';
import { useMemo } from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import type { MajorOption } from '@/features/programs/types/programs.types';
import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';
import { useNumberInputWheel } from '@/lib/number-input-wheel';
import { cn } from '@/lib/utils';

import { RuleSetChoiceBands, TEMPLATE_KIND_OPTIONS } from './rule-set-choice-bands';
import { RuleSetFormBand } from './rule-set-form-band';

interface RuleSetSetupFieldsProps {
  applicableCohort: string;
  availableMajors: MajorOption[];
  copySourceName: string | null;
  description: string;
  facultyOptions: SearchableSelectOption[];
  isDetailMode: boolean;
  isLoadingOrganization: boolean;
  isReadOnly: boolean;
  majorCode: string;
  majorName: string;
  managingDepartment: string;
  name: string;
  onApplicableCohortChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onMajorChange: (code: string, name: string) => void;
  onManagingDepartmentChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onPublicationScopeChange: (value: PublicationScope) => void;
  onTemplateKindChange: (value: NonNullable<CreateRuleSetInput['templateKind']>) => void;
  organizationError: string | null;
  organizationCount: number;
  publicationScope: PublicationScope;
  saving: boolean;
  selectedFacultyCode: string;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
}

/**
 * Concept G — Structured Left-Label F-Pattern body for RuleSet create/detail:
 * Google Docs underline Hero Title + 4 hairline-divided bands without nested boxy cards.
 */
export function RuleSetSetupFields({
  applicableCohort,
  availableMajors,
  copySourceName,
  description,
  facultyOptions,
  isDetailMode,
  isLoadingOrganization,
  isReadOnly,
  majorCode,
  majorName,
  managingDepartment,
  name,
  onApplicableCohortChange,
  onDescriptionChange,
  onMajorChange,
  onManagingDepartmentChange,
  onNameChange,
  onPublicationScopeChange,
  onTemplateKindChange,
  organizationCount,
  organizationError,
  publicationScope,
  saving,
  selectedFacultyCode,
  templateKind,
}: RuleSetSetupFieldsProps) {
  const cohortWheelRef = useNumberInputWheel<HTMLDivElement>();

  const resolvedFacultyOptions = useMemo<SearchableSelectOption[]>(() => {
    if (
      selectedFacultyCode &&
      !facultyOptions.some((option) => option.value === selectedFacultyCode)
    ) {
      return [{ label: selectedFacultyCode, value: selectedFacultyCode }, ...facultyOptions];
    }
    return facultyOptions;
  }, [facultyOptions, selectedFacultyCode]);

  const majorOptions = useMemo<SearchableSelectOption[]>(() => {
    const mapped = availableMajors.map((major) => ({
      label: major.name,
      sublabel: major.code,
      value: major.code,
    }));
    if (mapped.length === 0 && majorName) {
      return [
        {
          label: majorName,
          sublabel: majorCode || undefined,
          value: majorCode || majorName,
        },
      ];
    }
    return mapped;
  }, [availableMajors, majorCode, majorName]);

  const effectiveMajorValue = majorCode || majorName;

  const activeMajorOption = useMemo(
    () => availableMajors.find((major) => major.code === majorCode) ?? null,
    [availableMajors, majorCode],
  );

  const activeKindOption =
    TEMPLATE_KIND_OPTIONS.find((item) => item.value === templateKind) ?? TEMPLATE_KIND_OPTIONS[0];

  const suggestedName = useMemo(() => {
    if (isDetailMode || !applicableCohort.trim()) {
      return '';
    }
    const majorLabel = activeMajorOption?.code || activeMajorOption?.name || majorCode;
    if (!majorLabel) {
      return '';
    }
    return `Bộ tiêu chí ${activeKindOption.label} - KSTN ${majorLabel} K${applicableCohort.trim()}`;
  }, [activeKindOption.label, activeMajorOption, applicableCohort, isDetailMode, majorCode]);

  const isCohortReadOnly = isReadOnly;

  const stepCohort = (delta: number) => {
    if (saving || isCohortReadOnly) {
      return;
    }
    const current = Number(applicableCohort);
    const next =
      applicableCohort.trim() !== '' && Number.isFinite(current)
        ? Math.max(1, current + delta)
        : 21;
    onApplicableCohortChange(String(next));
  };

  let majorPlaceholder = 'Chọn ngành áp dụng';
  if (!managingDepartment) {
    majorPlaceholder = 'Chọn khoa / đơn vị trước';
  } else if (isLoadingOrganization) {
    majorPlaceholder = 'Đang tải danh sách ngành...';
  } else if (majorOptions.length === 0) {
    majorPlaceholder = 'Không có ngành thuộc khoa này';
  }

  return (
    <div>
      {!isDetailMode && copySourceName ? (
        <DismissibleNotice
          role="status"
          dismissKey={copySourceName}
          className="bg-drive-blue-container/35 mb-5 flex items-start gap-2.5 rounded-xl border border-blue-200/80 px-4 py-3 text-xs text-slate-700 sm:text-sm dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-100"
        >
          <Copy
            className="text-drive-blue mt-0.5 size-4 shrink-0 dark:text-blue-400"
            aria-hidden="true"
          />
          <span>
            Đang sao chép trọn bộ tiêu chí đánh giá và mẫu đơn giấy đi kèm từ{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              &ldquo;{copySourceName}&rdquo;
            </strong>
            . Sau khi tạo, bộ mới hoạt động hoàn toàn độc lập để bạn chỉnh sửa tự do.
          </span>
        </DismissibleNotice>
      ) : null}

      {/* Hero Title Underline Input — đồng bộ Tạo đợt xét tuyển & Thư viện mẫu */}
      <div className="border-b border-slate-200/80 pb-5 dark:border-neutral-800">
        <label htmlFor="rule-set-name" className="sr-only">
          Tên bộ tiêu chí
        </label>
        <input
          id="rule-set-name"
          type="text"
          required
          readOnly={isReadOnly}
          disabled={saving}
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="Nhập tên bộ tiêu chí đánh giá..."
          aria-label="Tên bộ tiêu chí"
          className={cn(
            'w-full border-0 border-b bg-transparent px-0 pt-1 pb-2 text-lg font-bold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus:ring-0 focus:outline-none sm:text-xl lg:text-2xl dark:text-slate-100 dark:placeholder:text-slate-500',
            isReadOnly
              ? 'cursor-default border-transparent'
              : 'focus:border-drive-blue dark:focus:border-drive-blue border-slate-300 hover:border-slate-400 dark:border-slate-600 dark:hover:border-slate-500',
          )}
        />

        {!isReadOnly && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            {suggestedName ? (
              <>
                <span>
                  Gợi ý:{' '}
                  <strong className="font-semibold text-slate-800 dark:text-neutral-200">
                    {suggestedName}
                  </strong>
                </span>
                {name.trim() !== suggestedName && (
                  <button
                    type="button"
                    onClick={() => onNameChange(suggestedName)}
                    className="text-drive-blue cursor-pointer font-medium hover:underline dark:text-blue-400"
                  >
                    (Sử dụng tên này)
                  </button>
                )}
              </>
            ) : (
              <span>Ví dụ: Bộ tiêu chí Tuyển đầu vào - KSTN KTPM K21</span>
            )}
          </div>
        )}
      </div>

      {/* 4 Hairline-Divided F-Pattern Bands */}
      <div>
        {/* Band 1: Đơn vị & khóa áp dụng */}
        <RuleSetFormBand
          title="Đơn vị & khóa áp dụng"
          caption="Khoa quản lý, ngành đào tạo và khóa sinh viên"
          required
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_6.5rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_7.25rem]">
            {/* Khoa / Đơn vị quản lý */}
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="rule-set-faculty"
                className="block text-xs font-medium text-slate-600 dark:text-neutral-400"
              >
                Khoa / Đơn vị quản lý
              </label>
              <SearchableSelect
                id="rule-set-faculty"
                options={resolvedFacultyOptions}
                value={selectedFacultyCode}
                onChange={onManagingDepartmentChange}
                placeholder={isLoadingOrganization ? 'Đang tải khoa / viện...' : 'Chọn khoa / viện'}
                searchPlaceholder="Tìm kiếm khoa / viện..."
                disabled={saving || isReadOnly || isLoadingOrganization || organizationCount === 0}
                error={Boolean(organizationError)}
                className={cn(
                  '[&>button]:h-10.5 [&>button]:rounded-xl [&>button]:border-slate-300 dark:[&>button]:border-neutral-700',
                  isReadOnly &&
                    '[&>button]:cursor-default [&>button]:border-slate-200/80 [&>button]:bg-slate-50/70 [&>button]:text-slate-900 [&>button]:opacity-100 dark:[&>button]:border-neutral-800 dark:[&>button]:bg-neutral-800/40 dark:[&>button]:text-neutral-100 [&>button_svg]:hidden',
                )}
                required
              />
              {organizationError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {organizationError}
                </p>
              )}
            </div>

            {/* Ngành áp dụng */}
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="rule-set-major"
                className="block text-xs font-medium text-slate-600 dark:text-neutral-400"
              >
                Ngành áp dụng
              </label>
              <SearchableSelect
                id="rule-set-major"
                options={majorOptions}
                value={effectiveMajorValue}
                onChange={(code) => {
                  const found = availableMajors.find((major) => major.code === code);
                  onMajorChange(code, found?.name ?? majorName);
                }}
                placeholder={majorPlaceholder}
                searchPlaceholder="Tìm kiếm ngành..."
                disabled={
                  saving ||
                  isReadOnly ||
                  isLoadingOrganization ||
                  !managingDepartment ||
                  majorOptions.length === 0
                }
                className={cn(
                  '[&>button]:h-10.5 [&>button]:rounded-xl [&>button]:border-slate-300 dark:[&>button]:border-neutral-700',
                  isReadOnly &&
                    '[&>button]:cursor-default [&>button]:border-slate-200/80 [&>button]:bg-slate-50/70 [&>button]:text-slate-900 [&>button]:opacity-100 dark:[&>button]:border-neutral-800 dark:[&>button]:bg-neutral-800/40 dark:[&>button]:text-neutral-100 [&>button_svg]:hidden',
                )}
                required
              />
            </div>

            {/* Khóa áp dụng */}
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="rule-set-cohort"
                className="block text-xs font-medium text-slate-600 dark:text-neutral-400"
              >
                Khóa áp dụng
              </label>
              <div
                ref={cohortWheelRef}
                className={cn(
                  'group flex h-10.5 items-center gap-1.5 rounded-xl border px-3 transition-colors',
                  isCohortReadOnly
                    ? 'border-slate-200/80 bg-slate-50/70 dark:border-neutral-800 dark:bg-neutral-800/40'
                    : 'focus-within:border-drive-blue border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-500/15 hover:border-slate-400 dark:border-neutral-700 dark:bg-neutral-900',
                )}
              >
                <span
                  aria-hidden="true"
                  className="text-drive-blue shrink-0 text-sm font-bold select-none dark:text-blue-400"
                >
                  K
                </span>
                <input
                  id="rule-set-cohort"
                  required
                  readOnly={isCohortReadOnly}
                  disabled={saving}
                  type="number"
                  min={1}
                  value={applicableCohort}
                  onChange={(event) => onApplicableCohortChange(event.target.value)}
                  placeholder="21"
                  aria-label="Số khóa áp dụng"
                  className="w-full min-w-0 [appearance:textfield] bg-transparent text-sm font-semibold text-slate-900 tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 disabled:cursor-not-allowed dark:text-neutral-100 dark:placeholder:text-neutral-500 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                {!isCohortReadOnly && (
                  <div className="flex shrink-0 flex-col opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={saving}
                      onClick={() => stepCohort(1)}
                      aria-label="Tăng số khóa áp dụng"
                      className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded-xs text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                    >
                      <ChevronUp className="size-3" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={saving}
                      onClick={() => stepCohort(-1)}
                      aria-label="Giảm số khóa áp dụng"
                      className="flex h-3.5 w-4 cursor-pointer items-center justify-center rounded-xs text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                    >
                      <ChevronDown className="size-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </RuleSetFormBand>

        {/* Bands 2 & 3: Loại đánh giá + Phạm vi công bố */}
        <RuleSetChoiceBands
          isReadOnly={isReadOnly}
          onPublicationScopeChange={onPublicationScopeChange}
          onTemplateKindChange={onTemplateKindChange}
          publicationScope={publicationScope}
          saving={saving}
          templateKind={templateKind}
        />

        {/* Band 4: Mô tả */}
        <RuleSetFormBand title="Mô tả" caption="Không bắt buộc" labelFor="rule-set-description">
          <textarea
            id="rule-set-description"
            rows={3}
            readOnly={isReadOnly}
            disabled={saving}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder={
              isReadOnly
                ? 'Chưa có mô tả cho bộ tiêu chí này.'
                : 'Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí...'
            }
            className={cn(
              'min-h-[96px] w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed transition-colors outline-none placeholder:text-slate-400 dark:placeholder:text-neutral-500',
              isReadOnly
                ? 'cursor-default border-slate-200/80 bg-slate-50/70 text-slate-700 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-200'
                : 'focus:border-drive-blue border-slate-300 bg-white text-slate-900 hover:border-slate-400 focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:border-neutral-600',
            )}
          />
        </RuleSetFormBand>
      </div>
    </div>
  );
}
