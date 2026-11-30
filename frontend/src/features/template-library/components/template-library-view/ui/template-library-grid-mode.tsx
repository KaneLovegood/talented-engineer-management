'use client';

import React from 'react';

import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

import type { TemplateLibraryViewModel } from '../hooks/use-template-library-view';
import {
  formatTemplateScopeLabel,
  getTemplateStatusMeta,
  TYPE_DESCRIPTIONS,
  TYPE_ICONS,
  TYPE_LABELS,
} from '../lib/template-library-constants';
import { TemplateLibraryActionMenu } from './template-library-action-menu';

export function TemplateLibraryGridMode({ vm }: { vm: TemplateLibraryViewModel }) {
  const { openDetail, templates, viewMode } = vm;

  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {templates.map((template) => {
          const TypeIcon = TYPE_ICONS[template.templateType];
          const statusMeta = getTemplateStatusMeta(template.isActive);
          const scopeText = formatTemplateScopeLabel(template);
          const updatedDate = new Date(template.updatedAt).toLocaleDateString('vi-VN');

          return (
            <article
              key={template.id}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                if (shouldIgnoreCardActivation(event)) {
                  return;
                }
                openDetail(template);
              }}
              onKeyDown={(event) => handleInteractiveCardKeyDown(event, () => openDetail(template))}
              className="group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <TypeIcon className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate text-xs font-semibold text-slate-600 dark:text-neutral-400">
                      {TYPE_LABELS[template.templateType]}
                    </span>
                  </div>

                  <div className="-mr-1 shrink-0" onClick={(event) => event.stopPropagation()}>
                    <TemplateLibraryActionMenu template={template} vm={vm} />
                  </div>
                </div>

                <div className="mt-3">
                  <h3
                    title={template.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {template.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 min-h-8 text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                    {template.description || TYPE_DESCRIPTIONS[template.templateType]}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-neutral-300">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                <span className="truncate text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                  {scopeText} • {updatedDate}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
