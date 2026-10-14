import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DecisionPanel } from './decision-panel';

function renderPanel(panelView: 'menu' | 'supplement', comment = '') {
  const props = {
    acceptScore: 7,
    autoScore: 7,
    comment,
    decisionBusy: null,
    isDecisionDisabled: false,
    maxScore: 7,
    onAcceptScoreChange: () => {},
    onCommentChange: () => {},
    onConfirmAccept: () => {},
    onConfirmReject: () => {},
    onConfirmSupplement: () => {},
    onMenuDecision: () => {},
    onPanelBack: () => {},
    onPanelMenu: () => {},
    onRejectView: () => {},
    onSupplementView: () => {},
    panelView,
  };
  return renderToStaticMarkup(createElement(DecisionPanel, props));
}

describe('criterion decision panel', () => {
  it('offers only criterion decisions without a field comment action', () => {
    const html = renderPanel('menu');

    expect(html).toContain('Cần bổ sung');
    expect(html).toContain('Không đạt');
    expect(html).not.toContain('Bình luận từng trường');
  });

  it('requires the supplement reason before confirmation', () => {
    expect(renderPanel('supplement')).toMatch(/<button[^>]*\sdisabled(?:=|[\s>])/);
    expect(renderPanel('supplement', 'Bổ sung bảng điểm')).not.toMatch(
      /<button[^>]*\sdisabled(?:=|[\s>])/,
    );
  });
});
