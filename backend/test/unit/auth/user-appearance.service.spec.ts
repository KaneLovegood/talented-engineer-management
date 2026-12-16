import { NotFoundException } from '@nestjs/common';

import { UserAppearanceService } from '../../../src/auth/user-appearance.service';
import { DEFAULT_APPEARANCE_THEME } from '../../../src/system-config/appearance-theme.defaults';

function createModel() {
  const exec = jest.fn();
  const lean = jest.fn(() => ({ exec }));
  const select = jest.fn(() => ({ lean }));
  const updateExec = jest.fn();
  const model = {
    findById: jest.fn(() => ({ select })),
    updateOne: jest.fn(() => ({ exec: updateExec })),
  };
  return { exec, model, updateExec };
}

describe('UserAppearanceService', () => {
  const theme = { ...DEFAULT_APPEARANCE_THEME, primary: '#ff0000' };

  it('returns null when the account has no personal theme', async () => {
    const { exec, model } = createModel();
    exec.mockResolvedValue({ appearance: null });
    const service = new UserAppearanceService(model as never);

    await expect(service.getAppearance('user-1')).resolves.toEqual({ appearance: null });
    expect(model.findById).toHaveBeenCalledWith('user-1');
  });

  it('ignores invalid stored themes', async () => {
    const { exec, model } = createModel();
    exec.mockResolvedValue({ appearance: { primary: 'red' } });
    const service = new UserAppearanceService(model as never);

    await expect(service.getAppearance('user-1')).resolves.toEqual({ appearance: null });
  });

  it('saves the theme only for the given user and normalizes hex colors', async () => {
    const { model, updateExec } = createModel();
    updateExec.mockResolvedValue({ matchedCount: 1 });
    const service = new UserAppearanceService(model as never);

    const result = await service.updateAppearance('user-1', theme);

    expect(result.appearance?.primary).toBe('#FF0000');
    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: 'user-1' },
      { $set: { appearance: expect.objectContaining({ primary: '#FF0000' }) } },
    );
  });

  it('resets the personal theme to null', async () => {
    const { model, updateExec } = createModel();
    updateExec.mockResolvedValue({ matchedCount: 1 });
    const service = new UserAppearanceService(model as never);

    await expect(service.resetAppearance('user-1')).resolves.toEqual({ appearance: null });
  });

  it('throws when the account does not exist', async () => {
    const { model, updateExec } = createModel();
    updateExec.mockResolvedValue({ matchedCount: 0 });
    const service = new UserAppearanceService(model as never);

    await expect(service.updateAppearance('missing', theme)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
