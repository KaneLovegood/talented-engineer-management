'use client';

import { SuggestionBulb } from '@/features/programs/components/program-detail/ui/suggestion-bulb';

interface ProgramCreateHeroProps {
  name: string;
  onClearError: () => void;
  onNameChange: (value: string) => void;
  onTalentedEngineerYearChange: (value: string) => void;
  suggestions: {
    suggestedName?: string;
    targetCohort?: string;
  };
  talentedEngineerYear: string;
}

export function ProgramCreateHero({
  name,
  onClearError,
  onNameChange,
  onTalentedEngineerYearChange,
  suggestions,
  talentedEngineerYear,
}: ProgramCreateHeroProps) {
  const renderYearChip = (
    <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-bold text-[#0B57D0]">
      <span>Năm</span>
      <input
        type="number"
        min="1"
        max="10"
        value={talentedEngineerYear}
        onChange={(e) => {
          onTalentedEngineerYearChange(e.target.value);
          onClearError();
        }}
        className="h-5 w-8 rounded border border-blue-300/80 bg-white px-1 text-center font-mono text-xs font-bold text-[#0B57D0] outline-none focus:border-[#0B57D0] focus:ring-1 focus:ring-[#0B57D0]"
        aria-label="Năm của chương trình"
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      {/* Ô nhập tên chương trình phong cách Google Docs / Workspace */}
      <div className="min-w-0 flex-1">
        <div className="relative w-full">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              onNameChange(e.target.value);
              onClearError();
            }}
            placeholder="Nhập tên chương trình KSTN..."
            aria-label="Tên chương trình"
            className={`h-12 w-full rounded-xl border border-slate-200/90 bg-slate-50/50 px-4 py-2.5 text-lg font-bold tracking-tight text-slate-900 shadow-2xs transition-all placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:border-[#0B57D0] focus:bg-white focus:ring-2 focus:ring-[#0B57D0]/15 sm:text-xl lg:text-2xl ${
              suggestions.suggestedName && suggestions.suggestedName !== name
                ? 'border-amber-300/80 bg-amber-50/40 pr-12'
                : ''
            }`}
          />
          {suggestions.suggestedName && suggestions.suggestedName !== name && (
            <div className="absolute top-1/2 right-3 z-20 -translate-y-1/2">
              <SuggestionBulb
                title="Xem gợi ý tên chương trình"
                minWidth="min-w-[260px]"
                label={
                  <>
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-semibold text-slate-900">
                      {suggestions.suggestedName}
                    </strong>
                  </>
                }
                onApply={() => {
                  if (suggestions.suggestedName) {
                    onNameChange(suggestions.suggestedName);
                    onClearError();
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Cụm thông tin phụ bên phải: Năm chip + Trạng thái Bản nháp */}
      <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
        {renderYearChip}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
          <span className="size-2 rounded-full bg-slate-400" />
          Bản nháp
        </span>
      </div>
    </div>
  );
}
