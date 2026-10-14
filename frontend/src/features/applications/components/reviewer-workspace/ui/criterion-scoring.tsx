'use client';

import { Calculator, Sparkles } from 'lucide-react';

import { previewEvidenceStatusCopy } from '@/features/scoring/utils/preview-evidence-status';

interface CriterionScoringProps {
  activeScore: number;
  autoScore: number;
  criterion: any;
  evidenceReviewStatus: any;
  isAuto: boolean;
  isReadOnly: boolean;
  manualScore: number;
  matchedAch: any;
  onAutoToggle: (checked: boolean) => void;
  onManualScore: (value: number) => void;
}

// Chấm điểm 1 tiêu chí (tự động / tay), tách từ applications-view.tsx.
export function CriterionScoring({
  activeScore,
  autoScore,
  criterion,
  evidenceReviewStatus,
  isAuto,
  isReadOnly,
  manualScore,
  matchedAch,
  onAutoToggle,
  onManualScore,
}: CriterionScoringProps) {
  return (
    <div className="border-line from-surface-2 to-accent-soft/30 space-y-2 rounded-xl border bg-gradient-to-r p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calculator className="text-accent size-4" />
          <span className="text-xs font-bold text-slate-800">
            Chấm điểm tiêu chí {criterion.name}:
          </span>

          {!isReadOnly && (
            <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={isAuto}
                onChange={(e) => onAutoToggle(e.target.checked)}
                className="text-accent focus:ring-accent size-4 cursor-pointer rounded border-slate-300"
              />
              <span>
                Tự động tính dự kiến ({matchedAch ? `${autoScore.toFixed(2)}đ` : 'Chưa khai báo'})
              </span>
            </label>
          )}
        </div>

        {/* Score display / input */}
        <div className="flex items-center gap-1.5">
          {isAuto || isReadOnly ? (
            <div className="border-accent-line/60 bg-accent-soft text-accent flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold">
              <Sparkles className="text-accent size-3.5" />
              {matchedAch || !isAuto ? (
                <>
                  <span className="font-mono text-sm">{activeScore.toFixed(2)}</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    / {criterion.maxScore}đ
                  </span>
                </>
              ) : (
                <span className="font-normal text-slate-400 italic">Chưa khai báo</span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <input
                type="number"
                step="0.05"
                min="0"
                max={criterion.maxScore}
                value={manualScore ?? 0}
                onChange={(e) => onManualScore(Number(e.target.value))}
                className="focus:border-accent h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold text-slate-900 outline-none"
              />
              <span className="text-xs font-semibold text-slate-500">/ {criterion.maxScore}đ</span>
            </div>
          )}
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        {previewEvidenceStatusCopy(evidenceReviewStatus)}
      </p>
    </div>
  );
}
