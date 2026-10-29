import type {
  AchievementWarehouseResponse,
  CreateCriterionDeclarationDto,
  CriterionCompatibilityResponse,
  CriterionDeclarationFormResponse,
  StudentAchievement,
  WarehouseSummary,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

/** Lấy danh sách thành tích trong kho và thông tin quota. */
export async function getAchievementWarehouse(): Promise<AchievementWarehouseResponse> {
  const response = await apiClient.get<AchievementWarehouseResponse>(
    '/student/achievement-warehouse',
  );
  return response.data;
}

/** Lấy thông tin tóm tắt quota của kho cá nhân. */
export async function getAchievementWarehouseSummary(): Promise<WarehouseSummary> {
  const response = await apiClient.get<WarehouseSummary>('/student/achievement-warehouse/summary');
  return response.data;
}

/** Lưu một bản khai đã tồn tại vào kho cá nhân. */
export async function saveToAchievementWarehouse(
  achievementId: string,
): Promise<StudentAchievement> {
  const response = await apiClient.put<StudentAchievement>(
    `/student/achievement-warehouse/${achievementId}`,
  );
  return response.data;
}

/** Bỏ một mục khỏi kho cá nhân (không làm mất dữ liệu đã nộp trong hồ sơ). */
export async function removeFromAchievementWarehouse(achievementId: string): Promise<null> {
  const response = await apiClient.delete<null>(`/student/achievement-warehouse/${achievementId}`);
  return response.data;
}

/** Lấy cấu hình form khai báo chính thức cho tiêu chí của đợt. */
export async function getCriterionDeclarationForm(
  cycleId: string,
  criterionCode: string,
): Promise<CriterionDeclarationFormResponse> {
  const response = await apiClient.get<CriterionDeclarationFormResponse>(
    `/student/admission-cycles/${cycleId}/criteria/${criterionCode}/declaration-form`,
  );
  return response.data;
}

/** Kiểm tra độ tương thích khi tái sử dụng thành tích từ kho cho tiêu chí đợt. */
export async function checkCriterionCompatibility(
  cycleId: string,
  criterionCode: string,
  sourceAchievementId: string,
): Promise<CriterionCompatibilityResponse> {
  const response = await apiClient.post<CriterionCompatibilityResponse>(
    `/student/admission-cycles/${cycleId}/criteria/${criterionCode}/compatibility`,
    { sourceAchievementId },
  );
  return response.data;
}

/** Tạo bản khai riêng cho tiêu chí đợt (có thể tùy chọn lưu thêm vào kho). */
export async function createCriterionDeclaration(
  cycleId: string,
  criterionCode: string,
  dto: CreateCriterionDeclarationDto,
): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>(
    `/student/admission-cycles/${cycleId}/criteria/${criterionCode}/declarations`,
    dto,
  );
  return response.data;
}
