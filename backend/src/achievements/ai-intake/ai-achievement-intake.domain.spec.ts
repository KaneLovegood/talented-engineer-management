import {
  type AiIntakeJobSnapshot,
  buildAchievementCandidate,
  deriveAiBatchStatus,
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
    it('maps canonical extraction fields without document-specific defaults', () => {
      const candidate = buildAchievementCandidate({
        achievementTypeId: 'certificate-type',
        fields: [
          {
            confidenceLevel: 'HIGH',
            correctedValue: 8,
            extractedValue: 7.5,
            key: 'numeric_value',
            qualityScore: 0.94,
          },
          {
            confidenceLevel: 'HIGH',
            extractedValue: 'Chứng chỉ ngoại ngữ',
            key: 'title',
            qualityScore: 0.93,
          },
          {
            confidenceLevel: 'HIGH',
            extractedValue: 'Đơn vị khảo thí',
            key: 'issuer',
            qualityScore: 0.91,
          },
          {
            confidenceLevel: 'LOW',
            extractedValue: 'NGUYEN VAN A',
            key: 'candidate_name',
            qualityScore: 0.52,
          },
        ],
        selectedDefinitionId: 'LANGUAGE_CERTIFICATE',
      });

      expect(candidate).toMatchObject({
        achievementTypeId: 'certificate-type',
        attributes: { candidateName: 'NGUYEN VAN A' },
        issuer: 'Đơn vị khảo thí',
        numericValue: 8,
        title: 'Chứng chỉ ngoại ngữ',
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
