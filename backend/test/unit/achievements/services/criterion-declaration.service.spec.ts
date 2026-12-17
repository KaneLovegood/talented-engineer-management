import { CriterionDeclarationService } from '../../../../src/achievements/services/criterion-declaration.service';

const chain = (value: unknown) => ({
  session: jest.fn().mockReturnThis(),
  lean: jest.fn().mockReturnThis(),
  exec: jest.fn().mockResolvedValue(value),
});

describe('criterion declarations', () => {
  const user = { id: 'student', roleCodes: ['STUDENT'] } as never;
  const criterion = {
    code: 'ENG',
    name: 'English',
    achievementTypeId: 'type',
    inputSchema: [{ key: 'SCORE', label: 'Score', type: 'number', required: true }],
  };
  const source = {
    _id: 'source',
    studentId: 'student',
    achievementTypeId: 'type',
    title: 'IELTS',
    issuer: 'Issuer',
    issuedDate: new Date(),
    attributes: { SCORE: 6 },
    inWarehouse: true,
  };
  let service: CriterionDeclarationService;
  let achievements: any;
  let files: any;
  let lookups: any;
  let warehouse: any;
  let session: any;

  beforeEach(() => {
    session = { withTransaction: jest.fn(async (work) => work()), endSession: jest.fn() };
    achievements = {
      find: jest.fn(() => chain([])),
      findOne: jest.fn(() => chain(source)),
      create: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    files = { find: jest.fn(() => chain([])) };
    lookups = {
      loadCycleForStudent: jest
        .fn()
        .mockResolvedValue({ _id: 'cycle', scoringRuleSetVersionId: 'version' }),
      getCycleCriteria: jest.fn().mockResolvedValue([criterion]),
      findCurrentApplication: jest.fn().mockResolvedValue(null),
      isApplicationEditable: jest.fn().mockReturnValue(true),
    };
    warehouse = { assertCapacity: jest.fn() };
    service = new CriterionDeclarationService(
      achievements,
      files,
      { startSession: async () => session } as never,
      lookups,
      { lockStudentSubmission: jest.fn(), lockCycleSubmission: jest.fn() } as never,
      {
        requireType: jest.fn().mockResolvedValue({
          _id: 'type',
          currentSchemaVersion: 1,
          attributesSchema: criterion.inputSchema,
        }),
      } as never,
      { getOwnedResponse: jest.fn().mockResolvedValue({ id: 'created' }) } as never,
      warehouse,
    );
  });

  it('checks the owned source against current criterion without writing anything', async () => {
    const result = await service.check(user, 'cycle', 'eng', { sourceAchievementId: 'source' });
    expect(result.matches).toBe(true);
    expect(result.prefill.attributes).toEqual({ SCORE: 6 });
    expect(result.criteriaVersionId).toBe('version');
    expect(achievements.create).not.toHaveBeenCalled();
    expect(achievements.findOne).toHaveBeenCalledWith({ _id: 'source', studentId: 'student' });
  });

  it('rejects sources owned by another student', async () => {
    achievements.findOne.mockReturnValue(chain(null));
    await expect(
      service.check(user, 'cycle', 'ENG', { sourceAchievementId: 'foreign' }),
    ).rejects.toThrow();
  });

  it('rejects a criterion outside the cycle', async () => {
    await expect(
      service.check(user, 'cycle', 'UNKNOWN', { sourceAchievementId: 'source' }),
    ).rejects.toThrow();
  });

  it('does not create anything when the target form is invalid', async () => {
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        attributes: {},
        fileIds: [],
      }),
    ).rejects.toThrow();
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('creates an isolated declaration without using warehouse capacity by default', async () => {
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      attributes: { SCORE: 7 },
      fileIds: [],
    });
    expect(achievements.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          studentId: 'student',
          achievementTypeId: 'type',
          inWarehouse: false,
          declarationCycleId: 'cycle',
          declarationCriterionCode: 'ENG',
          attributes: { SCORE: 7 },
        }),
      ],
      { session },
    );
    expect(warehouse.assertCapacity).not.toHaveBeenCalled();
  });

  it('keeps the source in the warehouse when adding the edited declaration as a new item', async () => {
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      sourceAchievementId: source._id,
      attributes: { SCORE: 7 },
      saveToWarehouse: true,
    });

    expect(warehouse.assertCapacity).toHaveBeenCalledWith('student', session);
    expect(achievements.updateOne).not.toHaveBeenCalled();
    expect(achievements.create).toHaveBeenCalledWith(
      [expect.objectContaining({ inWarehouse: true, declarationCycleId: 'cycle' })],
      { session },
    );
  });

  it('replaces only the source warehouse membership in the declaration transaction', async () => {
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      sourceAchievementId: source._id,
      attributes: { SCORE: 7 },
      replaceSourceInWarehouse: true,
    });

    expect(warehouse.assertCapacity).not.toHaveBeenCalled();
    expect(achievements.updateOne).toHaveBeenCalledWith(
      { _id: source._id, studentId: 'student', inWarehouse: { $ne: false } },
      { $set: { inWarehouse: false } },
      { session },
    );
    expect(achievements.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          _id: expect.not.stringMatching(/^source$/),
          inWarehouse: true,
          declarationCycleId: 'cycle',
          attributes: { SCORE: 7 },
        }),
      ],
      { session },
    );
  });

  it('rejects duplicate declaration when an equivalent record already exists in the same cycle criterion', async () => {
    achievements.find.mockReturnValue(
      chain([
        {
          _id: 'existing-decl',
          attributes: { SCORE: 6 },
          files: [{ fileId: 'file-1', deletedAt: null }],
          level: null,
          numericValue: null,
          textValue: null,
        },
      ]),
    );
    files.find.mockReturnValue(
      chain([{ _id: 'file-1', mimeType: 'application/pdf', sizeBytes: 1024 }]),
    );

    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        attributes: { SCORE: 6 },
        fileIds: ['file-1'],
      }),
    ).rejects.toThrow('Thành tích có nội dung và minh chứng y hệt đã tồn tại trong tiêu chí này.');
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('keeps the source in the warehouse when its replacement fails form validation', async () => {
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        sourceAchievementId: source._id,
        attributes: {},
        replaceSourceInWarehouse: true,
      }),
    ).rejects.toThrow();

    expect(achievements.updateOne).not.toHaveBeenCalled();
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('uses valid defaults for optional metadata left blank by the form', async () => {
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      attributes: { SCORE: 7 },
      fileIds: [],
      title: '  ',
      issuer: '',
    });
    expect(achievements.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          title: 'English',
          issuer: 'Sinh viên khai báo',
        }),
      ],
      { session },
    );
  });

  it('opts into warehouse quota inside the transaction', async () => {
    warehouse.assertCapacity.mockRejectedValue(new Error('warehouse full'));
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        attributes: { SCORE: 7 },
        fileIds: [],
        saveToWarehouse: true,
      }),
    ).rejects.toThrow('warehouse full');
    expect(warehouse.assertCapacity).toHaveBeenCalledWith('student', session);
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('rejects foreign or deleted file references', async () => {
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        attributes: { SCORE: 7 },
        fileIds: ['foreign'],
      }),
    ).rejects.toThrow();
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('rejects stale criterion versions before writing', async () => {
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'old',
        attributes: { SCORE: 7 },
        fileIds: [],
      }),
    ).rejects.toThrow();
    expect(achievements.create).not.toHaveBeenCalled();
  });

  it('copies a legacy five-file source without mutating it or consuming a warehouse slot', async () => {
    const evidence = Array.from({ length: 5 }, (_, i) => ({
      _id: `file-${i}`,
      mimeType: 'application/pdf',
      sizeBytes: 100,
    }));
    achievements.findOne.mockReturnValue(
      chain({
        ...source,
        files: evidence.map((file, slot) => ({
          _id: `link-${slot}`,
          fileId: file._id,
          documentType: 'EVIDENCE',
          slot,
          verificationStatus: 'PENDING',
          deletedAt: null,
        })),
      }),
    );
    files.find.mockReturnValue(chain(evidence));
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      sourceAchievementId: 'source',
    });
    expect(achievements.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          files: expect.arrayContaining(
            evidence.map((file) =>
              expect.objectContaining({
                fileId: file._id,
                verificationStatus: 'PENDING',
              }),
            ),
          ),
        }),
      ],
      { session },
    );
    expect(achievements.create.mock.calls[0][0][0]._id).not.toBe('source');
    expect(source.attributes).toEqual({ SCORE: 6 });
    expect(warehouse.assertCapacity).not.toHaveBeenCalled();
  });

  it('binds reused files to their target questions', async () => {
    lookups.getCycleCriteria.mockResolvedValue([
      {
        ...criterion,
        inputSchema: [
          {
            key: 'PDF',
            label: 'Document',
            type: 'file',
            required: true,
            validation: { allowedFileTypes: ['pdf'] },
          },
          {
            key: 'PHOTO',
            label: 'Photo',
            type: 'file',
            required: true,
            validation: { allowedFileTypes: ['image'] },
          },
        ],
      },
    ]);
    files.find.mockReturnValue(
      chain([
        { _id: 'pdf', mimeType: 'application/pdf', sizeBytes: 100 },
        { _id: 'image', mimeType: 'image/png', sizeBytes: 100 },
      ]),
    );
    await service.create(user, 'cycle', 'ENG', {
      expectedCriteriaVersionId: 'version',
      attributes: {},
      fileIds: ['pdf', 'image'],
      fileBindings: { PDF: ['pdf'], PHOTO: ['image'] },
    });
    expect(achievements.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          files: [
            expect.objectContaining({ fileId: 'pdf', documentType: 'PDF' }),
            expect.objectContaining({ fileId: 'image', documentType: 'PHOTO' }),
          ],
        }),
      ],
      { session },
    );
  });

  it('does not let an unbound file satisfy several required questions', async () => {
    lookups.getCycleCriteria.mockResolvedValue([
      {
        ...criterion,
        inputSchema: [
          { key: 'FIRST', label: 'First', type: 'file', required: true },
          { key: 'SECOND', label: 'Second', type: 'file', required: true },
        ],
      },
    ]);
    files.find.mockReturnValue(
      chain([{ _id: 'pdf', mimeType: 'application/pdf', sizeBytes: 100 }]),
    );
    await expect(
      service.create(user, 'cycle', 'ENG', {
        expectedCriteriaVersionId: 'version',
        attributes: {},
        fileIds: ['pdf'],
        fileBindings: {},
      }),
    ).rejects.toThrow();
    expect(achievements.create).not.toHaveBeenCalled();
  });
});
