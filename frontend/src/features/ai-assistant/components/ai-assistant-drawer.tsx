'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { cn } from '@/lib/utils';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { isMobileViewport, subscribeToViewport } from '../use-ai-assistant';
import { AiAssistantPanel } from './ai-assistant-panel';

export function AiAssistantDrawer() {
  const user = useAuthSessionStore((state) => state.user);
  const isRailHidden = useCompanionPanelStore((state) => state.isRailHidden);
  const { config: systemConfig } = useSystemConfig();
  const assistantConfig = systemConfig?.assistantConfig;
  const assistantName = assistantConfig?.assistantName?.trim() || 'Trợ lý ảo KSTN';

  const { closeAi, isExpanded, isOpen, toggleExpanded } = useAiAssistantStore();
  const panelRef = useRef<HTMLElement>(null);
  const isMobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, () => false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAi();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeAi]);

  useEffect(() => {
    if (!isOpen || !isMobile) {
      return;
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') {
        return;
      }
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
      );
      if (!focusable?.length) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
      previousFocus?.focus();
    };
  }, [isOpen, isMobile]);

  if (!isOpen || !user || assistantConfig?.enabled === false) {
    return null;
  }

  return (
    <>
      {isMobile && (
        <div
          className="bg-fg/25 animate-in fade-in fixed inset-0 z-50 backdrop-blur-[2px] duration-200"
          onClick={closeAi}
          aria-hidden="true"
        />
      )}

      <aside
        ref={panelRef}
        tabIndex={-1}
        role={isMobile ? 'dialog' : 'region'}
        aria-modal={isMobile ? true : undefined}
        aria-label={assistantName}
        className={cn(
          'border-line/70 bg-surface ring-line/40 fixed z-50 flex flex-col overflow-hidden border shadow-lg ring-1 transition-[width,right] duration-300 ease-out outline-none',
          isMobile
            ? 'ai-drawer-sheet-enter inset-x-2 top-3 bottom-2 rounded-[24px]'
            : 'ai-drawer-enter lg:inset-x-auto lg:top-16 lg:bottom-3.5 lg:z-40 lg:rounded-[28px]',
          !isMobile && (isRailHidden ? 'lg:right-4' : 'lg:right-16'),
          !isMobile && (isExpanded ? 'max-w-[calc(100vw-5.5rem)] lg:w-[40rem]' : 'lg:w-[27rem]'),
        )}
      >
        <AiAssistantPanel
          isExpanded={isExpanded}
          isMobile={isMobile}
          onClose={closeAi}
          onToggleExpanded={toggleExpanded}
        />
      </aside>
    </>
  );
}
