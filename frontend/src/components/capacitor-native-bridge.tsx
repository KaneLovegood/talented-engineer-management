'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import type { CapacitorGlobal, CapacitorPluginListenerHandle } from '@/types/capacitor-window';

const PRODUCTION_HOSTNAME = 'kstn.fit.iuh.edu.vn';
const DARK_STATUS_BAR_COLOR = '#0f172a';
const LIGHT_STATUS_BAR_COLOR = '#ffffff';

function syncStatusBarWithTheme(capacitor: CapacitorGlobal): void {
  const statusBar = capacitor.Plugins?.StatusBar;
  if (!statusBar) {
    return;
  }

  const isDark = document.documentElement.classList.contains('dark');
  void Promise.resolve(statusBar.setOverlaysWebView?.({ overlay: false })).catch(() => undefined);
  void Promise.resolve(statusBar.setStyle?.({ style: isDark ? 'DARK' : 'LIGHT' })).catch(
    () => undefined,
  );
  void Promise.resolve(
    statusBar.setBackgroundColor?.({
      color: isDark ? DARK_STATUS_BAR_COLOR : LIGHT_STATUS_BAR_COLOR,
    }),
  ).catch(() => undefined);
}

function handleHardwareBackPress(capacitor: CapacitorGlobal, canGoBack: boolean): void {
  const openModal = document.querySelector(
    '[data-state="open"][role="dialog"], [data-state="open"][role="alertdialog"]',
  );
  if (openModal) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return;
  }

  const pathname = window.location.pathname;
  if (canGoBack && pathname !== '/' && pathname !== '/login' && pathname !== '/dashboard') {
    window.history.back();
    return;
  }

  void Promise.resolve(capacitor.Plugins?.App?.minimizeApp?.()).catch(() => undefined);
}

function isExternalNavigationUrl(rawHref: string): URL | null {
  try {
    const parsed = new URL(rawHref, window.location.href);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    if (parsed.hostname === window.location.hostname || parsed.hostname === PRODUCTION_HOSTNAME) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Coordinates native Capacitor behaviors (status bar theme sync, splash screen,
 * Android hardware back button, and external-link sandboxing) when hosted inside
 * the Android/iOS shell without adding native SDK dependencies to the web bundle.
 */
export function CapacitorNativeBridge() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== '/' || !window.Capacitor?.isNativePlatform?.()) {
      return;
    }

    window.location.replace('/login');
  }, [pathname]);

  useEffect(() => {
    const capacitor = window.Capacitor;
    if (!capacitor?.isNativePlatform?.()) {
      return;
    }

    const root = document.documentElement;
    root.dataset.capacitorNative = 'true';
    root.dataset.capacitorPlatform = capacitor.getPlatform?.() ?? 'unknown';

    if (window.location.pathname === '/') {
      window.location.replace('/login');
      return;
    }

    syncStatusBarWithTheme(capacitor);

    const frameId = window.requestAnimationFrame(() => {
      void Promise.resolve(capacitor.Plugins?.SplashScreen?.hide?.({ fadeOutDuration: 200 })).catch(
        () => undefined,
      );
    });

    const themeObserver = new MutationObserver(() => {
      syncStatusBarWithTheme(capacitor);
    });
    themeObserver.observe(root, {
      attributes: true,
      attributeFilter: ['class'],
    });

    let backListenerHandle: CapacitorPluginListenerHandle | null = null;
    let disposed = false;

    const appPlugin = capacitor.Plugins?.App;
    if (appPlugin?.addListener) {
      void Promise.resolve(
        appPlugin.addListener('backButton', ({ canGoBack }) => {
          handleHardwareBackPress(capacitor, canGoBack);
        }),
      )
        .then((handle) => {
          if (disposed) {
            void Promise.resolve(handle.remove()).catch(() => undefined);
            return;
          }
          backListenerHandle = handle;
        })
        .catch(() => undefined);
    }

    const handleExternalLinkClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest('a[href]');
      if (!anchor || anchor.hasAttribute('download')) {
        return;
      }

      const rawHref = anchor.getAttribute('href');
      if (!rawHref) {
        return;
      }

      const externalUrl = isExternalNavigationUrl(rawHref);
      if (!externalUrl) {
        return;
      }

      event.preventDefault();
      const browserPlugin = capacitor.Plugins?.Browser;
      if (browserPlugin?.open) {
        void Promise.resolve(browserPlugin.open({ url: externalUrl.href })).catch(() => {
          window.open(externalUrl.href, '_system', 'noopener,noreferrer');
        });
        return;
      }

      window.open(externalUrl.href, '_system', 'noopener,noreferrer');
    };

    document.addEventListener('click', handleExternalLinkClick, true);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      themeObserver.disconnect();
      document.removeEventListener('click', handleExternalLinkClick, true);
      if (backListenerHandle) {
        void Promise.resolve(backListenerHandle.remove()).catch(() => undefined);
      }
      delete root.dataset.capacitorNative;
      delete root.dataset.capacitorPlatform;
    };
  }, []);

  return null;
}
