import axios from "axios";

import { apiClient } from "@/features/auth/api/auth.api";

import type {
  AchievementEvidence,
  AchievementInput,
  AchievementType,
  ActiveCycle,
  StudentApplication,
  StudentAchievement,
} from "@/features/achievements/types/achievement.types";

export async function getActiveCycle(): Promise<ActiveCycle> {
  return (await apiClient.get<ActiveCycle>("/student/active-cycle")).data;
}

export async function getActiveApplication(): Promise<StudentApplication> {
  return (
    await apiClient.get<StudentApplication>("/student/applications/active")
  ).data;
}

export async function saveApplicationDraft(
  selections: StudentApplication["selections"],
): Promise<StudentApplication> {
  return (
    await apiClient.put<StudentApplication>(
      "/student/applications/active/draft",
      { selections },
    )
  ).data;
}

export async function submitActiveApplication(): Promise<StudentApplication> {
  return (
    await apiClient.post<StudentApplication>(
      "/student/applications/active/submit",
    )
  ).data;
}

interface ApiErrorBody {
  message?: string | string[];
}

export async function getAchievementTypes(): Promise<AchievementType[]> {
  const response = await apiClient.get<AchievementType[]>("/achievements/types");
  return response.data;
}

export async function getMyAchievements(): Promise<StudentAchievement[]> {
  const response =
    await apiClient.get<StudentAchievement[]>("/achievements/my");
  return response.data;
}

export async function createAchievement(
  input: AchievementInput,
): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>(
    "/achievements/my",
    input,
  );
  return response.data;
}

export async function updateAchievement(
  id: string,
  input: AchievementInput,
): Promise<StudentAchievement> {
  const response = await apiClient.put<StudentAchievement>(
    `/achievements/my/${id}`,
    input,
  );
  return response.data;
}

export async function deleteAchievement(id: string): Promise<void> {
  await apiClient.delete(`/achievements/my/${id}`);
}

export async function submitAchievement(
  id: string,
): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>(
    `/achievements/my/${id}/submit`,
  );
  return response.data;
}

export async function uploadAchievementEvidence(
  achievementId: string,
  file: File,
  documentType = "Minh chứng thành tích",
): Promise<AchievementEvidence> {
  const formData = new FormData();
  formData.append("achievementId", achievementId);
  formData.append("documentType", documentType);
  formData.append("file", file);
  const response = await apiClient.post<AchievementEvidence>(
    "/achievements/upload-evidence",
    formData,
    { timeout: 30_000 },
  );
  return response.data;
}

export function getAchievementErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return "Đã xảy ra lỗi. Vui lòng thử lại.";
  }
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message.join(" ");
  return message || "Không thể kết nối đến máy chủ.";
}
