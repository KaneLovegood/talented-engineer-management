'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { reusableCriterionQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { ReusableCriterionSummary } from '@/features/scoring/types/scoring.types';

import { ScoringRuleInspector } from '../../scoring-rules/scoring-rule-dispatcher';

function formatCriterionSummaryConfig(criterion: ReusableCriterionSummary): {
  badgeLabel: string;
  summaryText: string;
} {
  if (criterion.gpaConfig) {
    const scale = criterion.gpaConfig.scale ?? (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4);
    return {
      badgeLabel: 'Cấu hình quy đổi GPA',
      summaryText: `GPA tối thiểu ${criterion.gpaConfig.minimumGpa}/${scale} (${criterion.gpaConfig.baseScore} điểm). Tăng mỗi +${criterion.gpaConfig.gpaIncrement} GPA được +${criterion.gpaConfig.pointsPerIncrement} điểm.`,
    };
  }

  if (criterion.creditConfig) {
    const {
      minimumPassedCredits,
      baseBonusScore,
      bonusCreditThreshold,
      additionalBonusScore,
      allowFailedCredits,
      allowedFailedCredits,
      penaltyPerFailedCredit,
    } = criterion.creditConfig;
    const parts = [`Đạt tối thiểu ${minimumPassedCredits} tín chỉ (+${baseBonusScore} điểm)`];
    if (bonusCreditThreshold && additionalBonusScore) {
      parts.push(`trên ${bonusCreditThreshold} tín chỉ thưởng +${additionalBonusScore} điểm`);
    }
    if (allowFailedCredits && allowedFailedCredits && penaltyPerFailedCredit) {
      parts.push(
        `nợ tối đa ${allowedFailedCredits} tín chỉ (-${penaltyPerFailedCredit} điểm/tín chỉ)`,
      );
    }
    return {
      badgeLabel: 'Cấu hình quy định tín chỉ',
      summaryText: parts.join(' · '),
    };
  }

  if (criterion.professionalTrainingConfig) {
    const {
      minimumDurationHours,
      baseBonusScore,
      additionalBonusDurationHours,
      additionalBonusScore,
    } = criterion.professionalTrainingConfig;
    const parts = [`Tối thiểu ${minimumDurationHours} giờ (+${baseBonusScore} điểm)`];
    if (additionalBonusDurationHours && additionalBonusScore) {
      parts.push(`từ ${additionalBonusDurationHours} giờ thưởng +${additionalBonusScore} điểm`);
    }
    return {
      badgeLabel: 'Cấu hình bồi dưỡng',
      summaryText: parts.join(' · '),
    };
  }

  if (criterion.ruleCount > 0) {
    return {
      badgeLabel: `${criterion.ruleCount} quy tắc quy đổi`,
      summaryText: '',
    };
  }

  return {
    badgeLabel: 'Chưa có quy tắc',
    summaryText: 'Tiêu chí này chưa thiết lập quy tắc quy đổi.',
  };
}

export function ReusableCriterionCard({
  criterion,
  checked,
  categoryLabel,
  criterionTypeLabel,
  onToggleSelect,
}: {
  criterion: ReusableCriterionSummary;
  checked: boolean;
  categoryLabel?: string;
  criterionTypeLabel?: string;
  onToggleSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const configSummary = formatCriterionSummaryConfig(criterion);

  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));

  return (
    <article
      className={`overflow-hidden rounded-xl border transition-all ${
        checked
          ? 'border-[#395ca5] bg-[#f4f7ff] shadow-[0_2px_12px_rgba(57,92,165,0.1)]'
          : 'border-[#c4c6d2] bg-white hover:border-[#8c909b]'
      }`}
    >
      <div className="flex items-start gap-3.5 p-4">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggleSelect}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="mt-1 size-4.5 shrink-0 cursor-pointer accent-[#002b6b]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {categoryLabel ? (
              <span className="rounded-full bg-[#e8eefc] px-2.5 py-0.5 font-semibold text-[#002b6b]">
                {categoryLabel}
              </span>
            ) : null}
            {criterionTypeLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-0.5 font-medium text-[#434651]">
                {criterionTypeLabel}
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
            <h4
              onClick={onToggleSelect}
              className="cursor-pointer text-base font-bold text-[#191c1e] hover:text-[#002b6b]"
            >
              {criterion.name}
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#002b6b]">
                Điểm tối đa: {criterion.maxScore} điểm
              </span>
              <span className="text-[#747782]">· Trọng số {criterion.weight}</span>
            </div>
          </div>

          {criterion.description ? (
            <p className="mt-1 text-[13px] leading-4 text-[#5d5f68]">{criterion.description}</p>
          ) : null}

          <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#395ca5]">
                <BookOpenCheck aria-hidden="true" className="size-4" />
                {configSummary.badgeLabel}
              </span>
              <Button
                type="button"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((prev) => !prev);
                }}
                className="h-7 px-2 text-xs text-[#002b6b] hover:bg-[#e9efff]"
              >
                {expanded ? (
                  <>
                    Thu gọn <ChevronUp className="ml-1 size-3.5" />
                  </>
                ) : (
                  <>
                    Chi tiết quy tắc <ChevronDown className="ml-1 size-3.5" />
                  </>
                )}
              </Button>
            </div>

            {configSummary.summaryText ? (
              <p className="mt-1.5 text-[12px] leading-5 text-[#273142]">
                {configSummary.summaryText}
              </p>
            ) : null}
          </div>

          {expanded ? (
            <div className="mt-3 border-t border-[#e0e3e6] pt-3">
              {detailQuery.isPending ? (
                <DetailSkeleton className="bg-[#f7f9fc]" label="Đang tải chi tiết quy tắc" />
              ) : detailQuery.error ? (
                <p
                  role="alert"
                  className="rounded-lg bg-[#ffdad6] p-2.5 text-xs text-[#93000a]"
                >
                  {scoringErrorMessage(detailQuery.error)}
                </p>
              ) : detailQuery.data ? (
                <ScoringRuleInspector criterion={detailQuery.data} />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

