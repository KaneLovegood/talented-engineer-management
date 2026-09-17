import { describe, expect, it } from 'vitest';

import {
  deriveProgramSuggestions,
  deriveSuggestedClassCode,
  extractCohortFromCode,
  extractCohortFromName,
  extractCohortNumber,
  replaceCohortInName,
} from './program-sync-suggestions';

describe('program-sync-suggestions', () => {
  it('extracts cohort correctly from input, code, and name', () => {
    expect(extractCohortNumber('21')).toBe('21');
    expect(extractCohortNumber('K21')).toBe('21');
    expect(extractCohortNumber('invalid')).toBeNull();

    expect(extractCohortFromCode('FIT_SE_K21')).toBe('21');
    expect(extractCohortFromCode('FIT_SE_K22_EXTRA')).toBe('22');
    expect(extractCohortFromCode('FIT_SE')).toBeNull();

    expect(extractCohortFromName('KSTN khóa 21')).toBe('21');
    expect(extractCohortFromName('KSTN khoá 22')).toBe('22');
    expect(extractCohortFromName('Chương trình KSTN Kỹ thuật Phần mềm K23')).toBe('23');
    expect(extractCohortFromName('KSTN K 24')).toBe('24');
    expect(extractCohortFromName('Chương trình không có khóa')).toBeNull();
  });

  it('replaces cohort in name preserving prefix formatting', () => {
    expect(replaceCohortInName('KSTN khóa 21', '22')).toBe('KSTN khóa 22');
    expect(replaceCohortInName('KSTN khoá 21', '22')).toBe('KSTN khoá 22');
    expect(replaceCohortInName('Chương trình KSTN Kỹ thuật Phần mềm K21', '22')).toBe(
      'Chương trình KSTN Kỹ thuật Phần mềm K22',
    );
    expect(replaceCohortInName('KSTN K 21', '22')).toBe('KSTN K 22');
  });

  it('derives suggested class code correctly', () => {
    expect(deriveSuggestedClassCode('DHKTPM21AKSTN', '22')).toBe('DHKTPM22AKSTN');
    expect(deriveSuggestedClassCode('DHKTPM21BKSTN', '22')).toBe('DHKTPM22BKSTN');
    expect(deriveSuggestedClassCode('DHKTPM22AKSTN', '22')).toBeNull();
  });

  it('suggests name, code, and classes when cohort is changed', () => {
    const suggestions = deriveProgramSuggestions({
      cohortInput: '22',
      initialCohort: '21',
      code: 'FIT_SE_K21',
      initialCode: 'FIT_SE_K21',
      name: 'KSTN khóa 21',
      initialName: 'KSTN khóa 21',
      facultyCode: 'FIT',
      majorCode: 'SE',
      classes: [
        { id: 'c1', code: 'DHKTPM21AKSTN' },
        { id: 'c2', code: 'DHKTPM21BKSTN' },
      ],
    });

    expect(suggestions.targetCohort).toBe('22');
    expect(suggestions.suggestedName).toBe('KSTN khóa 22');
    expect(suggestions.suggestedCode).toBe('FIT_SE_K22');
    expect(suggestions.mismatchedClasses).toHaveLength(2);
    expect(suggestions.mismatchedClasses[0]).toEqual({
      id: 'c1',
      code: 'DHKTPM21AKSTN',
      suggestedCode: 'DHKTPM22AKSTN',
    });
  });

  it('suggests cohort when code cohort is changed first', () => {
    const suggestions = deriveProgramSuggestions({
      cohortInput: '21',
      initialCohort: '21',
      code: 'FIT_SE_K23',
      initialCode: 'FIT_SE_K21',
      name: 'KSTN khóa 21',
      initialName: 'KSTN khóa 21',
      classes: [{ id: 'c1', code: 'DHKTPM21AKSTN' }],
    });

    expect(suggestions.suggestedCohort).toBe('23');
    expect(suggestions.suggestedName).toBe('KSTN khóa 23');
    expect(suggestions.mismatchedClasses[0].suggestedCode).toBe('DHKTPM23AKSTN');
  });

  it('suggests cohort and code when name cohort is changed first', () => {
    const suggestions = deriveProgramSuggestions({
      cohortInput: '21',
      initialCohort: '21',
      code: 'FIT_SE_K21',
      initialCode: 'FIT_SE_K21',
      name: 'KSTN khóa 24',
      initialName: 'KSTN khóa 21',
      facultyCode: 'FIT',
      majorCode: 'SE',
      classes: [{ id: 'c1', code: 'DHKTPM21AKSTN' }],
    });

    expect(suggestions.suggestedCohort).toBe('24');
    expect(suggestions.suggestedCode).toBe('FIT_SE_K24');
    expect(suggestions.mismatchedClasses[0].suggestedCode).toBe('DHKTPM24AKSTN');
  });

  it('does not produce suggestions when everything is in sync', () => {
    const suggestions = deriveProgramSuggestions({
      cohortInput: '21',
      initialCohort: '21',
      code: 'FIT_SE_K21',
      initialCode: 'FIT_SE_K21',
      name: 'KSTN khóa 21',
      initialName: 'KSTN khóa 21',
      facultyCode: 'FIT',
      majorCode: 'SE',
      classes: [{ id: 'c1', code: 'DHKTPM21AKSTN' }],
    });

    expect(suggestions.suggestedCohort).toBeUndefined();
    expect(suggestions.suggestedName).toBeUndefined();
    expect(suggestions.suggestedCode).toBeUndefined();
    expect(suggestions.mismatchedClasses).toHaveLength(0);
  });
});
