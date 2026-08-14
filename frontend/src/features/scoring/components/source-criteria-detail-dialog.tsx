"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Eye, Layers, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CriterionConfigurationCard } from "@/features/scoring/components/evaluation-criterion-card";
import { CriterionScoreExampleDialog } from "@/features/scoring/components/evaluation-criterion-score-example";
import { criterionCatalogQueryOptions } from "@/features/scoring/hooks/scoring.queries";
import type { EvaluationCriterion } from "@/features/scoring/types/scoring.types";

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

  const criterionCatalogQuery = useQuery(criterionCatalogQueryOptions());
  const criterionCatalog = criterionCatalogQuery.data ?? [];

  const criterionLabels = useMemo(() => {
    const labels = new Map<string, string>();
    criterionCatalog.forEach((category) => {
      labels.set(category.code, category.label);
      category.criterionTypes.forEach((criterionType) => {
        labels.set(criterionType.code, criterionType.label);
      });
    });
    return labels;
  }, [criterionCatalog]);

  const allSelected =
    criteria.length > 0 &&
    criteria.every((c) => selectedCriterionIds.includes(c.id));

  useEffect(() => {
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#191c1e]/50 p-3 sm:p-5">
      <section
        aria-labelledby="source-criteria-detail-title"
        aria-modal="true"
        role="dialog"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2]/60 bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:max-h-[calc(100dvh-2.5rem)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#c4c6d2]/60 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <BookOpenCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
                Chi tiết bộ tiêu chí nguồn
              </p>
              <h2
                id="source-criteria-detail-title"
                className="truncate font-[family-name:var(--font-hanken)] text-xl font-bold text-[#191c1e]"
              >
                {title || "Bộ tiêu chí nguồn"}
              </h2>
              <p className="mt-0.5 text-xs text-[#747782]">
                {versionLabel ? `${versionLabel} · ` : ""}{criteria.length} tiêu chí đánh giá
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onSelectAll}
              className="h-9 border-[#395ca5] text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]"
            >
              {allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả tiêu chí"}
            </Button>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Đóng cửa sổ chi tiết"
              onClick={onClose}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-[#434651] outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-[#f4f7ff] p-3.5 text-xs text-[#273142]">
              <span>
                Đã chọn <strong>{selectedCriterionIds.length}</strong> / <strong>{criteria.length}</strong> tiêu chí để sao chép vào bộ tiêu chí mới.
              </span>
            </div>

            <div className="grid gap-4">
              {criteria.map((criterion) => {
                const checked = selectedCriterionIds.includes(criterion.id);
                return (
                  <div
                    key={criterion.id}
                    className={`rounded-xl border transition-all ${
                      checked
                        ? "border-[#002b6b] bg-white ring-2 ring-[#002b6b]/10"
                        : "border-[#c4c6d2] bg-[#f7f9fc] opacity-85"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[#e0e3e6] px-4 py-3 bg-[#f7f9fc]">
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleCriterion(criterion.id)}
                          className="size-4 accent-[#002b6b]"
                        />
                        <span className="text-sm font-bold text-[#002b6b]">
                          {criterion.name || criterion.code}
                        </span>
                      </label>
                      <span className="text-xs font-semibold text-[#395ca5]">
                        {checked ? "✓ Đã chọn" : "Chưa chọn"}
                      </span>
                    </div>

                    <div className="p-4">
                      <CriterionConfigurationCard
                        criterion={criterion}
                        categoryLabel={
                          criterion.categoryCode
                            ? criterionLabels.get(criterion.categoryCode)
                            : undefined
                        }
                        criterionTypeLabel={
                          criterion.criterionTypeCode
                            ? criterionLabels.get(criterion.criterionTypeCode)
                            : undefined
                        }
                        existingCriteria={criteria}
                        isBusy={false}
                        isDraft={false}
                        isEditing={false}
                        onCancelEdit={() => undefined}
                        onEdit={() => undefined}
                        onPreview={() => setPreviewing(criterion)}
                        onRemove={() => undefined}
                        onSave={async () => undefined}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-end gap-3 border-t border-[#c4c6d2]/60 p-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 border-[#c4c6d2] px-5"
          >
            Đóng
          </Button>
        </footer>
      </section>

      {previewing ? (
        <CriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}
    </div>
  );
}
