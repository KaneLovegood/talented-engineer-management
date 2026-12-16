import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { SaveApplicationDraftDto } from '../../../../src/achievements/dto/save-application-draft.dto';

describe('SaveApplicationDraftDto', () => {
  it('accepts UUIDv7 criterion codes returned by admission cycles', () => {
    const dto = plainToInstance(SaveApplicationDraftDto, {
      selections: [
        {
          achievementIds: ['01a08fd3-a8da-7676-b574-d013be2f890a'],
          criterionCode: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        },
      ],
    });

    expect(validateSync(dto)).toEqual([]);
  });

  it('accepts valid currentStepId', () => {
    const dto = plainToInstance(SaveApplicationDraftDto, {
      currentStepId: 'study-plan',
      selections: [],
    });

    expect(validateSync(dto)).toEqual([]);
  });

  it('rejects more than one achievement for a single criterion', () => {
    const dto = plainToInstance(SaveApplicationDraftDto, {
      selections: [
        {
          achievementIds: [
            '01a08fd3-a8da-7676-b574-d013be2f890a',
            '01a08fd3-a8da-7676-b574-d013be2f890b',
          ],
          criterionCode: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        },
      ],
    });

    const errors = validateSync(dto);
    expect(errors).not.toEqual([]);
    expect(JSON.stringify(errors)).toContain('Mỗi tiêu chí chỉ được khai báo tối đa 1 thành tích.');
  });
});
