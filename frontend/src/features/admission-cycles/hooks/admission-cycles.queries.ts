import { queryOptions } from '@tanstack/react-query';

import {
  getAdmissionCycle,
  getCycleCreationOptions,
  listAdmissionCycles,
  listCycleApplications,
} from '@/features/admission-cycles/api/admission-cycles.api';
import type { ListAdmissionCyclesParams } from '@/features/admission-cycles/types/admission-cycle.types';

export const admissionCycleQueryKeys = {
  all: ['admission-cycles'] as const,
  applications: (cycleId: string) => ['admission-cycles', cycleId, 'applications'] as const,
  creationOptions: (academicYear?: string) =>
    ['admission-cycles', 'creation-options', academicYear ?? ''] as const,
  detail: (cycleId: string) => ['admission-cycles', 'detail', cycleId] as const,
  list: (params: ListAdmissionCyclesParams = {}) =>
    [
      'admission-cycles',
      'list',
      {
        programId: params.programId ?? null,
        status: params.status ?? null,
      },
    ] as const,
};

export const cycleCreationOptionsQueryOptions = (academicYear?: string, enabled = true) =>
  queryOptions({
    enabled,
    queryFn: () => getCycleCreationOptions(academicYear),
    queryKey: admissionCycleQueryKeys.creationOptions(academicYear),
    staleTime: 30_000,
  });

export const admissionCyclesQueryOptions = (
  params: ListAdmissionCyclesParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    queryFn: () => listAdmissionCycles(params),
    queryKey: admissionCycleQueryKeys.list(params),
    staleTime: 30_000,
  });

export const admissionCycleQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getAdmissionCycle(cycleId),
    queryKey: admissionCycleQueryKeys.detail(cycleId),
    staleTime: 30_000,
  });

export const cycleApplicationsQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => listCycleApplications(cycleId),
    queryKey: admissionCycleQueryKeys.applications(cycleId),
    staleTime: 15_000,
  });
