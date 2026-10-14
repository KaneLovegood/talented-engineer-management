import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DetailModals } from '@/features/admission-cycles/components/application-detail/ui/detail-modals';

function renderFinishModal(reviewDecision: string, reason = 'Minh chứng chưa đầy đủ') {
  const props = {
    cycle: null,
    detail: {},
    finishPending: false,
    fullName: 'Sinh viên',
    letterAchievements: [],
    onCloseFinish: () => {},
    onCloseLetter: () => {},
    onClosePlan: () => {},
    onClosePreview: () => {},
    onConfirmFinish: () => {},
    previewFile: null,
    rejectedMandatoryList: [{ code: 'GPA', name: 'Điểm học tập' }],
    rejectedOptionalList: [],
    reviewDecision,
    reviewOutcomeReason: reason,
    selections: {},
    showFinishModal: true,
    showLetter: false,
    showPlan: false,
    supplementList: [{ code: 'GPA', name: 'Điểm học tập' }],
  };
  return renderToStaticMarkup(createElement(DetailModals, props));
}

describe('finish review confirmation', () => {
  it.each(['NEEDS_SUPPLEMENT', 'REJECTED'])(
    'confirms %s using criterion reasons without asking for another reason',
    (decision) => {
      const html = renderFinishModal(decision);

      expect(html).toContain('Điểm học tập');
      expect(html).not.toContain('<textarea');
      expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|[\s>])/);
    },
  );

  it('blocks confirmation when no criterion reason is available', () => {
    expect(renderFinishModal('NEEDS_SUPPLEMENT', '')).toMatch(/<button[^>]*\sdisabled(?:=|[\s>])/);
  });
});
