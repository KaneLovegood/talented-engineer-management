import { BadRequestException } from '@nestjs/common';

import { UserAppearanceService } from '../../../src/auth/user-appearance.service';
import { DEFAULT_APPEARANCE_THEME } from '../../../src/system-config/appearance-theme.defaults';

describe('personal appearance patches', () => {
  it('merges the patch atomically into the existing object for only the current account', async () => {
    const exec = jest.fn().mockResolvedValue({
      appearance: { ...DEFAULT_APPEARANCE_THEME, buttonBackground: '#FF0000' },
    });
    const model = { findOneAndUpdate: jest.fn(() => ({ lean: () => ({ exec }) })) };
    const config = {
      findOne: jest.fn(() => ({
        select: () => ({
          lean: () => ({
            exec: jest.fn().mockResolvedValue({ appearance: DEFAULT_APPEARANCE_THEME }),
          }),
        }),
      })),
    };
    const service = new UserAppearanceService(model as never, config as never);
    const result = await service.patchAppearance('user-a', { buttonBackground: '#ff0000' });
    expect(result.appearance?.buttonBackground).toBe('#FF0000');
    const [filter, pipeline] = model.findOneAndUpdate.mock.calls[0] as unknown as [
      unknown,
      unknown,
    ];
    expect(filter).toEqual({ _id: 'user-a' });
    expect(JSON.stringify(pipeline)).toContain('$mergeObjects');
    expect(JSON.stringify(pipeline)).toContain('"buttonBackground":"#FF0000"');
  });

  it('rejects unknown keys and invalid colors before querying MongoDB', async () => {
    const service = new UserAppearanceService({} as never, {} as never);
    await expect(service.patchAppearance('a', { userId: 'b' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.patchAppearance('a', { buttonBackground: 'red' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
