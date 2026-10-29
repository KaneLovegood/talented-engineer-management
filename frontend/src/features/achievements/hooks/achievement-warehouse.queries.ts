import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getAchievementWarehouse,
  getAchievementWarehouseSummary,
  getCriterionDeclarationForm,
} from '@/features/achievements/api/achievements.api';

export const warehouseQueryKeys = {
  all: ['student', 'achievement-warehouse'] as const,
  items: () => ['student', 'achievement-warehouse', 'items'] as const,
  summary: () => ['student', 'achievement-warehouse', 'summary'] as const,
  declarationForm: (cycleId: string, criterionCode: string) =>
    ['student', 'declaration-form', cycleId, criterionCode] as const,
};

export const achievementWarehouseQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getAchievementWarehouse,
    queryKey: warehouseQueryKeys.items(),
    staleTime: 30_000,
  });

export const achievementWarehouseSummaryQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getAchievementWarehouseSummary,
    queryKey: warehouseQueryKeys.summary(),
    staleTime: 30_000,
  });

export const criterionDeclarationFormQueryOptions = (
  cycleId: string,
  criterionCode: string,
  enabled = true,
) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId) && Boolean(criterionCode),
    queryFn: () => getCriterionDeclarationForm(cycleId, criterionCode),
    queryKey: warehouseQueryKeys.declarationForm(cycleId, criterionCode),
    staleTime: 60_000,
  });
