'use client';

import type { Scope } from '@/features/template-library/components/template-builder.types';
import { TemplateScopeSelector } from '@/features/template-library/components/template-scope-selector';

interface TemplateBuilderMetadataSectionProps {
  description: string;
  descriptionPlaceholder?: string;
  isLoadingScopes?: boolean;
  isSystemAdmin: boolean;
  name: string;
  nameHint?: string;
  namePlaceholder: string;
  onDescriptionChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onScopeChange: (value: string) => void;
  readOnly?: boolean;
  scopes: Scope[];
  scopeValue: string;
}

/**
 * Google Workspace F-pattern metadata header for document template builders:
 * Underline Hero Title input + hairline-divided Scope & Description bands,
 * synchronized 1:1 with `AdmissionCycleCreateView`.
 */
export function TemplateBuilderMetadataSection({
  description,
  descriptionPlaceholder = 'Mô tả mục đích sử dụng mẫu...',
  isLoadingScopes = false,
  isSystemAdmin,
  name,
  nameHint,
  namePlaceholder,
  onDescriptionChange,
  onNameChange,
  onScopeChange,
  readOnly = false,
  scopes,
  scopeValue,
}: TemplateBuilderMetadataSectionProps) {
  return (
    <fieldset disabled={readOnly} className="min-w-0 border-0 p-0">
      {/* Hero Title Underline Input — đồng bộ Tạo đợt xét tuyển */}
      <div className="border-b border-slate-200/80 pb-5 dark:border-neutral-800">
        <label htmlFor="template-builder-name" className="sr-only">
          Tên mẫu
        </label>
        <input
          id="template-builder-name"
          type="text"
          required
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder={namePlaceholder}
          aria-label="Tên mẫu"
          className="focus:border-drive-blue dark:focus:border-drive-blue w-full border-0 border-b border-slate-300 bg-transparent px-0 pt-1 pb-1.5 text-lg font-bold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-xl lg:text-2xl dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-500"
        />
        {nameHint && (
          <p className="mt-1.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            {nameHint}
          </p>
        )}
      </div>

      {/* Hairline-divided F-Pattern Bands */}
      <div className="pt-2">
        <section className="grid grid-cols-1 gap-3.5 py-5 md:grid-cols-12 md:gap-6">
          <div className="space-y-1 md:col-span-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
              Phạm vi lưu mẫu
              <span aria-hidden="true" className="ml-0.5 text-rose-500">
                *
              </span>
            </h2>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
              Ai có thể thấy và sử dụng mẫu này
            </p>
          </div>

          <div className="min-w-0 md:col-span-9">
            <div className={readOnly ? 'pointer-events-none opacity-80' : undefined}>
              <TemplateScopeSelector
                isLoading={isLoadingScopes}
                isSystemAdmin={isSystemAdmin}
                scopes={scopes}
                value={scopeValue}
                onChange={onScopeChange}
              />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3.5 border-t border-slate-200/80 py-5 md:grid-cols-12 md:gap-6 dark:border-neutral-800">
          <div className="space-y-1 md:col-span-3">
            <label
              htmlFor="template-builder-description"
              className="block text-sm font-semibold text-slate-900 dark:text-neutral-100"
            >
              Mô tả
            </label>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
              Không bắt buộc
            </p>
          </div>

          <div className="min-w-0 md:col-span-9">
            <textarea
              id="template-builder-description"
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(event) => onDescriptionChange(event.target.value)}
              placeholder={descriptionPlaceholder}
              className="bg-drive-card/55 focus:border-drive-blue w-full resize-y rounded-xl border border-slate-200/90 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-800/50 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
            />
          </div>
        </section>
      </div>
    </fieldset>
  );
}
