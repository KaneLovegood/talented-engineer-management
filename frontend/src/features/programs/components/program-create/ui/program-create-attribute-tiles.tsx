'use client';

import { BookOpen, Building2, FileText, Hash, Layers, Lock, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { AttributeCard, DriveSurface, IconTile } from '@/components/ui/drive-surface';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { SuggestionBulb } from '@/features/programs/components/program-detail/ui/suggestion-bulb';
import type { MajorOption } from '@/features/programs/types/programs.types';
import { notification } from '@/lib/notification';

import { buildProgramAutoDescription } from '../lib/program-create-utils';

interface ProgramCreateAttributeTilesProps {
  availableMajors: MajorOption[];
  code: string;
  description: string;
  entryCohortNumber: string;
  facultyOptions: Array<{ label: string; sublabel: string; value: string }>;
  isCodeCustomized: boolean;
  isSystemAdministrator: boolean;
  majorCode: string;
  onClearError: () => void;
  onCodeChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onEntryCohortChange: (value: string) => void;
  onFacultyChange: (value: string) => void;
  onMajorChange: (value: string) => void;
  onResetToAutoCode: () => void;
  selectedFacultyCode: string;
  suggestions: {
    suggestedCode?: string;
    suggestedCohort?: string;
  };
}

export function ProgramCreateAttributeTiles({
  availableMajors,
  code,
  description,
  entryCohortNumber,
  facultyOptions,
  isCodeCustomized,
  isSystemAdministrator,
  majorCode,
  onClearError,
  onCodeChange,
  onDescriptionChange,
  onEntryCohortChange,
  onFacultyChange,
  onMajorChange,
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
  const selectedMajorObj = availableMajors.find((m) => m.code === majorCode);

  const handleQuickFillDescription = () => {
    const autoDesc = buildProgramAutoDescription({
      facultyName: selectedFacultyObj?.label,
      majorName: selectedMajorObj?.name,
      cohortNumber: entryCohortNumber,
    });
    onDescriptionChange(autoDesc);
    notification.success('Đã điền nhanh mô tả theo thông tin chương trình.');
  };

  return (
    <DriveSurface>
      {/* 4 Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Card Khoa */}
        <AttributeCard>
          <div>
            <div className="flex items-start gap-3">
              <IconTile>
                <Building2 className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <span>Khoa</span>
                  <span className="text-rose-500">*</span>
                  {!isSystemAdministrator && <Lock className="size-3 text-slate-400" />}
                </div>
                {!isSystemAdministrator && (
                  <p
                    className="mt-0.5 line-clamp-1 text-sm font-bold text-slate-900"
                    title={selectedFacultyObj?.label}
                  >
                    {selectedFacultyObj?.label?.replace(/^Khoa\s+/i, '') ||
                      selectedFacultyObj?.label ||
                      selectedFacultyCode}
                  </p>
                )}
              </div>
            </div>

            {isSystemAdministrator && (
              <div className="mt-2.5">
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
            )}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            {selectedFacultyCode ? (
              <span className="font-mono text-slate-400">Mã: {selectedFacultyCode}</span>
            ) : (
              <span className="text-slate-400 italic">Bắt buộc</span>
            )}
            {!isSystemAdministrator && (
              <span className="text-slate-400 italic">Đơn vị của bạn</span>
            )}
          </div>
        </AttributeCard>

        {/* 2. Card Ngành */}
        <AttributeCard>
          <div>
            <div className="flex items-start gap-3">
              <IconTile>
                <BookOpen className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <span>Ngành</span>
                  <span className="text-rose-500">*</span>
                </div>
              </div>
            </div>

            <div className="mt-2.5">
              <Select
                required
                value={majorCode}
                onChange={(e) => {
                  onMajorChange(e.target.value);
                  onClearError();
                }}
                disabled={!selectedFacultyCode || availableMajors.length === 0}
                className="h-9 w-full text-xs font-medium sm:text-sm"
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
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            {majorCode ? (
              <span className="font-mono text-slate-400">Mã: {majorCode}</span>
            ) : (
              <span className="text-slate-400 italic">Chọn để sinh mã lớp</span>
            )}
          </div>
        </AttributeCard>

        {/* 3. Card Khóa */}
        <AttributeCard>
          <div>
            <div className="flex items-start gap-3">
              <IconTile>
                <Layers className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <span>Khóa</span>
                  <span className="text-rose-500">*</span>
                </div>
              </div>
            </div>

            <div className="relative mt-2.5">
              <InputGroup
                className={`transition-colors ${
                  suggestions.suggestedCohort && suggestions.suggestedCohort !== entryCohortNumber
                    ? 'border-amber-300 bg-amber-50/30'
                    : ''
                }`}
              >
                <InputAddon className="text-sm font-semibold text-slate-600">K</InputAddon>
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
                  aria-label="Khóa áp dụng"
                  className={`h-9 text-sm font-semibold ${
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
        </AttributeCard>

        {/* 4. Card Mã chương trình */}
        <AttributeCard>
          <div>
            <div className="flex items-start gap-3">
              <IconTile>
                <Hash className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <span>Mã chương trình</span>
                  <span className="text-rose-500">*</span>
                </div>
              </div>
            </div>

            <div className="relative mt-2.5">
              <Input
                required
                value={code}
                onChange={(e) => {
                  onCodeChange(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                  onClearError();
                }}
                placeholder="Tự sinh khi đủ thông tin"
                aria-label="Mã chương trình"
                className={`h-9 font-mono text-xs font-semibold tracking-wider transition-colors ${
                  suggestions.suggestedCode && suggestions.suggestedCode !== code
                    ? 'border-amber-300 bg-amber-50/30'
                    : ''
                } pr-16`}
              />
              <div className="absolute top-1/2 right-1.5 z-20 flex -translate-y-1/2 items-center gap-0.5">
                {isCodeCustomized && (
                  <SimpleTooltip content="Đặt lại mã tự động sinh (Khoa_Ngành_K)" side="top">
                    <button
                      type="button"
                      onClick={onResetToAutoCode}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <RefreshCw className="size-3.5" />
                    </button>
                  </SimpleTooltip>
                )}
                {code && <CopyButton value={code} />}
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
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="font-mono text-slate-400">
              {isCodeCustomized ? 'Tùy chỉnh' : 'Tự động sinh'}
            </span>
            <span className="text-slate-400 italic">Mã duy nhất</span>
          </div>
        </AttributeCard>
      </div>

      {/* Card Mô tả chương trình (Google Drive Note container) */}
      <div className="mt-3.5 rounded-xl border border-slate-200/60 bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-500">
            <FileText className="size-4 text-slate-400" />
            <span className="text-[11px] font-semibold tracking-wider uppercase">Mô tả</span>
          </div>

          <Button
            type="button"
            onClick={handleQuickFillDescription}
            variant="drive-tonal"
            shape="pill"
            size="sm"
            className="px-3.5 font-semibold"
            title="Điền nhanh mô tả theo thông tin chương trình"
          >
            Điền nhanh
          </Button>
        </div>

        <div className="mt-2.5">
          <textarea
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
            className="focus:border-drive-blue min-h-[85px] w-full rounded-xl border border-slate-300 p-2.5 text-sm leading-relaxed text-slate-900 transition-colors focus:border-2 focus:ring-0 focus:outline-none"
          />
        </div>
      </div>
    </DriveSurface>
  );
}
