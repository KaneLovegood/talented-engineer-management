import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { OcrOutputPanel } from './ocr-output-panel';

describe('OcrOutputPanel', () => {
  it('renders page-level OCR text and quality metadata', () => {
    const html = renderToStaticMarkup(
      createElement(OcrOutputPanel, {
        idPrefix: 'job-1',
        output: {
          pages: [
            {
              averageConfidence: 0.91,
              discardedLineCount: 2,
              page: 1,
              text: 'Candidate Name: NGUYEN VAN A',
              truncated: false,
            },
          ],
          truncated: false,
        },
      }),
    );

    expect(html).toContain('Candidate Name: NGUYEN VAN A');
    expect(html).toContain('91%');
    expect(html).toContain('Đã loại 2 dòng có độ tin cậy thấp.');
  });

  it('explains when the worker did not produce OCR text', () => {
    const html = renderToStaticMarkup(
      createElement(OcrOutputPanel, {
        idPrefix: 'job-1',
        output: { pages: [], truncated: false },
      }),
    );

    expect(html).toContain('Không có văn bản OCR.');
  });
});
