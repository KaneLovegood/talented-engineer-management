// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AiVisualStep } from '../types';
import { findTargetElement, matchesTourRoute } from './tour-target';

const step: AiVisualStep = {
  title: 'Review',
  description: '',
  hotspotLabel: '',
  href: '/dashboard/applications',
  stepNumber: 1,
  targetArea: 'main',
  textMatch: 'Review',
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

function render(html: string) {
  document.body.innerHTML = html;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 100,
    bottom: 40,
    width: 100,
    height: 40,
    toJSON: () => ({}),
  });
}

describe('tour targets', () => {
  it('targets the active portal dialog instead of controls behind it', () => {
    render('<main><button>Review</button></main><div role="dialog"><button>Review</button></div>');
    expect(findTargetElement(step)).toBe(document.querySelector('[role="dialog"] button'));
  });
  it('ignores inert controls and does not fall through a modal to the background', () => {
    render(
      '<main><button>Review</button></main><div role="dialog"><button inert>Review</button></div>',
    );
    expect(findTargetElement(step)).toBeNull();
  });
  it('does not confuse neighboring route names', () => {
    expect(matchesTourRoute('/dashboard/users', '/dashboard')).toBe(false);
    expect(matchesTourRoute('/dashboard/programs/new', '/dashboard/programs')).toBe(true);
    expect(matchesTourRoute('/dashboard/programs-old', '/dashboard/programs')).toBe(false);
  });
  it('does not target sidebar links or the tour itself for a main step', () => {
    render(
      '<nav><button>Review</button></nav><main><button>Review</button><div data-ai-assistant-overlay><button>Review</button></div></main>',
    );
    expect(findTargetElement(step)).toBe(document.querySelector('main > button'));
  });
  it('requires user selection when multiple records have the same action', () => {
    render('<main><button>Review</button><button>Review</button></main>');
    expect(findTargetElement(step)).toBeNull();
  });
  it('does not fall back from a missing explicit target to similar text', () => {
    render('<main><button>Review</button></main>');
    expect(findTargetElement({ ...step, selector: '[data-tour="missing"]' })).toBeNull();
    expect(findTargetElement({ ...step, selector: '[' })).toBeNull();
  });
  it('rejects partial text matches and hidden controls', () => {
    render('<main><button>Review all</button><div hidden><button>Review</button></div></main>');
    expect(findTargetElement(step)).toBeNull();
  });
});
