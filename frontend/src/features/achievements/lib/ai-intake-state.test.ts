import { describe, expect, it } from 'vitest';

import type { AiAchievementBatchItem, AchievementInput } from '../types/achievement.types';
import {
  candidateToAchievementInput,
  mergeAiReviewDrafts,
  shouldPollAiBatch,
  validateAchievementInput,
} from './ai-intake-state';

function item(id: string, title: string): AiAchievementBatchItem {
  return {
    attemptCount: 1,
    batchId: 'batch-1',
    candidate: {
      achievementTypeId: 'type-1',
      attributes: {},
      issuedDate: '2026-08-01',
      issuer: 'IUH',
      level: '',
      lowConfidenceFields: [],
      numericValue: null,
      textValue: '',
      title,
    },
    confirmedAchievementId: null,
    error: null,
    file: {
      id: `file-${id}`,
      mimeType: 'application/pdf',
      originalName: `${id}.pdf`,
      sizeBytes: 1,
    },
    id,
    result: null,
    selectedDefinitionId: null,
    status: 'COMPLETED',
  };
}

describe('AI intake review state', () => {
  it('preserves student edits while polling adds newly ready items', () => {
    const edited: AchievementInput = {
      ...candidateToAchievementInput(item('job-1', 'Máy đọc').candidate),
      title: 'Sinh viên đã sửa',
    };

    expect(
      mergeAiReviewDrafts({ 'job-1': edited }, [
        item('job-1', 'Máy đọc lại'),
        item('job-2', 'Tệp mới'),
      ]),
    ).toEqual({
      'job-1': edited,
      'job-2': candidateToAchievementInput(item('job-2', 'Tệp mới').candidate),
    });
  });

  it('drops stale drafts while a retried item is active', () => {
    const staleDraft = candidateToAchievementInput(item('job-1', 'Kết quả cũ').candidate);
    const retried = { ...item('job-1', 'Kết quả cũ'), status: 'QUEUED' as const };

    expect(mergeAiReviewDrafts({ 'job-1': staleDraft }, [retried])).toEqual({});
  });

  it('polls only while extraction can still change without user action', () => {
    expect(shouldPollAiBatch('PROCESSING')).toBe(true);
    expect(shouldPollAiBatch('READY_FOR_REVIEW')).toBe(false);
    expect(shouldPollAiBatch('PARTIAL_FAILED')).toBe(false);
    expect(shouldPollAiBatch('PARTIALLY_CONFIRMED')).toBe(false);
    expect(shouldPollAiBatch('COMPLETED')).toBe(false);
    expect(shouldPollAiBatch('FAILED')).toBe(false);
  });

  it('reports required metadata before confirmation', () => {
    expect(
      validateAchievementInput({
        achievementTypeId: '',
        attributes: {},
        issuedDate: '',
        issuer: '',
        title: '',
      }),
    ).toEqual({
      achievementTypeId: 'Vui lòng chọn loại thành tích.',
      issuedDate: 'Vui lòng chọn ngày cấp.',
      issuer: 'Vui lòng nhập đơn vị cấp.',
      title: 'Vui lòng nhập tên thành tích.',
    });
  });

  it('validates required dynamic attributes against the selected type', () => {
    expect(
      validateAchievementInput(
        {
          achievementTypeId: 'type-1',
          attributes: {},
          issuedDate: '2026-08-01',
          issuer: 'IUH',
          title: 'Giải thưởng',
        },
        {
          attributesSchema: [
            { key: 'awardRank', label: 'Hạng giải', required: true, type: 'text' },
          ],
          code: 'ACADEMIC_AWARD',
          description: '',
          id: 'type-1',
          name: 'Giải thưởng học thuật',
        },
      ),
    ).toEqual({ 'attributes.awardRank': 'Vui lòng nhập hạng giải.' });
  });
});
