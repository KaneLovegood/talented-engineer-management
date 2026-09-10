import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CriterionDto } from './criterion.dto';

describe('CriterionDto', () => {
  it('does not accept a client supplied code', () => {
    const errors = validateSync(
      plainToInstance(CriterionDto, {
        code: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        name: 'GPA & Số tín chỉ',
        description: '',
        maxScore: 145,
        fallbackScore: 0,
      }),
      { forbidNonWhitelisted: true, whitelist: true },
    );

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'code',
          constraints: expect.objectContaining({ whitelistValidation: expect.any(String) }),
        }),
      ]),
    );
  });
});
