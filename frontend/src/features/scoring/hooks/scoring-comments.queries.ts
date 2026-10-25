import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createRuleSetComment,
  deleteRuleSetComment,
  deleteRuleSetCommentReply,
  listRuleSetComments,
  replyRuleSetComment,
  toggleResolveRuleSetComment,
} from '@/features/scoring/api/scoring-comments.api';
import type {
  CreateScoringCommentInput,
  ListScoringCommentsParams,
  ReplyScoringCommentInput,
} from '@/features/scoring/types/scoring-comments.types';

export const scoringCommentKeys = {
  all: ['scoring-comments'] as const,
  list: (ruleSetId: string, params?: ListScoringCommentsParams) =>
    ['scoring-comments', 'list', ruleSetId, params] as const,
};

export function useRuleSetComments(
  ruleSetId: string,
  params?: ListScoringCommentsParams,
  enabled = true,
) {
  return useQuery({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => listRuleSetComments(ruleSetId, params),
    queryKey: scoringCommentKeys.list(ruleSetId, params),
  });
}

export function useCreateRuleSetComment(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateScoringCommentInput) => createRuleSetComment(ruleSetId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringCommentKeys.all });
    },
  });
}

export function useReplyRuleSetComment(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, input }: { commentId: string; input: ReplyScoringCommentInput }) =>
      replyRuleSetComment(ruleSetId, commentId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringCommentKeys.all });
    },
  });
}

export function useToggleResolveRuleSetComment(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, isResolved }: { commentId: string; isResolved: boolean }) =>
      toggleResolveRuleSetComment(ruleSetId, commentId, isResolved),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringCommentKeys.all });
    },
  });
}

export function useDeleteRuleSetComment(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => deleteRuleSetComment(ruleSetId, commentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringCommentKeys.all });
    },
  });
}

export function useDeleteRuleSetCommentReply(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, replyId }: { commentId: string; replyId: string }) =>
      deleteRuleSetCommentReply(ruleSetId, commentId, replyId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringCommentKeys.all });
    },
  });
}
