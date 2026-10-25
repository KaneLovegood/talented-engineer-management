import { apiClient } from '@/features/auth/api/auth.api';
import type {
  CreateScoringCommentInput,
  ListScoringCommentsParams,
  ReplyScoringCommentInput,
  ScoringRuleSetComment,
} from '@/features/scoring/types/scoring-comments.types';

export async function listRuleSetComments(
  ruleSetId: string,
  params?: ListScoringCommentsParams,
): Promise<ScoringRuleSetComment[]> {
  return (
    await apiClient.get<ScoringRuleSetComment[]>(`/scoring/rule-sets/${ruleSetId}/comments`, {
      params,
    })
  ).data;
}

export async function createRuleSetComment(
  ruleSetId: string,
  input: CreateScoringCommentInput,
): Promise<ScoringRuleSetComment> {
  return (
    await apiClient.post<ScoringRuleSetComment>(`/scoring/rule-sets/${ruleSetId}/comments`, input)
  ).data;
}

export async function replyRuleSetComment(
  ruleSetId: string,
  commentId: string,
  input: ReplyScoringCommentInput,
): Promise<ScoringRuleSetComment> {
  return (
    await apiClient.post<ScoringRuleSetComment>(
      `/scoring/rule-sets/${ruleSetId}/comments/${commentId}/replies`,
      input,
    )
  ).data;
}

export async function toggleResolveRuleSetComment(
  ruleSetId: string,
  commentId: string,
  isResolved: boolean,
): Promise<ScoringRuleSetComment> {
  return (
    await apiClient.patch<ScoringRuleSetComment>(
      `/scoring/rule-sets/${ruleSetId}/comments/${commentId}/resolve`,
      { isResolved },
    )
  ).data;
}

export async function deleteRuleSetComment(
  ruleSetId: string,
  commentId: string,
): Promise<{ message: string }> {
  return (
    await apiClient.delete<{ message: string }>(
      `/scoring/rule-sets/${ruleSetId}/comments/${commentId}`,
    )
  ).data;
}

export async function deleteRuleSetCommentReply(
  ruleSetId: string,
  commentId: string,
  replyId: string,
): Promise<{ message: string }> {
  return (
    await apiClient.delete<{ message: string }>(
      `/scoring/rule-sets/${ruleSetId}/comments/${commentId}/replies/${replyId}`,
    )
  ).data;
}
