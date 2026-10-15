import type {
  ActiveCycle,
  ApplicationFormPrefillResponse,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

export async function getAdmissionCycles(): Promise<ActiveCycle[]> {
  const response = await apiClient.get<ActiveCycle[]>('/student/admission-cycles');
  return response.data;
}

export async function getAdmissionCycle(cycleId: string): Promise<ActiveCycle> {
  const response = await apiClient.get<ActiveCycle>(`/student/admission-cycles/${cycleId}`);
  return response.data;
}

export async function getApplicationFormPrefill(
  cycleId: string,
): Promise<ApplicationFormPrefillResponse> {
  const response = await apiClient.get<ApplicationFormPrefillResponse>(
    `/student/admission-cycles/${cycleId}/application-form/prefill`,
  );
  return response.data;
}
