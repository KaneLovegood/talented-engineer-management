'use client';

import type { CriterionCompatibilityIssue } from '@/features/achievements/types/achievement.types';

interface CompatibilityIssuesViewProps {
  issues: CriterionCompatibilityIssue[];
}

export function CompatibilityIssuesView({ issues }: CompatibilityIssuesViewProps) {
  return (
    <div className="space-y-2">
      <p className="text-fg-muted text-sm">Biểu mẫu sẽ điền sẵn dữ liệu có thể dùng lại.</p>
      <ul className="border-line bg-surface-2 text-fg max-h-40 list-disc space-y-1 overflow-auto rounded-lg border py-3 pr-3 pl-7 text-sm">
        {issues.map((issue, idx) => (
          <li key={idx} className="break-words">
            {issue.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
