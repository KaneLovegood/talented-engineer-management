import { apiClient } from '@/features/auth/api/auth.api';
import type {
  ActiveEditImpactResponse,
  CompleteActiveEditResponse,
  ReopenPausedCyclesResponse,
  UnlockActiveEditResponse,
} from '@/features/scoring/types/scoring.types';

export async function getActiveEditImpact(versionId: string): Promise<ActiveEditImpactResponse> {
  return (
    await apiClient.get<ActiveEditImpactResponse>(
      `/scoring/versions/${versionId}/active-edit-impact`,
    )
  ).data;
}

export async function unlockForActiveEdit(
  versionId: string,
  input: { confirmed: true; expectedUpdatedAt?: string },
): Promise<UnlockActiveEditResponse> {
  return (
    await apiClient.post<UnlockActiveEditResponse>(
      `/scoring/versions/${versionId}/unlock-active-edit`,
      input,
    )
  ).data;
}

export async function completeActiveEdit(
  versionId: string,
  input: { expectedUpdatedAt?: string } = {},
): Promise<CompleteActiveEditResponse> {
  return (
    await apiClient.post<CompleteActiveEditResponse>(
      `/scoring/versions/${versionId}/complete-active-edit`,
      input,
    )
  ).data;
}

export async function reopenPausedCycles(
  versionId: string,
  cycleIds: string[],
): Promise<ReopenPausedCyclesResponse> {
  return (
    await apiClient.post<ReopenPausedCyclesResponse>(
      `/scoring/versions/${versionId}/reopen-cycles`,
      { cycleIds },
    )
  ).data;
}
