import { ConflictException } from '@nestjs/common';

import { StudentAchievementWriteService } from '../../../../src/achievements/services/student-achievement-write.service';
import type { AuthUser } from '../../../../src/auth/auth.types';

jest.mock('uuid', () => ({ v7: () => 'achievement-id' }));

describe('warehouse quota on legacy creation routes', () => {
  it.each(['create', 'createSubmitted'] as const)(
    'checks quota inside the %s transaction before inserting',
    async (operation) => {
      const session = {
        withTransaction: async (work: () => Promise<void>) => work(),
        endSession: jest.fn(),
      };
      const rows = { create: jest.fn() };
      const fileQuery = { lean: () => ({ exec: async () => ({ _id: 'file' }) }) };
      const warehouse = {
        assertCapacity: jest
          .fn()
          .mockRejectedValue(
            new ConflictException({ code: 'ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED' }),
          ),
      };
      const args = [
        rows,
        { findOne: () => fileQuery },
        { startSession: async () => session },
        { validate: jest.fn(), schemaFor: () => [] },
        {},
        { requireType: async () => ({ _id: 'type', name: 'Type', currentSchemaVersion: 1 }) },
        { getOwnedResponse: async () => ({ id: 'achievement-id' }) },
        {},
        warehouse,
      ];
      const service = new (
        StudentAchievementWriteService as unknown as new (
          ...input: unknown[]
        ) => StudentAchievementWriteService
      )(...args);
      const user = { id: 'student', roleCodes: ['STUDENT'] } as AuthUser;
      const promise =
        operation === 'create'
          ? service.create(user, { achievementTypeId: 'type' })
          : service.createSubmitted(user, { achievementTypeId: 'type' }, { attachmentId: 'file' });
      await expect(promise).rejects.toBeInstanceOf(ConflictException);
      expect(warehouse.assertCapacity).toHaveBeenCalledWith(user.id, session);
      expect(rows.create).not.toHaveBeenCalled();
      expect(session.endSession).toHaveBeenCalled();
    },
  );
});

describe('editing saved criterion declarations', () => {
  const user = { id: 'student', roleCodes: ['STUDENT'] } as AuthUser;
  function harness(
    schema: unknown[] | null = [{ key: 'CYCLE_SCORE', type: 'number', required: true }],
  ) {
    const current = {
      achievementTypeId: 'type',
      attributesSchemaVersion: 1,
      declarationCycleId: 'cycle',
      declarationInputSchema: schema,
      attributes: { CYCLE_SCORE: 7 },
      status: 'DRAFT',
      files: [
        {
          _id: 'af-1',
          fileId: 'file-1',
          documentType: 'EVIDENCE',
          slot: 0,
          verificationStatus: 'PENDING',
          deletedAt: null,
        },
      ],
    };
    const session = {
      withTransaction: async (work: () => Promise<void>) => work(),
      endSession: jest.fn(),
    };
    const rows = { updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }) };
    const validator = {
      validate: jest.fn(),
      schemaFor: jest.fn(() => [{ key: 'GLOBAL_SCORE', type: 'number' }]),
    };
    const types = { requireType: jest.fn(async () => ({ _id: 'type' })) };
    const args = [
      rows,
      {},
      { startSession: async () => session },
      validator,
      { assertAchievementEditable: async () => current },
      types,
      {
        assertAchievementLinkedApplicationsWritable: jest.fn(),
        getOwnedResponse: async () => ({ id: 'achievement' }),
      },
      {},
      {},
    ];
    const service = new (
      StudentAchievementWriteService as unknown as new (
        ...input: unknown[]
      ) => StudentAchievementWriteService
    )(...args);
    return { service, current, rows, validator, types };
  }

  it.each(['update', 'submit'] as const)(
    'validates %s against the saved criterion schema',
    async (operation) => {
      const h = harness();
      if (operation === 'update') {
        await h.service.update(user, 'achievement', { attributes: { CYCLE_SCORE: 8 } });
      } else {
        await h.service.submit(user, 'achievement');
      }
      expect(h.validator.schemaFor).not.toHaveBeenCalled();
      expect(h.validator.validate).toHaveBeenCalledWith(
        h.current.declarationInputSchema,
        operation === 'update' ? { CYCLE_SCORE: 8 } : h.current.attributes,
      );
    },
  );

  it('rejects changing the type of a contextual declaration before writing', async () => {
    const h = harness();
    await expect(
      h.service.update(user, 'achievement', { achievementTypeId: 'other-type' }),
    ).rejects.toMatchObject({ response: { code: 'DECLARATION_ACHIEVEMENT_TYPE_IMMUTABLE' } });
    expect(h.rows.updateOne).not.toHaveBeenCalled();
    expect(h.types.requireType).not.toHaveBeenCalled();
  });

  it('preserves an intentionally empty criterion schema', async () => {
    const h = harness([]);
    await h.service.update(user, 'achievement', { attributes: {} });
    expect(h.validator.validate).toHaveBeenCalledWith([], {});
    expect(h.validator.schemaFor).not.toHaveBeenCalled();
  });
});
