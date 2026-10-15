import type { RuleSetVersion } from '@/features/scoring/types/scoring.types';

export function versionStatusLabel(version: RuleSetVersion): string {
  if (version.status === 'ARCHIVED') {
    return 'Đã lưu trữ';
  }
  if (version.status === 'DRAFT') {
    return 'Bản nháp';
  }
  if (version.isActive === false) {
    return 'Dừng hoạt động';
  }
  return 'Đang hoạt động';
}
