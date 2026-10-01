import { describe, expect, it } from 'vitest';

import { applyEmptyFormDefaults } from '@/features/achievements/lib/student-application-prefill';

describe('applyEmptyFormDefaults', () => {
  it('fills empty identity fields from valid defaults', () => {
    expect(
      applyEmptyFormDefaults(
        {},
        {
          dateOfBirth: '2004-01-01',
          fullName: 'Nguyễn Văn A',
          studentCode: '22684551',
        },
      ),
    ).toMatchObject({
      dateOfBirth: '2004-01-01',
      fullName: 'Nguyễn Văn A',
      studentCode: '22684551',
    });
  });

  it('fills nullish and blank strings without overwriting entered values', () => {
    expect(
      applyEmptyFormDefaults(
        {
          className: '   ',
          fullName: 'Tên sinh viên đã sửa',
          phone: undefined,
        },
        {
          className: 'DHHTTT18A',
          fullName: 'Tên từ hồ sơ',
          phone: '0900000000',
          placeOfBirth: '',
        },
      ),
    ).toMatchObject({
      className: 'DHHTTT18A',
      fullName: 'Tên sinh viên đã sửa',
      phone: '0900000000',
    });
  });

  it('never accepts the commitment on behalf of the student', () => {
    expect(
      applyEmptyFormDefaults({ commitmentAccepted: false }, { commitmentAccepted: true })
        .commitmentAccepted,
    ).toBe(false);
  });

  it('returns the original object when applying the same defaults again', () => {
    const current = { fullName: 'Nguyễn Văn A', studentCode: '22684551' };

    expect(applyEmptyFormDefaults(current, current)).toBe(current);
  });
});
