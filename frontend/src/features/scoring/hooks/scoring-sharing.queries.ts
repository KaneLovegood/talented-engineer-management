import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createRuleSetAccessRequest,
  getRuleSetSharing,
  listRuleSetAccessRequests,
  reviewRuleSetAccessRequest,
  updateRuleSetSharing,
} from '@/features/scoring/api/scoring-sharing.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateRuleSetAccessRequestInput,
  ReviewRuleSetAccessRequestInput,
  UpdateRuleSetSharingInput,
} from '@/features/scoring/types/scoring-sharing.types';

export const scoringSharingKeys = {
  all: ['scoring-sharing'] as const,
  sharing: (id: string) => ['scoring-sharing', 'sharing', id] as const,
  requests: (id: string) => ['scoring-sharing', 'requests', id] as const,
};

export function useRuleSetSharing(ruleSetId: string, enabled = true) {
  return useQuery({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => getRuleSetSharing(ruleSetId),
    queryKey: scoringSharingKeys.sharing(ruleSetId),
  });
}

export function useRuleSetAccessRequests(ruleSetId: string, enabled = true) {
  return useQuery({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => listRuleSetAccessRequests(ruleSetId),
    queryKey: scoringSharingKeys.requests(ruleSetId),
  });
}

export function useUpdateRuleSetSharing(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateRuleSetSharingInput) => updateRuleSetSharing(ruleSetId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scoringSharingKeys.sharing(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSet(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() }),
      ]);
    },
  });
}

export function useCreateAccessRequest(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateRuleSetAccessRequestInput) =>
      createRuleSetAccessRequest(ruleSetId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scoringSharingKeys.requests(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringSharingKeys.sharing(ruleSetId) }),
      ]);
    },
  });
}

export function useReviewAccessRequest(ruleSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      input,
      requestId,
    }: {
      input: ReviewRuleSetAccessRequestInput;
      requestId: string;
    }) => reviewRuleSetAccessRequest(ruleSetId, requestId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scoringSharingKeys.requests(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringSharingKeys.sharing(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSet(ruleSetId) }),
        queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() }),
      ]);
    },
  });
}
