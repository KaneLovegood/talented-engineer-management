'use client';

import { AlertCircle } from 'lucide-react';
import React from 'react';

import type { CriterionCompatibilityIssue } from '@/features/achievements/types/achievement.types';

interface CompatibilityIssuesViewProps {
  issues: CriterionCompatibilityIssue[];
}

export function CompatibilityIssuesView({ issues }: CompatibilityIssuesViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold text-amber-950">Thành tích chưa đủ điều kiện điền tự động!</p>
          <p className="mt-0.5 leading-relaxed text-amber-800">
            Thành tích này cần được bổ sung hoặc điều chỉnh một số thông tin theo biểu mẫu yêu cầu
            của tiêu chí.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-bold text-slate-800">
          Chi tiết các thông tin cần điều chỉnh:
        </span>
        <div className="max-h-48 space-y-1.5 overflow-y-auto">
          {issues.map((issue, idx) => (
            <div
              key={idx}
              className="space-y-0.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700"
            >
              {issue.fieldLabel && (
                <span className="block font-bold text-slate-900">{issue.fieldLabel}:</span>
              )}
              <p className="text-slate-600">{issue.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
