'use client';

import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

const subscribeNoop = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

export interface AnchoredFloatingPortalProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  popupRef?: RefObject<HTMLDivElement | null>;
  onDismiss?: () => void;
  preferredSide?: 'bottom' | 'top';
  align?: 'start' | 'end';
  matchAnchorWidth?: boolean;
  minWidth?: number;
  maxHeight?: number;
  sideOffset?: number;
  collisionPadding?: number;
  className?: string;
  style?: CSSProperties;
  role?: React.AriaRole;
  id?: string;
  'aria-label'?: string;
  children: ReactNode;
}

/**
 * Portals a floating popup into `document.body` and automatically picks upward or downward
 * placement based on remaining viewport space so options are never clipped or covered.
 */
export function AnchoredFloatingPortal({
  open,
  anchorRef,
  popupRef,
  onDismiss,
  preferredSide = 'bottom',
  align = 'start',
  matchAnchorWidth = false,
  minWidth,
  maxHeight = 320,
  sideOffset = 6,
  collisionPadding = 12,
  className,
  style,
  role,
  id,
  'aria-label': ariaLabel,
  children,
}: AnchoredFloatingPortalProps) {
  const isClient = useIsClient();
  const internalPopupRef = useRef<HTMLDivElement>(null);

  const setMergedRef = (node: HTMLDivElement | null) => {
    internalPopupRef.current = node;
    if (popupRef) {
      popupRef.current = node;
    }
  };

  useLayoutEffect(() => {
    if (!open || !isClient) {
      return;
    }

    const popupEl = internalPopupRef.current;
    const anchorEl = anchorRef.current;
    if (!popupEl || !anchorEl) {
      return;
    }

    let rafId = 0;

    const updatePosition = () => {
      const currentPopup = internalPopupRef.current;
      const currentAnchor = anchorRef.current;
      if (!currentPopup || !currentAnchor) {
        return;
      }

      const anchorRect = currentAnchor.getBoundingClientRect();
      if (anchorRect.width === 0 && anchorRect.height === 0) {
        currentPopup.style.visibility = 'hidden';
        return;
      }

      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = Math.min(
        document.documentElement.clientHeight || window.innerHeight,
        window.innerHeight,
      );
      const maxAllowedWidth = Math.max(160, viewportWidth - collisionPadding * 2);

      if (matchAnchorWidth) {
        const targetWidth = Math.min(maxAllowedWidth, Math.max(anchorRect.width, minWidth ?? 0));
        currentPopup.style.width = `${Math.round(targetWidth)}px`;
      } else if (minWidth) {
        currentPopup.style.minWidth = `${Math.round(Math.min(minWidth, maxAllowedWidth))}px`;
      }

      currentPopup.style.maxWidth = `${Math.round(maxAllowedWidth)}px`;
      currentPopup.style.maxHeight = maxHeight ? `${maxHeight}px` : 'none';

      const naturalHeight = currentPopup.getBoundingClientRect().height;
      const spaceBelow = Math.max(
        0,
        viewportHeight - anchorRect.bottom - sideOffset - collisionPadding,
      );
      const spaceAbove = Math.max(0, anchorRect.top - sideOffset - collisionPadding);

      const resolvedSide: 'top' | 'bottom' =
        preferredSide === 'bottom'
          ? naturalHeight > spaceBelow && spaceAbove > spaceBelow
            ? 'top'
            : 'bottom'
          : naturalHeight > spaceAbove && spaceBelow > spaceAbove
            ? 'bottom'
            : 'top';

      const availableHeight = resolvedSide === 'top' ? spaceAbove : spaceBelow;
      const usableMaxHeight = Math.max(88, Math.floor(availableHeight));
      const cappedMaxHeight = maxHeight ? Math.min(maxHeight, usableMaxHeight) : usableMaxHeight;

      currentPopup.style.maxHeight = `${cappedMaxHeight}px`;

      if (resolvedSide === 'bottom') {
        currentPopup.style.top = `${Math.round(anchorRect.bottom + sideOffset)}px`;
        currentPopup.style.bottom = 'auto';
      } else {
        currentPopup.style.bottom = `${Math.round(window.innerHeight - anchorRect.top + sideOffset)}px`;
        currentPopup.style.top = 'auto';
      }

      const measuredWidth = currentPopup.offsetWidth || currentPopup.getBoundingClientRect().width;
      const maxLeft = Math.max(collisionPadding, viewportWidth - collisionPadding - measuredWidth);
      const desiredLeft = align === 'end' ? anchorRect.right - measuredWidth : anchorRect.left;
      const clampedLeft = Math.min(Math.max(desiredLeft, collisionPadding), maxLeft);

      currentPopup.style.left = `${Math.round(clampedLeft)}px`;
      currentPopup.style.right = 'auto';
      currentPopup.dataset.side = resolvedSide;
      currentPopup.style.visibility = 'visible';
    };

    updatePosition();

    const scheduleUpdate = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updatePosition);
    };

    const handleScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (target && internalPopupRef.current?.contains(target)) {
        return;
      }
      scheduleUpdate();
    };

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(anchorEl);
    resizeObserver.observe(popupEl);

    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [
    open,
    isClient,
    anchorRef,
    preferredSide,
    align,
    matchAnchorWidth,
    minWidth,
    maxHeight,
    sideOffset,
    collisionPadding,
  ]);

  useLayoutEffect(() => {
    if (!open || !isClient || !onDismiss) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (anchorRef.current?.contains(target) || internalPopupRef.current?.contains(target)) {
        return;
      }
      onDismiss();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isClient, onDismiss, anchorRef]);

  if (!open || !isClient) {
    return null;
  }

  return createPortal(
    <div
      ref={setMergedRef}
      id={id}
      role={role}
      aria-label={ariaLabel}
      style={{
        position: 'fixed',
        visibility: 'hidden',
        ...style,
      }}
      className={cn(
        'z-[220] data-[side=bottom]:origin-top data-[side=top]:origin-bottom',
        className,
      )}
    >
      {children}
    </div>,
    document.body,
  );
}
