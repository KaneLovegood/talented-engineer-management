import { describe, expect, it } from 'vitest';

import {
  buildCycleStageUrl,
  hasApplicationsDeepLink,
  resolveCycleDetailStage,
} from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';

describe('use-cycle-detail-stage helpers', () => {
  it('detects applications deep links from view, notification, criteria, and application ids', () => {
    expect(hasApplicationsDeepLink(new URLSearchParams(''))).toBe(false);
    expect(hasApplicationsDeepLink(new URLSearchParams('view=applications'))).toBe(true);
    expect(hasApplicationsDeepLink(new URLSearchParams('appTab=pending'))).toBe(true);
    expect(hasApplicationsDeepLink(new URLSearchParams('id=app-123'))).toBe(true);
    expect(hasApplicationsDeepLink(new URLSearchParams('appId=app-456'))).toBe(true);
    expect(hasApplicationsDeepLink(new URLSearchParams('tab=criteria'))).toBe(true);
  });

  it('defaults to overview on cycle click and opens applications on Xem ho so, notifications, or return state', () => {
    expect(resolveCycleDetailStage(new URLSearchParams(''), 'overview', false, false)).toBe(
      'overview',
    );
    expect(
      resolveCycleDetailStage(new URLSearchParams('view=applications'), 'overview', false, false),
    ).toBe('applications');
    expect(
      resolveCycleDetailStage(new URLSearchParams('appTab=pending'), 'overview', false, false),
    ).toBe('applications');
    expect(resolveCycleDetailStage(new URLSearchParams('id=app-1'), 'overview', false, false)).toBe(
      'applications',
    );
    expect(resolveCycleDetailStage(new URLSearchParams(''), 'applications', false, false)).toBe(
      'applications',
    );
    expect(resolveCycleDetailStage(new URLSearchParams(''), 'overview', true, false)).toBe(
      'applications',
    );
    expect(
      resolveCycleDetailStage(new URLSearchParams('view=overview'), 'overview', true, false),
    ).toBe('overview');
    expect(
      resolveCycleDetailStage(new URLSearchParams('view=applications'), 'applications', true, true),
    ).toBe('overview');
  });

  it('syncs URL with ?view=applications cleanly and clears app query params when returning to overview', () => {
    expect(buildCycleStageUrl('/dashboard/admission-cycles/c1', 'c1', 'applications')).toBe(
      '/dashboard/admission-cycles/c1?view=applications',
    );
    expect(
      buildCycleStageUrl('/dashboard/admission-cycles/c1?view=applications', 'c1', 'overview'),
    ).toBe('/dashboard/admission-cycles/c1');
    expect(
      buildCycleStageUrl(
        '/dashboard/admission-cycles/c1/applications?appTab=pending&tab=criteria',
        'c1',
        'overview',
      ),
    ).toBe('/dashboard/admission-cycles/c1');
  });
});
