import { describe, expect, it } from 'vitest';

import {
  resolveStudentApplicationTarget,
  studentApplicationCurrentHref,
} from '@/features/achievements/lib/student-application-target';

const applications = [
  { cycleId: 'cycle-c', id: 'application-a' },
  { cycleId: 'cycle-c', id: 'application-b' },
];

describe('resolveStudentApplicationTarget', () => {
  it('prioritizes the exact application id when cycleId is also present', () => {
    expect(
      resolveStudentApplicationTarget({
        applications,
        cycleId: 'cycle-c',
        id: 'application-a',
        isPending: false,
      }),
    ).toEqual({ applicationId: 'application-a', cycleId: 'cycle-c', kind: 'HISTORY' });
  });

  it('resolves a draft application id to CURRENT attempt', () => {
    expect(
      resolveStudentApplicationTarget({
        applications: [{ cycleId: 'cycle-c', id: 'app-draft', status: 'DRAFT' }],
        cycleId: 'cycle-c',
        id: 'app-draft',
        isPending: false,
      }),
    ).toEqual({ cycleId: 'cycle-c', kind: 'CURRENT' });
  });

  it('resolves an exact application id without a cycle parameter', () => {
    expect(
      resolveStudentApplicationTarget({
        applications,
        cycleId: null,
        id: 'application-a',
        isPending: false,
      }),
    ).toEqual({ applicationId: 'application-a', cycleId: 'cycle-c', kind: 'HISTORY' });
  });

  it('opens the current attempt when only cycleId is present', () => {
    expect(
      resolveStudentApplicationTarget({
        applications,
        cycleId: 'cycle-c',
        id: null,
        isPending: false,
      }),
    ).toEqual({ cycleId: 'cycle-c', kind: 'CURRENT' });
  });

  it('waits for applications before resolving an explicit id', () => {
    expect(
      resolveStudentApplicationTarget({
        applications: [],
        cycleId: 'cycle-c',
        id: 'application-a',
        isPending: true,
      }),
    ).toEqual({ kind: 'PENDING' });
  });

  it('does not fall back to the current attempt for an unknown id', () => {
    expect(
      resolveStudentApplicationTarget({
        applications,
        cycleId: 'cycle-c',
        id: 'unknown',
        isPending: false,
      }),
    ).toEqual({ kind: 'NOT_FOUND' });
  });

  it('shows the list without route parameters', () => {
    expect(
      resolveStudentApplicationTarget({
        applications,
        cycleId: null,
        id: null,
        isPending: false,
      }),
    ).toEqual({ kind: 'LIST' });
  });

  it('builds a cycle-only URL for the editable current attempt', () => {
    expect(studentApplicationCurrentHref('cycle-c')).toBe(
      '/dashboard/applications?cycleId=cycle-c',
    );
  });
});
