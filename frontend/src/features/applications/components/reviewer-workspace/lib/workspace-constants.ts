'use client';

import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_THEMES,
} from '@/features/applications/components/application-status-badge';

export const statusDisplayNames: Record<string, string> = APPLICATION_STATUS_LABELS;

// Dùng chung theme với ApplicationStatusBadge (single source of truth)
// thay vì map màu cục bộ trùng lặp như trước.
export const statusClassNames: Record<string, string> = Object.fromEntries(
  Object.entries(APPLICATION_STATUS_THEMES).map(([status, theme]) => [status, theme.badgeClass]),
);
