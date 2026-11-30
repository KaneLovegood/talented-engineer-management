'use client';

import { ClipboardList } from 'lucide-react';
import type React from 'react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { SystemScoringTemplate } from '@/features/scoring/types/scoring.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

import {
  getTemplateStatus,
  getTemplateStatusMeta,
  TEMPLATE_KIND_LABELS,
} from './scoring-criteria-labels';

interface SystemTemplateGridModeProps {
  onManageTemplate: (templateId: string) => void;
  pageTemplates: SystemScoringTemplate[];
  renderActionsMenu: (template: SystemScoringTemplate) => React.ReactNode;
  viewMode: ViewMode;
}

export function SystemTemplateGridMode({
  onManageTemplate,
  pageTemplates,
  renderActionsMenu,
  viewMode,
}: SystemTemplateGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {pageTemplates.map((template) => {
          const status = getTemplateStatus(template);
          const statusMeta = getTemplateStatusMeta(status);
          const kindLabel = TEMPLATE_KIND_LABELS[template.templateKind] ?? 'Tiêu chuẩn';

          return (
            <div
              key={`grid-${template.id}`}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                if (shouldIgnoreCardActivation(event)) {
                  return;
                }
                onManageTemplate(template.id);
              }}
              onKeyDown={(event) =>
                handleInteractiveCardKeyDown(event, () => onManageTemplate(template.id))
              }
              className="group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <ClipboardList className="size-5" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 dark:text-neutral-400">
                      {template.templateCode ?? template.id.slice(0, 8)}
                    </span>
                  </div>
                  <div className="-mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {renderActionsMenu(template)}
                  </div>
                </div>

                <div className="mt-3">
                  <h3
                    title={template.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {template.name}
                  </h3>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-neutral-400">
                    {kindLabel} • {template.criterionCount ?? 0} tiêu chí
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-neutral-400">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClassName}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
