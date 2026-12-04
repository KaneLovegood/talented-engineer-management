import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getAdmissionCycle,
  getCycleCreationOptions,
  getCycleCreationPrograms,
  getCycleEndSummary,
  getCycleRosterPreview,
  listAdmissionCycles,
  listCycleApplications,
  listCycleProposals,
  listPaginatedAdmissionCycles,
} from '@/features/admission-cycles/api/admission-cycles.api';
import type {
  CycleCreationOptionsParams,
  CycleCreationProgramsParams,
  ListAdmissionCyclesParams,
} from '@/features/admission-cycles/types/admission-cycle.types';

export const admissionCycleQueryKeys = {
  all: ['admission-cycles'] as const,
  applications: (cycleId: string) => ['admission-cycles', cycleId, 'applications'] as const,
  creationOptions: (params: CycleCreationOptionsParams = {}) =>
    [
      'admission-cycles',
      'creation-options',
      {
        academicYear: params.academicYear ?? '',
        programId: params.programId ?? null,
        type: params.type ?? null,
      },
    ] as const,
  creationPrograms: (params: CycleCreationProgramsParams = {}) =>
    [
      'admission-cycles',
      'creation-programs',
      {
        cohort: params.cohort ?? '',
        limit: params.limit ?? 8,
        page: params.page ?? 1,
        q: params.q ?? '',
      },
    ] as const,
  detail: (cycleId: string) => ['admission-cycles', 'detail', cycleId] as const,
  list: (params: ListAdmissionCyclesParams = {}) =>
    [
      'admission-cycles',
      'list',
      {
        cohort: params.cohort ?? null,
        intakePaused: params.intakePaused ?? null,
        programId: params.programId ?? null,
        status: params.status ?? null,
        type: params.type ?? null,
      },
    ] as const,
  paginatedList: (params: ListAdmissionCyclesParams = {}) =>
    [
      'admission-cycles',
      'paginated-list',
      {
        cohort: params.cohort ?? null,
        intakePaused: params.intakePaused ?? null,
        limit: params.limit ?? 20,
        page: params.page ?? 1,
        programId: params.programId ?? null,
        q: params.q ?? '',
        status: params.status ?? null,
        type: params.type ?? null,
      },
    ] as const,
  endSummary: (cycleId: string) => ['admission-cycles', cycleId, 'end-summary'] as const,
  proposals: () => ['admission-cycles', 'proposals'] as const,
  publicationSummary: (cycleId: string) => ['admission-cycles', cycleId, 'end-summary'] as const,
  rosterPreview: (programId: string) => ['admission-cycles', 'roster-preview', programId] as const,
};

export const cycleCreationProgramsQueryOptions = (
  params: CycleCreationProgramsParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => getCycleCreationPrograms(params),
    queryKey: admissionCycleQueryKeys.creationPrograms(params),
    staleTime: 30_000,
  });

export const cycleCreationOptionsQueryOptions = (
  params: CycleCreationOptionsParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => getCycleCreationOptions(params),
    queryKey: admissionCycleQueryKeys.creationOptions(params),
    staleTime: 30_000,
  });

export const cycleRosterPreviewQueryOptions = (programId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(programId),
    queryFn: () => getCycleRosterPreview(programId),
    queryKey: admissionCycleQueryKeys.rosterPreview(programId),
    staleTime: 30_000,
  });

export const cycleEndSummaryQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getCycleEndSummary(cycleId),
    queryKey: admissionCycleQueryKeys.endSummary(cycleId),
    staleTime: 10_000,
  });

export const cyclePublicationSummaryQueryOptions = (cycleId: string, enabled = true) =>
  cycleEndSummaryQueryOptions(cycleId, enabled);

export const admissionCyclesQueryOptions = (
  params: ListAdmissionCyclesParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => listAdmissionCycles(params),
    queryKey: admissionCycleQueryKeys.list(params),
    staleTime: 30_000,
  });

export const paginatedAdmissionCyclesQueryOptions = (
  params: ListAdmissionCyclesParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => listPaginatedAdmissionCycles(params),
    queryKey: admissionCycleQueryKeys.paginatedList(params),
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

export const proposalQueueQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: () => listCycleProposals(),
    queryKey: admissionCycleQueryKeys.proposals(),
    staleTime: 15_000,
  });
