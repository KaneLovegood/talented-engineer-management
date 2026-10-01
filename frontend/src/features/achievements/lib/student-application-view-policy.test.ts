import { describe, expect, it } from 'vitest';

import {
  canReapplyFromApplicationScreen,
  canShowRejectedReapplyAction,
  shouldShowApplicationCriteriaPanel,
  shouldValidateApplicationStep,
} from '@/features/achievements/lib/student-application-view-policy';

describe('student application view policy', () => {
  it('shows the application content for an exact historical attempt', () => {
    expect(
      shouldShowApplicationCriteriaPanel({
        activeTab: 'APPLY_STEPPER',
        isHistory: true,
        profileBlocked: true,
      }),
    ).toBe(false);
  });

  it('still shows criteria when the criteria tab is selected', () => {
    expect(
      shouldShowApplicationCriteriaPanel({
        activeTab: 'CRITERIA_INFO',
        isHistory: true,
        profileBlocked: false,
      }),
    ).toBe(true);
  });

  it('does not offer re-application from a historical record', () => {
    expect(canReapplyFromApplicationScreen({ canReapply: true, isHistory: true })).toBe(false);
    expect(
      canShowRejectedReapplyAction({
        canReapply: true,
        cycleClosed: false,
        isHistory: true,
      }),
    ).toBe(false);
  });

  it('shows the rejected re-application action only for an eligible current attempt', () => {
    expect(
      canShowRejectedReapplyAction({
        canReapply: true,
        cycleClosed: false,
        isHistory: false,
      }),
    ).toBe(true);
    expect(
      canShowRejectedReapplyAction({
        canReapply: true,
        cycleClosed: true,
        isHistory: false,
      }),
    ).toBe(false);
  });

  it('does not validate read-only data while navigating its steps', () => {
    expect(shouldValidateApplicationStep({ readOnly: true })).toBe(false);
    expect(shouldValidateApplicationStep({ readOnly: false })).toBe(true);
  });
});
