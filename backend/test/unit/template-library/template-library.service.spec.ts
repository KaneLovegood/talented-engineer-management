import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser, RoleCode } from '../../../src/auth/auth.types';
import { TemplateLibraryService } from '../../../src/template-library/template-library.service';

function makeUser(roleCodes: RoleCode[]): AuthUser {
  return {
    id: 'user-1',
    institutionalCode: 'admin.demo',
    name: 'Test User',
    email: 'test@iuh.edu.vn',
    roleCodes,
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programIds: [],
    createdAt: null,
  };
}

function createServiceHarness() {
  const deleteExec = jest.fn();
  const deleteLean = jest.fn(() => ({ exec: deleteExec }));
  const findByIdAndDelete = jest.fn(() => ({ lean: deleteLean }));

  const updateExec = jest.fn().mockResolvedValue({ modifiedCount: 1 });
  const updateMany = jest.fn(() => ({ exec: updateExec }));

  const templateModel = {
    findByIdAndDelete,
    updateMany,
  };
  const facultyModel = {};

  const service = new TemplateLibraryService(templateModel as never, facultyModel as never);
  return {
    findByIdAndDelete,
    deleteExec,
    service,
    updateExec,
    updateMany,
  };
}

describe('TemplateLibraryService.remove', () => {
  it('allows SYSTEM_ADMINISTRATOR to permanently delete a template and clear sourceTemplateId references', async () => {
    const { service, findByIdAndDelete, deleteExec, updateMany, updateExec } =
      createServiceHarness();
    const templateId = '019a0000-0000-7000-8000-000000000001';
    deleteExec.mockResolvedValue({ _id: templateId });

    await expect(
      service.remove(makeUser(['SYSTEM_ADMINISTRATOR']), templateId),
    ).resolves.toBeUndefined();

    expect(findByIdAndDelete).toHaveBeenCalledWith(templateId);
    expect(updateMany).toHaveBeenCalledWith(
      { sourceTemplateId: templateId },
      { $set: { sourceTemplateId: null } },
    );
    expect(updateExec).toHaveBeenCalledTimes(1);
  });

  it.each<RoleCode>([
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
    'SCHOOL_LEADERSHIP',
    'FACULTY_ADMINISTRATOR',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'FACULTY_LEADERSHIP_REPRESENTATIVE',
  ])('rejects %s with ForbiddenException without deleting', async (role) => {
    const { service, findByIdAndDelete, updateMany } = createServiceHarness();

    await expect(
      service.remove(makeUser([role]), '019a0000-0000-7000-8000-000000000002'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(findByIdAndDelete).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when template does not exist and does not clear references', async () => {
    const { service, deleteExec, updateMany } = createServiceHarness();
    deleteExec.mockResolvedValue(null);

    await expect(
      service.remove(makeUser(['SYSTEM_ADMINISTRATOR']), '019a0000-0000-7000-8000-000000000003'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(updateMany).not.toHaveBeenCalled();
  });
});
