import { apiClient } from '@/features/auth/api/auth.api';
import type {
  CreateRuleSetAccessRequestInput,
  ReviewRuleSetAccessRequestInput,
  RuleSetAccessRequest,
  RuleSetSharingInfo,
  ShareUserSearchItem,
  UpdateRuleSetSharingInput,
} from '@/features/scoring/types/scoring-sharing.types';

export async function getRuleSetSharing(ruleSetId: string): Promise<RuleSetSharingInfo> {
  return (await apiClient.get<RuleSetSharingInfo>(`/scoring/rule-sets/${ruleSetId}/sharing`)).data;
}

export async function updateRuleSetSharing(
  ruleSetId: string,
  input: UpdateRuleSetSharingInput,
): Promise<RuleSetSharingInfo> {
  return (await apiClient.put<RuleSetSharingInfo>(`/scoring/rule-sets/${ruleSetId}/sharing`, input))
    .data;
}

export async function searchShareUsers(query: string): Promise<{ items: ShareUserSearchItem[] }> {
  return (
    await apiClient.get<{ items: ShareUserSearchItem[] }>('/users/search-share', {
      params: { q: query },
    })
  ).data;
}

export async function createRuleSetAccessRequest(
  ruleSetId: string,
  input: CreateRuleSetAccessRequestInput,
): Promise<{ message: string; requestId: string }> {
  return (
    await apiClient.post<{ message: string; requestId: string }>(
      `/scoring/rule-sets/${ruleSetId}/access-requests`,
      input,
    )
  ).data;
}

export async function listRuleSetAccessRequests(
  ruleSetId: string,
): Promise<RuleSetAccessRequest[]> {
  return (
    await apiClient.get<RuleSetAccessRequest[]>(`/scoring/rule-sets/${ruleSetId}/access-requests`)
  ).data;
}

export async function reviewRuleSetAccessRequest(
  ruleSetId: string,
  requestId: string,
  input: ReviewRuleSetAccessRequestInput,
): Promise<{ message: string }> {
  return (
    await apiClient.put<{ message: string }>(
      `/scoring/rule-sets/${ruleSetId}/access-requests/${requestId}/review`,
      input,
    )
  ).data;
}
