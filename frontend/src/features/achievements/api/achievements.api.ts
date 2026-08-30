import type {
  AchievementAttachment,
  AiAchievementBatch,
  AiAchievementBatchItem,
  AchievementEvidence,
  AchievementInput,
  AchievementType,
  ActiveCycle,
  StudentAchievement,
  StudentApplication,
  SubmittedAchievementInput,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

export async function getActiveCycle(): Promise<ActiveCycle | null> {
  try {
    const response = await apiClient.get<ActiveCycle>('/student/active-cycle');
    return response.data;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getActiveApplication(): Promise<StudentApplication | null> {
  try {
    const response = await apiClient.get<StudentApplication>('/student/applications/active');
    return response.data;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function saveApplicationDraft(
  selections: StudentApplication['selections'],
): Promise<StudentApplication> {
  return (
    await apiClient.put<StudentApplication>('/student/applications/active/draft', { selections })
  ).data;
}

export async function submitActiveApplication(): Promise<StudentApplication> {
  return (await apiClient.post<StudentApplication>('/student/applications/active/submit')).data;
}

export async function getAchievementTypes(): Promise<AchievementType[]> {
  const response = await apiClient.get<AchievementType[]>('/achievements/types');
  return response.data;
}

export async function getMyAchievements(): Promise<StudentAchievement[]> {
  const response = await apiClient.get<StudentAchievement[]>('/achievements/my');
  return response.data;
}

export async function getAchievement(id: string): Promise<StudentAchievement> {
  return (await apiClient.get<StudentAchievement>(`/achievements/${id}`)).data;
}

export async function createAchievement(input: AchievementInput): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>('/achievements/my', input);
  return response.data;
}

export async function uploadAchievementAttachment(
  file: File,
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AchievementAttachment> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<AchievementAttachment>('/attachments', formData, {
    signal: options?.signal,
    timeout: 30_000,
    onUploadProgress: (event) => {
      if (event.total) {
        options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
      }
    },
  });
  return response.data;
}

export async function createSubmittedAchievement(
  input: SubmittedAchievementInput,
): Promise<StudentAchievement> {
  return (await apiClient.post<StudentAchievement>('/achievements', input)).data;
}

export async function createAiAchievementBatch(
  files: File[],
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AiAchievementBatch> {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));
  return (
    await apiClient.post<AiAchievementBatch>('/achievements/ai-batches', formData, {
      signal: options?.signal,
      timeout: 60_000,
      onUploadProgress: (event) => {
        if (event.total) {
          options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
        }
      },
    })
  ).data;
}

export async function getAiAchievementBatch(batchId: string): Promise<AiAchievementBatch> {
  return (await apiClient.get<AiAchievementBatch>(`/achievements/ai-batches/${batchId}`)).data;
}

export async function getAiAchievementBatches(): Promise<AiAchievementBatch[]> {
  return (await apiClient.get<AiAchievementBatch[]>('/achievements/ai-batches')).data;
}

export async function getAchievementAttachmentBlob(attachmentId: string): Promise<Blob> {
  return (
    await apiClient.get<Blob>(`/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    })
  ).data;
}

export async function getAiExtractionJob(jobId: string): Promise<AiAchievementBatchItem> {
  return (await apiClient.get<AiAchievementBatchItem>(`/achievements/ai-jobs/${jobId}`)).data;
}

export async function confirmAiAchievement(
  jobId: string,
  input: AchievementInput,
): Promise<StudentAchievement> {
  return (await apiClient.post<StudentAchievement>(`/achievements/ai-jobs/${jobId}/confirm`, input))
    .data;
}

export async function confirmAllAiAchievements(
  batchId: string,
  items: Array<{ jobId: string; achievement: AchievementInput }>,
): Promise<StudentAchievement[]> {
  return (
    await apiClient.post<StudentAchievement[]>(`/achievements/ai-batches/${batchId}/confirm-all`, {
      items,
    })
  ).data;
}

export async function retryAiExtractionJob(jobId: string): Promise<AiAchievementBatchItem> {
  return (await apiClient.post<AiAchievementBatchItem>(`/achievements/ai-jobs/${jobId}/retry`))
    .data;
}

export async function updateAchievement(
  id: string,
  input: AchievementInput,
): Promise<StudentAchievement> {
  const response = await apiClient.put<StudentAchievement>(`/achievements/my/${id}`, input);
  return response.data;
}

export async function deleteAchievement(id: string): Promise<void> {
  await apiClient.delete(`/achievements/my/${id}`);
}

export async function submitAchievement(id: string): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>(`/achievements/my/${id}/submit`);
  return response.data;
}

export async function uploadAchievementEvidence(
  achievementId: string,
  file: File,
  documentType = 'Minh chứng thành tích',
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AchievementEvidence> {
  const formData = new FormData();
  formData.append('achievementId', achievementId);
  formData.append('documentType', documentType);
  formData.append('file', file);
  const response = await apiClient.post<AchievementEvidence>(
    '/achievements/upload-evidence',
    formData,
    {
      timeout: 30_000,
      signal: options?.signal,
      onUploadProgress: (event) => {
        if (event.total) {
          options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
        }
      },
    },
  );
  return response.data;
}

export async function deleteAchievementEvidence(fileId: string): Promise<void> {
  await apiClient.delete(`/achievement-evidence/${fileId}`);
}

export async function downloadAchievementEvidence(
  fileId: string,
  originalName: string,
): Promise<void> {
  const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = originalName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function getAchievementType(id: string): Promise<AchievementType> {
  return (await apiClient.get<AchievementType>(`/achievements/types/${id}`)).data;
}

export async function createAchievementType(input: Partial<AchievementType>): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>('/achievements/types', input)).data;
}

export async function updateAchievementType(
  id: string,
  input: Partial<AchievementType>,
): Promise<AchievementType> {
  return (await apiClient.put<AchievementType>(`/achievements/types/${id}`, input)).data;
}

export async function publishAchievementTypeSchema(id: string): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>(`/achievements/types/${id}/publish`)).data;
}

export async function getReviewerApplications(cycleId?: string, status?: string): Promise<any[]> {
  const params: Record<string, string> = {};
  if (cycleId) params.cycleId = cycleId;
  if (status) params.status = status;
  return (await apiClient.get<any[]>('/reviewer/applications', { params })).data;
}

export async function getReviewerApplicationDetails(id: string): Promise<any> {
  return (await apiClient.get<any>(`/reviewer/applications/${id}`)).data;
}

export async function reviewApplicationAchievement(
  id: string,
  achievementId: string,
  status: string,
  comment?: string,
): Promise<any> {
  return (
    await apiClient.put<any>(`/reviewer/applications/${id}/achievements/${achievementId}/review`, {
      status,
      comment,
    })
  ).data;
}

export async function updateReviewerApplicationStatus(
  id: string,
  status: string,
  result?: string,
  score?: number,
  scoreBreakdown?: any[],
): Promise<any> {
  return (
    await apiClient.put<any>(`/reviewer/applications/${id}/status`, {
      status,
      result,
      score,
      scoreBreakdown,
    })
  ).data;
}
