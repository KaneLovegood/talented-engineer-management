'use client';

import { Award, Calculator, Layers, ShieldAlert } from 'lucide-react';
import { useMemo } from 'react';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

function getCriterionMinScore(item: EvaluationCriterion): number {
  return (item.fallbackScore || 0) * (item.weight ?? 1);
}

export function CriteriaSummaryStickyBar({ criteria }: { criteria: EvaluationCriterion[] }) {
  const stats = useMemo(() => {
    if (!criteria || criteria.length === 0) {
      return null;
    }

    let maxTotalScore = 0;
    let minTotalScore = 0;
    let mandatoryCount = 0;
    let totalRulesCount = 0;
    const mandatoryList: string[] = [];

    criteria.forEach((item) => {
      const weight = item.weight ?? 1;
      maxTotalScore += (item.maxScore || 0) * weight;
      minTotalScore += getCriterionMinScore(item);
      totalRulesCount += item.scoring?.groups?.length || 0;
      if (item.isMandatory) {
        mandatoryCount += 1;
        mandatoryList.push(item.name);
      }
    });

    return {
      mandatoryCount,
      mandatoryList,
      maxTotalScore: Math.round(maxTotalScore * 10_000) / 10_000,
      minTotalScore: Math.round(minTotalScore * 10_000) / 10_000,
      totalCriteria: criteria.length,
      totalRulesCount,
    };
  }, [criteria]);

  if (!stats) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {/* 1. Tổng tiêu chí & Quy tắc */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-slate-500">
          <div className="bg-accent/10 text-accent grid size-7 place-items-center rounded-lg">
            <Layers aria-hidden="true" className="size-3.5" />
          </div>
          <span className="text-[11px] font-semibold tracking-wider uppercase">Tổng tiêu chí</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl font-bold text-slate-900">{stats.totalCriteria}</span>
          <span className="text-xs text-slate-500">tiêu chí</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-400">
          {stats.totalRulesCount} quy tắc chấm điểm
        </p>
      </div>

      {/* 2. Điểm tối đa */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-slate-500">
          <div className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
            <Award aria-hidden="true" className="size-3.5" />
          </div>
          <span className="text-[11px] font-semibold tracking-wider uppercase">Điểm tối đa</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl font-bold text-emerald-700">{stats.maxTotalScore}</span>
          <span className="text-xs text-slate-500">điểm</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-400">Tổng điểm trần từ các tiêu chí</p>
      </div>

      {/* 3. Điểm tối thiểu */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-slate-500">
          <div className="grid size-7 place-items-center rounded-lg bg-blue-50 text-blue-700">
            <Calculator aria-hidden="true" className="size-3.5" />
          </div>
          <span className="text-[11px] font-semibold tracking-wider uppercase">Điểm tối thiểu</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="text-xl font-bold text-slate-900">{stats.minTotalScore}</span>
          <span className="text-xs text-slate-500">điểm</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-400">Mức sàn khi đạt chuẩn tối thiểu</p>
      </div>

      {/* 4. Tiêu chí bắt buộc */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-slate-500">
          <div
            className={`grid size-7 place-items-center rounded-lg ${
              stats.mandatoryCount > 0
                ? 'bg-amber-50 text-amber-700'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <ShieldAlert aria-hidden="true" className="size-3.5" />
          </div>
          <span className="text-[11px] font-semibold tracking-wider uppercase">Bắt buộc</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span
            className={`text-xl font-bold ${stats.mandatoryCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}
          >
            {stats.mandatoryCount}
          </span>
          <span className="text-xs text-slate-500">tiêu chí</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-400">
          {stats.mandatoryCount > 0 ? 'Loại nếu không đạt chuẩn' : 'Không có tiêu chí loại trừ'}
        </p>
      </div>
    </div>
  );
}
