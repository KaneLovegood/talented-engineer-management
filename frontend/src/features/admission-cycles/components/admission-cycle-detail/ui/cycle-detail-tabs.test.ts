import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  CycleDetailTabs,
  resolveNextTabStageFromKey,
} from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-tabs';

describe('CycleDetailTabs', () => {
  it('renders two keyboard-focusable tabs with count pill when reliable total is provided', () => {
    const html = renderToStaticMarkup(
      createElement(CycleDetailTabs, {
        activeStage: 'overview',
        applicationCount: 20,
        onSelectStage: () => {},
      }),
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('Thông tin đợt');
    expect(html).toContain('Hồ sơ xét tuyển');
    expect(html).toContain('>20<');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('focus-visible:outline-accent');
  });

  it('omits count pill when reliable total is unavailable', () => {
    const html = renderToStaticMarkup(
      createElement(CycleDetailTabs, {
        activeStage: 'applications',
        applicationCount: null,
        onSelectStage: () => {},
      }),
    );

    expect(html).toContain('Hồ sơ xét tuyển');
    expect(html).not.toContain('tabular-nums');
  });

  it('cycles through tabs with arrow, Home, and End keys', () => {
    expect(resolveNextTabStageFromKey('ArrowRight', 'overview')).toBe('applications');
    expect(resolveNextTabStageFromKey('ArrowRight', 'applications')).toBe('overview');
    expect(resolveNextTabStageFromKey('ArrowLeft', 'overview')).toBe('applications');
    expect(resolveNextTabStageFromKey('ArrowLeft', 'applications')).toBe('overview');
    expect(resolveNextTabStageFromKey('Home', 'applications')).toBe('overview');
    expect(resolveNextTabStageFromKey('End', 'overview')).toBe('applications');
    expect(resolveNextTabStageFromKey('Enter', 'overview')).toBeNull();
  });
});
