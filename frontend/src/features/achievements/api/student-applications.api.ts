import type {
  StudentApplication,
  StudyPlanData,
  SubmitApplicationInput,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

/** Every evaluation attempt of the student, newest attempt first within a cycle. */
export async function getMyApplications(): Promise<StudentApplication[]> {
  const response = await apiClient.get<StudentApplication[]>('/student/applications');
  return response.data;
}

/** The current attempt of a cycle. */
export async function getMyApplication(cycleId: string): Promise<StudentApplication> {
  const response = await apiClient.get<StudentApplication>(`/student/applications/${cycleId}`);
  return response.data;
}

/** One exact attempt, including a rejected record that is no longer current. */
export async function getMyApplicationById(applicationId: string): Promise<StudentApplication> {
  const response = await apiClient.get<StudentApplication>(
    `/student/applications/by-id/${applicationId}`,
  );
  return response.data;
}

export async function saveApplicationDraft(
  cycleId: string,
  input: {
    currentStepId?: string;
    applicationForm?: Record<string, unknown>;
    studyPlan?: StudyPlanData | Record<string, unknown>;
    applicationPdfFileId?: string;
    selections: StudentApplication['selections'];
    submissionMethod?: 'ONLINE' | 'PAPER';
    expectedDraftRevision?: number;
  },
): Promise<StudentApplication> {
  return (await apiClient.put<StudentApplication>(`/student/applications/${cycleId}/draft`, input))
    .data;
}

export async function submitApplication(
  cycleId: string,
  input?: SubmitApplicationInput,
): Promise<StudentApplication> {
  return (
    await apiClient.post<StudentApplication>(`/student/applications/${cycleId}/submit`, input ?? {})
  ).data;
}

export async function reapplyApplication(cycleId: string): Promise<StudentApplication> {
  return (await apiClient.post<StudentApplication>(`/student/applications/${cycleId}/reapply`))
    .data;
}

export async function withdrawApplication(cycleId: string): Promise<null> {
  return (await apiClient.delete<null>(`/student/applications/${cycleId}`)).data;
}
