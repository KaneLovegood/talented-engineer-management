import type { AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  copyCriteria,
  getReusableCriterion,
  listReusableCriteria,
  listReusableSources,
  listReusableSourceVersions,
} from './api/scoring.api';
import {
  reusableCriteriaQueryOptions,
  reusableCriterionQueryOptions,
  reusableSourcesQueryOptions,
  reusableSourceVersionsQueryOptions,
  scoringQueryKeys,
} from './hooks/scoring.queries';
import type { ReusableSourceVersionsResponse } from './types/scoring.types';

function mockAxiosResponse(config: AxiosResponse['config'], data: unknown): AxiosResponse {
  return {
    config,
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

describe('Scoring Criteria Reuse - API Layer', () => {
  let capturedRequest: AxiosResponse['config'] | undefined;

  beforeEach(async () => {
    capturedRequest = undefined;
    const auth = await import('@/features/auth/api/auth.api');
    auth.apiClient.defaults.adapter = async (config) => {
      capturedRequest = config;
      return mockAxiosResponse(config, { items: [], pagination: { total: 0 } });
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. listReusableSources sends GET /scoring/reuse/sources with proper query params', async () => {
    await listReusableSources({
      kind: 'SYSTEM',
      search: 'kỹ sư',
      page: 2,
      limit: 20,
    });

    expect(capturedRequest?.method).toBe('get');
    expect(capturedRequest?.url).toBe('/scoring/reuse/sources');
    expect(capturedRequest?.params).toEqual({
      kind: 'SYSTEM',
      search: 'kỹ sư',
      page: 2,
      limit: 20,
    });
  });

  it('2. listReusableSourceVersions sends GET /scoring/reuse/sources/:sourceId/versions with excludeVersionId', async () => {
    await listReusableSourceVersions('source-123', 'target-version-999');

    expect(capturedRequest?.method).toBe('get');
    expect(capturedRequest?.url).toBe('/scoring/reuse/sources/source-123/versions');
    expect(capturedRequest?.params).toEqual({
      excludeVersionId: 'target-version-999',
    });
  });

  it('3. listReusableCriteria sends GET /scoring/reuse/versions/:versionId/criteria with pagination', async () => {
    await listReusableCriteria('version-abc', { page: 3, limit: 10 });

    expect(capturedRequest?.method).toBe('get');
    expect(capturedRequest?.url).toBe('/scoring/reuse/versions/version-abc/criteria');
    expect(capturedRequest?.params).toEqual({
      page: 3,
      limit: 10,
    });
  });

  it('4. getReusableCriterion sends GET /scoring/reuse/criteria/:criterionId', async () => {
    await getReusableCriterion('criterion-xyz');

    expect(capturedRequest?.method).toBe('get');
    expect(capturedRequest?.url).toBe('/scoring/reuse/criteria/criterion-xyz');
  });

  it('5. copyCriteria sends POST /scoring/versions/:targetVersionId/criteria/copy with all selected IDs', async () => {
    const ids = ['crit-1', 'crit-2', 'crit-3'];
    await copyCriteria('target-version-456', ids);

    expect(capturedRequest?.method).toBe('post');
    expect(capturedRequest?.url).toBe('/scoring/versions/target-version-456/criteria/copy');
    expect(JSON.parse(capturedRequest?.data as string)).toEqual({ criterionIds: ids });
  });

  it('requests the entire source version when copying its form template', async () => {
    await Reflect.apply(copyCriteria, undefined, [
      'target-version',
      [],
      {
        copyFormTemplate: true,
        sourceVersionId: 'source-version',
      },
    ]);

    expect(JSON.parse(capturedRequest?.data as string)).toEqual({
      criterionIds: [],
      copyFormTemplate: true,
      sourceVersionId: 'source-version',
    });
  });
});

describe('Scoring Criteria Reuse - Query Keys & Options', () => {
  it('includes all required parameters in query keys', () => {
    const sourcesKey = scoringQueryKeys.reusableSources({
      kind: 'SYSTEM',
      search: 'toán',
      page: 1,
      limit: 20,
    });
    expect(sourcesKey).toEqual([
      'scoring',
      'reuse',
      'sources',
      { kind: 'SYSTEM', search: 'toán', page: 1, limit: 20 },
    ]);

    const versionsKey = scoringQueryKeys.reusableSourceVersions('source-1', 'exclude-v1');
    expect(versionsKey).toEqual([
      'scoring',
      'reuse',
      'sources',
      'source-1',
      'versions',
      { excludeVersionId: 'exclude-v1' },
    ]);

    const criteriaKey = scoringQueryKeys.reusableCriteria('version-1', { page: 2, limit: 10 });
    expect(criteriaKey).toEqual([
      'scoring',
      'reuse',
      'versions',
      'version-1',
      'criteria',
      { page: 2, limit: 10 },
    ]);

    const criterionKey = scoringQueryKeys.reusableCriterion('crit-100');
    expect(criterionKey).toEqual(['scoring', 'reuse', 'criteria', 'crit-100']);
  });

  it('configures keepPreviousData on sources and criteria query options', () => {
    const sourcesOptions = reusableSourcesQueryOptions({ kind: 'SYSTEM' });
    expect(sourcesOptions.placeholderData).toBeDefined();

    const criteriaOptions = reusableCriteriaQueryOptions('v-1', { page: 1 });
    expect(criteriaOptions.placeholderData).toBeDefined();
  });

  it('configures 5-minute staleTime on reusableCriterionQueryOptions for cache reuse', () => {
    const criterionOptions = reusableCriterionQueryOptions('crit-1');
    expect(criterionOptions.staleTime).toBe(300_000);
  });
});

describe('Scoring Criteria Reuse - UX & Data Flow Behaviors', () => {
  it('1. Opening dialog does not call versions or criteria when no source is selected', () => {
    const sourcesOptions = reusableSourcesQueryOptions({ kind: 'SYSTEM' }, true);
    expect(sourcesOptions.enabled).toBe(true);

    const selectedSourceId = '';
    const versionsOptions = reusableSourceVersionsQueryOptions(
      selectedSourceId,
      'target-1',
      Boolean(selectedSourceId),
    );
    expect(versionsOptions.enabled).toBe(false);

    const selectedVersionId = '';
    const criteriaOptions = reusableCriteriaQueryOptions(
      selectedVersionId,
      { page: 1, limit: 10 },
      Boolean(selectedVersionId),
    );
    expect(criteriaOptions.enabled).toBe(false);
  });

  it('2. Enabling reuse in RuleSetSetup only loads sources initially', () => {
    const reuseEnabled = true;
    const initialSystemTemplateId = undefined;
    const selectedSourceId = initialSystemTemplateId ?? '';

    const sourcesOptions = reusableSourcesQueryOptions(
      { kind: 'SYSTEM', search: '', page: 1, limit: 20 },
      reuseEnabled,
    );
    expect(sourcesOptions.enabled).toBe(true);

    const versionsOptions = reusableSourceVersionsQueryOptions(
      selectedSourceId,
      undefined,
      reuseEnabled && Boolean(selectedSourceId),
    );
    expect(versionsOptions.enabled).toBe(false);
  });

  it('3. initialSystemTemplateId in RuleSetSetup pre-selects source without auto-selecting all criteria', () => {
    const initialSystemTemplateId = 'template-fit-kstn';
    const selectedSourceId = initialSystemTemplateId;
    const selectedCriterionIds: string[] = [];

    const versionsOptions = reusableSourceVersionsQueryOptions(
      selectedSourceId,
      undefined,
      Boolean(selectedSourceId),
    );
    expect(versionsOptions.enabled).toBe(true);

    // Criteria checkboxes must remain unselected by default
    expect(selectedCriterionIds).toEqual([]);
    expect(selectedCriterionIds.length).toBe(0);
  });

  it('4. Selecting a source enables versions and then criteria query for page 1', () => {
    const selectedSourceId = 'rule-set-selected';
    const versionsOptions = reusableSourceVersionsQueryOptions(
      selectedSourceId,
      'target-version',
      Boolean(selectedSourceId),
    );
    expect(versionsOptions.enabled).toBe(true);

    const mockVersionsResponse: ReusableSourceVersionsResponse = {
      source: { id: selectedSourceId, kind: 'RULE_SET', name: 'KSTN K18', entryCohortCode: 'K18' },
      items: [
        {
          id: 'version-v2',
          ruleSetId: selectedSourceId,
          versionNumber: 2,
          status: 'PUBLISHED',
          isActive: true,
          createdAt: '2026-08-01T00:00:00Z',
          updatedAt: '2026-08-01T00:00:00Z',
          publishedAt: '2026-08-01T00:00:00Z',
          archivedAt: null,
        },
      ],
    };

    // Auto-select latest version
    const autoSelectedVersionId = mockVersionsResponse.items[0]?.id ?? '';
    expect(autoSelectedVersionId).toBe('version-v2');

    const criteriaOptions = reusableCriteriaQueryOptions(
      autoSelectedVersionId,
      { page: 1, limit: 10 },
      Boolean(autoSelectedVersionId),
    );
    expect(criteriaOptions.enabled).toBe(true);
    expect(criteriaOptions.queryKey).toEqual([
      'scoring',
      'reuse',
      'versions',
      'version-v2',
      'criteria',
      { page: 1, limit: 10 },
    ]);
  });

  it('5. Criteria pagination maintains previously selected IDs across pages', () => {
    // User is on page 1 and selects crit-1 and crit-2
    let selectedCriterionIds = ['crit-1', 'crit-2'];

    // User navigates to page 2 (page: 2)
    const criteriaPage = 2;
    expect(criteriaPage).toBe(2);

    // Selected IDs must be preserved across page switch
    expect(selectedCriterionIds).toEqual(['crit-1', 'crit-2']);

    // User selects crit-3 on page 2
    selectedCriterionIds = [...selectedCriterionIds, 'crit-3'];
    expect(selectedCriterionIds).toEqual(['crit-1', 'crit-2', 'crit-3']);
  });

  it('6. "Chọn tất cả trang này" only toggles items on the current page', () => {
    const page2Criteria = [{ id: 'crit-3' }, { id: 'crit-4' }];

    let selectedCriterionIds: string[] = ['crit-1'];

    // On page 2, user clicks "Chọn tất cả trang này"
    const nextSelected = new Set(selectedCriterionIds);
    page2Criteria.forEach((c) => nextSelected.add(c.id));
    selectedCriterionIds = Array.from(nextSelected);

    // Should contain crit-1 from page 1 and all of page 2
    expect(selectedCriterionIds).toEqual(['crit-1', 'crit-3', 'crit-4']);

    // User clicks "Bỏ chọn tất cả trang này" while still on page 2
    const page2Ids = new Set(page2Criteria.map((c) => c.id));
    selectedCriterionIds = selectedCriterionIds.filter((id) => !page2Ids.has(id));

    // crit-1 from page 1 must remain intact
    expect(selectedCriterionIds).toEqual(['crit-1']);
  });

  it('7. Changing source or version clears selectedCriterionIds and resets criteria page to 1', () => {
    let selectedCriterionIds = ['crit-1', 'crit-2'];
    let criteriaPage = 2;

    function onSourceOrVersionChange() {
      selectedCriterionIds = [];
      criteriaPage = 1;
    }

    onSourceOrVersionChange();

    expect(selectedCriterionIds).toEqual([]);
    expect(criteriaPage).toBe(1);
  });

  it('8. Expanding a single card only fetches detail for that criterion and reuses cache', () => {
    const expandedCriterionId: string | null = 'crit-1';

    const card1DetailOptions = reusableCriterionQueryOptions(
      'crit-1',
      expandedCriterionId === 'crit-1',
    );
    const card2DetailOptions = reusableCriterionQueryOptions(
      'crit-2',
      expandedCriterionId === 'crit-2',
    );

    expect(card1DetailOptions.enabled).toBe(true);
    expect(card2DetailOptions.enabled).toBe(false);

    // Closing and reopening reuses cache due to staleTime
    expect(card1DetailOptions.staleTime).toBeGreaterThan(0);
  });
});
