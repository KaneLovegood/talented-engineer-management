"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BookOpenCheck, RefreshCw, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { DetailSkeleton } from "@/components/ui/skeleton";
import { systemTemplateCriteriaQueryOptions } from "@/features/scoring/hooks/scoring.queries";
import type { ScoringRule, SystemScoringTemplate } from "@/features/scoring/types/scoring.types";
import { getApiErrorMessage } from "@/lib/api-error";

function ruleCondition(rule: ScoringRule): string {
  if (rule.categoryValue) {
    try {
      const values = JSON.parse(rule.categoryValue) as unknown;
      if (Array.isArray(values)) {
        return values.filter(Boolean).join(" · ");
      }
    } catch {
      // Plain category values are displayed as-is.
    }
    return rule.categoryValue;
  }
  if (rule.ruleType === "EXACT_VALUE") {
    return `Bằng ${rule.minValue ?? rule.maxValue ?? "—"}`;
  }
  const lower = rule.minValue === null
    ? null
    : `${rule.minInclusive ? "≥" : ">"} ${rule.minValue}`;
  const upper = rule.maxValue === null
    ? null
    : `${rule.maxInclusive ? "≤" : "<"} ${rule.maxValue}`;
  return [lower, upper].filter(Boolean).join(" và ") || rule.metricCode;
}

export function SystemTemplateDetailDialog({
  onClose,
  template,
}: {
  onClose: () => void;
  template: SystemScoringTemplate;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const criteriaQuery = useQuery(systemTemplateCriteriaQueryOptions(template.id));
  const criteria = criteriaQuery.data ?? [];
  const error = criteriaQuery.error ? getApiErrorMessage(criteriaQuery.error) : null;

  useEffect(() => {
    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#191c1e]/50 p-3 sm:p-5">
      <section
        aria-labelledby="system-template-detail-title"
        aria-modal="true"
        role="dialog"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2]/60 bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#c4c6d2]/60 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <BookOpenCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
                Mẫu hệ thống · Xét tuyển đầu vào
              </p>
              <h2 id="system-template-detail-title" className="text-xl font-bold text-[#191c1e]">
                {template.name}
              </h2>
              <p className="mt-1 text-[12px] text-[#747782]">
                {template.templateCode} · Phiên bản {template.latestVersion?.versionNumber ?? 1}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng chi tiết mẫu hệ thống"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-[#434651] hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {criteriaQuery.isPending ? (
            <DetailSkeleton className="min-h-72" label="Đang tải cấu hình mẫu hệ thống" />
          ) : error ? (
            <div className="flex min-h-72 flex-col items-center justify-center text-center">
              <AlertTriangle aria-hidden="true" className="size-8 text-[#ba1a1a]" />
              <p role="alert" className="mt-3 text-sm text-[#93000a]">{error}</p>
              <Button type="button" variant="outline" onClick={() => void criteriaQuery.refetch()} className="mt-4">
                <RefreshCw aria-hidden="true" /> Thử lại
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="rounded-lg bg-[#f4f7ff] p-4 text-sm leading-5 text-[#273142]">
                {template.description}
              </p>
              {criteria.map((criterion) => (
                <article key={criterion.id} className="rounded-xl border border-[#d5d8df] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
                        {criterion.categoryCode === "ACADEMIC" ? "Học lực" : "Thành tích cá nhân"}
                      </p>
                      <h3 className="mt-1 text-base font-bold">{criterion.name}</h3>
                      <p className="mt-1 text-[13px] text-[#5d5f68]">{criterion.description}</p>
                    </div>
                    <span className="rounded-full bg-[#eef3ff] px-2.5 py-1 text-[11px] font-semibold text-[#002b6b]">
                      {criterion.rules.length} quy tắc · tối đa {criterion.maxScore} điểm
                    </span>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {criterion.rules.map((rule) => (
                      <div key={rule.id} className="flex items-start justify-between gap-3 rounded-lg bg-[#f7f9fc] px-3 py-2.5 text-[12px]">
                        <span className="min-w-0 text-[#434651]">{ruleCondition(rule)}</span>
                        <strong className="shrink-0 text-[#002b6b]">{rule.convertedScore} điểm</strong>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <footer className="flex justify-end border-t border-[#c4c6d2]/60 p-4">
          <Button type="button" variant="outline" onClick={onClose}>Đóng</Button>
        </footer>
      </section>
    </div>
  );
}
