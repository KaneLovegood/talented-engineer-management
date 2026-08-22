import { apiClient } from '@/features/auth/api/auth.api';
import type {
  CreatedProgram,
  CreateProgramInput,
  CriteriaProfileDetail,
  CriteriaProfileOption,
  ProgramCreationOptions,
  ProgramSummary,
} from '@/features/programs/types/programs.types';

/** @deprecated `criteria_profiles` has been removed; use scoring rule sets. */
export async function getCriteriaProfiles(): Promise<CriteriaProfileOption[]> {
  return [];
}
/** @deprecated `criteria_profiles` has been removed; use scoring rule sets. */
export async function getCriteriaProfile(_id: string): Promise<CriteriaProfileDetail> {
  throw new Error('Criteria profiles have been removed. Use scoring rule sets.');
}

export async function getProgramCreationOptions(): Promise<ProgramCreationOptions> {
  return (await apiClient.get<ProgramCreationOptions>('/programs/creation-options')).data;
}

export async function getPrograms(): Promise<ProgramSummary[]> {
  return (await apiClient.get<ProgramSummary[]>('/programs')).data;
}

export async function createProgram(input: CreateProgramInput): Promise<CreatedProgram> {
  return (await apiClient.post<CreatedProgram>('/programs', input)).data;
}

export async function updateProgramStatus(
  id: string,
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE',
): Promise<void> {
  await apiClient.patch(`/programs/${id}/status`, { status });
}

export async function deleteProgram(id: string): Promise<void> {
  await apiClient.delete(`/programs/${id}`);
}
