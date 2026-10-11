import type { AchievementType } from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

export async function getAchievementTypes(): Promise<AchievementType[]> {
  const response = await apiClient.get<AchievementType[]>('/achievements/types');
  return response.data;
}

export async function getAchievementType(id: string): Promise<AchievementType> {
  return (await apiClient.get<AchievementType>(`/achievements/types/${id}`)).data;
}

export async function createAchievementType(
  input: Partial<AchievementType>,
): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>('/achievements/types', input)).data;
}

export async function updateAchievementType(
  id: string,
  input: Partial<AchievementType>,
): Promise<AchievementType> {
  return (await apiClient.put<AchievementType>(`/achievements/types/${id}`, input)).data;
}

export async function deleteAchievementType(id: string): Promise<void> {
  await apiClient.delete(`/achievements/types/${id}`);
}

export async function publishAchievementTypeSchema(id: string): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>(`/achievements/types/${id}/publish`)).data;
}
