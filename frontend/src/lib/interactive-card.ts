import type React from 'react';

const INTERACTIVE_DESCENDANT_SELECTOR =
  'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a, input, textarea, select';

/**
 * Returns true when an activation event inside an interactive card came from
 * an interactive descendant (trigger, link, menu item) or outside the card DOM
 * subtree (such as a React Portal), ignoring the card element itself.
 */
export function shouldIgnoreCardActivation(
  event: Pick<React.SyntheticEvent<HTMLElement>, 'currentTarget' | 'target'>,
): boolean {
  const { currentTarget, target } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  if (!currentTarget.contains(target)) {
    return true;
  }
  const interactive = target.closest(INTERACTIVE_DESCENDANT_SELECTOR);
  return Boolean(interactive && interactive !== currentTarget);
}

/** Handles Enter and Space activation on keyboard-focusable interactive cards. */
export function handleInteractiveCardKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  onActivate: () => void,
  disabled = false,
): void {
  if (disabled) {
    return;
  }
  if (event.key !== 'Enter' && event.key !== ' ') {
    return;
  }
  if (shouldIgnoreCardActivation(event)) {
    return;
  }
  if (event.key === ' ') {
    event.preventDefault();
  }
  onActivate();
}
