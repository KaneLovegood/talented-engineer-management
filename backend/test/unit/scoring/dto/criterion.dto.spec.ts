import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CriterionDto, PatchCriterionDto } from '../../../../src/scoring/dto/criterion.dto';

describe('CriterionDto', () => {
  it('does not accept a client supplied code', () => {
    const errors = validateSync(
      plainToInstance(CriterionDto, {
        code: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        name: 'GPA & Số tín chỉ',
        description: '',
        maxScore: 145,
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

describe('PatchCriterionDto', () => {
  it('allows single field updates without requiring other fields', () => {
    const instance = plainToInstance(PatchCriterionDto, {
      name: 'Tiêu chí mới',
    });
    const errors = validateSync(instance, { forbidNonWhitelisted: true, whitelist: true });
    expect(errors).toHaveLength(0);
    expect(instance.name).toBe('Tiêu chí mới');
  });

  it('rejects invalid fields in patch', () => {
    const instance = plainToInstance(PatchCriterionDto, {
      maxScore: -5,
    });
    const errors = validateSync(instance, { forbidNonWhitelisted: true, whitelist: true });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('maxScore');
  });
});
