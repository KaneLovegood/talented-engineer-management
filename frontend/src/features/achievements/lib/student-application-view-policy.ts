export function shouldShowApplicationCriteriaPanel(input: {
  activeTab: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  isHistory: boolean;
  profileBlocked: boolean;
}): boolean {
  return input.activeTab === 'CRITERIA_INFO' || (!input.isHistory && input.profileBlocked);
}

export function canReapplyFromApplicationScreen(input: {
  canReapply: boolean;
  isHistory: boolean;
}): boolean {
  return input.canReapply && !input.isHistory;
}

export function canShowRejectedReapplyAction(input: {
  canReapply: boolean;
  cycleClosed: boolean;
  isHistory: boolean;
}): boolean {
  return (
    !input.cycleClosed &&
    canReapplyFromApplicationScreen({
      canReapply: input.canReapply,
      isHistory: input.isHistory,
    })
  );
}

export function shouldValidateApplicationStep(input: { readOnly: boolean }): boolean {
  return !input.readOnly;
}
