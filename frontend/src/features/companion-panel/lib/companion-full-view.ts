const FULL_VIEW = '[data-companion-full-view]';
const MOBILE_FULL_VIEW = '(max-width: 767px)';

export function getCompanionFullView(): HTMLElement | null {
  const views = document.querySelectorAll<HTMLElement>(FULL_VIEW);
  for (let index = views.length - 1; index >= 0; index -= 1) {
    const view = views[index];
    if (
      view.dataset.companionFullView === 'mobile' &&
      !window.matchMedia(MOBILE_FULL_VIEW).matches
    ) {
      continue;
    }
    if (view.getClientRects().length > 0 && !view.closest('[hidden], [inert]')) {
      return view;
    }
  }
  return null;
}

export function subscribeToCompanionFullView(onChange: () => void) {
  const media = window.matchMedia(MOBILE_FULL_VIEW);
  const observer = new MutationObserver((records) => {
    const includesFullView = (node: Node) =>
      node instanceof Element && (node.matches(FULL_VIEW) || node.querySelector(FULL_VIEW));

    if (
      records.some(
        (record) =>
          record.attributeName === 'data-companion-full-view' ||
          (record.type === 'attributes' && includesFullView(record.target)) ||
          Array.from(record.addedNodes).some(includesFullView) ||
          Array.from(record.removedNodes).some(includesFullView),
      )
    ) {
      onChange();
    }
  });
  observer.observe(document.body, {
    attributeFilter: ['data-companion-full-view', 'hidden', 'inert'],
    childList: true,
    subtree: true,
  });
  media.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener('change', onChange);
  };
}

/** Let a tool menu or drawer handle keys before the full view beneath it. */
export function isCompanionFullViewOverlayOpen() {
  return Boolean(
    document.querySelector(
      '[data-companion-full-view-trigger][aria-expanded="true"], [data-companion-full-view-drawer]',
    ),
  );
}
