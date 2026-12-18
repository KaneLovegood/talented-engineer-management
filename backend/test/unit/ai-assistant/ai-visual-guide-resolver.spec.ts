import { APP_NAVIGATION_GUIDES } from '../../../src/ai-assistant/ai-navigation-guides.data';
import { resolveVisualGuideForEntry } from '../../../src/ai-assistant/ai-visual-guide-resolver';

describe('visual guide destinations', () => {
  it.each(APP_NAVIGATION_GUIDES)('starts at the matched entry: $href', (entry) => {
    const guide = resolveVisualGuideForEntry(entry.topic, entry.audience, entry);
    expect(guide?.steps[0].href).toBe(entry.href);
    expect(guide!.steps.length).toBeGreaterThan(1);
  });

  it('keeps faculty management on its own page', () => {
    const entry = APP_NAVIGATION_GUIDES.find((item) => item.href.endsWith('/faculties'))!;
    const guide = resolveVisualGuideForEntry(entry.topic, entry.audience, entry)!;
    expect(guide.steps.every((step) => step.href === entry.href)).toBe(true);
  });

  it('does not confuse opening a program with creating one', () => {
    const guide = resolveVisualGuideForEntry('manage_program', 'STAFF')!;
    expect(guide.steps[1].selector).toBe('[data-tour="program-list"]');
    expect(guide.steps[2].navigation).toBe('manual');
  });

  it('does not offer student-only workflows to staff', () => {
    expect(resolveVisualGuideForEntry('apply', 'STAFF')).toBeNull();
  });
});
