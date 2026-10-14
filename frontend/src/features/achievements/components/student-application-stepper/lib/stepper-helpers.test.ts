import { describe, expect, it } from 'vitest';

import { collectPrefillDefaults } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';

describe('collectPrefillDefaults', () => {
  it('maps profile identity fields when prefill is missing', () => {
    expect(
      collectPrefillDefaults({
        prefill: null,
        studentProfile: {
          className: 'DHKTPM18A',
          cohort: 'K18',
          dateOfBirth: '2004-01-01',
          name: 'Nguyễn Văn A',
          phone: '0900000000',
          studentCode: '22684551',
        },
      }),
    ).toMatchObject({
      className: 'DHKTPM18A',
      cohortCode: 'K18',
      dateOfBirth: '2004-01-01',
      fullName: 'Nguyễn Văn A',
      phone: '0900000000',
      studentCode: '22684551',
    });
  });

  it('lets prefill win over the profile fallback', () => {
    expect(
      collectPrefillDefaults({
        prefill: {
          className: { source: 'USER', value: 'DHKTPM18B' },
          cohortCode: { source: 'PROGRAM', value: 'K19' },
          fullName: { source: 'USER', value: 'Tên từ prefill' },
          studentCode: { source: 'USER', value: '22680002' },
        } as never,
        studentProfile: {
          className: 'DHKTPM18A',
          cohort: 'K18',
          name: 'Tên từ hồ sơ',
          studentCode: '22684551',
        },
      }),
    ).toMatchObject({
      className: 'DHKTPM18B',
      cohortCode: 'K19',
      fullName: 'Tên từ prefill',
      studentCode: '22680002',
    });
  });

  it('ignores blank profile values', () => {
    expect(
      collectPrefillDefaults({
        prefill: null,
        studentProfile: { cohort: '   ', name: '', studentCode: null },
      }),
    ).not.toHaveProperty('fullName');
  });
});
