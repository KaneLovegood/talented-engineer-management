'use client';

import { BookOpenCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { ScoringCriterionCard } from '../criterion/scoring-criterion-card';
import { ScoringCriterionScoreExampleDialog } from '../criterion/scoring-criterion-score-example';

export function SourceCriteriaDetailDialog({
  title,
  versionLabel,
  criteria,
  selectedCriterionIds,
  onToggleCriterion,
  onSelectAll,
  onClose,
}: {
  title: string;
  versionLabel?: string;
  criteria: EvaluationCriterion[];
  selectedCriterionIds: string[];
  onToggleCriterion: (id: string) => void;
  onSelectAll: () => void;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);

  const allSelected =
    criteria.length > 0 && criteria.every((c) => selectedCriterionIds.includes(c.id));

  useEffect(() => {
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="bg-fg/50 fixed inset-0 z-[60] grid place-items-center p-3 sm:p-5">
      <section
        aria-labelledby="source-criteria-detail-title"
        aria-modal="true"
        role="dialog"
        className="border-line-strong/60 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:max-h-[calc(100dvh-2.5rem)]"
      >
        <header className="border-line-strong/60 flex items-start justify-between gap-4 border-b p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="bg-accent-soft text-accent grid size-10 shrink-0 place-items-center rounded-full">
              <BookOpenCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-accent text-[11px] font-semibold tracking-[0.05em] uppercase">
                Chi tiết bộ tiêu chí nguồn
              </p>
              <h2
                id="source-criteria-detail-title"
                className="text-fg truncate font-[family-name:var(--font-hanken)] text-xl font-bold"
              >
                {title || 'Bộ tiêu chí nguồn'}
              </h2>
              <p className="text-fg-subtle mt-0.5 text-xs">
                {versionLabel ? `${versionLabel} · ` : ''}
                {criteria.length} tiêu chí đánh giá
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onSelectAll}
              className="border-accent text-accent hover:bg-accent-soft h-9 text-xs font-semibold"
            >
              {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả tiêu chí'}
            </Button>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Đóng cửa sổ chi tiết"
              onClick={onClose}
              className="text-fg-muted hover:bg-line focus-visible:ring-accent/35 grid size-9 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-3"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="space-y-4">
            <div className="bg-accent-soft text-fg-muted flex items-center justify-between rounded-lg p-3.5 text-xs">
              <span>
                Đã chọn <strong>{selectedCriterionIds.length}</strong> /{' '}
                <strong>{criteria.length}</strong> tiêu chí để sao chép vào bộ tiêu chí mới.
              </span>
            </div>

            <div className="grid gap-4">
              {criteria.map((criterion, index) => {
                const checked = selectedCriterionIds.includes(criterion.id);
                return (
                  <div
                    key={criterion.id}
                    className={`rounded-xl border transition-all ${
                      checked
                        ? 'border-accent ring-accent/10 bg-white ring-2'
                        : 'border-line-strong bg-bg opacity-85'
                    }`}
                  >
                    <div className="border-line bg-bg flex items-center justify-between border-b px-4 py-3">
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleCriterion(criterion.id)}
                          className="accent-accent size-4"
                        />
                        <span className="text-accent text-sm font-bold">
                          {criterion.name || criterion.code}
                        </span>
                      </label>
                      <span className="text-accent text-xs font-semibold">
                        {checked ? '✓ Đã chọn' : 'Chưa chọn'}
                      </span>
                    </div>

                    <div className="p-4">
                      <ScoringCriterionCard
                        criterion={criterion}
                        index={index}
                        isBusy={false}
                        isEditable={false}
                        onDelete={() => undefined}
                        onEdit={() => undefined}
                        onPreview={() => setPreviewing(criterion)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="border-line-strong/60 flex items-center justify-end gap-3 border-t p-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-line-strong h-10 px-5"
          >
            Đóng
          </Button>
        </footer>
      </section>

      {previewing ? (
        <ScoringCriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}
    </div>
  );
}
