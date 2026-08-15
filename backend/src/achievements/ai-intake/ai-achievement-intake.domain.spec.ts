import {
  buildAchievementCandidate,
  deriveAiBatchStatus,
  type AiIntakeJobSnapshot,
} from './ai-achievement-intake.domain';

function job(overrides: Partial<AiIntakeJobSnapshot> = {}): AiIntakeJobSnapshot {
  return {
    confirmedAchievementId: null,
    status: 'QUEUED',
    ...overrides,
  };
}

describe('AI achievement intake domain', () => {
  describe('deriveAiBatchStatus', () => {
    it('keeps a batch processing while at least one job is active', () => {
      expect(
        deriveAiBatchStatus([
          job({ status: 'COMPLETED' }),
          job({ status: 'PROCESSING' }),
          job({ status: 'FAILED' }),
        ]),
      ).toBe('PROCESSING');
    });

    it('marks mixed ready and failed terminal results as partially failed', () => {
      expect(
        deriveAiBatchStatus([
          job({ status: 'COMPLETED' }),
          job({ status: 'NEEDS_REVIEW' }),
          job({ status: 'FAILED' }),
        ]),
      ).toBe('PARTIAL_FAILED');
    });

    it('distinguishes partial confirmation, completion, and total failure', () => {
      expect(
        deriveAiBatchStatus([
          job({ confirmedAchievementId: 'achievement-1', status: 'COMPLETED' }),
          job({ status: 'NEEDS_REVIEW' }),
        ]),
      ).toBe('PARTIALLY_CONFIRMED');
      expect(
        deriveAiBatchStatus([
          job({ confirmedAchievementId: 'achievement-1', status: 'COMPLETED' }),
          job({ confirmedAchievementId: 'achievement-2', status: 'NEEDS_REVIEW' }),
        ]),
      ).toBe('COMPLETED');
      expect(deriveAiBatchStatus([job({ status: 'FAILED' }), job({ status: 'CANCELLED' })])).toBe(
        'FAILED',
      );
    });
  });

  describe('buildAchievementCandidate', () => {
    it('maps IELTS extraction fields and prefers a human correction', () => {
      const candidate = buildAchievementCandidate({
        achievementTypeId: 'certificate-type',
        fields: [
          {
            confidenceLevel: 'HIGH',
            correctedValue: 8,
            extractedValue: 7.5,
            key: 'overall_score',
            qualityScore: 0.94,
          },
          {
            confidenceLevel: 'LOW',
            extractedValue: 'NGUYEN VAN A',
            key: 'candidate_name',
            qualityScore: 0.52,
          },
          {
            confidenceLevel: 'MEDIUM',
            extractedValue: 7,
            key: 'listening_score',
            qualityScore: 0.78,
          },
        ],
        selectedDefinitionId: 'IELTS',
      });

      expect(candidate).toMatchObject({
        achievementTypeId: 'certificate-type',
        attributes: {},
        issuer: 'International English Language Testing System',
        numericValue: 8,
        title: 'Chứng chỉ IELTS',
      });
      expect(candidate.lowConfidenceFields).toEqual(['candidate_name']);
    });

    it('keeps unknown documents editable without inventing required metadata', () => {
      expect(
        buildAchievementCandidate({
          achievementTypeId: null,
          fields: [],
          selectedDefinitionId: null,
        }),
      ).toEqual({
        achievementTypeId: '',
        attributes: {},
        issuedDate: '',
        issuer: '',
        level: '',
        lowConfidenceFields: [],
        numericValue: null,
        textValue: '',
        title: '',
      });
    });
  });
});
