'use client';

import {
  BookOpen,
  Building2,
  Check,
  Copy,
  FileText,
  Hash,
  Layers,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';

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
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = async () => {
    if (!code) {
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  let majorSelectPlaceholder = 'Chọn ngành';
  if (!selectedFacultyCode) {
    majorSelectPlaceholder = 'Vui lòng chọn khoa trước';
  } else if (availableMajors.length === 0) {
    majorSelectPlaceholder = 'Không có ngành thuộc khoa này';
  }

  const selectedFacultyObj = facultyOptions.find((f) => f.value === selectedFacultyCode);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 sm:p-5.5">
      {/* 4 Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Card Khoa */}
        <div className="group flex flex-col justify-between rounded-xl border border-slate-200/60 bg-white p-3.5 shadow-2xs transition-all hover:border-slate-300/80 hover:shadow-xs">
          <div>
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0]">
                <Building2 className="size-4.5" />
              </div>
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
        </div>

        {/* 2. Card Ngành */}
        <div className="group flex flex-col justify-between rounded-xl border border-slate-200/60 bg-white p-3.5 shadow-2xs transition-all hover:border-slate-300/80 hover:shadow-xs">
          <div>
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0]">
                <BookOpen className="size-4.5" />
              </div>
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
        </div>

        {/* 3. Card Khóa */}
        <div className="group flex flex-col justify-between rounded-xl border border-slate-200/60 bg-white p-3.5 shadow-2xs transition-all hover:border-slate-300/80 hover:shadow-xs">
          <div>
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0]">
                <Layers className="size-4.5" />
              </div>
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
        </div>

        {/* 4. Card Mã chương trình */}
        <div className="group flex flex-col justify-between rounded-xl border border-slate-200/60 bg-white p-3.5 shadow-2xs transition-all hover:border-slate-300/80 hover:shadow-xs">
          <div>
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0]">
                <Hash className="size-4.5" />
              </div>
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
                {code && (
                  <SimpleTooltip content={copiedCode ? 'Đã chép!' : 'Sao chép mã'} side="top">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0B57D0]"
                    >
                      {copiedCode ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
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
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="font-mono text-slate-400">
              {isCodeCustomized ? 'Tùy chỉnh' : 'Tự động sinh'}
            </span>
            <span className="text-slate-400 italic">Mã duy nhất</span>
          </div>
        </div>
      </div>

      {/* Card Mô tả chương trình (Google Drive Note container) */}
      <div className="mt-3.5 rounded-xl border border-slate-200/60 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2 text-slate-500">
          <FileText className="size-4 text-slate-400" />
          <span className="text-[11px] font-semibold tracking-wider uppercase">
            Mô tả chương trình
          </span>
        </div>
        <div className="mt-2.5">
          <textarea
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
            className="min-h-[85px] w-full rounded-xl border border-slate-300 p-2.5 text-sm leading-relaxed text-slate-900 transition-colors focus:border-2 focus:border-[#0B57D0] focus:ring-0 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
