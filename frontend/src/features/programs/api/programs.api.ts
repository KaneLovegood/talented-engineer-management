import { apiClient } from "@/features/auth/api/auth.api";

import type {
  CriteriaProfileDetail,
  CriteriaProfileOption,
  CreatedProgram,
  CreateProgramInput,
  ProgramCreationOptions,
  ProgramSummary,
} from "@/features/programs/types/programs.types";

export async function getProgramCreationOptions(): Promise<ProgramCreationOptions> {
  const response = await apiClient.get<ProgramCreationOptions>("/programs/creation-options");
  return response.data;
}

export async function getCriteriaProfiles(): Promise<CriteriaProfileOption[]> {
  const response = await apiClient.get<CriteriaProfileOption[]>(
    "/programs/criteria-profiles",
  );
  return response.data;
}

export async function getCriteriaProfile(
  criteriaProfileId: string,
): Promise<CriteriaProfileDetail> {
  const response = await apiClient.get<CriteriaProfileDetail>(
    `/programs/criteria-profiles/${criteriaProfileId}`,
  );
  return response.data;
}

export async function getPrograms(): Promise<ProgramSummary[]> {
  const response = await apiClient.get<ProgramSummary[]>("/programs");
  return response.data;
}

export async function createProgram(input: CreateProgramInput): Promise<CreatedProgram> {
  const response = await apiClient.post<CreatedProgram>("/programs", input);
  return response.data;
}
