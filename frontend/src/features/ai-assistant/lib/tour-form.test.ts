// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { collectFormTourSteps } from './tour-form';
import { findTargetElement } from './tour-target';

function render(html: string) {
  document.body.innerHTML = html;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    width: 100,
    height: 40,
    right: 100,
    bottom: 40,
    toJSON: () => ({}),
  });
}
afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('form walkthrough from rendered controls', () => {
  it('binds repeated field labels to the exact element and never includes entered values', () => {
    render(
      '<main><label for="one">Tên</label><input id="one" value="PRIVATE_VALUE"><label for="two">Tên</label><input id="two"></main>',
    );
    const steps = collectFormTourSteps('/dashboard/users');
    expect(steps).toHaveLength(2);
    expect(findTargetElement(steps[0])).toBe(document.getElementById('one'));
    expect(findTargetElement(steps[1])).toBe(document.getElementById('two'));
    expect(JSON.stringify(steps)).not.toContain('PRIVATE_VALUE');
  });
  it('uses fields in the dialog and ignores disabled, hidden, unlabelled and overlay fields', () => {
    render(
      '<main><input aria-label="Background"></main><div role="dialog"><input aria-label="Visible"><input disabled aria-label="Disabled"><div hidden><input aria-label="Hidden"></div><input><div data-ai-assistant-overlay><input aria-label="Chat"></div></div>',
    );
    const steps = collectFormTourSteps('/dashboard/users');
    expect(steps).toHaveLength(1);
    expect(steps[0].title).toBe('Visible');
  });
  it('adds a review step for a unique submit control without executing it', () => {
    render(
      '<main><form><input aria-label="Tên" required><button type="submit">Lưu</button></form></main>',
    );
    const click = vi.fn();
    document.querySelector('button')!.addEventListener('click', click);
    const steps = collectFormTourSteps('/dashboard/users');
    expect(steps).toHaveLength(2);
    expect(steps[0].description).toContain('bắt buộc');
    expect(findTargetElement(steps[1])).toBe(document.querySelector('button'));
    expect(click).not.toHaveBeenCalled();
  });
});
