import { describe, expect, it } from 'vitest';

import type { RuleSetVersion } from '@/features/scoring/types/scoring.types';

import type { WizardStep } from './wizard.types';
import {
  buildWizardUrl,
  parseWizardStepParam,
  resolveInitialWizardStep,
  shouldResumeInCreateWizard,
} from './wizard-routing';

function makeVersion(overrides: Partial<RuleSetVersion> = {}): RuleSetVersion {
  return {
    id: 'v1',
    ruleSetId: 'rs-1',
    versionNumber: 1,
    status: 'DRAFT',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
    publishedAt: null,
    archivedAt: null,
    isActive: true,
    ...overrides,
  };
}

describe('wizard-routing', () => {
  it('1. parses valid wizard step params (1 | 2 | 3) and rejects invalid values', () => {
    const validCases: Array<[string, WizardStep]> = [
      ['1', 1],
      ['2', 2],
      ['3', 3],
      [' 2 ', 2],
    ];
    for (const [raw, expected] of validCases) {
      expect(parseWizardStepParam(raw)).toBe(expected);
    }

    const invalidCases: Array<string | null | undefined> = [
      '0',
      '4',
      '-1',
      '1.5',
      'abc',
      '',
      null,
      undefined,
    ];
    for (const raw of invalidCases) {
      expect(parseWizardStepParam(raw)).toBeUndefined();
    }
  });

  it('2. resumes in create wizard only for manageable non-system v1 DRAFT rule sets', () => {
    const v1Draft = makeVersion({ versionNumber: 1, status: 'DRAFT' });

    expect(
      shouldResumeInCreateWizard({ ruleSet: { isManageable: true, latestVersion: v1Draft } }),
    ).toBe(true);
    expect(shouldResumeInCreateWizard({ ruleSet: { latestVersion: v1Draft } })).toBe(true);
    expect(shouldResumeInCreateWizard({ versions: [{ versionNumber: 1, status: 'DRAFT' }] })).toBe(
      true,
    );

    expect(
      shouldResumeInCreateWizard({
        isSystemTemplate: true,
        isManageable: true,
        versions: [{ versionNumber: 1, status: 'DRAFT' }],
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        isManageable: false,
        versions: [{ versionNumber: 1, status: 'DRAFT' }],
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({ ruleSet: { isManageable: false, latestVersion: v1Draft } }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        isManageable: true,
        ruleSet: {
          isManageable: false,
          latestVersion: makeVersion({ versionNumber: 1, status: 'DRAFT' }),
        },
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        ruleSet: { isManageable: false, latestVersion: v1Draft },
        versions: [{ versionNumber: 1, status: 'DRAFT' }],
      }),
    ).toBe(false);

    expect(
      shouldResumeInCreateWizard({
        isManageable: true,
        versions: [{ versionNumber: 1, status: 'PUBLISHED' }],
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        ruleSet: {
          isManageable: true,
          latestVersion: makeVersion({ versionNumber: 1, status: 'PUBLISHED' }),
        },
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        isManageable: true,
        versions: [{ versionNumber: 1, status: 'ARCHIVED' }],
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        isManageable: true,
        versions: [{ versionNumber: 2, status: 'DRAFT' }],
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        ruleSet: {
          isManageable: true,
          latestVersion: makeVersion({ id: 'v2', versionNumber: 2, status: 'DRAFT' }),
        },
      }),
    ).toBe(false);
    expect(
      shouldResumeInCreateWizard({
        isManageable: true,
        ruleSet: { isManageable: true, latestVersion: v1Draft },
        versions: [
          { versionNumber: 1, status: 'PUBLISHED' },
          { versionNumber: 1.1, status: 'DRAFT' },
        ],
      }),
    ).toBe(false);
    expect(shouldResumeInCreateWizard({ isManageable: true, versions: [] })).toBe(false);
    expect(
      shouldResumeInCreateWizard({ ruleSet: { isManageable: true, latestVersion: null } }),
    ).toBe(false);
    expect(shouldResumeInCreateWizard({ ruleSet: null })).toBe(false);
  });

  it('3. resolves initial wizard step by priority (no ruleSetId -> 1, else url -> saved -> criteriaCount)', () => {
    expect(
      resolveInitialWizardStep({
        hasRuleSetId: false,
        urlStep: 3,
        savedStep: 2,
        criteriaCount: 4,
      }),
    ).toBe(1);
    expect(resolveInitialWizardStep({ hasRuleSetId: false, criteriaCount: 0 })).toBe(1);

    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        urlStep: 1,
        savedStep: 3,
        criteriaCount: 0,
      }),
    ).toBe(1);
    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        urlStep: 3,
        savedStep: 2,
        criteriaCount: 0,
      }),
    ).toBe(3);

    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        savedStep: 2,
        criteriaCount: 5,
      }),
    ).toBe(2);
    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        savedStep: 3,
        criteriaCount: 0,
      }),
    ).toBe(3);

    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        savedStep: null,
        criteriaCount: 0,
      }),
    ).toBe(2);
    expect(
      resolveInitialWizardStep({
        hasRuleSetId: true,
        savedStep: null,
        criteriaCount: 2,
      }),
    ).toBe(3);
  });

  it('4. builds canonical /dashboard/scoring create URLs with optional ruleSetId, versionId, and step', () => {
    expect(buildWizardUrl()).toBe('/dashboard/scoring?action=create');
    expect(buildWizardUrl({})).toBe('/dashboard/scoring?action=create');
    expect(buildWizardUrl({ ruleSetId: 'rs-1' })).toBe(
      '/dashboard/scoring?action=create&ruleSetId=rs-1',
    );
    expect(buildWizardUrl({ ruleSetId: 'rs-1', versionId: 'ver-1' })).toBe(
      '/dashboard/scoring?action=create&ruleSetId=rs-1&versionId=ver-1',
    );
    expect(buildWizardUrl({ ruleSetId: 'rs-1', versionId: 'ver-1', step: 2 })).toBe(
      '/dashboard/scoring?action=create&ruleSetId=rs-1&versionId=ver-1&step=2',
    );
    expect(buildWizardUrl({ ruleSetId: 'rs-1', step: 3 })).toBe(
      '/dashboard/scoring?action=create&ruleSetId=rs-1&step=3',
    );
    expect(buildWizardUrl({ ruleSetId: '  ', versionId: '' })).toBe(
      '/dashboard/scoring?action=create',
    );

    const parsed = new URL(
      buildWizardUrl({ ruleSetId: 'rs 1', versionId: 'ver/2', step: 2 }),
      'http://localhost',
    );
    expect(parsed.pathname).toBe('/dashboard/scoring');
    expect(parsed.searchParams.get('action')).toBe('create');
    expect(parsed.searchParams.get('ruleSetId')).toBe('rs 1');
    expect(parsed.searchParams.get('versionId')).toBe('ver/2');
    expect(parseWizardStepParam(parsed.searchParams.get('step'))).toBe(2);
  });
});
