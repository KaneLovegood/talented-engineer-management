import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { UpdateCycleDto } from '../../../../src/cycles/dto/update-cycle.dto';

describe('UpdateCycleDto', () => {
  it('accepts a lifecycle status', () => {
    expect(validateSync(plainToInstance(UpdateCycleDto, { status: 'IN_PROGRESS' }))).toEqual([]);
  });

  it('rejects an unknown lifecycle status', () => {
    const errors = validateSync(plainToInstance(UpdateCycleDto, { status: 'UNKNOWN' }));

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'status',
          constraints: expect.objectContaining({ isEnum: expect.any(String) }),
        }),
      ]),
    );
  });
});
