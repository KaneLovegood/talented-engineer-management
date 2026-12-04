import axios from 'axios';

import type {
  AdmissionCycle,
  AdmissionCycleStatus,
  ConfirmPaperApplicationInput,
  CreateAdmissionCycleInput,
  CycleApplicationSummary,
  CycleCreationOption,
  CycleCreationOptionsParams,
  CycleCreationProgramsParams,
  CycleCreationProgramsResponse,
  CycleEndSummary,
  CycleProposalDetail,
  CycleRosterEntry,
  DecideCycleProposalInput,
  ForwardCycleProposalInput,
  ListAdmissionCyclesParams,
  PaginatedAdmissionCyclesResponse,
  RecordPaperApplicationInput,
  ReturnCycleProposalResultInput,
  SubmitCycleProposalInput,
  UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import type { ProposalQueueResponse } from '@/features/final-results/types/proposal-queue.types';
import { getApiErrorMessage } from '@/lib/api-error';

export async function getCycleCreationPrograms(
  params: CycleCreationProgramsParams = {},
): Promise<CycleCreationProgramsResponse> {
  return (
    await apiClient.get<CycleCreationProgramsResponse>('/program-cycles/creation-programs', {
      params: {
        cohort: params.cohort || undefined,
        limit: params.limit ?? 8,
        page: params.page ?? 1,
        q: params.q?.trim() || undefined,
      },
    })
  ).data;
}

export async function getCycleCreationOptions(
  params: CycleCreationOptionsParams = {},
): Promise<CycleCreationOption[]> {
  return (
    await apiClient.get<CycleCreationOption[]>('/program-cycles/creation-options', {
      params: {
        academicYear: params.academicYear,
        programId: params.programId,
        type: params.type,
      },
    })
  ).data;
}

/**
 * Students a promotion/completion cycle would review. The list is a preview:
 * the backend freezes it into applications when the cycle is first opened.
 */
export async function getCycleRosterPreview(programId: string): Promise<CycleRosterEntry[]> {
  return (
    await apiClient.get<CycleRosterEntry[]>('/program-cycles/roster-preview', {
      params: { programId },
    })
  ).data;
}

export async function getCycleEndSummary(cycleId: string): Promise<CycleEndSummary> {
  return (await apiClient.get<CycleEndSummary>(`/program-cycles/${cycleId}/end-summary`)).data;
}

export async function getCyclePublicationSummary(cycleId: string): Promise<CycleEndSummary> {
  return getCycleEndSummary(cycleId);
}

export async function listAdmissionCycles(
  params: ListAdmissionCyclesParams = {},
): Promise<AdmissionCycle[]> {
  return (
    await apiClient.get<AdmissionCycle[]>('/program-cycles', {
      params: {
        cohort: params.cohort,
        intakePaused: params.intakePaused,
        programId: params.programId,
        status: params.status,
        type: params.type,
      },
    })
  ).data;
}

export async function listPaginatedAdmissionCycles(
  params: ListAdmissionCyclesParams = {},
): Promise<PaginatedAdmissionCyclesResponse> {
  return (
    await apiClient.get<PaginatedAdmissionCyclesResponse>('/program-cycles', {
      params: {
        cohort: params.cohort,
        intakePaused: params.intakePaused,
        limit: params.limit ?? 20,
        page: params.page ?? 1,
        programId: params.programId,
        q: params.q,
        status: params.status,
        type: params.type,
      },
    })
  ).data;
}

export async function getAdmissionCycle(id: string): Promise<AdmissionCycle> {
  return (await apiClient.get<AdmissionCycle>(`/program-cycles/${id}`)).data;
}

export async function createAdmissionCycle(
  input: CreateAdmissionCycleInput,
): Promise<AdmissionCycle> {
  return (await apiClient.post<AdmissionCycle>('/program-cycles', input)).data;
}

export async function updateAdmissionCycle(
  id: string,
  input: UpdateAdmissionCycleInput,
): Promise<AdmissionCycle> {
  return (await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}`, input)).data;
}

export async function updateAdmissionCycleStatus(
  id: string,
  status: AdmissionCycleStatus,
  options?: { applicationEndAt?: string; reviewEndAt?: string },
): Promise<AdmissionCycle> {
  return (
    await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}/status`, {
      status,
      ...options,
    })
  ).data;
}

export async function updateAdmissionCycleIntakePaused(
  id: string,
  intakePaused: boolean,
): Promise<AdmissionCycle> {
  return (
    await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}/intake-paused`, { intakePaused })
  ).data;
}

export async function deleteAdmissionCycle(
  id: string,
  adminReason?: string,
  finalizePromotion?: boolean,
): Promise<null> {
  const trimmedReason = adminReason?.trim();
  return (
    await apiClient.delete<null>(`/program-cycles/${id}`, {
      data: {
        ...(trimmedReason ? { adminReason: trimmedReason } : {}),
        ...(finalizePromotion !== undefined ? { finalizePromotion } : {}),
      },
    })
  ).data;
}

export async function listCycleApplications(id: string): Promise<CycleApplicationSummary[]> {
  return (await apiClient.get<CycleApplicationSummary[]>(`/program-cycles/${id}/applications`))
    .data;
}

export async function recordPaperApplication(
  cycleId: string,
  input: RecordPaperApplicationInput,
): Promise<unknown> {
  return (await apiClient.post<unknown>(`/program-cycles/${cycleId}/paper-applications`, input))
    .data;
}

export async function confirmPaperApplication(
  cycleId: string,
  applicationId: string,
  input: ConfirmPaperApplicationInput,
): Promise<unknown> {
  return (
    await apiClient.post<unknown>(
      `/program-cycles/${cycleId}/applications/${applicationId}/confirm-paper`,
      input,
    )
  ).data;
}

export async function listCycleProposals(): Promise<ProposalQueueResponse> {
  return (await apiClient.get<ProposalQueueResponse>('/program-cycles/proposals')).data;
}

export async function getCycleProposal(cycleId: string): Promise<CycleProposalDetail> {
  return (await apiClient.get<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal`)).data;
}

export async function submitCycleProposal(
  cycleId: string,
  input: SubmitCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal/submit`, input)
  ).data;
}

export async function forwardCycleProposal(
  cycleId: string,
  input: ForwardCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(
      `/program-cycles/${cycleId}/proposal/forward-to-rector`,
      input,
    )
  ).data;
}

export async function decideCycleProposal(
  cycleId: string,
  input: DecideCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(
      `/program-cycles/${cycleId}/proposal/rector-decision`,
      input,
    )
  ).data;
}

export async function returnCycleProposalResult(
  cycleId: string,
  input: ReturnCycleProposalResultInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(
      `/program-cycles/${cycleId}/proposal/return-result`,
      input,
    )
  ).data;
}

export async function publishCycleProposal(cycleId: string): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal/publish`, {})
  ).data;
}

export async function remindUnsubmittedApplications(
  cycleId: string,
  payload: { applicationIds?: string[]; customMessage?: string },
): Promise<{ message: string; remindedCount: number }> {
  return (
    await apiClient.post<{ message: string; remindedCount: number }>(
      `/program-cycles/${cycleId}/remind-unsubmitted`,
      payload,
    )
  ).data;
}

export function admissionCycleErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { issues?: Array<{ message: string }> } | undefined;
    if (body?.issues?.length) {
      return body.issues.map((issue) => issue.message).join(' ');
    }
  }
  return getApiErrorMessage(error);
}
