/**
 * Utility functions for formatting dates and date ranges in Study Plan documents and forms.
 */

export function formatStudyPlanDate(dateStr?: string | null): string {
  if (!dateStr?.trim()) {
    return '';
  }
  const trimmed = dateStr.trim();
  return trimmed.includes('-') ? trimmed.split('-').reverse().join('/') : trimmed;
}

export function formatStudyPlanTimeRange(
  startDate?: string | null,
  endDate?: string | null,
): string {
  const start = formatStudyPlanDate(startDate);
  const end = formatStudyPlanDate(endDate);

  if (start && end) {
    return `${start} – ${end}`;
  }
  if (start) {
    return `Từ ${start}`;
  }
  if (end) {
    return `Đến ${end}`;
  }
  return '—';
}
