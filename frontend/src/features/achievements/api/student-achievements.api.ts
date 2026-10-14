import type {
  AchievementAttachment,
  AchievementEvidence,
  AchievementInput,
  StudentAchievement,
  SubmittedAchievementInput,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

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

export async function getAchievementAttachmentBlob(attachmentId: string): Promise<Blob> {
  return (
    await apiClient.get<Blob>(`/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    })
  ).data;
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
