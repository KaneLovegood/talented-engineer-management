import { SubmissionValidationService } from '../../../../src/achievements/services/submission-validation.service';

describe('submission compatibility cannot be bypassed', () => {
  const service = new SubmissionValidationService({} as never, {} as never);
  const input = (attributes: Record<string, unknown>, type = 'type') => ({
    policy: 'ALL',
    submissionMethod: 'PAPER',
    userId: 'student',
    session: {} as never,
    profile: [
      {
        code: 'ENG',
        name: 'English',
        achievementTypeId: 'type',
        inputSchema: [
          {
            key: 'SCORE',
            label: 'Score',
            type: 'number',
            required: true,
            validation: { min: 0, max: 9 },
          },
        ],
      },
    ] as never,
    submissionLines: [
      {
        sourceAchievementId: 'source',
        criterionCode: 'ENG',
        contentFingerprint: 'fingerprint',
        achievementSnapshot: { achievementTypeId: type, attributes },
      },
    ],
  });

  it('rejects nonnumeric content even when all required keys are present', async () => {
    await expect(
      service.validateSubmissionLines(input({ SCORE: 'not a number' })),
    ).rejects.toMatchObject({
      response: { code: 'CRITERION_DECLARATION_INVALID' },
    });
  });

  it('rejects values outside target form bounds', async () => {
    await expect(service.validateSubmissionLines(input({ SCORE: 99 }))).rejects.toThrow();
  });

  it('rejects wrong types sent directly to submit', async () => {
    await expect(service.validateSubmissionLines(input({ SCORE: 6 }, 'other'))).rejects.toThrow();
  });

  it('accepts a valid zero without requiring online evidence for paper applications', async () => {
    await expect(service.validateSubmissionLines(input({ SCORE: 0 }))).resolves.toBeUndefined();
  });
});
