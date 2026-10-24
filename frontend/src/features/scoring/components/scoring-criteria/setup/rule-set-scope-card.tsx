'use client';

import { Sliders } from 'lucide-react';

import { FormField } from '@/components/ui/form-field';
import { Select } from '@/components/ui/select';
import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';

interface RuleSetScopeCardProps {
  disabled: boolean;
  isReadOnly: boolean;
  onPublicationScopeChange: (scope: PublicationScope) => void;
  onTemplateKindChange: (kind: CreateRuleSetInput['templateKind']) => void;
  publicationScope: PublicationScope;
  templateKind: CreateRuleSetInput['templateKind'];
}

export function RuleSetScopeCard({
  disabled,
  isReadOnly,
  onPublicationScopeChange,
  onTemplateKindChange,
  publicationScope,
  templateKind,
}: RuleSetScopeCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="text-accent size-4" />
          <h2 className="text-xs font-bold tracking-wider text-slate-800 uppercase sm:text-[13px]">
            Cấu hình áp dụng
          </h2>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <FormField label="LOẠI ĐÁNH GIÁ" required>
          <Select
            required
            disabled={disabled || isReadOnly}
            value={templateKind}
            onChange={(event) =>
              onTemplateKindChange(event.target.value as CreateRuleSetInput['templateKind'])
            }
            className={`h-10 text-sm ${
              isReadOnly
                ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                : ''
            }`}
          >
            <option value="ADMISSION">Tuyển đầu vào</option>
            <option value="PROMOTION">Xét lên lớp</option>
            <option value="COMPLETION">Hoàn thành chương trình</option>
          </Select>
        </FormField>

        <FormField label="PHẠM VI CÔNG BỐ" required>
          <Select
            required
            disabled={disabled || isReadOnly}
            value={publicationScope}
            onChange={(event) => onPublicationScopeChange(event.target.value as PublicationScope)}
            className={`h-10 text-sm ${
              isReadOnly
                ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                : ''
            }`}
          >
            <option value="DEPARTMENT">Cấp Khoa / Viện</option>
            <option value="SECTOR">Cấp Ngành</option>
            <option value="SCHOOL_WIDE">Toàn trường</option>
          </Select>
        </FormField>
      </div>
    </div>
  );
}
