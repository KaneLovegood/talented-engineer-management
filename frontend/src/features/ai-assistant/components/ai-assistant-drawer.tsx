'use client';

import { ChevronUp, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { cn } from '@/lib/utils';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { isMobileViewport, subscribeToViewport } from '../use-ai-assistant';
import { AiAssistantPanel } from './ai-assistant-panel';
import { AssistantRobotIcon } from './assistant-robot-icon';

const EXTERNAL_MODAL_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [data-slot="dialog-popup"], [data-slot="alert-dialog-popup"], [data-slot="sheet-content"]';

function isExternalModalNode(node: Node, ownPanel: HTMLElement | null): boolean {
  if (!(node instanceof HTMLElement)) {
    return false;
  }
  if (ownPanel?.contains(node) || node.closest('[data-ai-assistant-overlay="true"]')) {
    return false;
  }
  const isBackdropOverlay =
    node.classList.contains('fixed') &&
    node.classList.contains('inset-0') &&
    !node.classList.contains('pointer-events-none');
  if (node.matches(EXTERNAL_MODAL_SELECTOR) || isBackdropOverlay) {
    return true;
  }
  const nested = node.querySelector<HTMLElement>(EXTERNAL_MODAL_SELECTOR);
  return Boolean(nested && !nested.closest('[data-ai-assistant-overlay="true"]'));
}

export function AiAssistantDrawer() {
  const user = useAuthSessionStore((state) => state.user);
  const isRailHidden = useCompanionPanelStore((state) => state.isRailHidden);
  const { config: systemConfig } = useSystemConfig();
  const assistantConfig = systemConfig?.assistantConfig;
  const assistantName = assistantConfig?.assistantName?.trim() || 'Trợ lý ảo KSTN';

  const { closeAi, isExpanded, isMinimized, isOpen, minimizeAi, restoreAi, toggleExpanded } =
    useAiAssistantStore();
  const [isBusy, setIsBusy] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const isMobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, () => false);
  const isVisible = isOpen && !isMinimized;

  useEffect(() => {
    if (!isVisible) {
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
  }, [isVisible, closeAi]);

  // Auto-minimize when any other modal/dialog opens so the AI drawer never overlaps it
  useEffect(() => {
    if (!isVisible || typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const added of mutation.addedNodes) {
          if (isExternalModalNode(added, panelRef.current)) {
            minimizeAi();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [isVisible, minimizeAi]);

  useEffect(() => {
    if (!isVisible || !isMobile) {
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
  }, [isVisible, isMobile]);

  if (!isOpen || !user || assistantConfig?.enabled === false) {
    return null;
  }

  return (
    <>
      {isMobile && !isMinimized && (
        <div
          data-ai-assistant-overlay="true"
          className="bg-fg/25 animate-in fade-in fixed inset-0 z-50 backdrop-blur-[2px] duration-200"
          onClick={closeAi}
          aria-hidden="true"
        />
      )}

      {/* Minimized floating dock pill */}
      {isMinimized && (
        <div
          role="region"
          aria-label={`${assistantName} (đang thu nhỏ)`}
          className={cn(
            'bg-surface ai-msg-enter fixed bottom-3.5 z-30 flex items-center gap-1 rounded-full border border-black/10 py-1.5 pr-1.5 pl-2.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.24)] transition-all duration-200 dark:border-white/12',
            isMobile ? 'right-3' : isRailHidden ? 'right-4' : 'right-16',
          )}
        >
          <button
            type="button"
            onClick={restoreAi}
            aria-label={`Mở lại ${assistantName}`}
            className="focus-visible:ring-surface-tint/40 flex cursor-pointer items-center gap-2 rounded-full pr-1.5 outline-none focus-visible:ring-2"
          >
            <AssistantRobotIcon className="size-6 shrink-0" />
            <div className="text-left leading-tight">
              <p className="text-fg max-w-36 truncate text-xs font-semibold">{assistantName}</p>
              <p className="text-fg-subtle flex items-center gap-1 text-[10px] font-medium">
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    isBusy ? 'bg-drive-blue animate-pulse' : 'bg-emerald-500',
                  )}
                />
                <span>{isBusy ? 'Đang trả lời...' : 'Nhấn để mở lại'}</span>
              </p>
            </div>
          </button>

          <SimpleTooltip side="top" content="Mở lại">
            <button
              type="button"
              onClick={restoreAi}
              aria-label="Mở lại Trợ lý ảo"
              className="text-fg-muted hover:bg-surface-2 hover:text-drive-blue focus-visible:ring-surface-tint/40 flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <ChevronUp className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="top" content="Đóng">
            <button
              type="button"
              onClick={closeAi}
              aria-label="Đóng Trợ lý ảo"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <X className="size-3.5" />
            </button>
          </SimpleTooltip>
        </div>
      )}

      {/* Main drawer stays mounted when minimized to preserve stream & draft */}
      <aside
        ref={panelRef}
        tabIndex={-1}
        role={isMobile ? 'dialog' : 'region'}
        aria-modal={isMobile && !isMinimized ? true : undefined}
        aria-label={assistantName}
        aria-hidden={isMinimized || undefined}
        className={cn(
          'bg-surface fixed z-50 flex flex-col overflow-hidden border border-black/8 shadow-[0_20px_56px_-14px_rgba(15,23,42,0.18)] transition-[width,right] duration-300 ease-out outline-none dark:border-white/10',
          isMinimized && 'hidden',
          isMobile
            ? 'ai-drawer-sheet-enter inset-x-2 top-3 bottom-2 rounded-[24px]'
            : 'ai-drawer-enter lg:inset-x-auto lg:top-16 lg:bottom-3.5 lg:z-30 lg:rounded-[24px]',
          !isMobile && (isRailHidden ? 'lg:right-4' : 'lg:right-16'),
          !isMobile && (isExpanded ? 'max-w-[calc(100vw-5.5rem)] lg:w-[38rem]' : 'lg:w-[26.5rem]'),
        )}
      >
        <AiAssistantPanel
          isExpanded={isExpanded}
          isMobile={isMobile}
          isVisible={isVisible}
          onBusyChange={setIsBusy}
          onClose={closeAi}
          onMinimize={minimizeAi}
          onToggleExpanded={toggleExpanded}
        />
      </aside>
    </>
  );
}
