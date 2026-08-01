import { apiClient } from "@/features/auth/auth-api";

import type {
  PendingReview,
  ReviewerApplicationDetail,
  ReviewerApplicationPage,
  ReviewerApplicationStatus,
} from "./reviewer-applications.types";

export async function getReviewerApplications(params: {
  page: number;
  limit: number;
  search?: string;
  status?: ReviewerApplicationStatus | "";
  cycleId?: string;
}): Promise<ReviewerApplicationPage> {
  return (
    await apiClient.get<ReviewerApplicationPage>("/reviewer/applications", {
      params,
    })
  ).data;
}

export async function getReviewerApplication(
  id: string,
): Promise<ReviewerApplicationDetail> {
  return (
    await apiClient.get<ReviewerApplicationDetail>(
      `/reviewer/applications/${id}`,
    )
  ).data;
}

export async function batchReviewApplication(
  id: string,
  input: {
    reviews: PendingReview[];
    autoApproveRemaining?: boolean;
    version: number;
  },
): Promise<ReviewerApplicationDetail> {
  return (
    await apiClient.post<ReviewerApplicationDetail>(
      `/reviewer/applications/${id}/achievements/batch-review`,
      input,
    )
  ).data;
}

export async function finalizeApplicationReview(
  id: string,
  version: number,
): Promise<ReviewerApplicationDetail> {
  return (
    await apiClient.post<ReviewerApplicationDetail>(
      `/reviewer/applications/${id}/finalize`,
      { version },
    )
  ).data;
}
