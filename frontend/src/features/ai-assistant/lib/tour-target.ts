import type { AiVisualStep } from '../types';

export function matchesTourRoute(pathname: string, href: string): boolean {
  const path = href.split('?')[0];
  if (path === '/dashboard') {
    return pathname === path;
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function isTourTargetVisible(element: HTMLElement): boolean {
  if (element.closest('[data-ai-assistant-overlay], [hidden], [aria-hidden="true"], [inert]')) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.display !== 'none' &&
    style.visibility !== 'hidden' &&
    style.opacity !== '0'
  );
}

export function getTourMainScope(): HTMLElement | null {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>('[role="dialog"], dialog[open]'),
  ).filter(isTourTargetVisible);
  // The active modal owns the interaction; never highlight a control behind it.
  if (dialogs.length) {
    return dialogs[dialogs.length - 1];
  }
  return document.querySelector<HTMLElement>('main');
}

export function findTargetElement(step: AiVisualStep): HTMLElement | null {
  const scope = step.targetArea === 'main' ? getTourMainScope() : document.body;
  if (!scope) {
    return null;
  }
  const eligible = (el: HTMLElement) =>
    isTourTargetVisible(el) && (step.targetArea !== 'sidebar' || !!el.closest('nav, aside'));
  if (step.selector) {
    try {
      const matches = Array.from(scope.querySelectorAll<HTMLElement>(step.selector)).filter(
        eligible,
      );
      // Never arbitrarily pick a student, program, or duplicate action.
      return matches.length === 1 ? matches[0] : null;
    } catch {
      return null;
    }
  }
  if (step.textMatch) {
    const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
    const target = normalize(step.textMatch);
    const matches = Array.from(
      scope.querySelectorAll<HTMLElement>('button, a, [role="tab"], [role="button"]'),
    ).filter(
      (el) =>
        eligible(el) &&
        (normalize(el.getAttribute('aria-label') ?? '') === target ||
          normalize(el.innerText ?? el.textContent ?? '') === target),
    );
    return matches.length === 1 ? matches[0] : null;
  }
  return null;
}
